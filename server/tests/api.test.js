const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const app = require('../src/app');
const { initSocket } = require('../src/sockets');
const { seedDatabase } = require('../src/utils/seed');

let mongoServer;
let httpServer;
let ioServer;
let baseUrl;

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  return { status: res.status, json };
}

describe('TeamFlow Full-Stack API Integration Tests', { timeout: 60000 }, () => {
  let adminToken;
  let managerToken;
  let memberToken;
  let memberUserId;
  let workspaceId;
  let createdProjectId;
  let createdTaskId;

  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    await seedDatabase({ force: true });

    httpServer = http.createServer(app);
    ioServer = initSocket(httpServer);
    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const { port } = httpServer.address();
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });
  }, { timeout: 60000 });

  after(async () => {
    if (ioServer) ioServer.close();
    if (httpServer) {
      httpServer.closeAllConnections?.();
      await new Promise((resolve) => httpServer.close(resolve));
    }
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  it('authenticates Admin, Manager, and Member with JWT and rejects invalid credentials', async () => {
    const bad = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@teamflow.io', password: 'WrongPassword' },
    });
    assert.equal(bad.status, 401);

    const adminLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@teamflow.io', password: 'Admin@123' },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.json.data.user.role, 'ADMIN');
    assert.equal(adminLogin.json.data.user.password, undefined);
    adminToken = adminLogin.json.data.token;

    const mgrLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'manager@teamflow.io', password: 'Manager@123' },
    });
    assert.equal(mgrLogin.status, 200);
    managerToken = mgrLogin.json.data.token;

    const memLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'member@teamflow.io', password: 'Member@123' },
    });
    assert.equal(memLogin.status, 200);
    memberToken = memLogin.json.data.token;
    memberUserId = memLogin.json.data.user._id;
  });

  it('registers a new member without allowing role self-escalation', async () => {
    const reg = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'New Test Engineer',
        email: 'newbie@teamflow.io',
        password: 'Password@123',
        role: 'ADMIN',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.json.data.user.role, 'MEMBER');
  });

  it('enforces RBAC on workspaces (Admin only)', async () => {
    const forbidden = await api('/workspaces', {
      method: 'POST',
      token: managerToken,
      body: { name: 'Unauthorized WS' },
    });
    assert.equal(forbidden.status, 403);

    const created = await api('/workspaces', {
      method: 'POST',
      token: adminToken,
      body: { name: 'QA Automation Lab', description: 'Integration test workspace' },
    });
    assert.equal(created.status, 201);
    workspaceId = created.json.data.workspace._id;
  });

  it('supports Project CRUD and enforces Member project creation restriction', async () => {
    const forbidden = await api('/projects', {
      method: 'POST',
      token: memberToken,
      body: {
        name: 'Member Cannot Create',
        workspace: workspaceId,
        startDate: '2026-01-01',
        deadline: '2026-02-01',
      },
    });
    assert.equal(forbidden.status, 403);

    const created = await api('/projects', {
      method: 'POST',
      token: managerToken,
      body: {
        name: 'TeamFlow Release QA',
        description: 'Verify end-to-end workflows',
        workspace: workspaceId,
        startDate: '2026-01-01',
        deadline: '2026-12-31',
        status: 'Active',
        priority: 'High',
        members: [memberUserId],
      },
    });
    assert.equal(created.status, 201);
    createdProjectId = created.json.data.project._id;

    const updated = await api(`/projects/${createdProjectId}`, {
      method: 'PATCH',
      token: managerToken,
      body: { status: 'Active', priority: 'Medium' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.data.project.priority, 'Medium');
  });

  it('supports Task creation, Kanban status update by Member, comments, and notifications', async () => {
    const createdTask = await api('/tasks', {
      method: 'POST',
      token: managerToken,
      body: {
        title: 'Verify Kanban drag and drop API',
        description: 'Ensure status transitions persist to MongoDB',
        project: createdProjectId,
        assignedTo: memberUserId,
        priority: 'High',
        status: 'To Do',
        dueDate: '2026-12-28',
      },
    });
    assert.equal(createdTask.status, 201);
    createdTaskId = createdTask.json.data.task._id;

    // Member should have received a TASK_ASSIGNED notification
    const notifs = await api('/notifications', { token: memberToken });
    assert.equal(notifs.status, 200);
    assert.ok(notifs.json.data.unreadCount >= 1);
    assert.ok(
      notifs.json.data.notifications.some((n) => n.relatedTask === createdTaskId)
    );

    // Member cannot edit restricted fields like priority
    const blockedEdit = await api(`/tasks/${createdTaskId}`, {
      method: 'PATCH',
      token: memberToken,
      body: { priority: 'Low' },
    });
    assert.equal(blockedEdit.status, 403);

    // Member CAN move their assigned task across Kanban columns
    const moved = await api(`/tasks/${createdTaskId}/status`, {
      method: 'PATCH',
      token: memberToken,
      body: { status: 'In Progress', order: 0 },
    });
    assert.equal(moved.status, 200);
    assert.equal(moved.json.data.task.status, 'In Progress');

    const completed = await api(`/tasks/${createdTaskId}/status`, {
      method: 'PATCH',
      token: memberToken,
      body: { status: 'Completed', order: 0 },
    });
    assert.equal(completed.status, 200);
    assert.equal(completed.json.data.task.status, 'Completed');
    assert.ok(completed.json.data.task.completedAt);

    // Member can add a comment
    const comment = await api(`/tasks/${createdTaskId}/comments`, {
      method: 'POST',
      token: memberToken,
      body: { content: 'Verified and completed!' },
    });
    assert.equal(comment.status, 201);
    assert.equal(comment.json.data.comment.content, 'Verified and completed!');

    // Verify task detail returns comments
    const detail = await api(`/tasks/${createdTaskId}`, { token: memberToken });
    assert.equal(detail.status, 200);
    assert.equal(detail.json.data.task.comments.length, 1);
  });

  it('computes dynamic dashboard and full analytics without hardcoded stats', async () => {
    const dash = await api(`/analytics/dashboard?workspace=${workspaceId}`, {
      token: adminToken,
    });
    assert.equal(dash.status, 200);
    assert.equal(dash.json.data.summary.totalProjects, 1);
    assert.equal(dash.json.data.summary.totalTasks, 1);
    assert.equal(dash.json.data.summary.completedTasks, 1);
    assert.equal(dash.json.data.summary.completionRate, 100);

    const overview = await api('/analytics/overview', { token: adminToken });
    assert.equal(overview.status, 200);
    assert.ok(Array.isArray(overview.json.data.monthlyActivity));
    assert.equal(overview.json.data.monthlyActivity.length, 6);
    assert.ok(overview.json.data.teamProductivity.length >= 1);
  });

  it('allows deleting tasks, projects, and workspaces cleanly', async () => {
    const delTask = await api(`/tasks/${createdTaskId}`, {
      method: 'DELETE',
      token: managerToken,
    });
    assert.equal(delTask.status, 200);

    const delProj = await api(`/projects/${createdProjectId}`, {
      method: 'DELETE',
      token: managerToken,
    });
    assert.equal(delProj.status, 200);

    const delWs = await api(`/workspaces/${workspaceId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delWs.status, 200);
  });
});
