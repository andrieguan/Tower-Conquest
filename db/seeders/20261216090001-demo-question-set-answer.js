'use strict';

const SET_TITLE = 'Tower-Conquest Demo Question Set';
const SET_DESCRIPTION = 'Reserved seed fixture marker: tower-conquest:demo-question-set-answer:v1';
const QUESTION_TEXT = 'Which protocol resolves domain names?';
const SESSION_CODE = '654321';
const GAME_NAME = 'Tower-Conquest Seeded Demo Game';
const CHOICES = [
  { choice_text: 'DNS', position: 1, is_correct: true },
  { choice_text: 'DHCP', position: 2, is_correct: false },
];

async function first(queryInterface, sql, replacements, transaction) {
  const [rows] = await queryInterface.sequelize.query(sql, {
    replacements,
    transaction,
  });
  return rows[0] || null;
}

async function matchingQuestionSets(queryInterface, ownerId, transaction) {
  const [rows] = await queryInterface.sequelize.query(
    `SELECT question_set_id, description FROM question_sets
     WHERE owner_id = :ownerId AND title = :title`,
    { replacements: { ownerId, title: SET_TITLE }, transaction }
  );
  return rows;
}

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const owner = await first(queryInterface,
        'SELECT user_id FROM users WHERE username = :username',
        { username: 'demo_player_2' }, transaction);
      const playerUser = await first(queryInterface,
        'SELECT user_id, username FROM users WHERE username = :username',
        { username: 'demo_player_1' }, transaction);
      if (!owner || !playerUser) {
        throw new Error('Demo question-set/game seeding requires demo_player_1 and demo_player_2 users.');
      }

      let matchingSets = await matchingQuestionSets(queryInterface, owner.user_id, transaction);
      if (matchingSets.length > 1) {
        throw new Error('Demo question-set lookup is ambiguous; refusing to reuse records.');
      }
      let questionSet = matchingSets[0] || null;
      if (!questionSet) {
        const now = new Date();
        await queryInterface.bulkInsert('question_sets', [{
          owner_id: owner.user_id,
          title: SET_TITLE,
          description: SET_DESCRIPTION,
          cover_image_path: null,
          created_at: now,
          updated_at: now,
        }], { transaction });
        matchingSets = await matchingQuestionSets(queryInterface, owner.user_id, transaction);
        if (matchingSets.length !== 1) {
          throw new Error('Demo question-set fixture could not be identified uniquely.');
        }
        questionSet = matchingSets[0];
      }
      if (questionSet.description !== SET_DESCRIPTION) {
        throw new Error('Question-set title is already used by a non-seed fixture.');
      }

      let questionCreated = false;
      let question = await first(queryInterface,
        `SELECT question_id, position, choices, correct_answer_index FROM questions
         WHERE question_set_id = :setId AND question_text = :questionText`,
        { setId: questionSet.question_set_id, questionText: QUESTION_TEXT }, transaction);
      if (!question) {
        const now = new Date();
        await queryInterface.bulkInsert('questions', [{
          question_set_id: questionSet.question_set_id,
          position: 1,
          question_text: QUESTION_TEXT,
          choices: JSON.stringify(CHOICES.map((choice) => choice.choice_text)),
          correct_answer_index: 0,
          created_at: now,
          updated_at: now,
        }], { transaction });
        question = await first(queryInterface,
          `SELECT question_id, position, choices, correct_answer_index FROM questions
           WHERE question_set_id = :setId AND question_text = :questionText`,
          { setId: questionSet.question_set_id, questionText: QUESTION_TEXT }, transaction);
        questionCreated = true;
      }
      const storedJsonChoices = typeof question.choices === 'string'
        ? JSON.parse(question.choices)
        : question.choices;
      if (Number(question.position) !== 1
        || Number(question.correct_answer_index) !== 0
        || JSON.stringify(storedJsonChoices) !== JSON.stringify(CHOICES.map((choice) => choice.choice_text))) {
        throw new Error('Demo question conflicts with the stable seed fixture.');
      }

      if (questionCreated) {
        const now = new Date();
        await queryInterface.bulkInsert('question_choices', CHOICES.map((choice) => ({
          question_id: question.question_id,
          ...choice,
          created_at: now,
          updated_at: now,
        })), { transaction });
      }

      const [storedChoices] = await queryInterface.sequelize.query(
        `SELECT choice_text, position, is_correct FROM question_choices
         WHERE question_id = :questionId ORDER BY position ASC, choice_id ASC`,
        { replacements: { questionId: question.question_id }, transaction }
      );
      if (storedChoices.length !== CHOICES.length
        || CHOICES.some((expected, index) => {
          const actual = storedChoices[index];
          return !actual
            || Number(actual.position) !== expected.position
            || actual.choice_text !== expected.choice_text
            || actual.is_correct !== expected.is_correct;
        })) {
        throw new Error('Demo question choices conflict with the complete stable seed fixture.');
      }

      let game = await first(queryInterface,
        `SELECT game_id, host_id, question_set_id, game_name, status
         FROM game_sessions WHERE session_code = :sessionCode`,
        { sessionCode: SESSION_CODE }, transaction);
      if (!game) {
        const now = new Date();
        await queryInterface.bulkInsert('game_sessions', [{
          session_code: SESSION_CODE,
          game_name: GAME_NAME,
          status: 'CLOSED',
          host_id: owner.user_id,
          question_set_id: questionSet.question_set_id,
          current_position: 1,
          question_started_at: new Date(now.getTime() - 1000),
          started_at: new Date(now.getTime() - 1000),
          ended_at: now,
          created_at: now,
          updated_at: now,
        }], { transaction });
        game = await first(queryInterface,
          `SELECT game_id, host_id, question_set_id, game_name, status
           FROM game_sessions WHERE session_code = :sessionCode`,
          { sessionCode: SESSION_CODE }, transaction);
      }
      if (Number(game.host_id) !== Number(owner.user_id)
        || Number(game.question_set_id) !== Number(questionSet.question_set_id)
        || game.game_name !== GAME_NAME
        || game.status !== 'CLOSED') {
        throw new Error('Demo session code 654321 is already used by a different session.');
      }

      let player = await first(queryInterface,
        `SELECT player_id, score, completed FROM players WHERE game_id = :gameId AND user_id = :userId`,
        { gameId: game.game_id, userId: playerUser.user_id }, transaction);
      if (!player) {
        const now = new Date();
        await queryInterface.bulkInsert('players', [{
          game_id: game.game_id,
          user_id: playerUser.user_id,
          nickname: playerUser.username,
          score: 1000,
          completed: true,
          created_at: now,
          updated_at: now,
        }], { transaction });
        player = await first(queryInterface,
          `SELECT player_id, score, completed FROM players WHERE game_id = :gameId AND user_id = :userId`,
          { gameId: game.game_id, userId: playerUser.user_id }, transaction);
      }
      if (Number(player.score) !== 1000 || player.completed !== true) {
        throw new Error('Demo player seat conflicts with the stable seed fixture.');
      }

      const correctChoice = await first(queryInterface,
        `SELECT choice_id FROM question_choices
         WHERE question_id = :questionId AND position = 1 AND is_correct = true`,
        { questionId: question.question_id }, transaction);
      const answer = await first(queryInterface,
        `SELECT answer_id, game_id, choice_id, elapsed_ms, is_correct, points_awarded
         FROM player_answers WHERE player_id = :playerId AND question_id = :questionId`,
        { playerId: player.player_id, questionId: question.question_id }, transaction);
      if (answer) {
        if (Number(answer.game_id) !== Number(game.game_id)
          || Number(answer.choice_id) !== Number(correctChoice.choice_id)
          || Number(answer.elapsed_ms) !== 0
          || answer.is_correct !== true
          || Number(answer.points_awarded) !== 1000) {
          throw new Error('Demo player answer conflicts with the stable seed fixture.');
        }
        return;
      }

      const now = new Date();
      await queryInterface.bulkInsert('player_answers', [{
        game_id: game.game_id,
        player_id: player.player_id,
        question_id: question.question_id,
        choice_id: correctChoice.choice_id,
        elapsed_ms: 0,
        is_correct: true,
        points_awarded: 1000,
        answered_at: now,
        created_at: now,
        updated_at: now,
      }], { transaction });
    });
  },

  // Seed rows are retained on undo to avoid deleting data that may have been
  // reused after initial seeding. The up operation is idempotent.
  async down() {},
};
