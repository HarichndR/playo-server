const City = require('../models/City');

exports.findAllCities = async () => {
  return await City.find().sort({ name: 1 });
};

exports.createCity = async (cityData) => {
  return await City.create(cityData);
};

exports.updateCity = async (id, cityData) => {
  const city = await City.findByIdAndUpdate(id, cityData, { 
    new: true, 
    runValidators: true 
  });
  return city;
};

exports.deleteCity = async (id) => {
  return await City.findByIdAndDelete(id);
};
