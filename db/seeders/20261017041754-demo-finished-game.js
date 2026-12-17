
'use strict';

const SESSION_CODE = '123456';
const DEMO_GAME_NAME = 'Demo Tower Conquest [tower-conquest-seed:demo-finished-game:v1]';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const now = new Date();

      let [games] = await queryInterface.sequelize.query(
        'SELECT game_id, game_name, status, host_id, question_set_id FROM game_sessions WHERE session_code = :sessionCode',
        { replacements: { sessionCode: SESSION_CODE }, transaction }
      );

      if (games.length > 1) {
        throw new Error('Demo session code 123456 is ambiguous; refusing to modify it.');
      }

      if (games.length === 0) {
        await queryInterface.bulkInsert('game_sessions', [{
          session_code: SESSION_CODE,
          game_name: DEMO_GAME_NAME,
          status: 'CLOSED',
          host_id: null,
          question_set_id: null,
          started_at: new Date(now.getTime() - 10 * 60 * 1000),
          ended_at: now,
          created_at: now,
          updated_at: now,
        }], { transaction });

        [games] = await queryInterface.sequelize.query(
          'SELECT game_id, game_name, status, host_id, question_set_id FROM game_sessions WHERE session_code = :sessionCode',
          { replacements: { sessionCode: SESSION_CODE }, transaction }
        );
      }

      const game = games[0];
      if (game.game_name !== DEMO_GAME_NAME
        || game.status !== 'CLOSED'
        || game.host_id !== null
        || game.question_set_id !== null) {
        throw new Error('Session code 123456 is not the reserved demo fixture; refusing to modify it.');
      }

      const [users] = await queryInterface.sequelize.query(
        `SELECT user_id, username FROM users
         WHERE username IN ('demo_player_1', 'demo_player_2', 'demo_player_3')`,
        { transaction }
      );

      if (users.length !== 3) {
        throw new Error('Expected the three demo users before seeding the demo game.');
      }

      const scores = {
        demo_player_1: 100,
        demo_player_2: 80,
        demo_player_3: 60,
      };

      for (const user of users) {
        const [existing] = await queryInterface.sequelize.query(
          `SELECT player_id FROM players
           WHERE game_id = :gameId AND user_id = :userId`,
          { replacements: { gameId: game.game_id, userId: user.user_id }, transaction }
        );

        if (existing.length === 0) {
          await queryInterface.bulkInsert('players', [{
            game_id: game.game_id,
            user_id: user.user_id,
            nickname: user.username,
            score: scores[user.username],
            completed: true,
            created_at: now,
            updated_at: now,
          }], { transaction });
        }
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const [games] = await queryInterface.sequelize.query(
        `SELECT game_id FROM game_sessions
         WHERE session_code = :sessionCode AND game_name = :gameName
           AND status = 'CLOSED' AND host_id IS NULL AND question_set_id IS NULL`,
        { replacements: { sessionCode: SESSION_CODE, gameName: DEMO_GAME_NAME }, transaction }
      );
      if (games.length !== 1) return;

      const [users] = await queryInterface.sequelize.query(
        `SELECT user_id FROM users
         WHERE username IN ('demo_player_1', 'demo_player_2', 'demo_player_3')`,
        { transaction }
      );
      if (users.length) {
        const userIds = users.map((user) => user.user_id);
        await queryInterface.sequelize.query(
          `DELETE FROM players p
           WHERE p.game_id = :gameId AND p.user_id IN (:userIds)
             AND NOT EXISTS (SELECT 1 FROM player_answers a WHERE a.player_id = p.player_id)`,
          { replacements: { gameId: games[0].game_id, userIds }, transaction }
        );
      }

      const [remainingPlayers] = await queryInterface.sequelize.query(
        'SELECT player_id FROM players WHERE game_id = :gameId LIMIT 1',
        { replacements: { gameId: games[0].game_id }, transaction }
      );
      const [remainingAnswers] = await queryInterface.sequelize.query(
        'SELECT answer_id FROM player_answers WHERE game_id = :gameId LIMIT 1',
        { replacements: { gameId: games[0].game_id }, transaction }
      );
      if (!remainingPlayers.length && !remainingAnswers.length) {
        await queryInterface.bulkDelete('game_sessions', {
          game_id: games[0].game_id,
          session_code: SESSION_CODE,
          game_name: DEMO_GAME_NAME,
        }, { transaction });
      }
    });
  }
};
