const { connectDB, disconnectDB } = require('../config/db');
const { User } = require('../models/User');
const Workspace = require('../models/Workspace');
const { Project } = require('../models/Project');
const { Task } = require('../models/Task');
const Comment = require('../models/Comment');
const { Notification } = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');

function daysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

function monthsAgo(months, day = 15) {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  d.setDate(day);
  return d;
}

async function seedDatabase({ force = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !force) {
    return { seeded: false, reason: 'Database already contains data' };
  }

  if (force) {
    await Promise.all([
      ActivityLog.deleteMany({}),
      Notification.deleteMany({}),
      Comment.deleteMany({}),
      Task.deleteMany({}),
      Project.deleteMany({}),
      Workspace.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  const users = await User.create([
    {
      name: 'Elena Vance',
      email: 'admin@teamflow.io',
      password: 'Admin@123',
      role: 'ADMIN',
      title: 'VP of Engineering',
      department: 'Executive & Platform',
      bio: 'Leading platform architecture, engineering operations, and cross-functional delivery at TeamFlow.',
    },
    {
      name: 'Marcus Chen',
      email: 'manager@teamflow.io',
      password: 'Manager@123',
      role: 'MANAGER',
      title: 'Engineering Manager',
      department: 'Core Product',
      bio: 'Focused on sprint velocity, technical mentorship, and predictable customer-facing releases.',
    },
    {
      name: 'Sophia Patel',
      email: 'member@teamflow.io',
      password: 'Member@123',
      role: 'MEMBER',
      title: 'Senior Frontend Engineer',
      department: 'Core Product',
      bio: 'Crafting accessible, responsive React interfaces and real-time collaborative workflows.',
    },
    {
      name: "Liam O'Connor",
      email: 'liam@teamflow.io',
      password: 'Member@123',
      role: 'MEMBER',
      title: 'Backend Systems Engineer',
      department: 'Platform Infrastructure',
      bio: 'Building resilient Node.js APIs, MongoDB pipelines, and real-time Socket.IO services.',
    },
    {
      name: 'Aria Kim',
      email: 'aria@teamflow.io',
      password: 'Member@123',
      role: 'MEMBER',
      title: 'Lead Product Designer',
      department: 'Design Systems',
      bio: 'Designing high-clarity SaaS experiences, design tokens, and interactive user journeys.',
    },
  ]);

  const [admin, manager, sophia, liam, aria] = users;
  const allMemberIds = users.map((u) => u._id);

  const workspaces = await Workspace.create([
    {
      name: 'Core Product Engineering',
      slug: 'core-product-engineering',
      description: 'Primary engineering initiatives, platform reliability, and v2 SaaS release milestones.',
      color: '#1d4ed8',
      owner: admin._id,
      members: allMemberIds,
    },
    {
      name: 'Growth & Customer Experience',
      slug: 'growth-customer-experience',
      description: 'Onboarding funnels, enterprise analytics, and self-serve customer success tools.',
      color: '#0f172a',
      owner: admin._id,
      members: [admin._id, manager._id, sophia._id, aria._id],
    },
  ]);

  const [coreWs, growthWs] = workspaces;

  const projects = await Project.create([
    {
      name: 'TeamFlow Cloud v2.4 Release',
      description:
        'Deliver multi-workspace permissions, real-time Kanban collaboration, and executive analytics dashboard.',
      workspace: coreWs._id,
      startDate: monthsAgo(2, 1),
      deadline: daysFromNow(14),
      status: 'Active',
      priority: 'High',
      manager: manager._id,
      members: [admin._id, manager._id, sophia._id, liam._id, aria._id],
      createdBy: admin._id,
      tags: ['Release', 'Full-Stack', 'Q4'],
      createdAt: monthsAgo(2, 1),
    },
    {
      name: 'API Gateway & Security Hardening',
      description:
        'Implement strict RBAC policies, JWT refresh rotation, rate limiting, and audit logging across REST endpoints.',
      workspace: coreWs._id,
      startDate: monthsAgo(3, 5),
      deadline: daysFromNow(7),
      status: 'Active',
      priority: 'High',
      manager: manager._id,
      members: [admin._id, manager._id, liam._id],
      createdBy: manager._id,
      tags: ['Security', 'Backend'],
      createdAt: monthsAgo(3, 5),
    },
    {
      name: 'Enterprise Onboarding Revamp',
      description:
        'Redesign first-run workspace setup wizard, interactive checklists, and role invitation flows.',
      workspace: growthWs._id,
      startDate: monthsAgo(1, 10),
      deadline: daysFromNow(21),
      status: 'Planning',
      priority: 'Medium',
      manager: manager._id,
      members: [manager._id, sophia._id, aria._id],
      createdBy: admin._id,
      tags: ['UX', 'Growth'],
      createdAt: monthsAgo(1, 10),
    },
    {
      name: 'Design System & Token Migration',
      description:
        'Standardize Tailwind design tokens, typography hierarchy, and accessible modal/drawer components.',
      workspace: growthWs._id,
      startDate: monthsAgo(4, 2),
      deadline: monthsAgo(0, 5),
      status: 'Completed',
      priority: 'Low',
      manager: manager._id,
      members: [manager._id, sophia._id, aria._id],
      createdBy: admin._id,
      tags: ['Design System', 'UI'],
      createdAt: monthsAgo(4, 2),
    },
  ]);

  const [pCloud, pApi, pOnboard, pDesign] = projects;

  const tasks = await Task.create([
    {
      title: 'Implement real-time Socket.IO notification stream',
      description: 'Push live task assignments, comment alerts, and deadline reminders to connected clients.',
      project: pCloud._id,
      workspace: coreWs._id,
      assignedTo: liam._id,
      createdBy: manager._id,
      priority: 'High',
      status: 'Completed',
      dueDate: daysFromNow(-3),
      completedAt: monthsAgo(0, 12),
      order: 0,
      createdAt: monthsAgo(1, 4),
    },
    {
      title: 'Build drag-and-drop Kanban board columns',
      description: 'Support smooth drag-and-drop task movement between To Do, In Progress, and Completed.',
      project: pCloud._id,
      workspace: coreWs._id,
      assignedTo: sophia._id,
      createdBy: manager._id,
      priority: 'High',
      status: 'In Progress',
      dueDate: daysFromNow(1),
      order: 0,
      createdAt: monthsAgo(1, 8),
    },
    {
      title: 'Design executive analytics Recharts visualizations',
      description: 'Create responsive donut, bar, and monthly activity area charts with consistent navy/blue palette.',
      project: pCloud._id,
      workspace: coreWs._id,
      assignedTo: aria._id,
      createdBy: manager._id,
      priority: 'Medium',
      status: 'In Progress',
      dueDate: daysFromNow(3),
      order: 1,
      createdAt: monthsAgo(0, 20),
    },
    {
      title: 'Integrate Cloudinary avatar upload endpoint',
      description: 'Add Multer file validation and Cloudinary upload with dev fallback.',
      project: pCloud._id,
      workspace: coreWs._id,
      assignedTo: sophia._id,
      createdBy: manager._id,
      priority: 'Low',
      status: 'To Do',
      dueDate: daysFromNow(6),
      order: 0,
      createdAt: monthsAgo(0, 25),
    },
    {
      title: 'End-to-end QA pass on project permission boundaries',
      description: 'Verify ADMIN, MANAGER, and MEMBER RBAC enforcement across all endpoints.',
      project: pCloud._id,
      workspace: coreWs._id,
      assignedTo: manager._id,
      createdBy: admin._id,
      priority: 'High',
      status: 'To Do',
      dueDate: daysFromNow(5),
      order: 1,
      createdAt: monthsAgo(0, 27),
    },
    {
      title: 'Audit JWT token expiration & error handler responses',
      description: 'Ensure expired or malformed tokens return standardized 401 responses without stack leaks.',
      project: pApi._id,
      workspace: coreWs._id,
      assignedTo: liam._id,
      createdBy: manager._id,
      priority: 'High',
      status: 'In Progress',
      dueDate: daysFromNow(-1), // Intentionally overdue to showcase overdue tracking!
      order: 0,
      createdAt: monthsAgo(2, 10),
    },
    {
      title: 'Add express-validator schemas to project & task routes',
      description: 'Validate all incoming payloads, MongoDB ObjectIds, dates, and enum values.',
      project: pApi._id,
      workspace: coreWs._id,
      assignedTo: liam._id,
      createdBy: manager._id,
      priority: 'Medium',
      status: 'Completed',
      dueDate: monthsAgo(1, 20),
      completedAt: monthsAgo(1, 18),
      order: 1,
      createdAt: monthsAgo(2, 12),
    },
    {
      title: 'Configure Helmet security headers and CORS allowlist',
      description: 'Restrict cross-origin requests to configured frontend origin.',
      project: pApi._id,
      workspace: coreWs._id,
      assignedTo: admin._id,
      createdBy: admin._id,
      priority: 'Medium',
      status: 'Completed',
      dueDate: monthsAgo(2, 14),
      completedAt: monthsAgo(2, 12),
      order: 2,
      createdAt: monthsAgo(3, 8),
    },
    {
      title: 'Wireframe role-based invitation modal flow',
      description: 'Design invitation UI with role selector and immediate member directory refresh.',
      project: pOnboard._id,
      workspace: growthWs._id,
      assignedTo: aria._id,
      createdBy: manager._id,
      priority: 'Medium',
      status: 'To Do',
      dueDate: daysFromNow(10),
      order: 0,
      createdAt: monthsAgo(0, 28),
    },
    {
      title: 'Implement workspace switcher state persistence',
      description: 'Persist selected workspace filter across dashboard, projects, and analytics views.',
      project: pOnboard._id,
      workspace: growthWs._id,
      assignedTo: sophia._id,
      createdBy: manager._id,
      priority: 'Medium',
      status: 'To Do',
      dueDate: daysFromNow(12),
      order: 1,
      createdAt: monthsAgo(0, 29),
    },
    {
      title: 'Finalize navy & slate SaaS color tokens',
      description: 'Establish accessible contrast ratios for cards, badges, and interactive states.',
      project: pDesign._id,
      workspace: growthWs._id,
      assignedTo: aria._id,
      createdBy: admin._id,
      priority: 'Low',
      status: 'Completed',
      dueDate: monthsAgo(3, 10),
      completedAt: monthsAgo(3, 8),
      order: 0,
      createdAt: monthsAgo(4, 4),
    },
    {
      title: 'Build reusable Modal, Drawer & Toast primitives',
      description: 'Create accessible overlay components with keyboard Escape dismissal.',
      project: pDesign._id,
      workspace: growthWs._id,
      assignedTo: sophia._id,
      createdBy: manager._id,
      priority: 'Medium',
      status: 'Completed',
      dueDate: monthsAgo(2, 18),
      completedAt: monthsAgo(2, 16),
      order: 1,
      createdAt: monthsAgo(3, 1),
    },
  ]);

  await Comment.create([
    {
      task: tasks[1]._id,
      project: pCloud._id,
      author: manager._id,
      content: 'Make sure optimistic updates roll back cleanly if the API returns a 403 or network error.',
    },
    {
      task: tasks[1]._id,
      project: pCloud._id,
      author: sophia._id,
      content: 'Already added rollback + toast feedback! Currently polishing column drop-zone highlights.',
    },
    {
      task: tasks[5]._id,
      project: pApi._id,
      author: liam._id,
      content: 'Token verification middleware is updated; running final integration tests today.',
    },
  ]);

  await Notification.create([
    {
      recipient: sophia._id,
      sender: manager._id,
      type: 'TASK_ASSIGNED',
      title: 'New Task Assigned',
      message: 'Marcus Chen assigned you "Build drag-and-drop Kanban board columns".',
      link: `/projects/${pCloud._id}`,
      relatedProject: pCloud._id,
      relatedTask: tasks[1]._id,
      isRead: false,
    },
    {
      recipient: sophia._id,
      sender: manager._id,
      type: 'COMMENT_ADDED',
      title: 'New Comment on Task',
      message: 'Marcus Chen commented on "Build drag-and-drop Kanban board columns".',
      link: `/projects/${pCloud._id}`,
      relatedProject: pCloud._id,
      relatedTask: tasks[1]._id,
      isRead: false,
    },
    {
      recipient: manager._id,
      sender: sophia._id,
      type: 'COMMENT_ADDED',
      title: 'New Comment on Task',
      message: 'Sophia Patel replied on "Build drag-and-drop Kanban board columns".',
      link: `/projects/${pCloud._id}`,
      relatedProject: pCloud._id,
      relatedTask: tasks[1]._id,
      isRead: false,
    },
    {
      recipient: admin._id,
      sender: liam._id,
      type: 'TASK_UPDATED',
      title: 'Task Completed',
      message: 'Liam O\'Connor completed "Implement real-time Socket.IO notification stream".',
      link: `/projects/${pCloud._id}`,
      relatedProject: pCloud._id,
      relatedTask: tasks[0]._id,
      isRead: false,
    },
  ]);

  await ActivityLog.create([
    {
      actor: sophia._id,
      workspace: coreWs._id,
      project: pCloud._id,
      task: tasks[1]._id,
      action: 'COMMENT_ADDED',
      entityType: 'Comment',
      description: 'Commented on "Build drag-and-drop Kanban board columns"',
    },
    {
      actor: liam._id,
      workspace: coreWs._id,
      project: pCloud._id,
      task: tasks[0]._id,
      action: 'TASK_STATUS_CHANGED',
      entityType: 'Task',
      description: 'Moved "Implement real-time Socket.IO notification stream" to Completed',
    },
    {
      actor: manager._id,
      workspace: growthWs._id,
      project: pOnboard._id,
      action: 'PROJECT_CREATED',
      entityType: 'Project',
      description: 'Created project "Enterprise Onboarding Revamp"',
    },
    {
      actor: admin._id,
      workspace: coreWs._id,
      action: 'WORKSPACE_CREATED',
      entityType: 'Workspace',
      description: 'Created workspace "Core Product Engineering"',
    },
  ]);

  return { seeded: true, usersCount: users.length, projectsCount: projects.length, tasksCount: tasks.length };
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      const result = await seedDatabase({ force: process.argv.includes('--force') });
      console.log('[Seed]', result);
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase };
