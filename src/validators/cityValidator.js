const validateCity = (req, res, next) => {
  const { name } = req.body;
  if (!name || name.trim() === '') {
    return res.status(400).json({ 
      success: false, 
      message: 'City name is mandatory' 
    });
  }
  next();
};

module.exports = {
  validateCity
};
