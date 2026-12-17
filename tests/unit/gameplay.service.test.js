'use strict';

jest.mock('../../src/repositories/gameplay.repository', () => ({
  findSet: jest.fn(),
  countQuestions: jest.fn(),
  createSession: jest.fn(),
  findSession: jest.fn(),
  updateSession: jest.fn(),
  countPlayers: jest.fn(),
  findPlayer: jest.fn(),
  createPlayer: jest.fn(),
  findPlayerAnswer: jest.fn(),
  createAnswer: jest.fn(),
  addScore: jest.fn(),
  getQuestionAt: jest.fn(),
  findChoice: jest.fn(),
  listPlayers: jest.fn(),
  answerCounts: jest.fn(),
  completePlayers: jest.fn(),
}));

jest.mock('../../src/models', () => ({
  sequelize: { transaction: jest.fn() },
}));

const repository = require('../../src/repositories/gameplay.repository');
const { sequelize } = require('../../src/models');
const service = require('../../src/services/gameplay.service');
const gameInfo = require('../../src/config/game-info');

describe('Gameplay service', () => {
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };

  beforeEach(() => {
    jest.clearAllMocks();
    sequelize.transaction.mockImplementation((work) => work(transaction));
  });

  test('awards module points for a fast correct answer and zero for wrong or late answers', () => {
    expect(service.pointsFor({ isCorrect: true, elapsedMs: 0 })).toBe(1000);
    expect(service.pointsFor({ isCorrect: true, elapsedMs: 10_000 })).toBe(750);
    expect(service.pointsFor({ isCorrect: true, elapsedMs: 20_000 })).toBe(500);
    expect(service.pointsFor({ isCorrect: true, elapsedMs: 20_001 })).toBe(0);
    expect(service.pointsFor({ isCorrect: false, elapsedMs: 1_000 })).toBe(0);
  });

  test('ties share a rank and incomplete players have no rank', () => {
    const ranked = service.rankPlayers([
      { nickname: 'B', score: 50, completed: true },
      { nickname: 'A', score: 50, completed: true },
      { nickname: 'C', score: 40, completed: true },
      { nickname: 'D', score: 100, completed: false },
    ]);
    expect(ranked.map(({ nickname, rank }) => [nickname, rank])).toEqual([
      ['D', null], ['A', 1], ['B', 1], ['C', 3],
    ]);
  });

  test('only the host can start and start initializes the first question timer', async () => {
    const session = { game_id: 4, host_id: 8, status: service.WAITING, question_set_id: 3 };
    repository.findSession.mockResolvedValue(session);
    repository.countPlayers.mockResolvedValue(1);
    repository.countQuestions.mockResolvedValue(2);
    repository.updateSession.mockImplementation(async (_session, changes) => ({ ...session, ...changes }));

    const started = await service.patchSession('123456', 8, { status: service.RUNNING });
    expect(started.status).toBe(service.RUNNING);
    expect(started.current_position).toBe(1);
    expect(started.started_at).toBeInstanceOf(Date);
    expect(started.question_started_at).toBeInstanceOf(Date);

    await expect(service.patchSession('123456', 9, { status: service.RUNNING }))
      .rejects.toMatchObject({ status: 403, code: 'NOT_SESSION_OWNER' });
  });

  test('refuses skipped positions and reports no more questions at the end', async () => {
    const session = { game_id: 4, host_id: 8, status: service.RUNNING, question_set_id: 3, current_position: 1 };
    repository.findSession.mockResolvedValue(session);
    repository.countQuestions.mockResolvedValue(2);

    await expect(service.patchSession('123456', 8, { current_position: 1 }))
      .rejects.toMatchObject({ status: 409, code: 'NOT_NEXT_QUESTION' });
    await expect(service.patchSession('123456', 8, { current_position: 3 }))
      .rejects.toMatchObject({ status: 409, code: 'NO_MORE_QUESTIONS' });
    expect(repository.updateSession).not.toHaveBeenCalled();
  });

  test('allows a new player below the session capacity', async () => {
    const session = { game_id: 4, status: service.WAITING };
    const player = { player_id: 15, game_id: 4, user_id: 9 };
    repository.findSession.mockResolvedValue(session);
    repository.findPlayer.mockResolvedValue(null);
    repository.countPlayers.mockResolvedValue(gameInfo.max_players - 1);
    repository.createPlayer.mockResolvedValue(player);

    const result = await service.joinSession('123456', { user_id: 9, full_name: 'Player Nine' });

    expect(result).toEqual({ player, created: true });
    expect(repository.findSession).toHaveBeenCalledWith('123456', { transaction, lock: transaction.LOCK.UPDATE });
    expect(repository.countPlayers).toHaveBeenCalledWith(4, { transaction });
    expect(repository.createPlayer).toHaveBeenCalledWith(expect.objectContaining({ game_id: 4, user_id: 9 }), { transaction });
  });

  test('rejects a new player when the session is at capacity', async () => {
    repository.findSession.mockResolvedValue({ game_id: 4, status: service.WAITING });
    repository.findPlayer.mockResolvedValue(null);
    repository.countPlayers.mockResolvedValue(gameInfo.max_players);

    await expect(service.joinSession('123456', { user_id: 9, full_name: 'Player Nine' }))
      .rejects.toMatchObject({ status: 409, code: 'SESSION_FULL' });
    expect(repository.countPlayers).toHaveBeenCalledWith(4, { transaction });
    expect(repository.createPlayer).not.toHaveBeenCalled();
  });

  test('allows an existing player to rejoin without recounting or duplicating the seat', async () => {
    const existing = { player_id: 15, game_id: 4, user_id: 9 };
    repository.findSession.mockResolvedValue({ game_id: 4, status: service.WAITING });
    repository.findPlayer.mockResolvedValue(existing);

    const result = await service.joinSession('123456', { user_id: 9, full_name: 'Player Nine' });

    expect(result).toEqual({ player: existing, created: false });
    expect(repository.countPlayers).not.toHaveBeenCalled();
    expect(repository.createPlayer).not.toHaveBeenCalled();
  });

  test('session details are available only to the host or a seated player', async () => {
    repository.findSession.mockResolvedValue({ game_id: 4, host_id: 8 });
    repository.listPlayers.mockResolvedValue([]);

    await expect(service.getSession('123456', 8)).resolves.toMatchObject({ game_id: 4 });
    repository.findPlayer.mockResolvedValue({ player_id: 15, user_id: 9 });
    await expect(service.getSession('123456', 9)).resolves.toMatchObject({ game_id: 4 });

    repository.findPlayer.mockResolvedValue(null);
    await expect(service.getSession('123456', 10))
      .rejects.toMatchObject({ status: 403, code: 'NOT_SESSION_MEMBER' });
    expect(repository.listPlayers).toHaveBeenCalledTimes(2);
  });

  test('leaderboard is available only to the host or a seated player', async () => {
    repository.findSession.mockResolvedValue({
      game_id: 4,
      session_code: '123456',
      host_id: 8,
      question_set_id: 3,
      status: service.WAITING,
    });
    repository.listPlayers.mockResolvedValue([]);
    repository.countQuestions.mockResolvedValue(0);
    repository.answerCounts.mockResolvedValue(new Map());

    await expect(service.getLeaderboard('123456', 8)).resolves.toMatchObject({ session_code: '123456' });
    repository.findPlayer.mockResolvedValue({ player_id: 15, user_id: 9 });
    await expect(service.getLeaderboard('123456', 9)).resolves.toMatchObject({ session_code: '123456' });

    repository.findPlayer.mockResolvedValue(null);
    await expect(service.getLeaderboard('123456', 10))
      .rejects.toMatchObject({ status: 403, code: 'NOT_SESSION_MEMBER' });
    expect(repository.listPlayers).toHaveBeenCalledTimes(2);
    expect(repository.countQuestions).toHaveBeenCalledTimes(2);
  });

  test('records a server-timed answer and updates the score in the same transaction', async () => {
    const session = {
      game_id: 4,
      host_id: 8,
      question_set_id: 3,
      status: service.RUNNING,
      current_position: 1,
      question_started_at: new Date(Date.now() - 10_000),
    };
    const player = { player_id: 15, score: 20 };
    repository.findSession.mockResolvedValue(session);
    repository.findPlayer.mockResolvedValue(player);
    repository.getQuestionAt.mockResolvedValue({ question_id: 22 });
    repository.findChoice.mockResolvedValue({ choice_id: 77, is_correct: true });
    repository.findPlayerAnswer.mockResolvedValue(null);
    repository.createAnswer.mockResolvedValue({ answer_id: 1 });
    repository.addScore.mockResolvedValue(undefined);

    const result = await service.submitAnswer('123456', 9, { question_id: 22, choice_id: 77 });

    expect(result.points_awarded).toBe(750);
    expect(result.score).toBe(770);
    expect(repository.createAnswer).toHaveBeenCalledWith(expect.objectContaining({
      game_id: 4,
      player_id: 15,
      question_id: 22,
      choice_id: 77,
      is_correct: true,
      points_awarded: 750,
    }), { transaction });
    expect(repository.addScore).toHaveBeenCalledWith(player, 750, { transaction });
  });

  test('rejects a second answer before inserting or awarding points', async () => {
    repository.findSession.mockResolvedValue({
      game_id: 4,
      status: service.RUNNING,
      host_id: 8,
      question_set_id: 3,
      current_position: 1,
      question_started_at: new Date(),
    });
    repository.findPlayer.mockResolvedValue({ player_id: 15, score: 20 });
    repository.getQuestionAt.mockResolvedValue({ question_id: 22 });
    repository.findChoice.mockResolvedValue({ choice_id: 77, is_correct: true });
    repository.findPlayerAnswer.mockResolvedValue({ answer_id: 10 });

    await expect(service.submitAnswer('123456', 9, { question_id: 22, choice_id: 77 }))
      .rejects.toMatchObject({ status: 409, code: 'ALREADY_ANSWERED' });
    expect(repository.createAnswer).not.toHaveBeenCalled();
    expect(repository.addScore).not.toHaveBeenCalled();
  });

  test('rejects an answer from a player who has not joined without recording it', async () => {
    repository.findSession.mockResolvedValue({
      game_id: 4,
      status: service.RUNNING,
      host_id: 8,
      question_set_id: 3,
      current_position: 1,
      question_started_at: new Date(),
    });
    repository.findPlayer.mockResolvedValue(null);

    await expect(service.submitAnswer('123456', 9, { question_id: 22, choice_id: 77 }))
      .rejects.toMatchObject({ status: 403, code: 'PLAYER_NOT_SEATED' });
    expect(repository.createAnswer).not.toHaveBeenCalled();
    expect(repository.addScore).not.toHaveBeenCalled();
  });
});
