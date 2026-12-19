const jwt = require('jsonwebtoken');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { JWT_SECRET } = require('../middleware/auth');

let ioInstance = null;

function initSocket(io) {
  ioInstance = io;

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace('Bearer ', '').trim();
      if (!token) {
        return next(new Error('Socket authentication required'));
      }
      const decoded = jwt.verify(token, JWT_SECRET);
      socket.userId = String(decoded.id);
      socket.userRole = decoded.role;
      return next();
    } catch {
      return next(new Error('Invalid socket token'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }
  });
}

async function createAndEmitNotifications(items) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const created = await Notification.insertMany(items);
  if (ioInstance) {
    for (const notif of created) {
      ioInstance.to(`user:${String(notif.recipientId)}`).emit('notification:new', notif);
    }
  }
  return created;
}

async function notifyAdmins({ title, message, notificationType = 'Verification', relatedEntityId = null }) {
  const admins = await User.find({ role: 'admin', accountStatus: 'active' }).select('_id');
  if (admins.length === 0) return [];
  return createAndEmitNotifications(
    admins.map((a) => ({
      recipientId: a._id,
      title,
      message,
      notificationType,
      relatedEntityId: relatedEntityId || null,
    }))
  );
}

module.exports = {
  initSocket,
  createAndEmitNotifications,
  notifyAdmins,
};
