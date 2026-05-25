const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const City = require('../src/models/City');
const Venue = require('../src/models/Venue');
const Event = require('../src/models/Event');

async function migrate() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/playo');
    console.log('Connected to MongoDB for migration...');

    // 1. Migrate Venues
    const venues = await Venue.find({});
    console.log(`Checking ${venues.length} venues...`);

    for (const venue of venues) {
      if (!venue.location.city || typeof venue.location.city === 'string' || !mongoose.Types.ObjectId.isValid(venue.location.city)) {
        const cityName = venue.location.city || 'Pune';
        console.log(`Migrating venue "${venue.name}" with city string "${cityName}"...`);

        let cityDoc = await City.findOne({ name: new RegExp('^' + cityName + '$', 'i') });
        if (!cityDoc) {
          console.log(`Creating new City document for "${cityName}"...`);
          cityDoc = await City.create({ name: cityName });
        }

        venue.location.city = cityDoc._id;
        await venue.save();
      }
    }

    // 2. Migrate Events
    const events = await Event.find({});
    console.log(`Checking ${events.length} events...`);

    for (const event of events) {
      if (!event.location || !event.location.city) {
        console.log(`Migrating event "${event.title}" missing city...`);
        const venue = await Venue.findById(event.venue);
        if (venue && venue.location.city) {
          event.location = { city: venue.location.city };
          await event.save();
        } else {
          console.warn(`Could not find city for event "${event.title}" because venue was missing or has no city.`);
        }
      }
    }

    console.log('Migration completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

migrate();
