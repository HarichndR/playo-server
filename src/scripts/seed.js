require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Venue = require('../models/Venue');
const Booking = require('../models/Booking');
const Event = require('../models/Event');
const City = require('../models/City');
const Sport = require('../models/Sport');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/playo';

const seedDB = async () => {
  try {
    console.log('🔌 Connecting to database...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected!');

    console.log('🗑  Clearing database...');
    await Promise.all([
      User.deleteMany({}), Venue.deleteMany({}),
      Booking.deleteMany({}), Event.deleteMany({}),
      City.deleteMany({}), Sport.deleteMany({}),
    ]);
    console.log('✅ Cleared!');

    // ── 1. SPORTS ────────────────────────────────────────────────────────────
    console.log('🏅 Seeding sports...');
    await Sport.create([
      {
        id: 'pickleball', name: 'Pickleball', emoji: '🥒', order: 1,
        description: 'A fast-growing paddle sport combining tennis, badminton, and ping-pong.',
        image: 'https://images.unsplash.com/photo-1622396481328-9b1b78cdd9fd?q=80&w=1200&auto=format&fit=crop',
        coverImage: 'https://images.unsplash.com/photo-1622396481328-9b1b78cdd9fd?q=80&w=800&auto=format&fit=crop',
        minPlayers: 2, maxPlayers: 6, minDuration: 1, maxDuration: 4,
        courtType: 'outdoor', accentColor: '#A3E635', isActive: true,
      },
      {
        id: 'badminton', name: 'Badminton', emoji: '🏸', order: 2,
        description: 'A racket sport played with a shuttlecock across a net. One of the fastest racket sports.',
        image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?q=80&w=1200&auto=format&fit=crop',
        coverImage: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?q=80&w=800&auto=format&fit=crop',
        minPlayers: 2, maxPlayers: 6, minDuration: 1, maxDuration: 3,
        courtType: 'indoor', accentColor: '#FBBF24', isActive: true,
      },
      {
        id: 'box_cricket', name: 'Box Cricket', emoji: '🏏', order: 3,
        description: 'Indoor cricket in a confined turf — fast-paced, high-energy format for groups of 12.',
        image: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?q=80&w=1200&auto=format&fit=crop',
        coverImage: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?q=80&w=800&auto=format&fit=crop',
        minPlayers: 6, maxPlayers: 12, minDuration: 1, maxDuration: 6,
        courtType: 'indoor', accentColor: '#38BDF8', isActive: true,
      },
      {
        id: 'volleyball', name: 'Volleyball', emoji: '🏐', order: 4,
        description: 'A team sport where two teams of six players are separated by a net.',
        image: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?q=80&w=1200&auto=format&fit=crop',
        coverImage: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?q=80&w=800&auto=format&fit=crop',
        minPlayers: 6, maxPlayers: 12, minDuration: 1, maxDuration: 4,
        courtType: 'both', accentColor: '#FB923C', isActive: true,
      },
    ]);
    console.log('✅ 4 sports seeded!');

    // ── 2. CITIES ─────────────────────────────────────────────────────────────
    console.log('🏙  Seeding cities...');
    const cities = await City.create([
      { name: 'Pune',      state: 'Maharashtra', country: 'India', image: 'https://images.unsplash.com/photo-1567157577867-05ccb1388e66?w=400' },
      { name: 'Mumbai',    state: 'Maharashtra', country: 'India', image: 'https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?w=400' },
      { name: 'Bangalore', state: 'Karnataka',   country: 'India', image: 'https://images.unsplash.com/photo-1596176530529-78163a4f7af2?w=400' },
      { name: 'Goa',       state: 'Goa',         country: 'India', image: 'https://images.unsplash.com/photo-1614082242765-7c98ca0f3df3?w=400' },
    ]);
    const [cityPune, cityMumbai, cityBangalore, cityGoa] = cities;
    console.log(`✅ ${cities.length} cities seeded!`);

    // ── 3. USERS ──────────────────────────────────────────────────────────────
    console.log('👤 Seeding users...');
    const adminUser = await User.create({
      name: 'Admin User', email: 'admin@playo.com', password: 'password123',
      phone: '9876543210', role: 'admin', skillLevel: 'pro', isActive: true,
      sports: ['pickleball', 'badminton'],
    });
    const user1 = await User.create({
      name: 'Arjun Sharma', email: 'arjun@example.com', password: 'password123',
      phone: '9876543211', role: 'user', skillLevel: 'intermediate', isActive: true,
      sports: ['box_cricket', 'volleyball'],
      rating: { overall: 4.5, totalRatings: 10, box_cricket: 4.5, volleyball: 4.5 },
      stats: { totalMatches: 15, wins: 9, losses: 6, totalHoursPlayed: 25 },
    });
    const user2 = await User.create({
      name: 'Priya Nair', email: 'priya@example.com', password: 'password123',
      phone: '9876543212', role: 'user', skillLevel: 'advanced', isActive: true,
      sports: ['pickleball', 'badminton'],
      rating: { overall: 4.8, totalRatings: 25, pickleball: 4.9, badminton: 4.7 },
      stats: { totalMatches: 30, wins: 22, losses: 8, totalHoursPlayed: 45 },
    });
    await User.create({
      name: 'Rahul Verma', email: 'rahul@example.com', password: 'password123',
      phone: '9876543213', role: 'user', skillLevel: 'beginner', isActive: true,
      sports: ['badminton'],
      rating: { overall: 3.9, totalRatings: 5, badminton: 3.9 },
      stats: { totalMatches: 5, wins: 2, losses: 3, totalHoursPlayed: 8 },
    });
    console.log('✅ 4 users seeded!');

    // ── 4. VENUES ─────────────────────────────────────────────────────────────
    console.log('🏟  Seeding venues...');
    const venues = await Venue.create([
      {
        name: 'Pickleball Paradise',
        description: 'Premium outdoor pickleball courts with professional-grade surfaces.',
        about: 'Located in the heart of Mumbai, Pickleball Paradise offers state-of-the-art synthetic courts perfect for tournaments and casual matches.',
        location: { address: '123 Sport Avenue, Andheri West', city: cityMumbai._id, state: 'Maharashtra', pincode: '400001', lat: 18.922, lng: 72.834 },
        sports: ['pickleball'],
        amenities: ['Parking', 'Cafeteria', 'Lighting', 'Showers', 'First Aid'],
        images: ['https://images.unsplash.com/photo-1622396481328-9b1b78cdd9fd?q=80&w=800&auto=format&fit=crop'],
        timings: { open: '06:00', close: '23:00', daysOpen: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] },
        courts: [
          { name: 'Court A', sport: 'pickleball', pricePerHour: 600, minDuration: 1, maxDuration: 4 },
          { name: 'Court B', sport: 'pickleball', pricePerHour: 600, minDuration: 1, maxDuration: 4 },
          { name: 'Court C (Premium)', sport: 'pickleball', pricePerHour: 800, minDuration: 1, maxDuration: 4 },
        ],
        rating: 4.8, totalReviews: 120, isFeatured: true, adminId: adminUser._id,
      },
      {
        name: 'Smash Badminton Hub',
        description: 'Professional indoor badminton with BWF-approved wooden flooring.',
        about: 'Experience the best indoor badminton in Bangalore with BWF-approved wooden flooring, glare-free LED lighting, and certified shuttle dispensers.',
        location: { address: '45 Shuttle Road, Koramangala', city: cityBangalore._id, state: 'Karnataka', pincode: '560001', lat: 12.971, lng: 77.594 },
        sports: ['badminton'],
        amenities: ['Parking', 'Changing Room', 'Lockers', 'AC', 'WiFi'],
        images: ['https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?q=80&w=800&auto=format&fit=crop'],
        timings: { open: '05:00', close: '22:00', daysOpen: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] },
        courts: [
          { name: 'Wooden Court 1', sport: 'badminton', pricePerHour: 400, minDuration: 1, maxDuration: 3 },
          { name: 'Wooden Court 2', sport: 'badminton', pricePerHour: 400, minDuration: 1, maxDuration: 3 },
          { name: 'Wooden Court 3', sport: 'badminton', pricePerHour: 450, minDuration: 1, maxDuration: 3 },
          { name: 'Wooden Court 4', sport: 'badminton', pricePerHour: 450, minDuration: 1, maxDuration: 3 },
        ],
        rating: 4.6, totalReviews: 85, isFeatured: true, adminId: adminUser._id,
      },
      {
        name: 'The Pitch — Box Cricket Arena',
        description: 'High-energy indoor turf with safety nets and professional mast lighting.',
        about: 'The ultimate destination for weekend box cricket in Pune. Covered synthetic turf, high mast LED lighting, and safety nets.',
        location: { address: '88 Century Lane, Baner', city: cityPune._id, state: 'Maharashtra', pincode: '411001', lat: 18.520, lng: 73.856 },
        sports: ['box_cricket'],
        amenities: ['Parking', 'Spectator Area', 'Lighting', 'First Aid', 'Cafeteria'],
        images: ['https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?q=80&w=800&auto=format&fit=crop'],
        timings: { open: '06:00', close: '02:00', daysOpen: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] },
        courts: [
          { name: 'Turf A', sport: 'box_cricket', pricePerHour: 1200, minDuration: 1, maxDuration: 5 },
          { name: 'Turf B', sport: 'box_cricket', pricePerHour: 1200, minDuration: 1, maxDuration: 5 },
        ],
        rating: 4.9, totalReviews: 200, isFeatured: true, adminId: adminUser._id,
      },
      {
        name: 'Spike Beach Volleyball Club',
        description: 'Authentic sand courts imported for professional beach volleyball.',
        about: 'Feel the beach vibes in the city. Clean sand courts, imported nets, and a vibrant sports community.',
        location: { address: '12 Beach Road, Panaji', city: cityGoa._id, state: 'Goa', pincode: '403001', lat: 15.299, lng: 74.124 },
        sports: ['volleyball'],
        amenities: ['Showers', 'Cafeteria', 'Lighting', 'Lockers', 'Parking'],
        images: ['https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?q=80&w=800&auto=format&fit=crop'],
        timings: { open: '06:00', close: '20:00', daysOpen: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] },
        courts: [
          { name: 'Sand Court 1', sport: 'volleyball', pricePerHour: 800, minDuration: 1, maxDuration: 4 },
          { name: 'Sand Court 2', sport: 'volleyball', pricePerHour: 800, minDuration: 1, maxDuration: 4 },
        ],
        rating: 4.7, totalReviews: 55, isFeatured: true, adminId: adminUser._id,
      },
      {
        name: 'ProSport Pune',
        description: 'Multi-sport facility — pickleball, badminton & volleyball under one roof.',
        about: "Pune's first true multi-sport hub with international-grade courts for three disciplines.",
        location: { address: '21 Aundh Road, Aundh', city: cityPune._id, state: 'Maharashtra', pincode: '411007', lat: 18.560, lng: 73.808 },
        sports: ['pickleball', 'badminton', 'volleyball'],
        amenities: ['Parking', 'AC', 'Changing Room', 'Cafeteria', 'WiFi', 'Lockers'],
        images: ['https://images.unsplash.com/photo-1571902943202-507ec2618e8f?q=80&w=800&auto=format&fit=crop'],
        timings: { open: '05:30', close: '23:00', daysOpen: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'] },
        courts: [
          { name: 'Pickleball 1', sport: 'pickleball', pricePerHour: 550, minDuration: 1, maxDuration: 4 },
          { name: 'Badminton 1', sport: 'badminton', pricePerHour: 380, minDuration: 1, maxDuration: 3 },
          { name: 'Badminton 2', sport: 'badminton', pricePerHour: 380, minDuration: 1, maxDuration: 3 },
          { name: 'Volleyball 1', sport: 'volleyball', pricePerHour: 750, minDuration: 1, maxDuration: 4 },
        ],
        rating: 4.5, totalReviews: 72, isFeatured: false, adminId: adminUser._id,
      },
    ]);
    console.log(`✅ ${venues.length} venues seeded!`);

    // ── 5. BOOKINGS & EVENTS ──────────────────────────────────────────────────
    console.log('📅 Seeding bookings & events...');
    await Booking.create({
      venue: venues[2]._id,
      court: { courtId: venues[2].courts[0]._id, name: 'Turf A', sport: 'box_cricket' },
      bookedBy: user1._id, sport: 'box_cricket',
      date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      startTime: '19:00', endTime: '21:00', duration: 2,
      pricePerHour: 1200, totalAmount: 2400, status: 'completed', paymentStatus: 'paid',
    });

    const eb1 = await Booking.create({
      venue: venues[0]._id,
      court: { courtId: venues[0].courts[1]._id, name: 'Court B', sport: 'pickleball' },
      bookedBy: adminUser._id, sport: 'pickleball',
      date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      startTime: '18:00', endTime: '20:00', duration: 2,
      pricePerHour: 600, totalAmount: 1200, status: 'confirmed', paymentStatus: 'paid',
    });
    await Event.create({
      booking: eb1._id, venue: venues[0]._id, organizer: adminUser._id,
      sport: 'pickleball', title: 'Weekend Pickleball Open',
      description: 'Casual tournament for intermediate players.',
      date: eb1.date, startTime: '18:00', endTime: '20:00',
      maxPlayers: 16, isPublic: true, status: 'upcoming',
      location: { city: cityMumbai._id },
      players: [{ user: user1._id, status: 'accepted' }],
    });

    const eb2 = await Booking.create({
      venue: venues[1]._id,
      court: { courtId: venues[1].courts[0]._id, name: 'Wooden Court 1', sport: 'badminton' },
      bookedBy: adminUser._id, sport: 'badminton',
      date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      startTime: '10:00', endTime: '12:00', duration: 2,
      pricePerHour: 400, totalAmount: 800, status: 'confirmed', paymentStatus: 'paid',
    });
    await Event.create({
      booking: eb2._id, venue: venues[1]._id, organizer: adminUser._id,
      sport: 'badminton', title: 'Pro Badminton Clash',
      description: 'Advanced players only. Knockout format.',
      date: eb2.date, startTime: '10:00', endTime: '12:00',
      maxPlayers: 8, isPublic: true, status: 'upcoming',
      location: { city: cityBangalore._id },
      players: [{ user: user2._id, status: 'accepted' }],
    });
    console.log('✅ Bookings & events seeded!');

    console.log('\n🎉 ================================');
    console.log('   Database seeded successfully!');
    console.log('   Admin:  admin@playo.com  / password123');
    console.log('   User1:  arjun@example.com / password123');
    console.log('   User2:  priya@example.com / password123');
    console.log('================================\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
    process.exit(1);
  }
};

seedDB();
