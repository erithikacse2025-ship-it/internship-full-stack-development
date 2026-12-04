import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import { PROJECT_PRIORITIES, PROJECT_STATUSES } from '../../utils/constants';
import { formatInputDate, getErrorMessage } from '../../utils/formatters';
import { useToast } from '../../context/ToastContext';
import { projectApi } from '../../api/projectApi';
import Avatar from '../common/Avatar';

export default function ProjectModal({
  isOpen,
  onClose,
  project = null,
  workspaces = [],
  users = [],
  defaultWorkspaceId = '',
  onSaved,
}) {
  const { toast } = useToast();
  const isEditing = Boolean(project);

  const [form, setForm] = useState({
    name: '',
    description: '',
    workspace: '',
    startDate: '',
    deadline: '',
    status: 'Active',
    priority: 'Medium',
    manager: '',
    members: [],
    tagsText: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (project) {
      setForm({
        name: project.name || '',
        description: project.description || '',
        workspace: project.workspace?._id || project.workspace || '',
        startDate: formatInputDate(project.startDate),
        deadline: formatInputDate(project.deadline),
        status: project.status || 'Active',
        priority: project.priority || 'Medium',
        manager: project.manager?._id || project.manager || '',
        members: (project.members || []).map((m) => m._id || m),
        tagsText: (project.tags || []).join(', '),
      });
    } else {
      const today = new Date();
      const twoWeeks = new Date(Date.now() + 14 * 86400000);
      setForm({
        name: '',
        description: '',
        workspace: defaultWorkspaceId || workspaces[0]?._id || '',
        startDate: formatInputDate(today),
        deadline: formatInputDate(twoWeeks),
        status: 'Active',
        priority: 'Medium',
        manager: users.find((u) => u.role === 'MANAGER')?._id || users[0]?._id || '',
        members: [],
        tagsText: '',
      });
    }
  }, [isOpen, project, defaultWorkspaceId, workspaces, users]);

  const toggleMember = (userId) => {
    setForm((prev) => {
      const exists = prev.members.includes(userId);
      return {
        ...prev,
        members: exists
          ? prev.members.filter((id) => id !== userId)
          : [...prev.members, userId],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        workspace: form.workspace,
        startDate: form.startDate,
        deadline: form.deadline,
        status: form.status,
        priority: form.priority,
        manager: form.manager || undefined,
        members: form.members,
        tags: form.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };

      const saved = isEditing
        ? await projectApi.update(project._id, payload)
        : await projectApi.create(payload);

      toast.success(isEditing ? 'Project updated successfully.' : 'Project created successfully.');
      onSaved?.(saved);
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save project'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Project' : 'Create New Project'}
      subtitle="Define timeline, status, and assign team members."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Project Name *
          </label>
          <input
            type="text"
            required
            minLength={2}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g., Customer Portal Redesign"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Description
          </label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe project objectives and deliverables..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Workspace *
            </label>
            <select
              required
              value={form.workspace}
              onChange={(e) => setForm({ ...form, workspace: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
              {workspaces.map((ws) => (
                <option key={ws._id} value={ws._id}>
                  {ws.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Project Manager
            </label>
            <select
              value={form.manager}
              onChange={(e) => setForm({ ...form, manager: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
              {users.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Start Date *</label>
            <input
              type="date"
              required
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Deadline *</label>
            <input
              type="date"
              required
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Priority</label>
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
              {PROJECT_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Tags (comma separated)
          </label>
          <input
            type="text"
            value={form.tagsText}
            onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
            placeholder="Release, Q4, Frontend"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            Team Members ({form.members.length} selected)
          </label>
          <div className="grid max-h-40 grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            {users.map((u) => {
              const checked = form.members.includes(u._id) || form.manager === u._id;
              return (
                <label
                  key={u._id}
                  className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'border-blue-300 bg-blue-50/70 text-slate-900'
                      : 'border-transparent bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={form.manager === u._id}
                    onChange={() => toggleMember(u._id)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <Avatar user={u} size="xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{u.name}</p>
                    <p className="truncate text-[10px] text-slate-500">{u.role}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEditing ? 'Save Changes' : 'Create Project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
