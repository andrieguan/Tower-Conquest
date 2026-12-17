
'use strict';

require('dotenv').config({ quiet: true });

const { User, sequelize } = require('../src/models');
const password = require('../src/security/password');

async function createAdmin() {
  const schoolId = process.env.ADMIN_SCHOOL_ID;
  const plainPassword = process.env.ADMIN_PASSWORD;

  if (!schoolId || !plainPassword) {
    throw new Error(
      'ADMIN_SCHOOL_ID and ADMIN_PASSWORD must be configured.'
    );
  }

  const existingAdmin = await User.findOne({
    where: { school_id: schoolId },
  });

  if (existingAdmin) {
    if (String(existingAdmin.role).toUpperCase() !== 'ADMIN') {
      throw new Error(
        'The configured school ID already belongs to a non-admin account.'
      );
    }

    console.log('Admin account already exists.');
    return;
  }

  const passwordHash = await password.hash(plainPassword);

  await User.create({
    username: schoolId,
    school_id: schoolId,
    full_name: 'System Administrator',
    role: 'ADMIN',
    password_hash: passwordHash,
  });

  console.log('Admin account created successfully.');
}

createAdmin()
  .catch((error) => {
    console.error('Admin setup failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sequelize.close();
  });
