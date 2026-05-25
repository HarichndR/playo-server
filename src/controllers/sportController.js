const Sport = require('../models/Sport');

// GET /api/sports — public, get all active sports
const getSports = async (req, res) => {
  try {
    const { all } = req.query;
    const filter = all === 'true' ? {} : { isActive: true };
    const sports = await Sport.find(filter).sort({ order: 1, name: 1 });
    res.json({ success: true, sports });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/sports/:id — single sport by id field (e.g. 'pickleball')
const getSport = async (req, res) => {
  try {
    const sport = await Sport.findOne({ id: req.params.id });
    if (!sport) return res.status(404).json({ success: false, message: 'Sport not found' });
    res.json({ success: true, sport });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/sports — admin only
const createSport = async (req, res) => {
  try {
    const sport = await Sport.create(req.body);
    res.status(201).json({ success: true, sport });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// PUT /api/sports/:id — admin only
const updateSport = async (req, res) => {
  try {
    const sport = await Sport.findOneAndUpdate(
      { id: req.params.id },
      req.body,
      { new: true, runValidators: true }
    );
    if (!sport) return res.status(404).json({ success: false, message: 'Sport not found' });
    res.json({ success: true, sport });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};

// DELETE /api/sports/:id — admin only (soft delete = isActive:false)
const deleteSport = async (req, res) => {
  try {
    const sport = await Sport.findOneAndUpdate(
      { id: req.params.id },
      { isActive: false },
      { new: true }
    );
    if (!sport) return res.status(404).json({ success: false, message: 'Sport not found' });
    res.json({ success: true, message: 'Sport deactivated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getSports, getSport, createSport, updateSport, deleteSport };
