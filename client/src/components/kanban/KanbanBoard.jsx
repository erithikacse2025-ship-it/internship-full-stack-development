import { useState } from 'react';
import { Calendar, MessageSquare, Plus, ArrowRight, GripVertical } from 'lucide-react';
import { TASK_STATUSES, PRIORITY_BADGE_STYLES } from '../../utils/constants';
import { formatDate, isOverdue } from '../../utils/formatters';
import Avatar from '../common/Avatar';
import Badge from '../common/Badge';

const COLUMN_STYLES = {
  'To Do': {
    dot: 'bg-slate-400',
    headerBg: 'bg-slate-100/80',
    border: 'border-slate-200',
  },
  'In Progress': {
    dot: 'bg-blue-600',
    headerBg: 'bg-blue-50/80',
    border: 'border-blue-200',
  },
  Completed: {
    dot: 'bg-emerald-500',
    headerBg: 'bg-emerald-50/80',
    border: 'border-emerald-200',
  },
};

export default function KanbanBoard({
  tasks = [],
  onMoveTask,
  onSelectTask,
  onQuickAdd,
  canCreateTask = false,
  currentUser,
}) {
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const canDragTask = (task) => {
    if (!currentUser) return false;
    if (currentUser.role === 'ADMIN' || currentUser.role === 'MANAGER') return true;
    return task.assignedTo?._id === currentUser._id;
  };

  const handleDragStart = (e, task) => {
    if (!canDragTask(task)) {
      e.preventDefault();
      return;
    }
    setDraggedTaskId(task._id);
    e.dataTransfer.setData('text/plain', task._id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e, status) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCol !== status) setDragOverCol(status);
  };

  const handleDrop = (e, targetStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDragOverCol(null);
    setDraggedTaskId(null);
    if (!taskId) return;

    const task = tasks.find((t) => t._id === taskId);
    if (!task || task.status === targetStatus) return;
    onMoveTask?.(task, targetStatus);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {TASK_STATUSES.map((columnStatus) => {
        const colTasks = tasks.filter((t) => t.status === columnStatus);
        const colStyle = COLUMN_STYLES[columnStatus];
        const isHighlighted = dragOverCol === columnStatus;

        return (
          <div
            key={columnStatus}
            onDragOver={(e) => handleDragOver(e, columnStatus)}
            onDragLeave={() => setDragOverCol(null)}
            onDrop={(e) => handleDrop(e, columnStatus)}
            className={`flex min-h-[460px] flex-col rounded-2xl border transition-all duration-150 ${
              isHighlighted
                ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/20'
                : 'border-slate-200/90 bg-slate-100/60'
            }`}
          >
            {/* Column Header */}
            <div
              className={`flex items-center justify-between rounded-t-2xl border-b px-4 py-3 ${colStyle.headerBg} ${colStyle.border}`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${colStyle.dot}`} />
                <h3 className="text-sm font-semibold text-slate-900">{columnStatus}</h3>
                <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-2xs">
                  {colTasks.length}
                </span>
              </div>
              {canCreateTask && onQuickAdd && (
                <button
                  type="button"
                  onClick={() => onQuickAdd(columnStatus)}
                  title={`Add task to ${columnStatus}`}
                  className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-blue-600 transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Cards */}
            <div className="flex-1 space-y-3 p-3">
              {colTasks.length === 0 ? (
                <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-400">
                  Drop tasks here
                </div>
              ) : (
                colTasks.map((task) => {
                  const draggable = canDragTask(task);
                  const overdue = isOverdue(task.dueDate, task.status);
                  const nextStatus =
                    columnStatus === 'To Do'
                      ? 'In Progress'
                      : columnStatus === 'In Progress'
                      ? 'Completed'
                      : null;

                  return (
                    <div
                      key={task._id}
                      draggable={draggable}
                      onDragStart={(e) => handleDragStart(e, task)}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDragOverCol(null);
                      }}
                      onClick={() => onSelectTask?.(task)}
                      className={`group rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all hover:border-blue-300 hover:shadow-md cursor-pointer ${
                        draggedTaskId === task._id ? 'opacity-45 scale-[0.98]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Badge className={PRIORITY_BADGE_STYLES[task.priority]}>
                          {task.priority}
                        </Badge>
                        {draggable && (
                          <GripVertical className="h-4 w-4 text-slate-300 group-hover:text-slate-400 shrink-0" />
                        )}
                      </div>

                      <h4 className="mt-2.5 text-sm font-semibold text-slate-900 leading-snug">
                        {task.title}
                      </h4>
                      {task.project?.name && (
                        <p className="mt-1 text-xs font-medium text-blue-600 truncate">
                          {task.project.name}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              overdue ? 'font-semibold text-rose-600' : ''
                            }`}
                          >
                            <Calendar className="h-3.5 w-3.5" />
                            {formatDate(task.dueDate)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="h-3.5 w-3.5" />
                            {task.commentCount || 0}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {draggable && nextStatus && (
                            <button
                              type="button"
                              title={`Move to ${nextStatus}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onMoveTask?.(task, nextStatus);
                              }}
                              className="hidden group-hover:inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
                            >
                              {nextStatus === 'In Progress' ? 'Start' : 'Done'}
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                          {task.assignedTo ? (
                            <Avatar user={task.assignedTo} size="xs" />
                          ) : (
                            <span className="text-[10px] text-slate-400">Unassigned</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
