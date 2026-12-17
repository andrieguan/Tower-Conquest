
'use strict';

jest.mock('../../src/repositories/user.repository', () => ({
  findBySchoolId: jest.fn(),
  findByEmail: jest.fn(),
  findByUsername: jest.fn(),
  findForLogin: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
}));

jest.mock('../../src/security/password', () => ({
  hash: jest.fn(),
  matches: jest.fn(),
}));

jest.mock('../../src/security/token', () => ({
  issue: jest.fn(),
}));

const userRepository = require('../../src/repositories/user.repository');
const password = require('../../src/security/password');
const token = require('../../src/security/token');
const authService = require('../../src/services/auth.service');

describe('Authentication Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ORIGINAL LOGIN TESTS

  test('unknown school ID returns generic credentials error', async () => {
    userRepository.findForLogin.mockResolvedValue(null);
    password.matches.mockResolvedValue(false);

    await expect(
      authService.login('UNKNOWN', 'WrongPassword123')
    ).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });

    expect(userRepository.findForLogin).toHaveBeenCalledWith('UNKNOWN');
  });

  test('incorrect password returns generic credentials error', async () => {
    userRepository.findForLogin.mockResolvedValue({
      school_id: 'SCH001',
      password_hash: 'hashed-password',
    });

    password.matches.mockResolvedValue(false);

    await expect(
      authService.login('SCH001', 'WrongPassword123')
    ).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
  });

  test('unknown school ID and incorrect password receive the same safe response', async () => {
    userRepository.findForLogin
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        school_id: 'SCH001',
        password_hash: 'hashed-password',
      });

    password.matches.mockResolvedValue(false);

    const unknownAccount = authService.login('UNKNOWN', 'WrongPassword123');
    const wrongPassword = authService.login('SCH001', 'WrongPassword123');

    const [unknownError, passwordError] = await Promise.all([
      unknownAccount.catch((error) => error),
      wrongPassword.catch((error) => error),
    ]);

    expect(unknownError).toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });

    expect(passwordError).toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });

    expect(unknownError.message).toBe(passwordError.message);
  });

  test('successful login issues a bearer token', async () => {
    const user = {
      user_id: 1,
      username: 'SCH001',
      school_id: 'SCH001',
      full_name: 'Demo Player',
      email: 'player@example.com',
      role: 'PLAYER',
      password_hash: 'hashed-password',
    };

    userRepository.findForLogin.mockResolvedValue(user);
    password.matches.mockResolvedValue(true);
    token.issue.mockReturnValue('test-jwt-token');

    const result = await authService.login('SCH001', 'DemoPlayer123');

    expect(result.token).toBe('test-jwt-token');
    expect(result.token_type).toBe('Bearer');
    expect(result.user.password_hash).toBeUndefined();
    expect(token.issue).toHaveBeenCalledWith(user);
  });

  // NEW REGISTRATION TESTS

  test('successfully registers a new player account', async () => {
    const createdUser = {
      user_id: 10,
      username: 'SCH010',
      school_id: 'SCH010',
      full_name: 'New Player',
      email: 'newplayer@example.com',
      role: 'PLAYER',
      password_hash: 'hashed-password',
    };

    userRepository.findBySchoolId.mockResolvedValue(null);
    userRepository.findByEmail.mockResolvedValue(null);
    userRepository.findByUsername.mockResolvedValue(null);
    password.hash.mockResolvedValue('hashed-password');
    userRepository.create.mockResolvedValue(createdUser);

    const result = await authService.register({
      school_id: 'SCH010',
      full_name: 'New Player',
      email: 'newplayer@example.com',
      password: 'PlayerPassword123',
    });

    expect(result.user_id).toBe(10);
    expect(result.username).toBe('SCH010');
    expect(result.password_hash).toBeUndefined();

    expect(password.hash).toHaveBeenCalledWith('PlayerPassword123');

    expect(userRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        username: 'SCH010',
        school_id: 'SCH010',
        role: 'PLAYER',
        password_hash: 'hashed-password',
      })
    );
  });

  test('rejects registration when school ID already exists', async () => {
    userRepository.findBySchoolId.mockResolvedValue({
      school_id: 'SCH001',
    });

    await expect(
      authService.register({
        school_id: 'SCH001',
        full_name: 'Player',
        email: 'player@example.com',
        password: 'PlayerPassword123',
      })
    ).rejects.toMatchObject({
      status: 409,
      code: 'SCHOOL_ID_EXISTS',
    });

    expect(userRepository.findByEmail).not.toHaveBeenCalled();
    expect(password.hash).not.toHaveBeenCalled();
  });

  test('rejects registration when email already exists', async () => {
    userRepository.findBySchoolId.mockResolvedValue(null);
    userRepository.findByEmail.mockResolvedValue({
      email: 'player@example.com',
    });

    await expect(
      authService.register({
        school_id: 'SCH002',
        full_name: 'Player',
        email: 'player@example.com',
        password: 'PlayerPassword123',
      })
    ).rejects.toMatchObject({
      status: 409,
      code: 'EMAIL_EXISTS',
    });

    expect(userRepository.findByUsername).not.toHaveBeenCalled();
    expect(password.hash).not.toHaveBeenCalled();
  });

  test('rejects registration when username already exists', async () => {
    userRepository.findBySchoolId.mockResolvedValue(null);
    userRepository.findByEmail.mockResolvedValue(null);
    userRepository.findByUsername.mockResolvedValue({
      username: 'SCH003',
    });

    await expect(
      authService.register({
        school_id: 'SCH003',
        full_name: 'Player',
        email: 'player3@example.com',
        password: 'PlayerPassword123',
      })
    ).rejects.toMatchObject({
      status: 409,
      code: 'USERNAME_EXISTS',
    });

    expect(password.hash).not.toHaveBeenCalled();
  });

  // NEW CURRENT USER TESTS

  test('successfully retrieves the current user', async () => {
    const user = {
      user_id: 1,
      username: 'SCH001',
      school_id: 'SCH001',
      full_name: 'Demo Player',
      email: 'player@example.com',
      role: 'PLAYER',
      password_hash: 'secret-hash',
    };

    userRepository.findById.mockResolvedValue(user);

    const result = await authService.getMe(1);

    expect(userRepository.findById).toHaveBeenCalledWith(1);
    expect(result.user_id).toBe(1);
    expect(result.email).toBe('player@example.com');
    expect(result.password_hash).toBeUndefined();
  });

  test('returns not found when current user does not exist', async () => {
    userRepository.findById.mockResolvedValue(null);

    await expect(
      authService.getMe(999)
    ).rejects.toMatchObject({
      status: 404,
      code: 'USER_NOT_FOUND',
    });
  });
});
