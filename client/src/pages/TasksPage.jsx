import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  CheckSquare,
  MessageSquare,
  Calendar,
  Edit3,
  Trash2,
} from 'lucide-react';
import { taskApi } from '../api/taskApi';
import { projectApi } from '../api/projectApi';
import { userApi } from '../api/userApi';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import EmptyState from '../components/common/EmptyState';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ConfirmDialog from '../components/common/ConfirmDialog';
import TaskModal from '../components/tasks/TaskModal';
import TaskDetailDrawer from '../components/tasks/TaskDetailDrawer';
import {
  PRIORITY_BADGE_STYLES,
  STATUS_BADGE_STYLES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../utils/constants';
import { formatDate, getErrorMessage, isOverdue } from '../utils/formatters';

export default function TasksPage() {
  const { user } = useAuth();
  const { activeWorkspaceId } = useWorkspace();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    project: '',
    status: '',
    priority: '',
    assignedTo: '',
    overdue: false,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [selectedTaskId, setSelectedTaskId] = useState(searchParams.get('highlight') || null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const canCreateOrDelete = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (activeWorkspaceId) params.workspace = activeWorkspaceId;
      if (filters.project) params.project = filters.project;
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      if (filters.assignedTo) params.assignedTo = filters.assignedTo;
      if (filters.overdue) params.overdue = 'true';
      if (filters.search.trim()) params.search = filters.search.trim();

      const [taskList, projList, userList] = await Promise.all([
        taskApi.list(params),
        projectApi.list(activeWorkspaceId ? { workspace: activeWorkspaceId } : {}),
        userApi.list(),
      ]);
      setTasks(taskList);
      setProjects(projList);
      setUsers(userList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load tasks'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId, filters]);

  useEffect(() => {
    const timer = setTimeout(loadData, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleQuickStatus = async (e, task, newStatus) => {
    e.stopPropagation();
    try {
      const updated = await taskApi.updateStatus(task._id, { status: newStatus });
      setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
      toast.success(`Task marked as ${newStatus}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Permission denied or update failed'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await taskApi.remove(deleteTarget._id);
      toast.success('Task deleted.');
      if (selectedTaskId === deleteTarget._id) setSelectedTaskId(null);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete task'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tasks</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Search, filter, assign, and collaborate on deliverables across projects.
          </p>
        </div>
        {canCreateOrDelete && (
          <Button
            disabled={projects.length === 0}
            onClick={() => {
              setEditingTask(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card className="p-4!">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="Search tasks..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={filters.project}
            onChange={(e) => setFilters({ ...filters, project: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={filters.priority}
            onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={filters.assignedTo}
            onChange={(e) => setFilters({ ...filters, assignedTo: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Assignees</option>
            <option value={user?._id}>Assigned to Me</option>
            {users.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={filters.overdue}
              onChange={(e) => setFilters({ ...filters, overdue: e.target.checked })}
              className="rounded border-slate-300 text-rose-600"
            />
            Show overdue tasks only
          </label>
          <button
            type="button"
            onClick={() =>
              setFilters({
                search: '',
                project: '',
                status: '',
                priority: '',
                assignedTo: '',
                overdue: false,
              })
            }
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      </Card>

      {/* Task List */}
      {loading ? (
        <LoadingSpinner label="Loading tasks..." />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks match your filters"
          description="Try clearing filters or create a new task to get started."
          action={
            canCreateOrDelete &&
            projects.length > 0 && (
              <Button
                onClick={() => {
                  setEditingTask(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Create Task
              </Button>
            )
          }
        />
      ) : (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Task</th>
                  <th className="px-5 py-3.5">Project</th>
                  <th className="px-5 py-3.5">Assignee</th>
                  <th className="px-5 py-3.5">Priority</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Due Date</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((task) => {
                  const overdue = isOverdue(task.dueDate, task.status);
                  const canUpdateStatus =
                    canCreateOrDelete || task.assignedTo?._id === user?._id;
                  return (
                    <tr
                      key={task._id}
                      onClick={() => setSelectedTaskId(task._id)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{task.title}</p>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="h-3 w-3" />
                            {task.commentCount || 0} comments
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-blue-600">
                        {task.project?.name || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        {task.assignedTo ? (
                          <div className="flex items-center gap-2">
                            <Avatar user={task.assignedTo} size="xs" />
                            <span className="text-xs font-medium text-slate-700">
                              {task.assignedTo.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge className={PRIORITY_BADGE_STYLES[task.priority]}>
                          {task.priority}
                        </Badge>
                      </td>
                      <td
                        className="px-5 py-3.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {canUpdateStatus ? (
                          <select
                            value={task.status}
                            onChange={(e) => handleQuickStatus(e, task, e.target.value)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none cursor-pointer"
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Badge className={STATUS_BADGE_STYLES[task.status]}>
                            {task.status}
                          </Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 text-xs ${
                            overdue ? 'font-semibold text-rose-600' : 'text-slate-600'
                          }`}
                        >
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDate(task.dueDate)}
                        </span>
                      </td>
                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {canCreateOrDelete && (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTask(task);
                                setModalOpen(true);
                              }}
                              title="Edit task"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(task)}
                              title="Delete task"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        task={editingTask}
        projects={projects}
        users={users}
        defaultProjectId={filters.project}
        onSaved={loadData}
      />

      <TaskDetailDrawer
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        onUpdated={(updated) =>
          setTasks((prev) => prev.map((t) => (t._id === updated._id ? { ...t, ...updated } : t)))
        }
        onEditRequest={(t) => {
          setSelectedTaskId(null);
          setEditingTask(t);
          setModalOpen(true);
        }}
        onDeleteRequest={(t) => setDeleteTarget(t)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Task"
        message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
