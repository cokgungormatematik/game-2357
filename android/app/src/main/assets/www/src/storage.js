(function (root, factory) {
  const exported = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.NumCrushStorage = exported;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'numcrush_progress_v1';
  const MAX_CAMPAIGN_LEVEL = 60;
  const MAX_LIVES = 5;
  const LIFE_REGEN_MS = 30 * 60 * 1000;
  const STAR_CHEST_MILESTONES = [25, 50, 75, 100, 125, 150, 175];

  function createDefaultBoosters() {
    return {
      hammer: 1,
      plusOne: 1,
      shuffle: 1,
    };
  }

  function createDefaultProgress() {
    return {
      unlockedLevel: 1,
      levelStars: {},
      endlessHighScore: 0,
      endlessMaxTile: 1,
      theme: 'light',
      muted: false,
      lives: MAX_LIVES,
      lastLifeLostAt: null,
      boosters: createDefaultBoosters(),
      claimedChests: [],
      lastDailyClaimDate: null,
      dailyStreak: 0,
      endlessBase: 2,
    };
  }

  function formatLocalDate(ms = Date.now()) {
    const d = new Date(ms);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function createMemoryAdapter() {
    const map = new Map();
    return {
      getItem(key) {
        return map.has(key) ? map.get(key) : null;
      },
      setItem(key, value) {
        map.set(key, String(value));
      },
    };
  }

  function resolveDefaultAdapter() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const probe = '__numcrush_probe__';
        window.localStorage.setItem(probe, '1');
        window.localStorage.removeItem(probe);
        return window.localStorage;
      }
    } catch (_) {
      // Fallback to in-memory store when storage is unavailable
    }
    return createMemoryAdapter();
  }

  function normalizeBoosters(raw) {
    const defaults = createDefaultBoosters();
    if (!raw || typeof raw !== 'object') return defaults;
    return {
      hammer: typeof raw.hammer === 'number' ? Math.max(0, Math.floor(raw.hammer)) : defaults.hammer,
      plusOne: typeof raw.plusOne === 'number' ? Math.max(0, Math.floor(raw.plusOne)) : defaults.plusOne,
      shuffle: typeof raw.shuffle === 'number' ? Math.max(0, Math.floor(raw.shuffle)) : defaults.shuffle,
    };
  }

  class ProgressStore {
    constructor(adapter = resolveDefaultAdapter()) {
      this.adapter = adapter;
    }

    load() {
      const defaults = createDefaultProgress();
      try {
        const raw = this.adapter.getItem(STORAGE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        const lives =
          typeof parsed.lives === 'number'
            ? Math.max(0, Math.min(MAX_LIVES, Math.floor(parsed.lives)))
            : MAX_LIVES;
        const lastLifeLostAt =
          lives < MAX_LIVES && typeof parsed.lastLifeLostAt === 'number'
            ? parsed.lastLifeLostAt
            : null;
        return {
          unlockedLevel:
            typeof parsed.unlockedLevel === 'number' && parsed.unlockedLevel >= 1
              ? Math.min(MAX_CAMPAIGN_LEVEL, Math.floor(parsed.unlockedLevel))
              : 1,
          levelStars:
            parsed.levelStars && typeof parsed.levelStars === 'object'
              ? { ...parsed.levelStars }
              : {},
          endlessHighScore:
            typeof parsed.endlessHighScore === 'number'
              ? Math.max(0, Math.floor(parsed.endlessHighScore))
              : 0,
          endlessMaxTile:
            typeof parsed.endlessMaxTile === 'number'
              ? Math.max(1, Math.floor(parsed.endlessMaxTile))
              : 1,
          theme: parsed.theme === 'dark' ? 'dark' : 'light',
          muted: Boolean(parsed.muted),
          lives,
          lastLifeLostAt,
          boosters: normalizeBoosters(parsed.boosters),
          claimedChests: Array.isArray(parsed.claimedChests)
            ? parsed.claimedChests.filter((n) => typeof n === 'number')
            : [],
          lastDailyClaimDate:
            typeof parsed.lastDailyClaimDate === 'string'
              ? parsed.lastDailyClaimDate
              : null,
          dailyStreak:
            typeof parsed.dailyStreak === 'number'
              ? Math.max(0, Math.floor(parsed.dailyStreak))
              : 0,
          endlessBase:
            typeof parsed.endlessBase === 'number' && parsed.endlessBase >= 1 && parsed.endlessBase <= 12
              ? Math.floor(parsed.endlessBase)
              : 2,
        };
      } catch (_) {
        return defaults;
      }
    }

    save(progress) {
      const normalizedLives =
        typeof progress.lives === 'number'
          ? Math.max(0, Math.min(MAX_LIVES, Math.floor(progress.lives)))
          : MAX_LIVES;
      const normalized = {
        ...createDefaultProgress(),
        ...progress,
        lives: normalizedLives,
        lastLifeLostAt:
          normalizedLives >= MAX_LIVES
            ? null
            : typeof progress.lastLifeLostAt === 'number'
              ? progress.lastLifeLostAt
              : null,
        levelStars: { ...(progress.levelStars || {}) },
        boosters: normalizeBoosters(progress.boosters),
        claimedChests: Array.isArray(progress.claimedChests)
          ? Array.from(new Set(progress.claimedChests))
          : [],
      };
      try {
        this.adapter.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch (_) {
        // Ignore quota / privacy errors
      }
      return normalized;
    }

    syncLives(now = Date.now()) {
      const current = this.load();
      if (current.lives >= MAX_LIVES) {
        if (current.lastLifeLostAt !== null) {
          current.lastLifeLostAt = null;
          return this.save(current);
        }
        return current;
      }

      if (current.lastLifeLostAt === null) {
        current.lastLifeLostAt = now;
        return this.save(current);
      }

      const elapsed = Math.max(0, now - current.lastLifeLostAt);
      const gained = Math.floor(elapsed / LIFE_REGEN_MS);
      if (gained <= 0) return current;

      const nextLives = Math.min(MAX_LIVES, current.lives + gained);
      current.lives = nextLives;
      current.lastLifeLostAt =
        nextLives >= MAX_LIVES
          ? null
          : current.lastLifeLostAt + gained * LIFE_REGEN_MS;
      return this.save(current);
    }

    getMsUntilNextLife(now = Date.now()) {
      const current = this.syncLives(now);
      if (current.lives >= MAX_LIVES || current.lastLifeLostAt === null) {
        return 0;
      }
      const elapsed = Math.max(0, now - current.lastLifeLostAt);
      const rem = LIFE_REGEN_MS - (elapsed % LIFE_REGEN_MS);
      return rem;
    }

    consumeLife(now = Date.now()) {
      const current = this.syncLives(now);
      if (current.lives <= 0) {
        return { ok: false, progress: current };
      }
      current.lives -= 1;
      if (current.lastLifeLostAt === null) {
        current.lastLifeLostAt = now;
      }
      const saved = this.save(current);
      return { ok: true, progress: saved };
    }

    refillLives() {
      const current = this.load();
      current.lives = MAX_LIVES;
      current.lastLifeLostAt = null;
      return this.save(current);
    }

    useBooster(type) {
      const current = this.load();
      if (!Object.prototype.hasOwnProperty.call(current.boosters, type)) {
        return { ok: false, progress: current };
      }
      if (current.boosters[type] <= 0) {
        return { ok: false, progress: current };
      }
      current.boosters[type] -= 1;
      return { ok: true, progress: this.save(current) };
    }

    grantBooster(type, amount = 1) {
      const current = this.load();
      if (!Object.prototype.hasOwnProperty.call(current.boosters, type)) {
        return current;
      }
      current.boosters[type] += Math.max(0, Math.floor(amount));
      return this.save(current);
    }

    claimStarChest(milestone) {
      const current = this.load();
      const totalStars = Object.values(current.levelStars).reduce(
        (sum, s) => sum + Number(s || 0),
        0
      );
      if (totalStars < milestone || current.claimedChests.includes(milestone)) {
        return { ok: false, progress: current };
      }
      current.claimedChests.push(milestone);
      const types = ['hammer', 'plusOne', 'shuffle'];
      const rewardType = types[(current.claimedChests.length - 1) % types.length];
      current.boosters[rewardType] = (current.boosters[rewardType] || 0) + 1;
      current.lives = MAX_LIVES;
      current.lastLifeLostAt = null;
      return { ok: true, rewardType, progress: this.save(current) };
    }

    recordLevelWin(levelId, stars) {
      const current = this.load();
      const clampedStars = Math.max(1, Math.min(3, Math.floor(stars)));
      const prevStars = Number(current.levelStars[levelId] || 0);
      current.levelStars[levelId] = Math.max(prevStars, clampedStars);

      if (levelId >= current.unlockedLevel && levelId < MAX_CAMPAIGN_LEVEL) {
        current.unlockedLevel = levelId + 1;
      }

      return this.save(current);
    }

    getDailyRewardStatus(now = Date.now()) {
      const current = this.load();
      const today = formatLocalDate(now);
      const canClaim = current.lastDailyClaimDate !== today;
      const yesterday = formatLocalDate(now - 24 * 60 * 60 * 1000);
      const projectedStreak = canClaim
        ? current.lastDailyClaimDate === yesterday
          ? (current.dailyStreak || 0) + 1
          : 1
        : current.dailyStreak || 1;
      const isBoosterDay = projectedStreak % 3 === 0;
      const types = ['hammer', 'plusOne', 'shuffle'];
      const nextRewardType = isBoosterDay
        ? types[(Math.floor(projectedStreak / 3) - 1) % types.length]
        : 'lives';
      return {
        canClaim,
        streak: current.dailyStreak || 0,
        projectedStreak,
        isBoosterDay,
        nextRewardType,
      };
    }

    claimDailyReward(now = Date.now()) {
      const current = this.load();
      const today = formatLocalDate(now);
      if (current.lastDailyClaimDate === today) {
        return { ok: false, progress: current };
      }
      const yesterday = formatLocalDate(now - 24 * 60 * 60 * 1000);
      const nextStreak =
        current.lastDailyClaimDate === yesterday ? (current.dailyStreak || 0) + 1 : 1;
      current.lastDailyClaimDate = today;
      current.dailyStreak = nextStreak;
      let rewardType = 'lives';
      if (nextStreak % 3 === 0) {
        const types = ['hammer', 'plusOne', 'shuffle'];
        rewardType = types[(Math.floor(nextStreak / 3) - 1) % types.length];
        current.boosters[rewardType] = (current.boosters[rewardType] || 0) + 1;
      } else {
        current.lives = MAX_LIVES;
        current.lastLifeLostAt = null;
      }
      return {
        ok: true,
        streak: nextStreak,
        rewardType,
        progress: this.save(current),
      };
    }

    setEndlessBase(base) {
      const current = this.load();
      current.endlessBase = base >= 1 && base <= 12 ? Math.floor(base) : 2;
      return this.save(current);
    }

    recordEndlessStats(score, maxTile) {
      const current = this.load();
      current.endlessHighScore = Math.max(
        current.endlessHighScore,
        Math.max(0, Math.floor(score))
      );
      current.endlessMaxTile = Math.max(
        current.endlessMaxTile,
        Math.max(1, Math.floor(maxTile))
      );
      return this.save(current);
    }

    setTheme(theme) {
      const current = this.load();
      current.theme = theme === 'dark' ? 'dark' : 'light';
      return this.save(current);
    }

    setMuted(muted) {
      const current = this.load();
      current.muted = Boolean(muted);
      return this.save(current);
    }
  }

  return {
    STORAGE_KEY,
    MAX_CAMPAIGN_LEVEL,
    MAX_LIVES,
    LIFE_REGEN_MS,
    STAR_CHEST_MILESTONES,
    createDefaultProgress,
    createMemoryAdapter,
    ProgressStore,
  };
});
