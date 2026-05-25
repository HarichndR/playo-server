const express = require('express');
const router = express.Router();
const { getSports, getSport, createSport, updateSport, deleteSport } = require('../controllers/sportController');
const { protect, adminOnly } = require('../middleware/auth');

router.route('/')
  .get(getSports)
  .post(protect, adminOnly, createSport);

router.route('/:id')
  .get(getSport)
  .put(protect, adminOnly, updateSport)
  .delete(protect, adminOnly, deleteSport);

module.exports = router;
