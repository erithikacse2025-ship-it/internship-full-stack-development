import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import EmptyState from '../components/common/EmptyState';
import Badge from '../components/common/Badge';
import { formatRelativeTime } from '../utils/formatters';

export default function NotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useSocket();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');

  const visible =
    filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Notifications</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Real-time alerts for task assignments, comments, project updates, and deadlines.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                filter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                filter === 'unread' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <Button variant="secondary" size="sm" onClick={markAllAsRead}>
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </Button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="Real-time alerts will appear here when tasks are assigned or deadlines approach."
        />
      ) : (
        <Card padding={false} className="divide-y divide-slate-100 overflow-hidden">
          {visible.map((n) => (
            <div
              key={n._id}
              onClick={async () => {
                if (!n.isRead) await markAsRead(n._id);
                if (n.link) navigate(n.link);
              }}
              className={`flex items-start justify-between gap-4 p-5 transition-colors hover:bg-slate-50 cursor-pointer ${
                !n.isRead ? 'bg-blue-50/40' : 'bg-white'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                    n.isRead ? 'bg-slate-200' : 'bg-blue-600'
                  }`}
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                    <Badge variant={n.type === 'DEADLINE_REMINDER' ? 'rose' : 'blue'}>
                      {n.type.replace('_', ' ')}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-1.5 text-xs text-slate-400">
                    {formatRelativeTime(n.createdAt)}
                  </p>
                </div>
              </div>

              {!n.isRead && (
                <button
                  type="button"
                  title="Mark as read"
                  onClick={(e) => {
                    e.stopPropagation();
                    markAsRead(n._id);
                  }}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
