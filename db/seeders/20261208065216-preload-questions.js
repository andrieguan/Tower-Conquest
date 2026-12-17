'use strict';

const QUESTIONS = [
  {
    question_text: 'What does CPU stand for?',
    choices: [
      'Central Processing Unit',
      'Computer Personal Unit',
      'Central Program Utility',
      'Control Processing User',
    ],
    correct_answer_index: 0,
  },
  {
    question_text: 'Which language is commonly used for web page structure?',
    choices: ['Python', 'HTML', 'Java', 'C++'],
    correct_answer_index: 1,
  },
  {
    question_text: 'Which data structure follows FIFO?',
    choices: ['Stack', 'Tree', 'Queue', 'Graph'],
    correct_answer_index: 2,
  },
  {
    question_text: 'What does RAM stand for?',
    choices: [
      'Read Access Memory',
      'Random Access Memory',
      'Run Active Memory',
      'Remote Application Module',
    ],
    correct_answer_index: 1,
  },
  {
    question_text: 'Which symbol is commonly used for assignment in JavaScript?',
    choices: ['==', '=', '!=', '==='],
    correct_answer_index: 1,
  },
  {
    question_text: 'Which of these is a relational database management system?',
    choices: ['PostgreSQL', 'HTML', 'CSS', 'Photoshop'],
    correct_answer_index: 0,
  },
  {
    question_text: 'What does CSS stand for?',
    choices: [
      'Computer Style System',
      'Creative Styling Software',
      'Cascading Style Sheets',
      'Colorful Style Syntax',
    ],
    correct_answer_index: 2,
  },
  {
    question_text: 'Which loop checks its condition before executing its body?',
    choices: ['do-while', 'while', 'Both always execute first', 'None'],
    correct_answer_index: 1,
  },
  {
    question_text: 'What is the main purpose of a primary key in a database?',
    choices: [
      'To identify each record uniquely',
      'To store images',
      'To delete duplicate tables',
      'To connect to the internet',
    ],
    correct_answer_index: 0,
  },
  {
    question_text: 'Which protocol is commonly used for secure web communication?',
    choices: ['FTP', 'HTTP', 'HTTPS', 'SMTP'],
    correct_answer_index: 2,
  },
];

async function rows(queryInterface, sql, replacements, transaction) {
  const [result] = await queryInterface.sequelize.query(sql, {
    replacements,
    transaction,
  });
  return result;
}

function sameChoices(actual, expected) {
  const values = typeof actual === 'string' ? JSON.parse(actual) : actual;
  return Array.isArray(values)
    && values.length === expected.length
    && values.every((value, index) => value === expected[index]);
}

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const definition of QUESTIONS) {
        const matches = await rows(queryInterface,
          `SELECT question_id, choices, correct_answer_index FROM questions
           WHERE question_set_id IS NULL AND question_text = :questionText`,
          { questionText: definition.question_text }, transaction);
        if (matches.length > 1) {
          throw new Error(`Multiple legacy seed matches for: ${definition.question_text}`);
        }

        let question = matches[0] || null;
        let created = false;
        if (!question) {
          const now = new Date();
          await queryInterface.bulkInsert('questions', [{
            question_set_id: null,
            position: null,
            question_text: definition.question_text,
            choices: JSON.stringify(definition.choices),
            correct_answer_index: definition.correct_answer_index,
            created_at: now,
            updated_at: now,
          }], { transaction });
          const inserted = await rows(queryInterface,
            `SELECT question_id, choices, correct_answer_index FROM questions
             WHERE question_set_id IS NULL AND question_text = :questionText`,
            { questionText: definition.question_text }, transaction);
          if (inserted.length !== 1) {
            throw new Error(`Could not identify the inserted legacy seed question: ${definition.question_text}`);
          }
          [question] = inserted;
          created = true;
        } else if (!sameChoices(question.choices, definition.choices)
          || Number(question.correct_answer_index) !== definition.correct_answer_index) {
          throw new Error(`Existing legacy question conflicts with seed content: ${definition.question_text}`);
        }

        const existingChoices = await rows(queryInterface,
          `SELECT choice_text, position, is_correct FROM question_choices
           WHERE question_id = :questionId ORDER BY position ASC, choice_id ASC`,
          { questionId: question.question_id }, transaction);

        if (!existingChoices.length || created) {
          const existingByPosition = new Map(existingChoices.map((choice) => [Number(choice.position), choice]));
          for (let index = 0; index < definition.choices.length; index += 1) {
            const position = index + 1;
            const expected = {
              choice_text: definition.choices[index],
              is_correct: index === definition.correct_answer_index,
            };
            const existing = existingByPosition.get(position);
            if (existing) {
              if (existing.choice_text !== expected.choice_text || existing.is_correct !== expected.is_correct) {
                throw new Error(`Existing choices conflict with seed content: ${definition.question_text}`);
              }
              continue;
            }
            const now = new Date();
            await queryInterface.bulkInsert('question_choices', [{
              question_id: question.question_id,
              choice_text: expected.choice_text,
              position,
              is_correct: expected.is_correct,
              created_at: now,
              updated_at: now,
            }], { transaction });
          }
        }

        const completeChoices = await rows(queryInterface,
          `SELECT choice_text, position, is_correct FROM question_choices
           WHERE question_id = :questionId ORDER BY position ASC, choice_id ASC`,
          { questionId: question.question_id }, transaction);
        if (completeChoices.length !== definition.choices.length
          || definition.choices.some((choiceText, index) => {
            const actual = completeChoices[index];
            return !actual
              || Number(actual.position) !== index + 1
              || actual.choice_text !== choiceText
              || actual.is_correct !== (index === definition.correct_answer_index);
          })) {
          throw new Error(`Complete choice list conflicts with seed content: ${definition.question_text}`);
        }
      }
    });
  },

  async down(queryInterface) {
    const texts = QUESTIONS.map((question) => question.question_text);
    await queryInterface.bulkDelete('questions', {
      question_set_id: null,
      question_text: texts,
    }, {});
  },
};
