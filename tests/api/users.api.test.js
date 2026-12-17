
'use strict';

const { app, request, bearer } = require('../setup/helpers');
const { User } = require('../../src/models');
const token = require('../../src/security/token');

describe('Users Admin API', () => {
  let admin;
  let adminUserId;
  let adminAuthorization;
  let seededPlayerId;
  let seededPlayerOriginalRole;
  let seededPlayerOriginalUpdatedAt;

  beforeEach(async () => {
    admin = undefined;
    adminUserId = null;
    adminAuthorization = undefined;
    seededPlayerId = null;
    seededPlayerOriginalRole = null;
    seededPlayerOriginalUpdatedAt = null;

    const seededPlayer = await User.findOne({
      where: { school_id: 'SCH001' },
      attributes: ['user_id', 'role', 'updated_at'],
    });
    seededPlayerId = seededPlayer?.user_id ?? null;
    seededPlayerOriginalRole = seededPlayer?.role ?? null;
    seededPlayerOriginalUpdatedAt = seededPlayer?.updated_at ?? null;

    admin = await User.create({
      username: 'TESTADMIN',
      school_id: 'TESTADMIN',
      full_name: 'Test Administrator',
      email: 'testadmin@example.com',
      role: 'ADMIN',
      password_hash: 'not-used-in-these-tests',
    });
    adminUserId = admin.user_id;

    adminAuthorization = `Bearer ${token.issue(admin)}`;
  });

  // Restore the seeded player's exact role and remove only this test's admin.
  afterEach(async () => {
    try {
      if (seededPlayerId !== null && seededPlayerOriginalRole !== null) {
        const seededPlayer = await User.findByPk(seededPlayerId, {
          attributes: ['role'],
        });
        if (seededPlayer && seededPlayer.role !== seededPlayerOriginalRole) {
          await User.update(
            {
              role: seededPlayerOriginalRole,
              updated_at: seededPlayerOriginalUpdatedAt,
            },
            { where: { user_id: seededPlayerId }, silent: true }
          );
        }
      }
    } finally {
      if (adminUserId !== undefined && adminUserId !== null) {
        await User.destroy({ where: { user_id: adminUserId } });
      }
    }
  });

  // 1. A normal player cannot access the admin users list.
  test('should reject a player accessing the users list', async () => {
    const authorization = await bearer('SCH001');

    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', authorization);

    expect(res.status).toBe(403);
  });

  // 2. An administrator can access the users list.
  test('should allow an admin to view the users list', async () => {
    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', adminAuthorization);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.users)).toBe(true);
  });

  // 3. An administrator cannot demote their own account.
  test('should prevent an admin from demoting themselves', async () => {
    const res = await request(app)
      .patch(`/api/v1/users/${admin.user_id}/role`)
      .set('Authorization', adminAuthorization)
      .send({ role: 'PLAYER' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SELF_DEMOTION_NOT_ALLOWED');

    const unchangedAdmin = await User.findByPk(admin.user_id);
    expect(unchangedAdmin.role).toBe('ADMIN');
  });

  // 4. An administrator can update another user's role.
  test('should allow an admin to update another user role', async () => {
    const player = await User.findOne({
      where: { school_id: 'SCH001' },
    });

    const res = await request(app)
      .patch(`/api/v1/users/${player.user_id}/role`)
      .set('Authorization', adminAuthorization)
      .send({ role: 'HOST' });

    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('HOST');
  });

  // 5. Invalid user IDs are rejected.
  test('should reject an invalid user ID', async () => {
    const res = await request(app)
      .patch('/api/v1/users/abc/role')
      .set('Authorization', adminAuthorization)
      .send({ role: 'PLAYER' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_USER_ID');
  });

  // 6. Nonexistent users are rejected.
  test('should reject a nonexistent user', async () => {
    const res = await request(app)
      .patch('/api/v1/users/99999999/role')
      .set('Authorization', adminAuthorization)
      .send({ role: 'PLAYER' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });
});
