const { checkUpcomingDeadlines } = require('../services/notificationService');

let reminderInterval = null;

function startDeadlineReminderJob(intervalMs = 5 * 60 * 1000) {
  if (reminderInterval) return reminderInterval;

  // Run once shortly after startup, then periodically
  const initialTimer = setTimeout(() => {
    checkUpcomingDeadlines().catch((err) =>
      console.error('[DeadlineJob] Initial check failed:', err.message)
    );
  }, 4000);
  if (initialTimer.unref) initialTimer.unref();

  reminderInterval = setInterval(() => {
    checkUpcomingDeadlines().catch((err) =>
      console.error('[DeadlineJob] Periodic check failed:', err.message)
    );
  }, intervalMs);

  if (reminderInterval.unref) {
    reminderInterval.unref();
  }

  return reminderInterval;
}

function stopDeadlineReminderJob() {
  if (reminderInterval) {
    clearInterval(reminderInterval);
    reminderInterval = null;
  }
}

module.exports = {
  startDeadlineReminderJob,
  stopDeadlineReminderJob,
};
