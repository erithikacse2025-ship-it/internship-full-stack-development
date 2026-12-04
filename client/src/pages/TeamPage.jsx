import { useCallback, useEffect, useState } from 'react';
import {
  UserPlus,
  Search,
  Mail,
  Briefcase,
  CheckCircle2,
  FolderKanban,
  Shield,
} from 'lucide-react';
import { userApi } from '../api/userApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import Modal from '../components/common/Modal';
import LoadingSpinner from '../components/common/LoadingSpinner';
import {
  PRIORITY_BADGE_STYLES,
  ROLE_BADGE_STYLES,
  STATUS_BADGE_STYLES,
  USER_ROLES,
} from '../utils/constants';
import { formatDate, getErrorMessage } from '../utils/formatters';

export default function TeamPage() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'MEMBER',
    title: '',
    department: 'Engineering',
  });
  const [inviting, setInviting] = useState(false);

  const [selectedProfile, setSelectedProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const isAdmin = currentUser?.role === 'ADMIN';

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await userApi.list({
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
        ...(isAdmin ? { includeInactive: 'true' } : {}),
      });
      setMembers(list);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load team members'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, roleFilter, isAdmin]);

  useEffect(() => {
    const timer = setTimeout(loadMembers, 200);
    return () => clearTimeout(timer);
  }, [loadMembers]);

  const handleInvite = async (e) => {
    e.preventDefault();
    setInviting(true);
    try {
      await userApi.create(inviteForm);
      toast.success(`Invited ${inviteForm.name} to TeamFlow.`);
      setInviteOpen(false);
      setInviteForm({
        name: '',
        email: '',
        password: '',
        role: 'MEMBER',
        title: '',
        department: 'Engineering',
      });
      loadMembers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to invite team member'));
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId, nextRole) => {
    try {
      await userApi.update(memberId, { role: nextRole });
      toast.success('Member role updated.');
      loadMembers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update role'));
    }
  };

  const handleToggleActive = async (member) => {
    try {
      await userApi.update(member._id, { isActive: !member.isActive });
      toast.success(
        member.isActive ? `${member.name} deactivated.` : `${member.name} reactivated.`
      );
      loadMembers();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update status'));
    }
  };

  const openMemberDetail = async (memberId) => {
    setProfileLoading(true);
    setSelectedProfile({ loading: true });
    try {
      const detail = await userApi.getById(memberId);
      setSelectedProfile(detail);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load member details'));
      setSelectedProfile(null);
    } finally {
      setProfileLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Team Directory</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            View team profiles, role permissions, and individual task workloads.
          </p>
        </div>
        {isAdmin && (
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Invite Member
          </Button>
        )}
      </div>

      <Card className="p-4!">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, role, or department..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Roles</option>
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingSpinner label="Loading team members..." />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {members.map((m) => (
            <Card
              key={m._id}
              className={`flex flex-col justify-between transition-all hover:border-blue-300 hover:shadow-md ${
                !m.isActive ? 'opacity-65' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div
                    onClick={() => openMemberDetail(m._id)}
                    className="flex items-center gap-3 cursor-pointer"
                  >
                    <Avatar user={m} size="md" />
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-slate-900 hover:text-blue-600">
                        {m.name}
                      </h3>
                      <p className="truncate text-xs text-slate-500">
                        {m.title || 'Team Member'} · {m.department}
                      </p>
                    </div>
                  </div>
                  <Badge className={ROLE_BADGE_STYLES[m.role]}>{m.role}</Badge>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2 truncate">
                    <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    {m.email}
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-center">
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      {m.stats?.projectCount || 0}
                    </p>
                    <p className="text-[11px] text-slate-500">Projects</p>
                  </div>
                  <div>
                    <p className="text-base font-bold text-blue-600">
                      {m.stats?.pendingTasks || 0}
                    </p>
                    <p className="text-[11px] text-slate-500">Open Tasks</p>
                  </div>
                  <div>
                    <p className="text-base font-bold text-emerald-600">
                      {m.stats?.completedTasks || 0}
                    </p>
                    <p className="text-[11px] text-slate-500">Completed</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openMemberDetail(m._id)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  View assignments →
                </button>

                {isAdmin && m._id !== currentUser._id && (
                  <div className="flex items-center gap-2">
                    <select
                      value={m.role}
                      onChange={(e) => handleRoleChange(m._id, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none cursor-pointer"
                    >
                      {USER_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(m)}
                      className={`rounded-lg px-2 py-1 text-xs font-medium cursor-pointer ${
                        m.isActive
                          ? 'text-rose-600 hover:bg-rose-50'
                          : 'text-emerald-600 hover:bg-emerald-50'
                      }`}
                    >
                      {m.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Invite Member Modal (Admin) */}
      <Modal
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Team Member"
        subtitle="Create a new user account and assign their workspace role."
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Full Name *</label>
            <input
              type="text"
              required
              minLength={2}
              value={inviteForm.name}
              onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Email *</label>
            <input
              type="email"
              required
              value={inviteForm.email}
              onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Role *</label>
              <select
                value={inviteForm.role}
                onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              >
                {USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Temporary Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={inviteForm.password}
                onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })}
                placeholder="Min 6 chars"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Job Title</label>
              <input
                type="text"
                value={inviteForm.title}
                onChange={(e) => setInviteForm({ ...inviteForm, title: e.target.value })}
                placeholder="Software Engineer"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Department</label>
              <input
                type="text"
                value={inviteForm.department}
                onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={inviting}>
              Send Invite
            </Button>
          </div>
        </form>
      </Modal>

      {/* Member Assignments Modal */}
      <Modal
        isOpen={Boolean(selectedProfile)}
        onClose={() => setSelectedProfile(null)}
        title="Member Profile & Workload"
        maxWidth="max-w-2xl"
      >
        {profileLoading || selectedProfile?.loading ? (
          <LoadingSpinner label="Loading member workload..." />
        ) : (
          selectedProfile && (
            <div className="space-y-5">
              <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
                <Avatar user={selectedProfile.user} size="lg" />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-900">
                      {selectedProfile.user?.name}
                    </h3>
                    <Badge className={ROLE_BADGE_STYLES[selectedProfile.user?.role]}>
                      <Shield className="h-3 w-3" />
                      {selectedProfile.user?.role}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-500 flex items-center gap-2 mt-0.5">
                    <Briefcase className="h-3.5 w-3.5" />
                    {selectedProfile.user?.title} · {selectedProfile.user?.department}
                  </p>
                  {selectedProfile.user?.bio && (
                    <p className="mt-2 text-xs text-slate-600">{selectedProfile.user.bio}</p>
                  )}
                </div>
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <FolderKanban className="h-3.5 w-3.5" />
                  Projects ({selectedProfile.projects?.length || 0})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {selectedProfile.projects?.length === 0 ? (
                    <span className="text-xs text-slate-400">No projects assigned.</span>
                  ) : (
                    selectedProfile.projects.map((p) => (
                      <Badge key={p._id} variant="blue">
                        {p.name} ({p.status})
                      </Badge>
                    ))
                  )}
                </div>
              </div>

              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Assigned Tasks ({selectedProfile.tasks?.length || 0})
                </h4>
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {selectedProfile.tasks?.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">
                      No tasks currently assigned.
                    </p>
                  ) : (
                    selectedProfile.tasks.map((t) => (
                      <div
                        key={t._id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                          <p className="text-xs text-slate-500">
                            {t.project?.name} · Due {formatDate(t.dueDate)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge className={PRIORITY_BADGE_STYLES[t.priority]}>{t.priority}</Badge>
                          <Badge className={STATUS_BADGE_STYLES[t.status]}>{t.status}</Badge>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
