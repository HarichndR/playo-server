const request = require('supertest');
const app = require('../server');

describe('Health Check API', () => {
  it('should return 200 OK and health status', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('message', 'Playo API running 🏸');
  });

  it('should return 404 for non-existent routes', async () => {
    const res = await request(app).get('/api/v1/non-existent');
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
