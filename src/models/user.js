
// Model = the JavaScript view of the users table.
// The existing Week 11 database structure is preserved.
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'User',
    {
      user_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      username: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },

      school_id: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      full_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      email: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      role: {
        type: DataTypes.STRING,
        allowNull: true,
      },

      password_hash: {
        type: DataTypes.STRING(60),
        allowNull: true,
      },
    },
    {
      tableName: 'users',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',

      // Never return password hashes accidentally.
      defaultScope: {
        attributes: { exclude: ['password_hash'] },
      },

      // Login queries explicitly request the password hash.
      scopes: {
        withPassword: {
          attributes: { include: ['password_hash'] },
        },
      },
    }
  );
