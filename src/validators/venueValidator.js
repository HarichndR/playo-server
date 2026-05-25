const validateVenue = (req, res, next) => {
  const { name, location, sports, courts } = req.body;
  
  if (!name) return res.status(400).json({ success: false, message: 'Venue name is required' });
  if (!location || !location.address || !location.city) {
    return res.status(400).json({ success: false, message: 'Full location details are required' });
  }
  if (!sports || sports.length === 0) {
    return res.status(400).json({ success: false, message: 'At least one sport must be selected' });
  }
  if (!courts || courts.length === 0) {
    return res.status(400).json({ success: false, message: 'At least one court must be added' });
  }
  
  next();
};

module.exports = {
  validateVenue
};
