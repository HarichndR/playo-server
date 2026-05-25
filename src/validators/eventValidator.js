const validateEvent = (req, res, next) => {
  const { title, sport, date, startTime, endTime } = req.body;
  if (!title || !sport || !date || !startTime || !endTime) {
    return res.status(400).json({ success: false, message: 'Title, sport, date, and time are required' });
  }
  next();
};

module.exports = {
  validateEvent
};
