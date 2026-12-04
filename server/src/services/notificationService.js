const { Notification } = require('../models/Notification');
const { Task } = require('../models/Task');
const { emitToUser } = require('../sockets');
const AppError = require('../utils/AppError');

async function createNotification({
  recipient,
  sender = null,
  type,
  title,
  message,
  link = '',
  relatedProject = null,
  relatedTask = null,
}) {
  if (!recipient) return null;
  if (sender && recipient.toString() === sender.toString()) {
    return null;
  }

  const notification = await Notification.create({
    recipient,
    sender,
    type,
    title,
    message,
    link,
    relatedProject,
    relatedTask,
  });

  const populated = await Notification.findById(notification._id)
    .populate('sender', 'name avatar role')
    .lean();

  emitToUser(recipient.toString(), 'notification:new', populated);
  return populated;
}

async function getUserNotifications(userId, { unreadOnly = false, limit = 30 } = {}) {
  const filter = { recipient: userId };
  if (unreadOnly === 'true' || unreadOnly === true) {
    filter.isRead = false;
  }

  const parsedLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .limit(parsedLimit)
      .populate('sender', 'name avatar role')
      .lean(),
    Notification.countDocuments({ recipient: userId, isRead: false }),
  ]);

  return { notifications, unreadCount };
}

async function markAsRead(notificationId, userId) {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { isRead: true },
    { new: true }
  ).populate('sender', 'name avatar role');

  if (!notification) {
    throw new AppError('Notification not found.', 404);
  }
  return notification;
}

async function markAllAsRead(userId) {
  await Notification.updateMany(
    { recipient: userId, isRead: false },
    { isRead: true }
  );
  return { unreadCount: 0 };
}

async function checkUpcomingDeadlines() {
  const now = new Date();
  const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const dueSoonTasks = await Task.find({
    status: { $ne: 'Completed' },
    assignedTo: { $ne: null },
    reminderSent: false,
    dueDate: { $lte: next24Hours },
  }).populate('project', 'name');

  for (const task of dueSoonTasks) {
    const isOverdue = task.dueDate < now;
    await createNotification({
      recipient: task.assignedTo,
      type: 'DEADLINE_REMINDER',
      title: isOverdue ? 'Task Overdue' : 'Upcoming Task Deadline',
      message: isOverdue
        ? `"${task.title}" in ${task.project?.name || 'project'} is overdue.`
        : `"${task.title}" in ${task.project?.name || 'project'} is due within 24 hours.`,
      link: `/projects/${task.project?._id || task.project}`,
      relatedProject: task.project?._id || task.project,
      relatedTask: task._id,
    });
    task.reminderSent = true;
    await task.save();
  }

  return dueSoonTasks.length;
}

module.exports = {
  createNotification,
  getUserNotifications,
  markAsRead,
  markAllAsRead,
  checkUpcomingDeadlines,
};
