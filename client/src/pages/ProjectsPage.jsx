import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  FolderKanban,
  Calendar,
  Edit3,
  Trash2,
  ArrowUpRight,
} from 'lucide-react';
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
import ProjectModal from '../components/projects/ProjectModal';
import {
  PRIORITY_BADGE_STYLES,
  PROJECT_STATUSES,
  STATUS_BADGE_STYLES,
} from '../utils/constants';
import { formatDate, getErrorMessage } from '../utils/formatters';

export default function ProjectsPage() {
  const { user } = useAuth();
  const { workspaces, activeWorkspaceId } = useWorkspace();
  const { toast } = useToast();

  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const canCreateOrEdit = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [projList, userList] = await Promise.all([
        projectApi.list({
          ...(activeWorkspaceId ? { workspace: activeWorkspaceId } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        }),
        userApi.list(),
      ]);
      setProjects(projList);
      setUsers(userList);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load projects'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId, statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(loadData, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await projectApi.remove(deleteTarget._id);
      toast.success(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete project'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Projects</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage initiatives, timelines, team allocations, and delivery progress.
          </p>
        </div>
        {canCreateOrEdit && (
          <Button
            onClick={() => {
              setEditingProject(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card className="p-4!">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter projects by name or description..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Content */}
      {loading ? (
        <LoadingSpinner label="Loading projects..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description={
            canCreateOrEdit
              ? 'Create your first project to organize tasks and collaborate with your team.'
              : 'You have not been assigned to any matching projects yet.'
          }
          action={
            canCreateOrEdit && (
              <Button
                onClick={() => {
                  setEditingProject(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Create Project
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((proj) => {
            const stats = proj.taskStats || { totalTasks: 0, completedTasks: 0, progress: 0 };
            return (
              <Card
                key={proj._id}
                className="flex flex-col justify-between transition-all hover:border-blue-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className={STATUS_BADGE_STYLES[proj.status]}>{proj.status}</Badge>
                      <Badge className={PRIORITY_BADGE_STYLES[proj.priority]}>
                        {proj.priority}
                      </Badge>
                    </div>
                    {canCreateOrEdit && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProject(proj);
                            setModalOpen(true);
                          }}
                          title="Edit project"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(proj)}
                          title="Delete project"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <Link
                    to={`/projects/${proj._id}`}
                    className="group mt-3 block"
                  >
                    <h3 className="flex items-center gap-1 text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                      <span className="truncate">{proj.name}</span>
                      <ArrowUpRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </h3>
                  </Link>

                  <p className="mt-1 text-xs font-medium text-slate-400">
                    {proj.workspace?.name || 'Workspace'}
                  </p>

                  <p className="mt-2.5 text-sm text-slate-600 line-clamp-2 min-h-[40px]">
                    {proj.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  {/* Progress */}
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Progress ({stats.completedTasks}/{stats.totalTasks} tasks)
                      </span>
                      <span className="font-bold text-slate-900">{stats.progress}%</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all duration-300"
                        style={{ width: `${stats.progress}%` }}
                      />
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="flex -space-x-2">
                      {(proj.members || []).slice(0, 4).map((m) => (
                        <Avatar key={m._id} user={m} size="xs" />
                      ))}
                      {(proj.members || []).length > 4 && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-700 ring-2 ring-white">
                          +{proj.members.length - 4}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5" />
                      Due {formatDate(proj.deadline)}
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ProjectModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        project={editingProject}
        workspaces={workspaces}
        users={users}
        defaultWorkspaceId={activeWorkspaceId}
        onSaved={loadData}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Project"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? All tasks and comments inside this project will also be permanently removed.`}
      />
    </div>
  );
}
