const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models/User');

let ioInstance = null;

function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl.split(',').map((s) => s.trim()),
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication error: token missing'));
      }

      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.id).select('_id name role isActive');
      if (!user || !user.isActive) {
        return next(new Error('Authentication error: user invalid'));
      }

      socket.user = {
        id: user._id.toString(),
        name: user.name,
        role: user.role,
      };
      return next();
    } catch (_err) {
      return next(new Error('Authentication error: invalid token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);

    socket.on('project:join', (projectId) => {
      if (typeof projectId === 'string' && projectId.trim()) {
        socket.join(`project:${projectId.trim()}`);
      }
    });

    socket.on('project:leave', (projectId) => {
      if (typeof projectId === 'string' && projectId.trim()) {
        socket.leave(`project:${projectId.trim()}`);
      }
    });
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
}

function emitToProject(projectId, event, payload) {
  if (!ioInstance || !projectId) return;
  ioInstance.to(`project:${projectId.toString()}`).emit(event, payload);
}

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToProject,
};
