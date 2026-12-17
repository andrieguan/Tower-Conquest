'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { app, request } = require('../setup/helpers');
const {
  User,
  QuestionSet,
  GameSession,
  QuestionChoice,
  Player,
} = require('../../src/models');
const gameInfo = require('../../src/config/game-info');
const token = require('../../src/security/token');

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==',
  'base64'
);

describe('Question sets and gameplay API', () => {
  let host;
  let playerOne;
  let playerTwo;
  let outsiderAdmin;
  let hostAuth;
  let playerOneAuth;
  let playerTwoAuth;
  let outsiderAdminAuth;
  let setId;
  let questionOneId;
  let questionTwoId;
  let sessionCode;
  let uploadedCover;
  let consoleError;
  const ownedUsers = [];

  async function createUser(role, label) {
    const suffix = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
    const user = await User.create({
      username: `T13${label}${suffix}`,
      school_id: `T13-${label}-${suffix}`,
      full_name: `Week 13 ${label}`,
      email: `t13-${label}-${suffix}@example.test`,
      role,
      password_hash: null,
    });
    ownedUsers.push(user);
    return user;
  }

  function auth(userToken) { return `Bearer ${userToken}`; }

  beforeAll(async () => {
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    host = await createUser('HOST', 'HOST');
    playerOne = await createUser('PLAYER', 'P1');
    playerTwo = await createUser('PLAYER', 'P2');
    outsiderAdmin = await createUser('ADMIN', 'OUTSIDER');
    hostAuth = token.issue(host);
    playerOneAuth = token.issue(playerOne);
    playerTwoAuth = token.issue(playerTwo);
    outsiderAdminAuth = token.issue(outsiderAdmin);

    const set = await request(app)
      .post('/api/v1/question-sets')
      .set('Authorization', auth(hostAuth))
      .send({ title: `Week 13 ${Date.now()}`, description: 'API test question set' });
    if (set.status !== 201) throw new Error(`Question set fixture failed: ${set.status}`);
    setId = set.body.data.question_set_id;

    const first = await request(app)
      .post(`/api/v1/question-sets/${setId}/questions`)
      .set('Authorization', auth(hostAuth))
      .send({ question_text: 'What is 2 + 2?', choices: ['4', '3', '5', '6'], correct_answer_index: 0 });
    if (first.status !== 201) throw new Error(`Question fixture failed: ${first.status}`);
    questionOneId = first.body.data.question_id;

    const second = await request(app)
      .post(`/api/v1/question-sets/${setId}/questions`)
      .set('Authorization', auth(hostAuth))
      .send({ question_text: 'What is 3 + 3?', choices: ['5', '6', '7', '8'], correct_answer_index: 1 });
    if (second.status !== 201) throw new Error(`Second question fixture failed: ${second.status}`);
    questionTwoId = second.body.data.question_id;
  });

  afterAll(async () => {
    // The upload response is normally captured by the test. If an assertion
    // fails after the service persisted the cover but before that assignment,
    // recover only this run's question-set path before removing its row.
    let coverToRemove = uploadedCover;
    if (!coverToRemove && setId) {
      const set = await QuestionSet.findByPk(setId, { attributes: ['cover_image_path'] });
      coverToRemove = set?.cover_image_path;
    }

    if (host) {
      await GameSession.destroy({ where: { host_id: host.user_id } });
      await QuestionSet.destroy({ where: { owner_id: host.user_id } });
    }
    if (coverToRemove) {
      await fs.unlink(path.resolve(__dirname, '../../uploads/covers', path.basename(coverToRemove))).catch(() => {});
    }
    for (const user of ownedUsers) await user.destroy();
    consoleError?.mockRestore();
  });

  test('question-set CRUD is owner-only, paged, and hides answer keys', async () => {
    const otherSet = await request(app)
      .get(`/api/v1/question-sets/${setId}?include=questions`)
      .set('Authorization', auth(playerOneAuth));
    expect(otherSet.status).toBe(403);
    expect(otherSet.body.error.code).toBe('NOT_QUESTION_SET_OWNER');

    const page = await request(app)
      .get(`/api/v1/question-sets/${setId}/questions?page=1&limit=1`)
      .set('Authorization', auth(hostAuth));
    expect(page.status).toBe(200);
    expect(page.body.meta).toMatchObject({ page: 1, limit: 1, total: 2, pages: 2 });
    expect(page.body.data).toHaveLength(1);
    expect(page.body.data[0].correct_answer_index).toBeUndefined();

    const searched = await request(app)
      .get(`/api/v1/question-sets/${setId}/questions?q=2%20%2B`)
      .set('Authorization', auth(hostAuth));
    expect(searched.status).toBe(200);
    expect(searched.body.meta.total).toBe(1);

    const included = await request(app)
      .get(`/api/v1/question-sets/${setId}?include=questions`)
      .set('Authorization', auth(hostAuth));
    expect(included.status).toBe(200);
    expect(included.body.data.questions).toHaveLength(2);
    expect(included.body.data.questions[0].correct_answer_index).toBeUndefined();

    const updatedSet = await request(app)
      .patch(`/api/v1/question-sets/${setId}`)
      .set('Authorization', auth(hostAuth))
      .send({ description: 'Updated before use' });
    expect(updatedSet.status).toBe(200);

    const updatedQuestion = await request(app)
      .patch(`/api/v1/questions/${questionOneId}`)
      .set('Authorization', auth(hostAuth))
      .send({ question_text: 'What is 2 plus 2?' });
    expect(updatedQuestion.status).toBe(200);
    expect(updatedQuestion.body.data.position).toBe(1);

    const invalidCorrectChoice = await request(app)
      .post(`/api/v1/question-sets/${setId}/questions`)
      .set('Authorization', auth(hostAuth))
      .send({ question_text: 'Invalid index', choices: ['A', 'B'], correct_answer_index: 2 });
    expect(invalidCorrectChoice.status).toBe(400);
    expect(invalidCorrectChoice.body.error.code).toBe('INVALID_CORRECT_ANSWER');

    const disposable = await request(app)
      .post('/api/v1/question-sets')
      .set('Authorization', auth(hostAuth))
      .send({ title: 'Disposable set' });
    const removed = await request(app)
      .delete(`/api/v1/question-sets/${disposable.body.data.question_set_id}`)
      .set('Authorization', auth(hostAuth));
    expect(removed.status).toBe(200);
  });

  test('cover upload accepts PNG, rejects invalid type and enforces the 1 MB limit', async () => {
    const uploaded = await request(app)
      .put(`/api/v1/question-sets/${setId}/cover`)
      .set('Authorization', auth(hostAuth))
      .attach('cover', png, { filename: 'client-name.png', contentType: 'image/png' });
    expect(uploaded.status).toBe(200);
    expect(uploaded.body.data.cover_image_path).toMatch(/^\/uploads\/covers\/[0-9a-f-]+\.png$/i);
    uploadedCover = uploaded.body.data.cover_image_path;

    const served = await request(app).get(uploadedCover);
    expect(served.status).toBe(200);

    const wrongType = await request(app)
      .put(`/api/v1/question-sets/${setId}/cover`)
      .set('Authorization', auth(hostAuth))
      .attach('cover', Buffer.from('not an image'), { filename: 'cover.svg', contentType: 'image/svg+xml' });
    expect(wrongType.status).toBe(400);
    expect(wrongType.body.error.code).toBe('INVALID_COVER_TYPE');

    const notOwner = await request(app)
      .put(`/api/v1/question-sets/${setId}/cover`)
      .set('Authorization', auth(playerOneAuth))
      .attach('cover', png, { filename: 'cover.png', contentType: 'image/png' });
    expect(notOwner.status).toBe(403);
    expect(notOwner.body.error.code).toBe('NOT_QUESTION_SET_OWNER');

    const tooLarge = await request(app)
      .put(`/api/v1/question-sets/${setId}/cover`)
      .set('Authorization', auth(hostAuth))
      .attach('cover', Buffer.alloc(1024 * 1024 + 1), { filename: 'large.png', contentType: 'image/png' });
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe('COVER_TOO_LARGE');
  });

  test('a complete game protects timing, answers, scoring, duplicates, progression and results', async () => {
    const created = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', auth(hostAuth))
      .send({ game_name: 'Week 13 API game', question_set_id: setId });
    expect(created.status).toBe(201);
    sessionCode = created.body.data.session_code;
    expect(sessionCode).toMatch(/^[0-9]{6}$/);

    const anonymousDetails = await request(app).get(`/api/v1/sessions/${sessionCode}`);
    expect(anonymousDetails.status).toBe(401);
    const hostDetails = await request(app)
      .get(`/api/v1/sessions/${sessionCode}`)
      .set('Authorization', auth(hostAuth));
    expect(hostDetails.status).toBe(200);
    const outsiderDetails = await request(app)
      .get(`/api/v1/sessions/${sessionCode}`)
      .set('Authorization', auth(outsiderAdminAuth));
    expect(outsiderDetails.status).toBe(403);
    expect(outsiderDetails.body.error.code).toBe('NOT_SESSION_MEMBER');
    expect(outsiderDetails.body.data).toBeUndefined();

    const frozenSet = await request(app)
      .patch(`/api/v1/question-sets/${setId}`)
      .set('Authorization', auth(hostAuth))
      .send({ title: 'Cannot change now' });
    expect(frozenSet.status).toBe(409);
    expect(frozenSet.body.error.code).toBe('QUESTION_SET_IN_USE');

    const lateQuestionEdit = await request(app)
      .delete(`/api/v1/questions/${questionOneId}`)
      .set('Authorization', auth(hostAuth));
    expect(lateQuestionEdit.status).toBe(409);

    const lateSetDelete = await request(app)
      .delete(`/api/v1/question-sets/${setId}`)
      .set('Authorization', auth(hostAuth));
    expect(lateSetDelete.status).toBe(409);
    expect(lateSetDelete.body.error.code).toBe('QUESTION_SET_IN_USE');

    const joinOne = await request(app)
      .post(`/api/v1/sessions/${sessionCode}/players`)
      .set('Authorization', auth(playerOneAuth));
    expect(joinOne.status).toBe(201);
    const rejoinOne = await request(app)
      .post(`/api/v1/sessions/${sessionCode}/players`)
      .set('Authorization', auth(playerOneAuth));
    expect(rejoinOne.status).toBe(200);
    const joinTwo = await request(app)
      .post(`/api/v1/sessions/${sessionCode}/players`)
      .set('Authorization', auth(playerTwoAuth));
    expect(joinTwo.status).toBe(201);

    const seatedDetails = await request(app)
      .get(`/api/v1/sessions/${sessionCode}`)
      .set('Authorization', auth(playerOneAuth));
    expect(seatedDetails.status).toBe(200);
    expect(seatedDetails.body.data.players).toHaveLength(2);

    const started = await request(app)
      .patch(`/api/v1/sessions/${sessionCode}`)
      .set('Authorization', auth(hostAuth))
      .send({ status: 'RUNNING' });
    expect(started.status).toBe(200);
    expect(started.body.data.current_position).toBe(1);
    expect(started.body.data.question_started_at).toBeTruthy();

    const hostAnswer = await request(app)
      .post(`/api/v1/sessions/${sessionCode}/answers`)
      .set('Authorization', auth(hostAuth))
      .send({ question_id: questionOneId, choice_id: 1 });
    expect(hostAnswer.status).toBe(403);
    expect(hostAnswer.body.error.code).toBe('PLAYER_NOT_SEATED');

    const current = await request(app)
      .get(`/api/v1/sessions/${sessionCode}/question`)
      .set('Authorization', auth(playerOneAuth));
    expect(current.status).toBe(200);
    expect(current.body.data.question.question_id).toBe(questionOneId);
    expect(current.body.data.question.is_correct).toBeUndefined();
    current.body.data.question.choices.forEach((choice) => expect(choice.is_correct).toBeUndefined());
    const correctChoiceOne = current.body.data.question.choices[0];
    const wrongChoiceOne = current.body.data.question.choices[1];

    const forgedScore = await request(app)
      .post(`/api/v1/sessions/${sessionCode}/answers`)
      .set('Authorization', auth(playerOneAuth))
      .send({ question_id: questionOneId, choice_id: correctChoiceOne.choice_id, points: 999999, elapsed_ms: 0 });
    expect(forgedScore.status).toBe(400);
    expect(forgedScore.body.error.code).toBe('INVALID_ANSWER');

    const wrong = await request(app)
      .post(`/api/v1/sessions/${sessionCode}/answers`)
      .set('Authorization', auth(playerOneAuth))
      .send({ question_id: questionOneId, choice_id: wrongChoiceOne.choice_id });
    expect(wrong.status).toBe(201);
    expect(wrong.body.data.points_awarded).toBe(0);

    const playerTwoFirstAnswer = await request(app)
      .post(`/api/v1/sessions/${sessionCode}/answers`)
      .set('Authorization', auth(playerTwoAuth))
      .send({ question_id: questionOneId, choice_id: correctChoiceOne.choice_id });
    expect(playerTwoFirstAnswer.status).toBe(201);

    const duplicate = await request(app)
      .post(`/api/v1/sessions/${sessionCode}/answers`)
      .set('Authorization', auth(playerOneAuth))
      .send({ question_id: questionOneId, choice_id: correctChoiceOne.choice_id });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('ALREADY_ANSWERED');

    const secondQuestionCorrectChoice = await QuestionChoice.findOne({
      where: { question_id: questionTwoId, is_correct: true },
    });
    const wrongQuestion = await request(app)
      .post(`/api/v1/sessions/${sessionCode}/answers`)
      .set('Authorization', auth(playerTwoAuth))
      .send({ question_id: questionTwoId, choice_id: secondQuestionCorrectChoice.choice_id });
    expect(wrongQuestion.status).toBe(409);
    expect(wrongQuestion.body.error.code).toBe('QUESTION_NOT_CURRENT');

    const notNext = await request(app)
      .patch(`/api/v1/sessions/${sessionCode}`)
      .set('Authorization', auth(hostAuth))
      .send({ current_position: 1 });
    expect(notNext.status).toBe(409);
    expect(notNext.body.error.code).toBe('NOT_NEXT_QUESTION');

    const advance = await request(app)
      .patch(`/api/v1/sessions/${sessionCode}`)
      .set('Authorization', auth(hostAuth))
      .send({ current_position: 2 });
    expect(advance.status).toBe(200);
    const questionTwo = await request(app)
      .get(`/api/v1/sessions/${sessionCode}/question`)
      .set('Authorization', auth(playerOneAuth));
    expect(questionTwo.body.data.question.question_id).toBe(questionTwoId);

    for (const [playerAuth, playerQuestion] of [[playerOneAuth, questionTwo], [playerTwoAuth, questionTwo]]) {
      const choice = playerQuestion.body.data.question.choices.find((item) => item.choice_id === secondQuestionCorrectChoice.choice_id);
      const answer = await request(app)
        .post(`/api/v1/sessions/${sessionCode}/answers`)
        .set('Authorization', auth(playerAuth))
        .send({ question_id: questionTwoId, choice_id: choice.choice_id });
      expect(answer.status).toBe(201);
      expect(answer.body.data.points_awarded).toBeGreaterThanOrEqual(0);
      expect(answer.body.data.points_awarded).toBeLessThanOrEqual(1000);
    }

    const currentLimit = await request(app)
      .patch(`/api/v1/sessions/${sessionCode}`)
      .set('Authorization', auth(hostAuth))
      .send({ current_position: 3 });
    expect(currentLimit.status).toBe(409);
    expect(currentLimit.body.error.code).toBe('NO_MORE_QUESTIONS');

    const leaderboard = await request(app)
      .get(`/api/v1/sessions/${sessionCode}/leaderboard?limit=10`)
      .set('Authorization', auth(playerOneAuth));
    expect(leaderboard.status).toBe(200);
    expect(leaderboard.body.data.players).toHaveLength(2);
    expect(leaderboard.body.data.players.map((player) => player.completed)).toEqual([true, true]);

    const hostLeaderboard = await request(app)
      .get(`/api/v1/sessions/${sessionCode}/leaderboard`)
      .set('Authorization', auth(hostAuth));
    expect(hostLeaderboard.status).toBe(200);
    const outsiderLeaderboard = await request(app)
      .get(`/api/v1/sessions/${sessionCode}/leaderboard`)
      .set('Authorization', auth(outsiderAdminAuth));
    expect(outsiderLeaderboard.status).toBe(403);
    expect(outsiderLeaderboard.body.error.code).toBe('NOT_SESSION_MEMBER');
    expect(outsiderLeaderboard.body.data).toBeUndefined();

    const closed = await request(app)
      .patch(`/api/v1/sessions/${sessionCode}`)
      .set('Authorization', auth(hostAuth))
      .send({ status: 'CLOSED' });
    expect(closed.status).toBe(200);

    const results = await request(app)
      .get('/api/v1/results')
      .set('X-Hub-Key', process.env.HUB_API_KEY);
    expect(results.status).toBe(200);
    const playedGame = results.body.results.find((game) => game.session_code === sessionCode);
    expect(playedGame).toBeDefined();
    expect(playedGame.players).toHaveLength(2);
    expect(playedGame.players.map((player) => player.completed)).toEqual([true, true]);
  });

  test('enforces the 30-seat limit atomically, excludes the host, and permits idempotent rejoin', async () => {
    const created = await request(app)
      .post('/api/v1/sessions')
      .set('Authorization', auth(hostAuth))
      .send({ game_name: 'Capacity API game', question_set_id: setId });
    expect(created.status).toBe(201);
    const capacitySessionCode = created.body.data.session_code;
    const gameId = created.body.data.game_id;

    const seatedUsers = [];
    for (let index = 0; index < gameInfo.max_players - 1; index += 1) {
      const user = await createUser('PLAYER', `CAP${index}`);
      seatedUsers.push(user);
      const joined = await request(app)
        .post(`/api/v1/sessions/${capacitySessionCode}/players`)
        .set('Authorization', auth(token.issue(user)));
      expect(joined.status).toBe(201);
    }

    expect(await Player.count({ where: { game_id: gameId } })).toBe(gameInfo.max_players - 1);
    const concurrentUsers = await Promise.all([
      createUser('PLAYER', 'RACEA'),
      createUser('PLAYER', 'RACEB'),
    ]);
    const attempts = await Promise.all(concurrentUsers.map((user) => request(app)
      .post(`/api/v1/sessions/${capacitySessionCode}/players`)
      .set('Authorization', auth(token.issue(user)))));

    expect(attempts.map((response) => response.status).sort()).toEqual([201, 409]);
    const rejected = attempts.find((response) => response.status === 409);
    expect(rejected.body.error.code).toBe('SESSION_FULL');
    expect(await Player.count({ where: { game_id: gameId } })).toBe(gameInfo.max_players);

    const successfulUserIndex = attempts.findIndex((response) => response.status === 201);
    const rejoin = await request(app)
      .post(`/api/v1/sessions/${capacitySessionCode}/players`)
      .set('Authorization', auth(token.issue(concurrentUsers[successfulUserIndex])));
    expect(rejoin.status).toBe(200);
    expect(await Player.count({ where: { game_id: gameId } })).toBe(gameInfo.max_players);
    expect(seatedUsers).toHaveLength(gameInfo.max_players - 1);
  });
});
