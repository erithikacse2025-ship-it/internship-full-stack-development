import { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { analyticsApi } from '../api/analyticsApi';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from '../context/ToastContext';
import Card from '../components/common/Card';
import Avatar from '../components/common/Avatar';
import Badge from '../components/common/Badge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { ROLE_BADGE_STYLES } from '../utils/constants';
import { getErrorMessage } from '../utils/formatters';

export default function AnalyticsPage() {
  const { activeWorkspaceId, activeWorkspace } = useWorkspace();
  const { toast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.getOverview(
        activeWorkspaceId ? { workspace: activeWorkspaceId } : {}
      );
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load analytics'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading || !data) {
    return <LoadingSpinner label="Computing analytics..." />;
  }

  const {
    summary,
    statusDistribution,
    priorityDistribution,
    projectProgress,
    teamProductivity,
    monthlyActivity,
  } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Analytics & Insights</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          {activeWorkspace
            ? `Performance and throughput metrics for ${activeWorkspace.name}`
            : 'Organization-wide delivery velocity, completion rates, and workload metrics'}
        </p>
      </div>

      {/* Top KPI strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Completion Rate
          </p>
          <p className="mt-1.5 text-3xl font-bold text-blue-600">{summary.completionRate}%</p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.completedTasks} of {summary.totalTasks} tasks completed
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Active Projects
          </p>
          <p className="mt-1.5 text-3xl font-bold text-slate-900">{summary.activeProjects}</p>
          <p className="mt-1 text-xs text-slate-500">{summary.totalProjects} total projects</p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            In Progress
          </p>
          <p className="mt-1.5 text-3xl font-bold text-indigo-600">{summary.inProgressTasks}</p>
          <p className="mt-1 text-xs text-slate-500">{summary.todoTasks} waiting in To Do</p>
        </Card>
        <Card>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Overdue Items
          </p>
          <p className="mt-1.5 text-3xl font-bold text-rose-600">{summary.overdueTasks}</p>
          <p className="mt-1 text-xs text-slate-500">Needs immediate follow-up</p>
        </Card>
      </div>

      {/* Monthly Activity + Status Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900">Monthly Activity Trend</h2>
          <p className="mb-4 text-xs text-slate-500">
            Tasks created vs. tasks completed over the past 6 months
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyActivity} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="tasksCreated"
                  name="Tasks Created"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorCreated)"
                />
                <Area
                  type="monotone"
                  dataKey="tasksCompleted"
                  name="Tasks Completed"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorCompleted)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Task Status Distribution</h2>
          <p className="mb-4 text-xs text-slate-500">Current stage allocation</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={54}
                  outerRadius={82}
                  paddingAngle={4}
                >
                  {statusDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
            {statusDistribution.map((item) => (
              <div key={item.name} className="text-center">
                <span className="text-xs text-slate-500">{item.name}</span>
                <p className="text-sm font-bold text-slate-900">{item.value}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Project Completion + Priority Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold text-slate-900">Project Completion Percentage</h2>
          <p className="mb-4 text-xs text-slate-500">Task completion ratio per project</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={projectProgress.map((p) => ({
                  name: p.name.length > 18 ? `${p.name.slice(0, 18)}...` : p.name,
                  progress: p.progress,
                }))}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip
                  formatter={(v) => [`${v}%`, 'Completion']}
                  contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="progress" fill="#1d4ed8" radius={[0, 6, 6, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-slate-900">Task Priority Breakdown</h2>
          <p className="mb-4 text-xs text-slate-500">Urgency profile across tasks</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityDistribution} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="value" name="Tasks" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {priorityDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Team Productivity Table */}
      <Card padding={false} className="overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Team Productivity Overview</h2>
          <p className="text-xs text-slate-500">
            Individual task throughput and completion efficiency
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Member</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Assigned</th>
                <th className="px-6 py-3">Completed</th>
                <th className="px-6 py-3">In Progress</th>
                <th className="px-6 py-3">Overdue</th>
                <th className="px-6 py-3">Efficiency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teamProductivity.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-sm text-slate-400">
                    No assigned task data available yet.
                  </td>
                </tr>
              ) : (
                teamProductivity.map((row) => (
                  <tr key={row.user._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar user={row.user} size="sm" />
                        <div>
                          <p className="font-semibold text-slate-900">{row.user.name}</p>
                          <p className="text-xs text-slate-500">{row.user.title}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge className={ROLE_BADGE_STYLES[row.user.role]}>{row.user.role}</Badge>
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-800">{row.assigned}</td>
                    <td className="px-6 py-3.5 font-semibold text-emerald-600">{row.completed}</td>
                    <td className="px-6 py-3.5 text-blue-600">{row.inProgress}</td>
                    <td className="px-6 py-3.5 font-medium text-rose-600">{row.overdue}</td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${row.completionRate}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-slate-800">
                          {row.completionRate}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
