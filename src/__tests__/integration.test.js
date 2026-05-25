const request = require('supertest');
const User = require('../models/User');
const City = require('../models/City');
const Sport = require('../models/Sport');
const Venue = require('../models/Venue');
const Booking = require('../models/Booking');
const Event = require('../models/Event');

describe('Full Playo API Contract & Guard Integration Tests', () => {
  let app;
  let adminToken, userToken, adminUser, regularUser;
  let testCity, testSport, testVenue, testBooking;

  beforeAll(() => {
    // DO NOT reset modules to avoid connection sharing issues with setup.js
    app = require('../server');
  });

  beforeEach(async () => {
    // 1. Create Admin User & obtain Admin token
    adminUser = await User.create({
      name: 'Integration Admin',
      email: 'integration_admin@playo.com',
      password: 'password123',
      role: 'admin'
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'integration_admin@playo.com',
      password: 'password123'
    });
    if (adminLogin.statusCode !== 200) {
      console.log('ADMIN LOGIN FAIL:', adminLogin.statusCode, adminLogin.body);
    }
    adminToken = adminLogin.body.accessToken;

    // 2. Create Regular User & obtain User token
    regularUser = await User.create({
      name: 'Integration User',
      email: 'integration_user@playo.com',
      password: 'password123'
    });
    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'integration_user@playo.com',
      password: 'password123'
    });
    if (userLogin.statusCode !== 200) {
      console.log('USER LOGIN FAIL:', userLogin.statusCode, userLogin.body);
    }
    userToken = userLogin.body.accessToken;

    // 3. Setup standard seed items for the test cases
    testCity = await City.create({
      name: 'Mumbai',
      state: 'Maharashtra',
      country: 'India',
      pincode: '400001'
    });

    testSport = await Sport.create({
      id: 'badminton',
      name: 'Badminton',
      minPlayers: 2,
      maxPlayers: 4,
      courtType: 'indoor'
    });

    testVenue = await Venue.create({
      name: 'Pickleball Paradise',
      description: 'Stunning modern sports venue',
      location: {
        address: 'Worli Sea Face',
        city: testCity._id,
        state: 'Maharashtra',
        pincode: '400018'
      },
      sports: ['badminton', 'pickleball'],
      courts: [
        { name: 'Court A', sport: 'badminton', pricePerHour: 600 }
      ],
      timings: { open: '06:00', close: '22:00' },
      adminId: adminUser._id
    });

    testBooking = await Booking.create({
      venue: testVenue._id,
      court: {
        courtId: testVenue.courts[0]._id,
        name: 'Court A',
        sport: 'badminton'
      },
      bookedBy: regularUser._id,
      sport: 'badminton',
      date: new Date(),
      startTime: '14:00',
      endTime: '15:00',
      duration: 1,
      pricePerHour: 600,
      totalAmount: 600,
      paymentStatus: 'paid',
      status: 'confirmed'
    });
  });

  describe('1. Authentication Failures & Guards', () => {
    it('A-03: Weak password boundary (< 6 chars)', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Weak Pass',
        email: 'qa_weak_pass@example.com',
        password: '123'
      });
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('A-04: Missing required fields in registration', async () => {
      const res = await request(app).post('/api/auth/register').send({
        email: 'qa_missing@example.com'
      });
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('A-05: Invalid email format validation', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Invalid Email',
        email: 'notanemail',
        password: 'password123'
      });
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('A-07: Login Wrong Password', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'integration_user@playo.com',
        password: 'wrongpassword'
      });
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('A-08: Non-existent user login', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'password123'
      });
      expect(res.statusCode).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('SEC-01: Access admin endpoint /api/users as normal user', async () => {
      const res = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${userToken}`);
      expect(res.statusCode).toBe(403);
    });

    it('SEC-02: Call admin endpoint unauthenticated', async () => {
      const res = await request(app).get('/api/users');
      expect(res.statusCode).toBe(401);
    });
  });

  describe('2. Cities CRUD Operations', () => {
    it('API-32 & API-33: GET, POST, PUT, DELETE Cities', async () => {
      // 1. GET all cities
      const getRes = await request(app).get('/api/cities');
      expect(getRes.statusCode).toBe(200);
      expect(getRes.body.success).toBe(true);

      // 2. POST create city
      const postRes = await request(app)
        .post('/api/cities')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Delhi',
          state: 'NCR',
          pincode: '110001'
        });
      expect(postRes.statusCode).toBe(201);
      const DelhiId = postRes.body.city._id;

      // 3. PUT edit city
      const putRes = await request(app)
        .put(`/api/cities/${DelhiId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'New Delhi',
          state: 'NCR'
        });
      expect(putRes.statusCode).toBe(200);

      // 4. DELETE city
      const delRes = await request(app)
        .delete(`/api/cities/${DelhiId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.statusCode).toBe(200);
    });
  });

  describe('3. Sports CRUD Operations', () => {
    it('API-30 & API-31: GET, POST, PUT, DELETE Sports', async () => {
      // 1. GET all sports
      const getRes = await request(app).get('/api/sports');
      expect(getRes.statusCode).toBe(200);

      // 2. POST create sport
      const postRes = await request(app)
        .post('/api/sports')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          id: 'pickleball',
          name: 'Pickleball',
          minPlayers: 2,
          maxPlayers: 4,
          courtType: 'both'
        });
      expect(postRes.statusCode).toBe(201);

      // 3. PUT edit sport
      const putRes = await request(app)
        .put('/api/sports/pickleball')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          id: 'pickleball',
          name: 'Pickleball Deluxe',
          minPlayers: 2,
          maxPlayers: 4
        });
      expect(putRes.statusCode).toBe(200);

      // 4. DELETE sport (soft-delete / deactivate)
      const delRes = await request(app)
        .delete('/api/sports/pickleball')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.statusCode).toBe(200);
    });
  });

  describe('4. Venues CRUD & Reviews', () => {
    it('API-12 to API-15: Manage Venues & Reviews', async () => {
      // 1. POST Create Venue as Admin
      const postRes = await request(app)
        .post('/api/venues')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Admin Arena',
          description: 'Top-tier setup',
          location: {
            address: 'Malabar Hill',
            city: testCity._id,
            state: 'Maharashtra',
            pincode: '400006'
          },
          sports: ['badminton'],
          courts: [{ name: 'Court C', sport: 'badminton', pricePerHour: 800 }],
          timings: { open: '08:00', close: '20:00' }
        });
      expect(postRes.statusCode).toBe(201);
      const venueId = postRes.body.venue._id;

      // 2. POST Review as User
      const reviewRes = await request(app)
        .post(`/api/venues/${venueId}/reviews`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          rating: 5,
          comment: 'Outstanding courts!'
        });
      expect(reviewRes.statusCode).toBe(200);

      // 3. PUT Update Venue as Admin
      const putRes = await request(app)
        .put(`/api/venues/${venueId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Admin Arena Updated',
          description: 'Improved top-tier setup',
          location: {
            address: 'Malabar Hill',
            city: testCity._id
          }
        });
      expect(putRes.statusCode).toBe(200);

      // 4. DELETE Venue as Admin
      const delRes = await request(app)
        .delete(`/api/venues/${venueId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.statusCode).toBe(200);
    });
  });

  describe('5. Bookings Cancel & Admin KPIs', () => {
    it('API-22: POST Cancel booking owner verify', async () => {
      const cancelRes = await request(app)
        .post(`/api/bookings/${testBooking._id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelRes.statusCode).toBe(200);
      expect(cancelRes.body.success).toBe(true);
    });

    it('API-23 to API-25: GET Bookings and revenue metrics', async () => {
      // 1. GET all bookings as Admin
      const bookRes = await request(app)
        .get('/api/bookings')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(bookRes.statusCode).toBe(200);

      // 2. GET bookings revenue stats as Admin
      const revRes = await request(app)
        .get('/api/bookings/revenue')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(revRes.statusCode).toBe(200);
      expect(revRes.body.success).toBe(true);
    });
  });

  describe('6. Users, Ratings, & Leaderboard', () => {
    it('API-27 to API-29: Profile access, updates, list, and rating calculations', async () => {
      // 1. GET profile
      const profRes = await request(app)
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${userToken}`);
      expect(profRes.statusCode).toBe(200);
      expect(profRes.body.user.name).toBe('Integration User');

      // 2. PUT profile update
      const updateRes = await request(app)
        .put('/api/users/profile')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          name: 'Integration User Updated',
          bio: 'Pickleball Pro'
        });
      expect(updateRes.statusCode).toBe(200);
      expect(updateRes.body.user.name).toBe('Integration User Updated');

      // 3. GET users list as Admin
      const listRes = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listRes.statusCode).toBe(200);
      expect(listRes.body.users.length).toBeGreaterThan(0);

      // 4. GET leaderboard
      const leadRes = await request(app).get('/api/users/leaderboard');
      expect(leadRes.statusCode).toBe(200);
      expect(leadRes.body.success).toBe(true);
    });
  });

  describe('7. Match Events Modules', () => {
    it('Events flow: host event, join event, view events', async () => {
      // 1. Host Event
      const hostRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          bookingId: testBooking._id,
          sport: 'badminton',
          title: 'Sunday Doubles Match',
          description: 'Fun competitive play',
          date: new Date(),
          startTime: '14:00',
          endTime: '15:00',
          maxPlayers: 4,
          location: { city: testCity._id }
        });
      expect(hostRes.statusCode).toBe(201);
      const eventId = hostRes.body.event._id;

      // 2. Join Event
      const joinRes = await request(app)
        .post(`/api/events/${eventId}/join`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(joinRes.statusCode).toBe(200);

      // 3. GET all active events
      const listRes = await request(app).get('/api/events');
      expect(listRes.statusCode).toBe(200);
    });
  });

  describe('8. Injection Bounds', () => {
    it('SEC-04: Prevent SQL/NoSQL Injection search parameter safety', async () => {
      const res = await request(app).get('/api/venues?search={"$gt":""}');
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
