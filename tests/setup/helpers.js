
// Small helpers shared by the HTTP tests.
const request = require('supertest');
const app = require('../../src/app');

// Demo passwords for local testing only.
const DEMO_PASSWORDS = {
  SCH001: 'DemoPlayer123',
  SCH002: 'DemoHost123',
  SCH003: 'DemoPlayer123',
};

// Logs in a seeded account and returns its Authorization header.
async function bearer(schoolId) {
  const password = DEMO_PASSWORDS[schoolId];

  if (!password) {
    throw new Error(`No demo password configured for ${schoolId}`);
  }

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({
      school_id: schoolId,
      password,
    });

  if (res.status !== 200) {
    throw new Error(
      `Login of ${schoolId} answered ${res.status}`
    );
  }

  return `Bearer ${res.body.token}`;
}

module.exports = {
  app,
  request,
  bearer,
};
