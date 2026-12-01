
const { app, request, bearer } = require('../setup/helpers');

describe('Authentication API', () => {
  test('should return 200 when logging in with a valid seeded account', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        school_id: 'SCH001',
        password: 'DemoPlayer123',
      });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.token_type).toBe('Bearer');
    expect(res.body.user.school_id).toBe('SCH001');
  });

  test('should reject an incorrect password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        school_id: 'SCH001',
        password: 'WrongPassword123',
      });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('should reject an unauthenticated profile request', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  test('should return the profile with a valid token', async () => {
    const authorization = await bearer('SCH001');

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', authorization);

    expect(res.status).toBe(200);
    expect(res.body.user.school_id).toBe('SCH001');
    expect(res.body.user.password_hash).toBeUndefined();
  });
});
