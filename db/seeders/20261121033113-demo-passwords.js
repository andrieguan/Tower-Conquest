
'use strict';

const bcrypt = require('bcryptjs');

module.exports = {
  async up(queryInterface) {
    const demoAccounts = [
      { school_id: 'SCH001', password: 'DemoPlayer123' },
      { school_id: 'SCH002', password: 'DemoHost123' },
      { school_id: 'SCH003', password: 'DemoPlayer123' },
    ];

    for (const account of demoAccounts) {
      const passwordHash = await bcrypt.hash(account.password, 10);

      await queryInterface.bulkUpdate(
        'users',
        { password_hash: passwordHash },
        {
          school_id: account.school_id,
          password_hash: null,
        }
      );
    }
  },

  // Do not erase existing account passwords during rollback.
  async down() {
    console.log(
      'No password hashes were removed. Restore them manually if rollback is required.'
    );
  },
};
