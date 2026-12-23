import { describe, expect, it, vi } from 'vitest';
vi.mock('./supabase', () => ({ supabase: {} }));
import { HUNT_BOARD_BACKEND, MISS_POINTS, ranked, RIGHT_POINTS, todaysHunt, TODAYS_HUNT_BACKEND } from './todaysHunt';

describe("Today's Hunt sample follows HL-C4", () => {
  it.skipIf(TODAYS_HUNT_BACKEND)('gives 3 blue quests: question, price, catch, with no answers', async () => {
    const day = await todaysHunt.today('taipei');
    expect(day.quests.map((q) => q.type)).toEqual(['question', 'price', 'catch']);
    expect(JSON.stringify(day)).not.toContain('"usd"');
  });
  it.skipIf(TODAYS_HUNT_BACKEND)('scores 10 for right and 2 otherwise, finishes once and keeps the streak', async () => {
    const before = (await todaysHunt.today('macau')).streak;
    expect(await todaysHunt.attempt('macau', 1, { choice: 0 })).toMatchObject({ ok: false, done: true, points: MISS_POINTS, correct_answer: { choice: 1 } });
    await expect(todaysHunt.attempt('macau', 1, { choice: 1 })).rejects.toMatchObject({ code: 'already_done' });
    expect(await todaysHunt.attempt('macau', 2, { usd: 0.5 })).toMatchObject({ ok: false, done: false, hint: 'higher', tries_left: 2 });
    expect(await todaysHunt.attempt('macau', 2, { usd: 1.4 })).toMatchObject({ ok: true, done: true, points: RIGHT_POINTS });
    expect(await todaysHunt.attempt('macau', 3, { caught: 5 })).toMatchObject({ ok: true, points: RIGHT_POINTS });
    const day = await todaysHunt.today('macau');
    expect(day).toMatchObject({ finished: true, score: MISS_POINTS + 2 * RIGHT_POINTS, streak: before + 1 });
  });
  it.skipIf(TODAYS_HUNT_BACKEND)('ends the price after 3 misses with 2 points and the answer', async () => {
    await todaysHunt.attempt('singapore', 2, { usd: 1 });
    await todaysHunt.attempt('singapore', 2, { usd: 1 });
    expect(await todaysHunt.attempt('singapore', 2, { usd: 1 })).toMatchObject({ ok: false, done: true, points: MISS_POINTS, tries_left: 0, correct_answer: { local_amount: 9 } });
  });
});

describe("Today's leaderboard", () => {
  const row = (name: string, score: number, time_s: number | null) => ({ name, avatar: null, score, finished: time_s !== null, you: false, time_s });
  const order = (...rows: ReturnType<typeof row>[]) => ranked(rows).map((r) => [r.name, r.rank]);
  it('puts the best score first, and the faster time wins a tie', () => {
    expect(order(row('fast', 14, 20), row('slow', 30, 200), row('quick', 30, 90), row('mid', 22, 10))).toEqual([['quick', 1], ['slow', 2], ['mid', 3], ['fast', 4]]);
  });
  it('puts players with no time after those with one, and shares a rank only on the same score and time', () => {
    expect(order(row('none', 30, null), row('a', 30, 90), row('b', 30, 90), row('also none', 30, null))).toEqual([['a', 1], ['b', 1], ['none', 3], ['also none', 3]]);
  });
  it.skipIf(HUNT_BOARD_BACKEND)('shows you and your friends in a release until its backend is live, with you on it once', async () => {
    const person = (id: string, score: number) => ({ user: { id, name: id, avatar: null }, score, finished: true, streak: 1 });
    vi.spyOn(todaysHunt, 'friends').mockResolvedValue([person('x', 14), person('kai', 22)]);
    expect((await todaysHunt.board('taipei', { id: 'x', score: 14, finished: true })).map((r) => [r.rank, r.name, r.you])).toEqual([[1, 'kai', false], [2, '', true]]);
  });
});
