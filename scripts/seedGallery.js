const mongoose = require('mongoose');
require('dotenv').config({ path: '.env' });
const GalleryItem = require('../src/models/GalleryItem');

const SEED_DATA = [
  {
    title: 'Pickleball Championship Finals',
    description: 'Intense moments from the city-wide pickleball finals.',
    sport: 'pickleball',
    mediaUrl: 'https://images.unsplash.com/photo-1620614264627-2c96c5685bc5?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80',
    mediaType: 'image'
  },
  {
    title: 'Badminton Smash Practice',
    description: 'Elite training session at the downtown arena.',
    sport: 'badminton',
    mediaUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80',
    mediaType: 'image'
  },
  {
    title: 'Box Cricket Tournament',
    description: 'Weekend league matches with high energy.',
    sport: 'box_cricket',
    mediaUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80',
    mediaType: 'image'
  },
  {
    title: 'Volleyball Beach Match',
    description: 'A friendly community match over the weekend.',
    sport: 'volleyball',
    mediaUrl: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80',
    mediaType: 'image'
  },
  {
    title: 'Pickleball Casual Game',
    description: 'Morning practice session.',
    sport: 'pickleball',
    mediaUrl: 'https://images.unsplash.com/photo-1620614264770-9602519195df?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80',
    mediaType: 'image'
  }
];

// Duplicate to create 20 items to show off the masonry grid
const EXTENDED_SEED_DATA = [];
for (let i = 0; i < 4; i++) {
  EXTENDED_SEED_DATA.push(...SEED_DATA.map((item, j) => ({
    ...item,
    title: `${item.title} (Part ${i + 1})`,
    mediaUrl: `${item.mediaUrl}&v=${i}${j}` // Append random query to prevent browser caching exact same sizes sometimes if needed
  })));
}

async function seedGallery() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected.');
    
    console.log('Clearing old gallery items...');
    await GalleryItem.deleteMany({});
    
    console.log('Inserting seed data...');
    await GalleryItem.insertMany(EXTENDED_SEED_DATA);
    
    console.log('Successfully seeded gallery items.');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding gallery:', error);
    process.exit(1);
  }
}

seedGallery();
