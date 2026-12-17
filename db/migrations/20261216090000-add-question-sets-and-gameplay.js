'use strict';

/**
 * Adds the Week 13 question-set and live-game data without removing or
 * rewriting the existing Question Bank columns. The JSON choices and answer
 * index remain available to older clients; question_choices is the normalized
 * source used by gameplay.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable('question_sets', {
        question_set_id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        owner_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'users', key: 'user_id' },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT',
        },
        title: { type: Sequelize.STRING(160), allowNull: false },
        description: { type: Sequelize.TEXT, allowNull: true },
        cover_image_path: { type: Sequelize.STRING(255), allowNull: true },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
      }, { transaction });

      await queryInterface.addColumn('questions', 'question_set_id', {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'question_sets', key: 'question_set_id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      }, { transaction });
      await queryInterface.addColumn('questions', 'position', {
        type: Sequelize.INTEGER,
        allowNull: true,
      }, { transaction });

      await queryInterface.createTable('question_choices', {
        choice_id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        question_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'questions', key: 'question_id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        choice_text: { type: Sequelize.TEXT, allowNull: false },
        position: { type: Sequelize.INTEGER, allowNull: false },
        is_correct: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
      }, { transaction });

      // Convert existing JSON choices while retaining the original columns.
      await queryInterface.sequelize.query(`
        INSERT INTO question_choices
          (question_id, choice_text, position, is_correct, created_at, updated_at)
        SELECT q.question_id, c.choice_text, c.position,
          (q.correct_answer_index = c.position - 1), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        FROM questions q
        CROSS JOIN LATERAL jsonb_array_elements_text(q.choices)
          WITH ORDINALITY AS c(choice_text, position)
      `, { transaction });

      await queryInterface.addIndex('questions', ['question_set_id', 'position'], {
        name: 'questions_set_position_unique',
        unique: true,
        where: { question_set_id: { [Sequelize.Op.ne]: null } },
        transaction,
      });
      await queryInterface.addIndex('question_choices', ['question_id', 'position'], {
        name: 'question_choices_position_unique', unique: true, transaction,
      });
      await queryInterface.addIndex('question_choices', ['question_id', 'choice_id'], {
        name: 'question_choices_question_choice_unique', unique: true, transaction,
      });
      await queryInterface.addIndex('question_choices', ['question_id'], {
        name: 'question_choices_question_id_idx', transaction,
      });
      await queryInterface.addIndex('question_choices', ['question_id'], {
        name: 'question_choices_one_correct_unique',
        unique: true,
        where: { is_correct: true },
        transaction,
      });

      await queryInterface.addColumn('game_sessions', 'host_id', {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'user_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      }, { transaction });
      await queryInterface.addColumn('game_sessions', 'question_set_id', {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'question_sets', key: 'question_set_id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      }, { transaction });
      await queryInterface.addColumn('game_sessions', 'current_position', {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      }, { transaction });
      await queryInterface.addColumn('game_sessions', 'question_started_at', {
        type: Sequelize.DATE,
        allowNull: true,
      }, { transaction });

      await queryInterface.createTable('player_answers', {
        answer_id: {
          type: Sequelize.INTEGER,
          primaryKey: true,
          autoIncrement: true,
          allowNull: false,
        },
        game_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'game_sessions', key: 'game_id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        player_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'players', key: 'player_id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        question_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'questions', key: 'question_id' },
          onUpdate: 'CASCADE',
          onDelete: 'CASCADE',
        },
        choice_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: 'question_choices', key: 'choice_id' },
          onUpdate: 'CASCADE',
          onDelete: 'RESTRICT',
        },
        elapsed_ms: { type: Sequelize.INTEGER, allowNull: false },
        is_correct: { type: Sequelize.BOOLEAN, allowNull: false },
        points_awarded: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        answered_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
      }, { transaction });

      await queryInterface.addIndex('player_answers', ['player_id', 'question_id'], {
        name: 'player_answers_one_per_question_unique', unique: true, transaction,
      });
      await queryInterface.addIndex('player_answers', ['game_id'], {
        name: 'player_answers_game_id_idx', transaction,
      });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Keep Question Bank content intact when rolling this migration back.
      await queryInterface.sequelize.query(`
        UPDATE questions q
        SET choices = rebuilt.choices,
            correct_answer_index = rebuilt.correct_answer_index
        FROM (
          SELECT question_id,
            jsonb_agg(choice_text ORDER BY position) AS choices,
            (array_agg(position ORDER BY position) FILTER (WHERE is_correct))[1] - 1
              AS correct_answer_index
          FROM question_choices
          GROUP BY question_id
        ) rebuilt
        WHERE q.question_id = rebuilt.question_id
      `, { transaction });

      await queryInterface.dropTable('player_answers', { transaction });
      await queryInterface.removeColumn('game_sessions', 'question_started_at', { transaction });
      await queryInterface.removeColumn('game_sessions', 'current_position', { transaction });
      await queryInterface.removeColumn('game_sessions', 'question_set_id', { transaction });
      await queryInterface.removeColumn('game_sessions', 'host_id', { transaction });
      await queryInterface.dropTable('question_choices', { transaction });
      await queryInterface.removeColumn('questions', 'position', { transaction });
      await queryInterface.removeColumn('questions', 'question_set_id', { transaction });
      await queryInterface.dropTable('question_sets', { transaction });
    });
  },
};
