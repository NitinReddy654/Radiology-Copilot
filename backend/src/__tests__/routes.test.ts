import request from 'supertest';
import { app } from '../app.js';
import { generateToken } from '../middleware/auth.js';

const authToken = generateToken({
  id: 'test-user-id',
  email: 'reviewer@example.local',
  name: 'Clinical Reviewer',
  role: 'RADIOLOGIST',
});

const authHeader = `Bearer ${authToken}`;

describe('Health Routes', () => {
  describe('GET /api/health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('services');
    });
  });
});

describe('Studies Routes', () => {
  describe('GET /api/studies', () => {
    it('should return paginated studies list', async () => {
      const response = await request(app)
        .get('/api/studies')
        .set('Authorization', authHeader)
        .query({ page: 1, limit: 10 });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
    });

    it('should accept filter parameters', async () => {
      const response = await request(app)
        .get('/api/studies')
        .set('Authorization', authHeader)
        .query({ 
          page: 1, 
          limit: 10, 
          status: 'COMPLETED' 
        });

      expect(response.status).toBe(200);
    });
  });

  describe('GET /api/studies/:id', () => {
    it('should return 404 for non-existent study', async () => {
      const response = await request(app)
        .get('/api/studies/non-existent-id')
        .set('Authorization', authHeader);

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /api/studies/upload', () => {
    it('should return 400 when no file is uploaded', async () => {
      const response = await request(app)
        .post('/api/studies/upload')
        .set('Authorization', authHeader)
        .send({});

      expect(response.status).toBe(400);
    });
  });
});

describe('Metrics Routes', () => {
  describe('GET /api/metrics/overview', () => {
    it('should return overview metrics', async () => {
      const response = await request(app)
        .get('/api/metrics/overview')
        .set('Authorization', authHeader);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
    });
  });

  describe('GET /api/metrics/findings', () => {
    it('should return findings distribution', async () => {
      const response = await request(app)
        .get('/api/metrics/findings')
        .set('Authorization', authHeader);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
    });
  });
});
