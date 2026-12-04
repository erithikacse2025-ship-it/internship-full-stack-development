import { useCallback, useEffect, useState } from 'react';
import { Plus, Kanban as KanbanIcon } from 'lucide-react';
import { taskApi } from '../api/taskApi';
import { projectApi } from '../api/projectApi';
import { userApi } from '../api/userApi';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
import KanbanBoard from '../components/kanban/KanbanBoard';
import TaskModal from '../components/tasks/TaskModal';
import TaskDetailDrawer from '../components/tasks/TaskDetailDrawer';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { getErrorMessage } from '../utils/formatters';

export default function KanbanPage() {
  const { user } = useAuth();
  const { activeWorkspaceId } = useWorkspace();
  const { toast } = useToast();

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [defaultStatus, setDefaultStatus] = useState('To Do');
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const canCreateTask = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const loadBoard = useCallback(async () => {
    setLoading(true);
    try {
      const taskParams = {};
      if (activeWorkspaceId) taskParams.workspace = activeWorkspaceId;
      if (selectedProject) taskParams.project = selectedProject;

      const [taskList, projList, userList] = await Promise.all([
        taskApi.list(taskParams),
        projectApi.list(activeWorkspaceId ? { workspace: activeWorkspaceId } : {}),
        userApi.list(),
      ]);
      setTasks(taskList);
      setProjects(projList);
      setUsers(userList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load Kanban board'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId, selectedProject]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const handleMoveTask = async (task, targetStatus) => {
    const previous = tasks;
    setTasks((curr) =>
      curr.map((t) => (t._id === task._id ? { ...t, status: targetStatus } : t))
    );
    try {
      const updated = await taskApi.updateStatus(task._id, { status: targetStatus });
      setTasks((curr) => curr.map((t) => (t._id === updated._id ? updated : t)));
      toast.success(`Moved "${task.title}" to ${targetStatus}`);
    } catch (err) {
      setTasks(previous);
      toast.error(getErrorMessage(err, 'Unable to move task'));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await taskApi.remove(deleteTarget._id);
      setTasks((prev) => prev.filter((t) => t._id !== deleteTarget._id));
      if (selectedTaskId === deleteTarget._id) setSelectedTaskId(null);
      setDeleteTarget(null);
      toast.success('Task deleted.');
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Kanban Board</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Drag and drop tasks across stages to update workflow status in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          {canCreateTask && projects.length > 0 && (
            <Button
              onClick={() => {
                setEditingTask(null);
                setDefaultStatus('To Do');
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Task
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading Kanban board..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={KanbanIcon}
          title="No projects available"
          description="Create or join a project first to organize tasks on the Kanban board."
        />
      ) : (
        <KanbanBoard
          tasks={tasks}
          currentUser={user}
          canCreateTask={canCreateTask}
          onMoveTask={handleMoveTask}
          onSelectTask={(t) => setSelectedTaskId(t._id)}
          onQuickAdd={(status) => {
            setEditingTask(null);
            setDefaultStatus(status);
            setModalOpen(true);
          }}
        />
      )}

      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        task={editingTask}
        projects={projects}
        users={users}
        defaultProjectId={selectedProject}
        defaultStatus={defaultStatus}
        onSaved={loadBoard}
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
