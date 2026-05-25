const express = require('express');
const router = express.Router();
const { getCities, createCity, updateCity, deleteCity } = require('../controllers/cityController');
const { protect, adminOnly } = require('../middleware/auth');
const { validateCity } = require('../validators/cityValidator');

router.route('/')
  .get(getCities)
  .post(protect, adminOnly, validateCity, createCity);

router.route('/:id')
  .put(protect, adminOnly, validateCity, updateCity)
  .delete(protect, adminOnly, deleteCity);

module.exports = router;
