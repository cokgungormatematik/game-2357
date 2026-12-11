const test = require('node:test');
const assert = require('node:assert/strict');

const {
  ProgressStore,
  createMemoryAdapter,
  MAX_CAMPAIGN_LEVEL,
  MAX_LIVES,
  LIFE_REGEN_MS,
} = require('../src/storage.js');
const { WORLDS, CAMPAIGN_LEVELS, getLevelById } = require('../src/levels.js');

test('Campaign levels have 60 sequential levels across 12 worlds', () => {
  assert.equal(MAX_CAMPAIGN_LEVEL, 60);
  assert.equal(WORLDS.length, 12);
  assert.equal(CAMPAIGN_LEVELS.length, 60);
  for (let i = 0; i < 60; i++) {
    assert.equal(CAMPAIGN_LEVELS[i].id, i + 1);
    assert.ok(CAMPAIGN_LEVELS[i].worldId >= 1 && CAMPAIGN_LEVELS[i].worldId <= 12);
    assert.ok(getLevelById(i + 1) !== null);
    assert.ok(CAMPAIGN_LEVELS[i].topic && CAMPAIGN_LEVELS[i].topic.length > 0);
    assert.ok(CAMPAIGN_LEVELS[i].symbol && CAMPAIGN_LEVELS[i].symbol.length > 0);
  }
  for (const w of WORLDS) {
    assert.ok(w.icon && w.icon.length > 0);
  }
});

test('ProgressStore loads defaults when empty and persists updates', () => {
  const store = new ProgressStore(createMemoryAdapter());
  const initial = store.load();

  assert.equal(initial.unlockedLevel, 1);
  assert.deepEqual(initial.levelStars, {});
  assert.equal(initial.endlessHighScore, 0);
  assert.equal(initial.endlessMaxTile, 1);
  assert.equal(initial.theme, 'light');
  assert.equal(initial.muted, false);
  assert.equal(initial.lives, MAX_LIVES);
  assert.equal(initial.lastLifeLostAt, null);
});

test('recordLevelWin keeps highest stars, unlocks next level, and caps at MAX_CAMPAIGN_LEVEL', () => {
  const store = new ProgressStore(createMemoryAdapter());

  store.recordLevelWin(1, 3);
  let p = store.load();
  assert.equal(p.levelStars[1], 3);
  assert.equal(p.unlockedLevel, 2);

  // Replaying level 1 with lower stars should not downgrade 3 stars
  store.recordLevelWin(1, 1);
  p = store.load();
  assert.equal(p.levelStars[1], 3);
  assert.equal(p.unlockedLevel, 2);

  // Unlock up to MAX_CAMPAIGN_LEVEL and verify winning final level caps at MAX_CAMPAIGN_LEVEL
  for (let lvl = 2; lvl < MAX_CAMPAIGN_LEVEL; lvl++) {
    store.recordLevelWin(lvl, 2);
  }
  store.recordLevelWin(MAX_CAMPAIGN_LEVEL, 2);
  p = store.load();
  assert.equal(p.unlockedLevel, MAX_CAMPAIGN_LEVEL);
  assert.equal(p.levelStars[MAX_CAMPAIGN_LEVEL], 2);
});

test('recordEndlessStats, setTheme, and setMuted persist monotonically and accurately', () => {
  const store = new ProgressStore(createMemoryAdapter());

  store.recordEndlessStats(1200, 6);
  store.recordEndlessStats(800, 7);
  store.setTheme('dark');
  store.setMuted(true);

  const p = store.load();
  assert.equal(p.endlessHighScore, 1200);
  assert.equal(p.endlessMaxTile, 7);
  assert.equal(p.theme, 'dark');
  assert.equal(p.muted, true);
});

test('Lives system consumes, regenerates over time, prevents going below 0, and refills', () => {
  assert.equal(MAX_LIVES, 5);
  assert.equal(LIFE_REGEN_MS, 1800000);

  const store = new ProgressStore(createMemoryAdapter());
  const t0 = 1_000_000;

  // Consume 2 lives
  let res = store.consumeLife(t0);
  assert.equal(res.ok, true);
  assert.equal(res.progress.lives, 4);
  assert.equal(res.progress.lastLifeLostAt, t0);

  res = store.consumeLife(t0 + 10_000);
  assert.equal(res.ok, true);
  assert.equal(res.progress.lives, 3);
  // Original anchor timestamp preserved while regenerating
  assert.equal(res.progress.lastLifeLostAt, t0);

  // Countdown before 1st life regens
  assert.equal(store.getMsUntilNextLife(t0 + 60_000), LIFE_REGEN_MS - 60_000);

  // After 1 regen interval (+180,000ms), 1 life regenerates -> 4 lives
  const afterOne = store.syncLives(t0 + LIFE_REGEN_MS + 5_000);
  assert.equal(afterOne.lives, 4);
  assert.equal(afterOne.lastLifeLostAt, t0 + LIFE_REGEN_MS);

  // After 2nd interval, full lives (5/5) and timer cleared
  const afterFull = store.syncLives(t0 + LIFE_REGEN_MS * 2 + 5_000);
  assert.equal(afterFull.lives, 5);
  assert.equal(afterFull.lastLifeLostAt, null);
  assert.equal(store.getMsUntilNextLife(t0 + LIFE_REGEN_MS * 2 + 5_000), 0);

  // Consume all 5 lives and verify 6th attempt returns ok: false
  for (let i = 0; i < MAX_LIVES; i++) {
    assert.equal(store.consumeLife(t0 + 5_000_000).ok, true);
  }
  const emptyAttempt = store.consumeLife(t0 + 5_001_000);
  assert.equal(emptyAttempt.ok, false);
  assert.equal(emptyAttempt.progress.lives, 0);

  // Refill restores all 5 lives and clears timer
  const refilled = store.refillLives();
  assert.equal(refilled.lives, MAX_LIVES);
  assert.equal(refilled.lastLifeLostAt, null);
});

test('Boosters and Star Chests consume, reward at 25-star milestones, and claim once', () => {
  const store = new ProgressStore(createMemoryAdapter());
  let p = store.load();
  assert.deepEqual(p.boosters, { hammer: 1, plusOne: 1, shuffle: 1 });

  // Use hammer once, second fails
  assert.equal(store.useBooster('hammer').ok, true);
  assert.equal(store.useBooster('hammer').ok, false);

  // 3-star win on level 1 does not give a free booster directly
  p = store.recordLevelWin(1, 3);
  assert.equal(p.boosters.hammer, 0);

  // Cannot claim 25-star chest with only 3 stars
  assert.equal(store.claimStarChest(25).ok, false);

  // Earn 3 stars on levels 2..9 (total 27 stars) and claim 25-star chest
  for (let lvl = 2; lvl <= 9; lvl++) {
    store.recordLevelWin(lvl, 3);
  }
  store.consumeLife(1000);
  const chestRes = store.claimStarChest(25);
  assert.equal(chestRes.ok, true);
  assert.equal(chestRes.progress.lives, MAX_LIVES);
  assert.equal(chestRes.progress.boosters.hammer, 1);
  // Duplicate claim rejected
  assert.equal(store.claimStarChest(25).ok, false);
});
