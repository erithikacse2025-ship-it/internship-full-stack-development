import { useEffect, useState } from 'react';
import { Layers, Plus, Edit3, Trash2, Users } from 'lucide-react';
import { workspaceApi } from '../api/workspaceApi';
import { userApi } from '../api/userApi';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Avatar from '../components/common/Avatar';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { getErrorMessage } from '../utils/formatters';

const WORKSPACE_COLORS = ['#1d4ed8', '#0f172a', '#0284c7', '#4f46e5', '#0d9488'];

export default function WorkspacesPage() {
  const { workspaces, loadWorkspaces, loading, selectWorkspace } = useWorkspace();
  const { toast } = useToast();

  const [users, setUsers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    color: '#1d4ed8',
    members: [],
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    userApi.list().then(setUsers).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', color: '#1d4ed8', members: [] });
    setModalOpen(true);
  };

  const openEdit = (ws) => {
    setEditing(ws);
    setForm({
      name: ws.name,
      description: ws.description || '',
      color: ws.color || '#1d4ed8',
      members: (ws.members || []).map((m) => m._id || m),
    });
    setModalOpen(true);
  };

  const toggleMember = (userId) => {
    setForm((prev) => ({
      ...prev,
      members: prev.members.includes(userId)
        ? prev.members.filter((id) => id !== userId)
        : [...prev.members, userId],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await workspaceApi.update(editing._id, form);
        toast.success('Workspace updated.');
      } else {
        await workspaceApi.create(form);
        toast.success('Workspace created.');
      }
      setModalOpen(false);
      await loadWorkspaces();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save workspace'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await workspaceApi.remove(deleteTarget._id);
      toast.success(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
      await loadWorkspaces();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete workspace'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Workspaces</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Organize departments, initiatives, and project access boundaries.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Workspace
        </Button>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading workspaces..." />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {workspaces.map((ws) => (
            <Card key={ws._id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-xs"
                      style={{ backgroundColor: ws.color || '#1d4ed8' }}
                    >
                      <Layers className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{ws.name}</h3>
                      <p className="text-xs text-slate-500">
                        {ws.projectCount || 0} projects · {ws.members?.length || 0} members
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(ws)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ws)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-600">
                  {ws.description || 'No description provided.'}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                <div className="flex -space-x-2">
                  {(ws.members || []).slice(0, 5).map((m) => (
                    <Avatar key={m._id} user={m} size="xs" />
                  ))}
                  {(ws.members || []).length > 5 && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-700 ring-2 ring-white">
                      +{ws.members.length - 5}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => selectWorkspace(ws._id)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  Focus workspace →
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Workspace' : 'Create Workspace'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Workspace Name *</label>
            <input
              type="text"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Brand Accent</label>
            <div className="flex gap-2.5">
              {WORKSPACE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, color: c })}
                  className={`h-8 w-8 rounded-full transition-transform cursor-pointer ${
                    form.color === c ? 'scale-110 ring-2 ring-offset-2 ring-blue-600' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <Users className="h-4 w-4" />
              Workspace Members
            </label>
            <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              {users.map((u) => (
                <label
                  key={u._id}
                  className="flex items-center gap-2.5 rounded-lg bg-white px-2.5 py-1.5 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.members.includes(u._id)}
                    onChange={() => toggleMember(u._id)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <Avatar user={u} size="xs" />
                  <span className="font-medium text-slate-800">{u.name}</span>
                  <span className="ml-auto text-[10px] text-slate-400">{u.role}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Create Workspace'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Workspace"
        message={`Delete "${deleteTarget?.name}"? All projects and tasks inside this workspace will be permanently deleted.`}
      />
    </div>
  );
}
