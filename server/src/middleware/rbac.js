const AppError = require('../utils/AppError');

const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new AppError(
        `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
        403
      )
    );
  }
  return next();
};

const toIdString = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return value._id.toString();
  return value.toString();
};

const canAccessProject = (user, project) => {
  if (!user || !project) return false;
  if (user.role === 'ADMIN') return true;
  const uid = toIdString(user._id);
  if (toIdString(project.manager) === uid) return true;
  if (toIdString(project.createdBy) === uid) return true;
  return Array.isArray(project.members) && project.members.some((m) => toIdString(m) === uid);
};

const canManageProject = (user, project) => {
  if (!user || !project) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'MANAGER') return false;
  return canAccessProject(user, project);
};

const canAccessWorkspace = (user, workspace) => {
  if (!user || !workspace) return false;
  if (user.role === 'ADMIN') return true;
  const uid = toIdString(user._id);
  if (toIdString(workspace.owner) === uid) return true;
  return Array.isArray(workspace.members) && workspace.members.some((m) => toIdString(m) === uid);
};

module.exports = {
  authorizeRoles,
  canAccessProject,
  canManageProject,
  canAccessWorkspace,
  toIdString,
};
