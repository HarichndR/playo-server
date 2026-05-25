const cityService = require('../services/cityService');

// @GET /api/cities — Public list of cities
exports.getCities = async (req, res, next) => {
  try {
    const cities = await cityService.findAllCities();
    res.json({ success: true, cities });
  } catch (err) {
    next(err);
  }
};

// @POST /api/cities — Admin add city
exports.createCity = async (req, res, next) => {
  try {
    const city = await cityService.createCity(req.body);
    res.status(201).json({ success: true, city });
  } catch (err) {
    next(err);
  }
};

// @PUT /api/cities/:id — Admin update city
exports.updateCity = async (req, res, next) => {
  try {
    const city = await cityService.updateCity(req.params.id, req.body);
    if (!city) return res.status(404).json({ success: false, message: 'City not found' });
    res.json({ success: true, city });
  } catch (err) {
    next(err);
  }
};

// @DELETE /api/cities/:id — Admin delete city
exports.deleteCity = async (req, res, next) => {
  try {
    const city = await cityService.deleteCity(req.params.id);
    if (!city) return res.status(404).json({ success: false, message: 'City not found' });
    res.json({ success: true, message: 'City deleted successfully' });
  } catch (err) {
    next(err);
  }
};
