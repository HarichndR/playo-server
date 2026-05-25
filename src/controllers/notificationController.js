const notificationService = require('../services/notificationService');

// @GET /api/notifications/unread-count
exports.getUnreadCount = async (req, res, next) => {
  try {
    const count = await notificationService.countUnread(req.user._id);
    res.json({ success: true, count });
  } catch (err) {
    next(err);
  }
};

// @GET /api/notifications — Get user notifications
exports.getNotifications = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const notifications = await notificationService.findAllNotifications(req.user._id, skip, parseInt(limit));
    const total = await notificationService.countNotifications(req.user._id);

    res.json({ success: true, notifications, total });
  } catch (err) {
    next(err);
  }
};

// @PUT /api/notifications/:id/read — Mark notification as read
exports.markRead = async (req, res, next) => {
  try {
    const notification = await notificationService.markAsRead(req.params.id, req.user._id);
    if (!notification) return res.status(404).json({ success: false, message: 'Notification not found' });
    res.json({ success: true, notification });
  } catch (err) {
    next(err);
  }
};

// @PUT /api/notifications/read-all — Mark all as read
exports.markAllRead = async (req, res, next) => {
  try {
    await notificationService.markAllAsRead(req.user._id);
    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
};
