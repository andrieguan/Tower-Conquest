
'use strict';

jest.mock('../../src/models', () => ({
  User: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
    scope: jest.fn(),
  },
  sequelize: {
    where: jest.fn(() => 'admin-condition'),
    fn: jest.fn(() => 'upper-role-expression'),
    col: jest.fn(() => 'role-column'),
  },
}));

const { User, sequelize } = require('../../src/models');
const userRepository = require('../../src/repositories/user.repository');

describe('User Repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('finds a user by school ID', async () => {
    const user = { school_id: 'SCH001' };
    User.findOne.mockResolvedValue(user);

    await expect(userRepository.findBySchoolId('SCH001'))
      .resolves.toBe(user);

    expect(User.findOne).toHaveBeenCalledWith({
      where: { school_id: 'SCH001' },
    });
  });

  test('finds a user with password hash for login', async () => {
    const scopedUser = {
      findOne: jest.fn().mockResolvedValue({
        school_id: 'SCH001',
        password_hash: 'hashed-password',
      }),
    };

    User.scope.mockReturnValue(scopedUser);

    const result = await userRepository.findForLogin('SCH001');

    expect(User.scope).toHaveBeenCalledWith('withPassword');
    expect(scopedUser.findOne).toHaveBeenCalledWith({
      where: { school_id: 'SCH001' },
    });
    expect(result.password_hash).toBe('hashed-password');
  });

  test('finds a user by primary key', async () => {
    const user = { user_id: 1 };
    User.findByPk.mockResolvedValue(user);

    await expect(userRepository.findById(1)).resolves.toBe(user);

    expect(User.findByPk).toHaveBeenCalledWith(1);
  });

  test('finds a user by email', async () => {
    const user = { email: 'player@example.com' };
    User.findOne.mockResolvedValue(user);

    await expect(userRepository.findByEmail('player@example.com'))
      .resolves.toBe(user);

    expect(User.findOne).toHaveBeenCalledWith({
      where: { email: 'player@example.com' },
    });
  });

  test('finds a user by username', async () => {
    const user = { username: 'player1' };
    User.findOne.mockResolvedValue(user);

    await expect(userRepository.findByUsername('player1'))
      .resolves.toBe(user);

    expect(User.findOne).toHaveBeenCalledWith({
      where: { username: 'player1' },
    });
  });

  test('returns all users ordered by ascending user ID', async () => {
    const users = [
      { user_id: 1 },
      { user_id: 2 },
    ];

    User.findAll.mockResolvedValue(users);

    await expect(userRepository.findAll()).resolves.toBe(users);

    expect(User.findAll).toHaveBeenCalledWith({
      order: [['user_id', 'ASC']],
    });
  });

  test('creates a new user', async () => {
    const data = {
      username: 'player1',
      school_id: 'SCH001',
      email: 'player@example.com',
    };

    const user = { user_id: 1, ...data };
    User.create.mockResolvedValue(user);

    await expect(userRepository.create(data)).resolves.toBe(user);

    expect(User.create).toHaveBeenCalledWith(data);
  });

  test('updates an existing user', async () => {
    const changes = { full_name: 'Updated Player' };
    const user = {
      update: jest.fn().mockResolvedValue({
        user_id: 1,
        ...changes,
      }),
    };

    const result = await userRepository.update(user, changes);

    expect(user.update).toHaveBeenCalledWith(changes);
    expect(result.full_name).toBe('Updated Player');
  });

  test('counts administrators using uppercase role comparison', async () => {
    User.count.mockResolvedValue(2);

    await expect(userRepository.countAdmins()).resolves.toBe(2);

    expect(sequelize.fn).toHaveBeenCalledWith(
      'UPPER',
      'role-column'
    );

    expect(sequelize.col).toHaveBeenCalledWith('role');

    expect(sequelize.where).toHaveBeenCalledWith(
      'upper-role-expression',
      'ADMIN'
    );

    expect(User.count).toHaveBeenCalledWith({
      where: 'admin-condition',
    });
  });
});
