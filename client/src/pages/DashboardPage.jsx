import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  CheckSquare,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { analyticsApi } from '../api/analyticsApi';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/dashboard/StatCard';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { STATUS_BADGE_STYLES, PRIORITY_BADGE_STYLES } from '../utils/constants';
import { formatDate, formatRelativeTime, getErrorMessage, isOverdue } from '../utils/formatters';

export default function DashboardPage() {
  const { user } = useAuth();
  const { activeWorkspaceId, activeWorkspace } = useWorkspace();
  const { toast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.getDashboard(
        activeWorkspaceId ? { workspace: activeWorkspaceId } : {}
      );
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load dashboard metrics'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading || !data) {
    return <LoadingSpinner label="Loading dashboard metrics..." />;
  }

  const { summary, statusDistribution, projectProgress, upcomingDeadlines, recentActivities } = data;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {activeWorkspace
              ? `Showing live metrics for ${activeWorkspace.name}`
              : 'Live operational overview across all accessible workspaces'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/kanban"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Open Kanban
          </Link>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            View Projects
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Total Projects"
          value={summary.totalProjects}
          subtitle={`${summary.activeProjects} active right now`}
          icon={FolderKanban}
          tone="navy"
        />
        <StatCard
          title="Total Tasks"
          value={summary.totalTasks}
          subtitle={`${summary.completionRate}% overall completion`}
          icon={CheckSquare}
          tone="blue"
        />
        <StatCard
          title="Completed Tasks"
          value={summary.completedTasks}
          subtitle="Verified done"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Pending Tasks"
          value={summary.pendingTasks}
          subtitle={`${summary.inProgressTasks} in progress · ${summary.todoTasks} to do`}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Overdue Tasks"
          value={summary.overdueTasks}
          subtitle={summary.overdueTasks > 0 ? 'Requires attention' : 'All on track'}
          icon={AlertTriangle}
          tone="rose"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Project Progress Bar Chart */}
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Project Progress</h2>
              <p className="text-xs text-slate-500">Completion percentage across active projects</p>
            </div>
            <Link to="/analytics" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              Full Analytics
            </Link>
          </div>

          {projectProgress.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">
              No projects available in this scope yet.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={projectProgress.map((p) => ({
                    name: p.name.length > 20 ? `${p.name.slice(0, 20)}...` : p.name,
                    progress: p.progress,
                  }))}
                  margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                  <Tooltip
                    formatter={(value) => [`${value}%`, 'Completion']}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="progress" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Task Status Distribution */}
        <Card>
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Task Status Breakdown</h2>
            <p className="text-xs text-slate-500">Current workflow distribution</p>
          </div>

          {summary.totalTasks === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">No tasks created yet.</p>
          ) : (
            <>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {statusDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
                {statusDistribution.map((item) => (
                  <div key={item.name} className="text-center">
                    <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">{item.value}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Bottom Row: Upcoming Deadlines, Project Overview, Recent Activity */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Project Overview List */}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Project Overview</h2>
            <Link to="/projects" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              See all
            </Link>
          </div>
          <div className="space-y-3.5">
            {projectProgress.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No projects found.</p>
            ) : (
              projectProgress.map((proj) => (
                <Link
                  key={proj._id}
                  to={`/projects/${proj._id}`}
                  className="block rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 hover:border-blue-200 hover:bg-blue-50/30 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900">{proj.name}</p>
                    <Badge className={STATUS_BADGE_STYLES[proj.status]}>{proj.status}</Badge>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {proj.completedTasks}/{proj.totalTasks} tasks done
                    </span>
                    <span className="font-semibold text-slate-800">{proj.progress}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{ width: `${proj.progress}%` }}
                    />
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>

        {/* Upcoming Deadlines */}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">Upcoming Deadlines</h2>
            </div>
            <Link to="/tasks" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              All tasks
            </Link>
          </div>
          <div className="space-y-2.5">
            {upcomingDeadlines.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No urgent deadlines in the next 7 days.
              </p>
            ) : (
              upcomingDeadlines.map((t) => {
                const overdue = isOverdue(t.dueDate, t.status);
                return (
                  <Link
                    key={t._id}
                    to={`/projects/${t.project?._id || ''}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {t.project?.name} ·{' '}
                        <span className={overdue ? 'font-semibold text-rose-600' : ''}>
                          {overdue ? 'Overdue: ' : 'Due '}
                          {formatDate(t.dueDate)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge className={PRIORITY_BADGE_STYLES[t.priority]}>{t.priority}</Badge>
                      {t.assignedTo && <Avatar user={t.assignedTo} size="xs" />}
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </Card>

        {/* Recent Activities */}
        <Card>
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Recent Activity</h2>
          </div>
          <div className="space-y-3.5">
            {recentActivities.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No recent activity yet.</p>
            ) : (
              recentActivities.map((act) => (
                <div key={act._id} className="flex items-start gap-3">
                  <Avatar user={act.actor} size="xs" className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-700 leading-relaxed">
                      <span className="font-semibold text-slate-900">{act.actor?.name}</span>{' '}
                      {act.description}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatRelativeTime(act.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
