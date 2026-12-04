import { useEffect, useState } from 'react';
import { Calendar, MessageSquare, Send, Trash2, Edit3, X } from 'lucide-react';
import { taskApi } from '../../api/taskApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useSocket } from '../../context/SocketContext';
import Avatar from '../common/Avatar';
import Badge from '../common/Badge';
import Button from '../common/Button';
import LoadingSpinner from '../common/LoadingSpinner';
import {
  PRIORITY_BADGE_STYLES,
  STATUS_BADGE_STYLES,
  TASK_STATUSES,
} from '../../utils/constants';
import {
  formatDate,
  formatRelativeTime,
  getErrorMessage,
  isOverdue,
} from '../../utils/formatters';

export default function TaskDetailDrawer({
  taskId,
  onClose,
  onUpdated,
  onEditRequest,
  onDeleteRequest,
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { socket } = useSocket();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadTask = async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const data = await taskApi.getById(taskId);
      setTask(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load task details'));
      onClose();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  useEffect(() => {
    if (!socket || !taskId) return undefined;
    const handleCommentAdded = (payload) => {
      if (payload.taskId === taskId) {
        setTask((prev) => {
          if (!prev) return prev;
          const exists = prev.comments?.some((c) => c._id === payload.comment._id);
          if (exists) return prev;
          return { ...prev, comments: [...(prev.comments || []), payload.comment] };
        });
      }
    };
    socket.on('comment:added', handleCommentAdded);
    return () => socket.off('comment:added', handleCommentAdded);
  }, [socket, taskId]);

  if (!taskId) return null;

  const isManagerOrAdmin = user?.role === 'ADMIN' || user?.role === 'MANAGER';
  const isAssignee = task?.assignedTo?._id === user?._id;
  const canUpdateStatus = isManagerOrAdmin || isAssignee;

  const handleStatusChange = async (newStatus) => {
    setUpdatingStatus(true);
    try {
      const updated = await taskApi.updateStatus(task._id, { status: newStatus });
      setTask((prev) => ({ ...prev, ...updated }));
      onUpdated?.(updated);
      toast.success(`Status updated to ${newStatus}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to update status'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPosting(true);
    try {
      const comment = await taskApi.addComment(task._id, commentText.trim());
      setTask((prev) => ({
        ...prev,
        comments: prev.comments?.some((c) => c._id === comment._id)
          ? prev.comments
          : [...(prev.comments || []), comment],
      }));
      setCommentText('');
      onUpdated?.({ ...task, commentCount: (task.comments?.length || 0) + 1 });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to post comment'));
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-blue-600 truncate">
              {task?.project?.name || 'Task Details'}
            </p>
            <h2 className="truncate text-lg font-semibold text-slate-900">
              {task?.title || 'Loading task...'}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {isManagerOrAdmin && task && (
              <>
                <button
                  type="button"
                  onClick={() => onEditRequest?.(task)}
                  title="Edit task"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteRequest?.(task)}
                  title="Delete task"
                  className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {loading || !task ? (
          <div className="flex-1">
            <LoadingSpinner label="Loading task details..." />
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-y-auto">
            <div className="space-y-5 p-6">
              {/* Metadata grid */}
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Status
                  </p>
                  <div className="mt-1.5">
                    {canUpdateStatus ? (
                      <select
                        disabled={updatingStatus}
                        value={task.status}
                        onChange={(e) => handleStatusChange(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Badge className={STATUS_BADGE_STYLES[task.status]}>{task.status}</Badge>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Priority
                  </p>
                  <div className="mt-1.5">
                    <Badge className={PRIORITY_BADGE_STYLES[task.priority]}>
                      {task.priority} Priority
                    </Badge>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Assignee
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    {task.assignedTo ? (
                      <>
                        <Avatar user={task.assignedTo} size="xs" />
                        <span className="truncate text-xs font-medium text-slate-800">
                          {task.assignedTo.name}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-slate-500">Unassigned</span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Due Date
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    <span
                      className={
                        isOverdue(task.dueDate, task.status)
                          ? 'font-semibold text-rose-600'
                          : 'text-slate-700'
                      }
                    >
                      {formatDate(task.dueDate)}
                      {isOverdue(task.dueDate, task.status) ? ' (Overdue)' : ''}
                    </span>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Description
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {task.description || 'No description provided for this task.'}
                </p>
              </div>

              {/* Comments */}
              <div className="border-t border-slate-200 pt-5">
                <div className="mb-3 flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-slate-500" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Discussion ({task.comments?.length || 0})
                  </h3>
                </div>

                <div className="space-y-3">
                  {!task.comments?.length ? (
                    <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                      No comments yet. Start the conversation below.
                    </p>
                  ) : (
                    task.comments.map((c) => (
                      <div
                        key={c._id}
                        className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3"
                      >
                        <Avatar user={c.author} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {c.author?.name}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {formatRelativeTime(c.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                            {c.content}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Sticky Comment Form */}
            <form
              onSubmit={handlePostComment}
              className="mt-auto border-t border-slate-200 bg-slate-50 px-6 py-4"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
                />
                <Button type="submit" loading={posting} disabled={!commentText.trim()}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
