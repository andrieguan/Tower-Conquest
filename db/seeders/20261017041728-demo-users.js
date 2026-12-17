
'use strict';

module.exports = {
  async up(queryInterface) {
    const now = new Date();

    const demoUsers = [
      {
        username: 'demo_player_1',
        school_id: 'SCH001',
        full_name: 'Demo Player One',
        email: 'demo1@example.com',
        role: 'player',
        created_at: now,
        updated_at: now
      },
      {
        username: 'demo_player_2',
        school_id: 'SCH002',
        full_name: 'Demo Player Two',
        email: 'demo2@example.com',
        role: 'host',
        created_at: now,
        updated_at: now
      },
      {
        username: 'demo_player_3',
        school_id: 'SCH003',
        full_name: 'Demo Player Three',
        email: 'demo3@example.com',
        role: 'player',
        created_at: now,
        updated_at: now
      }
    ];

    // Keep the demo account roles stable when this seeder is rerun. These
    // accounts are local fixtures; a prior PLAYER registration must not leave
    // the intended host account unable to create and control demo games.
    for (const user of demoUsers) {
      const [matches] = await queryInterface.sequelize.query(
        'SELECT user_id, school_id, role FROM users WHERE username = :username OR school_id = :school_id',
        { replacements: { username: user.username, school_id: user.school_id } }
      );

      if (matches.length > 1) {
        throw new Error(`Demo account identity is ambiguous for ${user.school_id}.`);
      }

      if (matches.length === 0) {
        await queryInterface.bulkInsert('users', [user], {});
        continue;
      }

      const [existing] = matches;
      if (existing.school_id !== user.school_id) {
        throw new Error(`Demo username ${user.username} is already assigned to another school ID.`);
      }

      if (existing.role !== user.role) {
        await queryInterface.bulkUpdate(
          'users',
          { role: user.role },
          { user_id: existing.user_id }
        );
      }
    }

    // Ensure game_settings has at least one row.
    const [settings] = await queryInterface.sequelize.query(
      'SELECT setting_id FROM game_settings LIMIT 1'
    );

    if (settings.length === 0) {
      await queryInterface.bulkInsert('game_settings', [{
        music_volume: 80,
        sfx_volume: 100,
        is_muted: false,
        created_at: new Date(),
        updated_at: new Date()
      }], {});
    }

    // Ensure leaderboard has at least one row.
    const [leaderboardRows] = await queryInterface.sequelize.query(
      'SELECT leaderboard_id FROM leaderboard LIMIT 1'
    );

    if (leaderboardRows.length === 0) {
      await queryInterface.bulkInsert('leaderboard', [{
        player_name: 'Demo Player One',
        score: 100,
        level_reached: 3,
        created_at: new Date(),
        updated_at: new Date()
      }], {});
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('users', {
      username: [
        'demo_player_1',
        'demo_player_2',
        'demo_player_3'
      ]
    }, {});
  }
};
