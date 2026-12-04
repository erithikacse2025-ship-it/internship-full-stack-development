import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Edit3,
  Plus,
  Kanban as KanbanIcon,
  List,
  Users as UsersIcon,
} from 'lucide-react';
import { projectApi } from '../api/projectApi';
import { taskApi } from '../api/taskApi';
import { userApi } from '../api/userApi';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import KanbanBoard from '../components/kanban/KanbanBoard';
import ProjectModal from '../components/projects/ProjectModal';
import TaskModal from '../components/tasks/TaskModal';
import TaskDetailDrawer from '../components/tasks/TaskDetailDrawer';
import ConfirmDialog from '../components/common/ConfirmDialog';
import {
  PRIORITY_BADGE_STYLES,
  ROLE_BADGE_STYLES,
  STATUS_BADGE_STYLES,
} from '../utils/constants';
import { formatDate, getErrorMessage, isOverdue } from '../utils/formatters';

export default function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { workspaces } = useWorkspace();
  const { socket } = useSocket();
  const { toast } = useToast();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('board');

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [defaultTaskStatus, setDefaultTaskStatus] = useState('To Do');
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [deleteTaskTarget, setDeleteTaskTarget] = useState(null);
  const [deletingTask, setDeletingTask] = useState(false);

  const canManage = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const loadProjectData = useCallback(async () => {
    setLoading(true);
    try {
      const [proj, taskList, userList] = await Promise.all([
        projectApi.getById(id),
        taskApi.list({ project: id }),
        userApi.list(),
      ]);
      setProject(proj);
      setTasks(taskList);
      setAllUsers(userList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to load project'));
      navigate('/projects');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    loadProjectData();
  }, [loadProjectData]);

  useEffect(() => {
    if (!socket || !id) return undefined;
    socket.emit('project:join', id);

    const onCreated = (t) => {
      if ((t.project?._id || t.project) === id) {
        setTasks((prev) => (prev.some((x) => x._id === t._id) ? prev : [...prev, t]));
      }
    };
    const onUpdated = (t) => {
      if ((t.project?._id || t.project) === id) {
        setTasks((prev) => prev.map((x) => (x._id === t._id ? t : x)));
      }
    };
    const onDeleted = ({ taskId }) => {
      setTasks((prev) => prev.filter((x) => x._id !== taskId));
    };

    socket.on('task:created', onCreated);
    socket.on('task:updated', onUpdated);
    socket.on('task:deleted', onDeleted);

    return () => {
      socket.emit('project:leave', id);
      socket.off('task:created', onCreated);
      socket.off('task:updated', onUpdated);
      socket.off('task:deleted', onDeleted);
    };
  }, [socket, id]);

  const handleMoveTask = async (task, targetStatus) => {
    const prevTasks = tasks;
    setTasks((curr) =>
      curr.map((t) => (t._id === task._id ? { ...t, status: targetStatus } : t))
    );
    try {
      const updated = await taskApi.updateStatus(task._id, { status: targetStatus });
      setTasks((curr) => curr.map((t) => (t._id === updated._id ? updated : t)));
      toast.success(`Moved "${task.title}" to ${targetStatus}`);
    } catch (err) {
      setTasks(prevTasks);
      toast.error(getErrorMessage(err, 'Permission denied or update failed'));
    }
  };

  const handleDeleteTask = async () => {
    if (!deleteTaskTarget) return;
    setDeletingTask(true);
    try {
      await taskApi.remove(deleteTaskTarget._id);
      setTasks((prev) => prev.filter((t) => t._id !== deleteTaskTarget._id));
      if (selectedTaskId === deleteTaskTarget._id) setSelectedTaskId(null);
      setDeleteTaskTarget(null);
      toast.success('Task deleted.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete task'));
    } finally {
      setDeletingTask(false);
    }
  };

  if (loading || !project) {
    return <LoadingSpinner label="Loading project workspace..." />;
  }

  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const progress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>

        <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{project.name}</h1>
              <Badge className={STATUS_BADGE_STYLES[project.status]}>{project.status}</Badge>
              <Badge className={PRIORITY_BADGE_STYLES[project.priority]}>{project.priority}</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-600 max-w-3xl">
              {project.description || 'No description provided.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(project.startDate)} → {formatDate(project.deadline)}
              </span>
              <span>
                Progress: <strong className="text-slate-800">{progress}%</strong> ({completedCount}/
                {tasks.length} tasks)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {canManage && (
              <>
                <Button variant="secondary" onClick={() => setProjectModalOpen(true)}>
                  <Edit3 className="h-4 w-4" />
                  Edit Project
                </Button>
                <Button
                  onClick={() => {
                    setEditingTask(null);
                    setDefaultTaskStatus('To Do');
                    setTaskModalOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Add Task
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200">
        {[
          { key: 'board', label: 'Kanban Board', icon: KanbanIcon },
          { key: 'list', label: 'Task List', icon: List },
          { key: 'team', label: `Members (${project.members?.length || 0})`, icon: UsersIcon },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                active
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'board' && (
        <KanbanBoard
          tasks={tasks}
          currentUser={user}
          canCreateTask={canManage}
          onMoveTask={handleMoveTask}
          onSelectTask={(t) => setSelectedTaskId(t._id)}
          onQuickAdd={(status) => {
            setEditingTask(null);
            setDefaultTaskStatus(status);
            setTaskModalOpen(true);
          }}
        />
      )}

      {tab === 'list' && (
        <Card padding={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Task</th>
                  <th className="px-5 py-3.5">Assignee</th>
                  <th className="px-5 py-3.5">Priority</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-400">
                      No tasks in this project yet.
                    </td>
                  </tr>
                ) : (
                  tasks.map((t) => (
                    <tr
                      key={t._id}
                      onClick={() => setSelectedTaskId(t._id)}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="px-5 py-3.5 font-medium text-slate-900">{t.title}</td>
                      <td className="px-5 py-3.5">
                        {t.assignedTo ? (
                          <div className="flex items-center gap-2">
                            <Avatar user={t.assignedTo} size="xs" />
                            <span className="text-xs text-slate-700">{t.assignedTo.name}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge className={PRIORITY_BADGE_STYLES[t.priority]}>{t.priority}</Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge className={STATUS_BADGE_STYLES[t.status]}>{t.status}</Badge>
                      </td>
                      <td
                        className={`px-5 py-3.5 text-xs ${
                          isOverdue(t.dueDate, t.status)
                            ? 'font-semibold text-rose-600'
                            : 'text-slate-600'
                        }`}
                      >
                        {formatDate(t.dueDate)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'team' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(project.members || []).map((m) => (
            <Card key={m._id} className="flex items-center gap-3.5">
              <Avatar user={m} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-slate-900">{m.name}</p>
                  <Badge className={ROLE_BADGE_STYLES[m.role]}>{m.role}</Badge>
                </div>
                <p className="truncate text-xs text-slate-500">{m.title || m.email}</p>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ProjectModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        project={project}
        workspaces={workspaces}
        users={allUsers}
        onSaved={loadProjectData}
      />

      <TaskModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        task={editingTask}
        projects={[project]}
        users={allUsers}
        defaultProjectId={project._id}
        defaultStatus={defaultTaskStatus}
        onSaved={loadProjectData}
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
          setTaskModalOpen(true);
        }}
        onDeleteRequest={(t) => setDeleteTaskTarget(t)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTaskTarget)}
        onClose={() => setDeleteTaskTarget(null)}
        onConfirm={handleDeleteTask}
        loading={deletingTask}
        title="Delete Task"
        message={`Delete "${deleteTaskTarget?.title}"? This action cannot be undone.`}
      />
    </div>
  );
}
