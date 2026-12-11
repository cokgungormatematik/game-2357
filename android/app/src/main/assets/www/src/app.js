(function () {
  'use strict';

  if (typeof document === 'undefined') return;

  const { WORLDS, CAMPAIGN_LEVELS, ENDLESS_LEVEL, getLevelById, getLevelBase, countLevelIce, getLevelEquation } = globalThis.NumCrushLevels;
  const { ROWS, COLS, SPECIAL, OPERATOR, displayTileValue, MatchEngine, posKey } = globalThis.NumCrushEngine;
  const { ProgressStore, MAX_LIVES, STAR_CHEST_MILESTONES } = globalThis.NumCrushStorage;
  const { SoundEngine } = globalThis.NumCrushAudio;

  const TIMING = {
    SWAP: 175,
    INVALID_BACK: 220,
    CLEAR: 220,
    SPECIAL_CLEAR: 440,
    DROP: 280,
    LAND: 205,
    AUTO_HINT: 6000,
  };

  const PRAISE_COMBO2 = [
    'HARİKASIN!',
    'SÜPERSİN!',
    'MÜTHİŞ HAMLE!',
    'ZİHİN AÇICI!',
    'ÇOK İYİ!',
  ];
  const PRAISE_COMBO3 = [
    'EFSANESİN!',
    'DURDURULAMAZSIN!',
    'MATEMATİK DEHASI!',
    'OLAĞANÜSTÜ!',
  ];
  const PRAISE_COMBO4 = [
    'ŞAMPİYON HAMLESİ!',
    'AKIL ALMAZ ZİNCİR!',
    'ZİRVEDESİN!',
    'MUHTEŞEMSİN!',
  ];
  const PRAISE_EQUATION = [
    'MUHTEŞEM!',
    'HARİKASIN!',
    'ZEKA KÜPÜ!',
    'SÜPERSİN!',
    'EFSANESİN!',
    'BRAVO!',
  ];
  function pickPraise(list, seed) {
    return list[Math.abs(seed) % list.length];
  }

  const ICON_SUN =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  const ICON_MOON =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  const ICON_VOL_ON =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const ICON_VOL_OFF =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>';

  const TILE_PALETTE = {
    1: '#10B981',
    2: '#3B82F6',
    3: '#EAB308',
    4: '#EC4899',
    5: '#8B5CF6',
    6: '#84CC16',
    7: '#E11D48',
    8: '#D946EF',
    9: '#334155',
    10: '#14B8A6',
    11: '#9F1239',
    12: '#CA8A04',
  };

  const CONFETTI_COLORS = [
    '#4F6EF7',
    '#10B981',
    '#0EA5E9',
    '#8B5CF6',
    '#14B8A6',
    '#EAB308',
    '#EC4899',
  ];

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  function buildGlyphSvg(value, special) {
    if (special === SPECIAL.PRISM) {
      return `<svg class="tile__glyph" viewBox="0 0 40 40" aria-hidden="true">
        <polygon points="20,3 35,11.5 35,28.5 20,37 5,28.5 5,11.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
        <circle cx="20" cy="20" r="9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 3"/>
      </svg>`;
    }

    const shapeIndex = ((value - 1) % 6 + 6) % 6;
    let inner = '';
    if (shapeIndex === 0) {
      inner =
        '<circle cx="20" cy="20" r="14.5" fill="none" stroke="currentColor" stroke-width="2.2"/>' +
        '<circle cx="20" cy="20" r="8.5" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>';
    } else if (shapeIndex === 1) {
      inner =
        '<polygon points="20,4 35.5,33 4.5,33" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<polygon points="20,12 28.5,28.5 11.5,28.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" opacity="0.65"/>';
    } else if (shapeIndex === 2) {
      inner =
        '<rect x="6" y="6" width="28" height="28" rx="6" fill="none" stroke="currentColor" stroke-width="2.2"/>' +
        '<rect x="11" y="11" width="18" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>';
    } else if (shapeIndex === 3) {
      inner =
        '<polygon points="20,3.5 36.5,20 20,36.5 3.5,20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<polygon points="20,10 30,20 20,30 10,20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" opacity="0.65"/>';
    } else if (shapeIndex === 4) {
      inner =
        '<polygon points="20,3.5 35.5,14.8 29.6,34 10.4,34 4.5,14.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<circle cx="20" cy="20.5" r="7" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.65"/>';
    } else {
      inner =
        '<polygon points="20,3.5 34.5,11.8 34.5,28.2 20,36.5 5.5,28.2 5.5,11.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<polygon points="20,9.5 29,14.8 29,25.2 20,30.5 11,25.2 11,14.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" opacity="0.65"/>';
    }
    return `<svg class="tile__glyph" viewBox="0 0 40 40" aria-hidden="true">${inner}</svg>`;
  }

  function buildSpecialOverlaySvg(special) {
    if (special === SPECIAL.ROW) {
      return `<svg class="tile__special-overlay" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M4.5 9h31M4.5 31h31" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.88"/>
        <path d="M8.5 6 4.5 9l4 3M31.5 6l4 3-4 3M8.5 28l-4 3 4 3M31.5 28l4 3-4 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
        <text x="20" y="9.8" text-anchor="middle" font-size="6.4" font-weight="900" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.95">×7</text>
      </svg>`;
    }
    if (special === SPECIAL.COLUMN) {
      return `<svg class="tile__special-overlay" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M9 4.5v31M31 4.5v31" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.88"/>
        <path d="M6 8.5l3-4 3 4M6 31.5l3 4 3-4M28 8.5l3-4 3 4M28 31.5l3 4 3-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>
        <text x="31" y="21.5" text-anchor="middle" font-size="6.2" font-weight="900" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.95">7</text>
      </svg>`;
    }
    if (special === SPECIAL.BLAST) {
      return `<svg class="tile__special-overlay" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M11 6.5H6.5v27H11M29 6.5h4.5v27H29" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.96"/>
        <text x="20" y="10.2" text-anchor="middle" font-size="6.5" font-weight="900" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.95">3×3</text>
      </svg>`;
    }
    if (special === SPECIAL.PRISM) {
      return `<svg class="tile__special-overlay" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="14.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.72"/>
        <text x="20" y="10.2" text-anchor="middle" font-size="5.8" font-weight="900" font-family="system-ui,sans-serif" fill="currentColor" opacity="0.92">2357</text>
      </svg>`;
    }
    return '';
  }

  function buildTierAccentsHtml(value, special) {
    if (special === SPECIAL.PRISM) return '';
    if (value >= 6) {
      return '<span class="tile__crown" aria-hidden="true">✦</span>';
    }
    if (value >= 1 && value <= 5) {
      const dots = '<span class="tile__tier-dot"></span>'.repeat(value);
      return `<span class="tile__tier" aria-hidden="true">${dots}</span>`;
    }
    return '';
  }

  class EffectsCanvas {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.shards = [];
      this.rings = [];
      this.beams = [];
      this.rays = [];
      this.confetti = [];
      this.rafId = null;
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
    }

    resize() {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.dpr = dpr;
      this.width = rect.width;
      this.height = rect.height;
    }

    _cellCenter(row, col) {
      const pad = 6;
      const innerW = Math.max(1, this.width - pad * 2);
      const innerH = Math.max(1, this.height - pad * 2);
      return {
        x: pad + ((col + 0.5) / COLS) * innerW,
        y: pad + ((row + 0.5) / ROWS) * innerH,
        cellSize: innerW / COLS,
        pad,
        innerW,
        innerH,
      };
    }

    _ensureLoop() {
      if (!this.rafId) {
        this._tick();
      }
    }

    burstAt(row, col, color, count = 8) {
      this.resize();
      if (!this.ctx || !this.width) return;
      const MAX_SHARDS = 65;
      if (this.shards.length >= MAX_SHARDS) return;
      const { x: cx, y: cy } = this._cellCenter(row, col);
      const shapes = ['square', 'diamond', 'triangle', 'dot'];
      const actualCount = Math.min(Math.max(5, count), 9, MAX_SHARDS - this.shards.length);

      for (let i = 0; i < actualCount; i++) {
        const angle = (Math.PI * 2 * i) / actualCount + (Math.random() - 0.5) * 0.5;
        const speed = 2.6 + Math.random() * 4.6;
        this.shards.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.35,
          size: 4.8 + Math.random() * 5.2,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.28,
          shape: shapes[i % shapes.length],
          life: 1,
          decay: 0.025 + Math.random() * 0.016,
          color: i % 4 === 0 ? '#FFFFFF' : color,
        });
      }
      this._ensureLoop();
    }

    burstRing(row, col, color, maxRadiusFactor = 1.95) {
      this.resize();
      if (!this.ctx || !this.width) return;
      const { x, y, cellSize } = this._cellCenter(row, col);
      this.rings.push({
        x,
        y,
        radius: cellSize * 0.2,
        maxRadius: cellSize * maxRadiusFactor,
        life: 1,
        decay: 0.022,
        color,
      });
      this._ensureLoop();
    }

    burstLineBeam(row, col, orientation, color) {
      this.resize();
      if (!this.ctx || !this.width) return;
      const { x, y, pad, innerW, innerH, cellSize } = this._cellCenter(row, col);
      this.beams.push({
        orientation,
        x,
        y,
        pad,
        innerW,
        innerH,
        thickness: cellSize * 0.74,
        life: 1,
        decay: 0.022,
        color,
      });
      this._ensureLoop();
    }

    burstPrismRay(fromRow, fromCol, toRow, toCol, color) {
      this.resize();
      if (!this.ctx || !this.width) return;
      const from = this._cellCenter(fromRow, fromCol);
      const to = this._cellCenter(toRow, toCol);
      this.rays.push({
        x1: from.x,
        y1: from.y,
        x2: to.x,
        y2: to.y,
        life: 1,
        decay: 0.024,
        color,
      });
      this._ensureLoop();
    }

    burstConfetti(count = 36) {
      this.resize();
      if (!this.ctx || !this.width) return;
      const MAX_CONFETTI = 48;
      const spawn = Math.min(count, MAX_CONFETTI - this.confetti.length);
      if (spawn <= 0) return;
      const origins = [
        { x: this.width * 0.18, y: this.height * 0.85, vxBase: 2.2 },
        { x: this.width * 0.82, y: this.height * 0.85, vxBase: -2.2 },
      ];
      for (let i = 0; i < spawn; i++) {
        const o = origins[i % 2];
        this.confetti.push({
          x: o.x + (Math.random() - 0.5) * 32,
          y: o.y,
          vx: o.vxBase + (Math.random() - 0.5) * 3.6,
          vy: -(4.2 + Math.random() * 4.5),
          w: 5 + Math.random() * 4,
          h: 3 + Math.random() * 3,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          life: 1,
          decay: 0.011 + Math.random() * 0.008,
        });
      }
      this._ensureLoop();
    }

    _tick() {
      if (!this.ctx) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr || 1, 0, 0, this.dpr || 1, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);

      for (let i = this.beams.length - 1; i >= 0; i--) {
        const b = this.beams[i];
        b.life -= b.decay;
        if (b.life <= 0) {
          this.beams.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = b.life * 0.72;
        const t = b.thickness * (0.45 + 0.55 * b.life);
        if (b.orientation === 'row') {
          const grad = ctx.createLinearGradient(0, b.y - t / 2, 0, b.y + t / 2);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(0.5, b.color);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(b.pad, b.y - t / 2, b.innerW, t);
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect(b.pad, b.y - 2, b.innerW, 4);
        } else {
          const grad = ctx.createLinearGradient(b.x - t / 2, 0, b.x + t / 2, 0);
          grad.addColorStop(0, 'rgba(255,255,255,0)');
          grad.addColorStop(0.5, b.color);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(b.x - t / 2, b.pad, t, b.innerH);
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect(b.x - 2, b.pad, 4, b.innerH);
        }
        ctx.restore();
      }

      for (let i = this.rays.length - 1; i >= 0; i--) {
        const ray = this.rays[i];
        ray.life -= ray.decay;
        if (ray.life <= 0) {
          this.rays.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = ray.life * 0.85;
        ctx.strokeStyle = ray.color;
        ctx.lineWidth = 3.5 * ray.life;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ray.x1, ray.y1);
        ctx.lineTo(ray.x2, ray.y2);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4 * ray.life;
        ctx.stroke();
        ctx.restore();
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const ring = this.rings[i];
        ring.life -= ring.decay;
        if (ring.life <= 0) {
          this.rings.splice(i, 1);
          continue;
        }
        const progress = 1 - ring.life;
        const r = ring.radius + (ring.maxRadius - ring.radius) * progress;
        ctx.save();
        ctx.globalAlpha = ring.life * 0.78;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = Math.max(1.2, 4 * ring.life);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = this.shards.length - 1; i >= 0; i--) {
        const p = this.shards[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.12;
        p.vx *= 0.985;
        p.rot += p.vRot;
        p.life -= p.decay;
        if (p.life <= 0) {
          this.shards.splice(i, 1);
          continue;
        }
        const s = p.size * (0.4 + 0.6 * p.life);
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'square') {
          ctx.fillRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
        } else if (p.shape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -s * 0.8);
          ctx.lineTo(s * 0.65, 0);
          ctx.lineTo(0, s * 0.8);
          ctx.lineTo(-s * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(0, -s * 0.75);
          ctx.lineTo(s * 0.7, s * 0.6);
          ctx.lineTo(-s * 0.7, s * 0.6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      for (let i = this.confetti.length - 1; i >= 0; i--) {
        const c = this.confetti[i];
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.16;
        c.vx *= 0.99;
        c.rot += c.vRot;
        c.life -= c.decay;
        if (c.life <= 0) {
          this.confetti.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, c.life * 1.4);
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }

      ctx.restore();
      if (
        this.shards.length > 0 ||
        this.rings.length > 0 ||
        this.beams.length > 0 ||
        this.rays.length > 0 ||
        this.confetti.length > 0
      ) {
        this.rafId = requestAnimationFrame(() => this._tick());
      } else {
        this.rafId = null;
      }
    }

    clear() {
      this.shards = [];
      this.rings = [];
      this.beams = [];
      this.rays = [];
      this.confetti = [];
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (this.ctx) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }
  }

  class NumCrushApp {
    constructor() {
      this.store = new ProgressStore();
      this.progress = this.store.syncLives();
      this.sound = new SoundEngine(this.progress.muted);
      this.engine = new MatchEngine();

      this.state = {
        screen: 'home',
        level: CAMPAIGN_LEVELS[0],
        previewLevel: CAMPAIGN_LEVELS[0],
        board: [],
        iceGrid: [],
        iceRemaining: 0,
        activeBooster: null,
        score: 0,
        displayedScore: 0,
        movesLeft: 0,
        movesMade: 0,
        forgedCounts: {},
        highestTile: 1,
        selectedPos: null,
        hintPair: null,
        clearingKeys: new Set(),
        mergeTargets: {},
        upgradedIds: new Set(),
        landedIds: new Set(),
        invalidIds: new Set(),
        spawnedIds: new Set(),
        dropDistances: new Map(),
        isBusy: false,
        status: 'playing',
      };

      this.tileElements = new Map();
      this.bgCells = [];
      this.nextChestMilestone = null;
      this.autoHintTimer = null;
      this.bannerTimer = null;
      this.scoreAnimRaf = null;
      this.shakeTimer = null;
      this.pointerSwipe = null;
      this.sessionToken = 0;

      this._cacheElements();
      this._buildBoardBackground();
      this._bindEvents();
      this._applyTheme(this.progress.theme);
      this._applyMuteIcons();
      this.renderHome();
      this._startLivesTicker();
    }

    _cacheElements() {
      this.el = {
        homeView: document.getElementById('home-view'),
        gameView: document.getElementById('game-view'),
        btnLivesHome: document.getElementById('btn-lives-home'),
        homeLivesCount: document.getElementById('home-lives-count'),
        homeLivesTimer: document.getElementById('home-lives-timer'),
        homeWorldPill: document.getElementById('home-world-pill'),
        homeProgressLabel: document.getElementById('home-progress-label'),
        homeCurrentTitle: document.getElementById('home-current-level-title'),
        homeCurrentDesc: document.getElementById('home-current-level-desc'),
        btnContinueCampaign: document.getElementById('btn-continue-campaign'),
        sagaMap: document.getElementById('saga-map'),
        homeTotalStars: document.getElementById('home-total-stars'),
        starChestLabel: document.getElementById('star-chest-label'),
        starChestFill: document.getElementById('star-chest-fill'),
        btnClaimChest: document.getElementById('btn-claim-chest'),
        dailyRewardBar: document.getElementById('daily-reward-bar'),
        dailyRewardTitle: document.getElementById('daily-reward-title'),
        dailyRewardDesc: document.getElementById('daily-reward-desc'),
        btnClaimDaily: document.getElementById('btn-claim-daily'),
        endlessBases: document.getElementById('endless-bases'),
        homeEndlessBest: document.getElementById('home-endless-best'),
        homeEndlessMaxTile: document.getElementById('home-endless-max-tile'),
        btnPlayEndless: document.getElementById('btn-play-endless'),
        btnHowToHome: document.getElementById('btn-how-to-home'),
        btnSoundHome: document.getElementById('btn-sound-home'),
        btnThemeHome: document.getElementById('btn-theme-home'),

        btnBackHome: document.getElementById('btn-back-home'),
        gameModeKicker: document.getElementById('game-mode-kicker'),
        gameLevelTitle: document.getElementById('game-level-title'),
        btnLivesGame: document.getElementById('btn-lives-game'),
        gameLivesCount: document.getElementById('game-lives-count'),
        gameLivesTimer: document.getElementById('game-lives-timer'),
        btnHint: document.getElementById('btn-hint'),
        btnRestart: document.getElementById('btn-restart'),
        btnSoundGame: document.getElementById('btn-sound-game'),
        btnThemeGame: document.getElementById('btn-theme-game'),

        hudMoves: document.getElementById('hud-moves'),
        hudScore: document.getElementById('hud-score'),
        hudTargetScore: document.getElementById('hud-target-score'),
        hudScoreBar: document.getElementById('hud-score-bar'),
        hudGoalsCard: document.getElementById('hud-goals-card'),
        hudGoalsLabel: document.getElementById('hud-goals-label'),
        hudTileGoalCard: document.getElementById('hud-tile-goal-card'),
        hudGoalTileBadge: document.getElementById('hud-goal-tile-badge'),
        hudGoalCount: document.getElementById('hud-goal-count'),
        hudIceGoalCard: document.getElementById('hud-ice-goal-card'),
        hudGoalTile2Badge: document.getElementById('hud-goal-tile2-badge'),
        hudIceCount: document.getElementById('hud-ice-count'),
        equationBar: document.getElementById('equation-bar'),
        equationTag: document.getElementById('equation-tag'),
        equationExpr: document.getElementById('equation-expr'),
        equationReward: document.getElementById('equation-reward'),
        btnEquationHint: document.getElementById('btn-equation-hint'),

        btnBoosterHammer: document.getElementById('btn-booster-hammer'),
        btnBoosterPlus: document.getElementById('btn-booster-plus'),
        btnBoosterShuffle: document.getElementById('btn-booster-shuffle'),
        boosterCountHammer: document.getElementById('booster-count-hammer'),
        boosterCountPlus: document.getElementById('booster-count-plus'),
        boosterCountShuffle: document.getElementById('booster-count-shuffle'),

        floatingBanner: document.getElementById('floating-banner'),
        boardFrame: document.getElementById('board-frame'),
        boardGridBg: document.getElementById('board-grid-bg'),
        boardIceOverlay: document.getElementById('board-ice-overlay'),
        boardTiles: document.getElementById('board-tiles'),
        fxCanvas: document.getElementById('fx-canvas'),
        floatingScores: document.getElementById('floating-scores'),

        dialogPreview: document.getElementById('dialog-level-preview'),
        previewWorldPill: document.getElementById('preview-world-pill'),
        previewSymbol: document.getElementById('preview-symbol'),
        previewShapeGrid: document.getElementById('preview-shape-grid'),
        previewShapeName: document.getElementById('preview-shape-name'),
        previewStars: document.getElementById('preview-stars'),
        previewTitle: document.getElementById('preview-title'),
        previewMoves: document.getElementById('preview-moves'),
        previewScore: document.getElementById('preview-score'),
        previewTileItem: document.getElementById('preview-tile-item'),
        previewTile: document.getElementById('preview-tile'),
        previewIceItem: document.getElementById('preview-ice-item'),
        previewIce: document.getElementById('preview-ice'),
        previewLivesWarning: document.getElementById('preview-lives-warning'),
        btnPreviewPlay: document.getElementById('btn-preview-play'),

        dialogLives: document.getElementById('dialog-lives'),
        livesHeartsRow: document.getElementById('lives-hearts-row'),
        livesModalTitle: document.getElementById('lives-modal-title'),
        livesModalDesc: document.getElementById('lives-modal-desc'),
        btnRefillLives: document.getElementById('btn-refill-lives'),
        btnLivesEndless: document.getElementById('btn-lives-endless'),

        dialogHowTo: document.getElementById('dialog-how-to'),
        dialogWin: document.getElementById('dialog-win'),
        winStars: document.getElementById('win-stars'),
        winTitle: document.getElementById('win-title'),
        winSubtitle: document.getElementById('win-subtitle'),
        winScore: document.getElementById('win-score'),
        btnNextLevel: document.getElementById('btn-next-level'),
        btnWinReplay: document.getElementById('btn-win-replay'),
        btnWinHome: document.getElementById('btn-win-home'),

        dialogLose: document.getElementById('dialog-lose'),
        loseSubtitle: document.getElementById('lose-subtitle'),
        loseScore: document.getElementById('lose-score'),
        loseLivesLeft: document.getElementById('lose-lives-left'),
        btnLoseRetry: document.getElementById('btn-lose-retry'),
        btnLoseHome: document.getElementById('btn-lose-home'),
      };

      this.fx = new EffectsCanvas(this.el.fxCanvas);
    }

    _computeOuterHoles(shape) {
      const outer = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
      if (!shape) return outer;
      const isHoleCell = (r, c) => ((shape[r] || '')[c] === '.');
      const queue = [];

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (
            (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) &&
            isHoleCell(r, c)
          ) {
            outer[r][c] = true;
            queue.push([r, c]);
          }
        }
      }

      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      while (queue.length > 0) {
        const [r, c] = queue.shift();
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (
            nr >= 0 &&
            nr < ROWS &&
            nc >= 0 &&
            nc < COLS &&
            !outer[nr][nc] &&
            isHoleCell(nr, nc)
          ) {
            outer[nr][nc] = true;
            queue.push([nr, nc]);
          }
        }
      }
      return outer;
    }

    _buildBoardBackground(shape = null) {
      this.el.boardGridBg.innerHTML = '';
      this.bgCells = [];
      if (this.el.boardIceOverlay) {
        this.el.boardIceOverlay.innerHTML = '';
      }
      this.iceCells = [];
      const outerHoles = this._computeOuterHoles(shape);
      const frag = document.createDocumentFragment();
      const iceFrag = document.createDocumentFragment();
      for (let r = 0; r < ROWS; r++) {
        const rowStr = shape ? shape[r] || '' : '';
        const rowEls = [];
        const iceRowEls = [];
        for (let c = 0; c < COLS; c++) {
          const isHole = shape && rowStr[c] === '.';
          const cell = document.createElement('div');
          if (!isHole) {
            cell.className = 'board-cell-bg';
          } else if (outerHoles[r][c]) {
            cell.className = 'board-cell-bg board-cell-bg--hole';
          } else {
            cell.className = 'board-cell-bg board-cell-bg--pillar';
            cell.textContent = '▪';
          }
          rowEls.push(cell);
          frag.appendChild(cell);

          const iceCell = document.createElement('div');
          iceCell.className = 'board-ice-cell';
          iceRowEls.push(iceCell);
          iceFrag.appendChild(iceCell);
        }
        this.bgCells.push(rowEls);
        this.iceCells.push(iceRowEls);
      }
      this.el.boardGridBg.appendChild(frag);
      if (this.el.boardIceOverlay) {
        this.el.boardIceOverlay.appendChild(iceFrag);
      }
      this._syncBoardCellClasses();
    }

    _initIceGrid(level) {
      let remaining = 0;
      const grid = Array.from({ length: ROWS }, (_, r) => {
        const rowStr = level && level.iceLayout ? level.iceLayout[r] || '' : '';
        return Array.from({ length: COLS }, (__, c) => {
          if (!this.engine.isPlayable(r, c)) return 0;
          const layers = Number(rowStr[c] || 0);
          if (layers > 0) {
            remaining += layers;
            return layers;
          }
          return 0;
        });
      });
      this.state.iceGrid = grid;
      this.state.iceRemaining = remaining;
    }

    _syncBoardCellClasses() {
      if (!this.bgCells.length || !this.state.iceGrid.length) return;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = this.bgCells[r][c];
          if (
            !cell ||
            cell.classList.contains('board-cell-bg--hole') ||
            cell.classList.contains('board-cell-bg--pillar')
          ) {
            continue;
          }
          const layers = this.state.iceGrid[r][c] || 0;
          cell.classList.toggle('board-cell-bg--ice1', layers === 1);
          cell.classList.toggle('board-cell-bg--ice2', layers >= 2);
          const iceCell =
            this.iceCells && this.iceCells[r] ? this.iceCells[r][c] : null;
          if (iceCell) {
            iceCell.classList.toggle('board-ice-cell--l1', layers === 1);
            iceCell.classList.toggle('board-ice-cell--l2', layers >= 2);
            iceCell.textContent =
              layers >= 2 ? '◆2' : layers === 1 ? '◆' : '';
          }
        }
      }
    }

    _openDialog(dlg) {
      if (!dlg) return;
      if (typeof dlg.showModal === 'function') {
        if (!dlg.open) {
          try {
            dlg.showModal();
          } catch (_) {
            dlg.setAttribute('open', '');
          }
        }
      } else {
        dlg.setAttribute('open', '');
      }
    }

    _closeDialog(dlg) {
      if (!dlg) return;
      if (typeof dlg.close === 'function' && dlg.open) {
        dlg.close();
      } else {
        dlg.removeAttribute('open');
      }
    }

    _bindEvents() {
      this.el.btnContinueCampaign.addEventListener('click', () => {
        this.progress = this.store.syncLives();
        if (this.progress.lives <= 0) {
          this.openLivesModal();
          return;
        }
        const lvl = getLevelById(this.progress.unlockedLevel) || CAMPAIGN_LEVELS[0];
        this.startLevel(lvl);
      });

      this.el.btnPlayEndless.addEventListener('click', () => {
        const base = this.progress.endlessBase || 2;
        this.startLevel({ ...ENDLESS_LEVEL, base });
      });

      if (this.el.btnClaimDaily) {
        this.el.btnClaimDaily.addEventListener('click', () => {
          const res = this.store.claimDailyReward();
          if (res.ok) {
            this.progress = res.progress;
            this.sound.playRefill();
            this._vibrate([16, 28, 22]);
            this.renderHome();
          }
        });
      }

      if (this.el.endlessBases) {
        this.el.endlessBases.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-base]');
          if (!btn) return;
          const base = Number(btn.dataset.base);
          if (!(base >= 1 && base <= 12)) return;
          this.progress = this.store.setEndlessBase(base);
          this.sound.playSelect();
          this._vibrate(8);
          this._renderEndlessBases();
        });
      }

      this.el.btnHowToHome.addEventListener('click', () => {
        this._openDialog(this.el.dialogHowTo);
      });

      if (this.el.btnScoreInfo) {
        this.el.btnScoreInfo.addEventListener('click', () => {
          this._openDialog(this.el.dialogHowTo);
        });
      }

      this.el.btnClaimChest.addEventListener('click', () => {
        if (!this.nextChestMilestone) return;
        const res = this.store.claimStarChest(this.nextChestMilestone);
        if (res.ok) {
          this.progress = res.progress;
          this.sound.playWin();
        this._vibrate([18, 35, 18, 35, 42]);
          this.renderHome();
        }
      });

      this.el.btnBoosterHammer.addEventListener('click', () => {
        this.toggleBoosterMode('hammer');
      });
      this.el.btnBoosterPlus.addEventListener('click', () => {
        this.toggleBoosterMode('plusOne');
      });
      this.el.btnBoosterShuffle.addEventListener('click', () => {
        this.activateShuffleBooster();
      });

      [this.el.btnLivesHome, this.el.btnLivesGame].forEach((btn) =>
        btn.addEventListener('click', () => this.openLivesModal())
      );

      this.el.btnPreviewPlay.addEventListener('click', () => {
        const lvl = this.state.previewLevel;
        this._closeDialog(this.el.dialogPreview);
        this.progress = this.store.syncLives();
        if (this.progress.lives <= 0) {
          this.openLivesModal();
          return;
        }
        this.startLevel(lvl);
      });

      this.el.btnRefillLives.addEventListener('click', () => {
        this.progress = this.store.refillLives();
        this.sound.playRefill();
        this._renderLivesUI();
      });

      this.el.btnLivesEndless.addEventListener('click', () => {
        this._closeDialog(this.el.dialogLives);
        this.startLevel(ENDLESS_LEVEL);
      });

      [this.el.btnSoundHome, this.el.btnSoundGame].forEach((btn) =>
        btn.addEventListener('click', () => this.toggleSound())
      );

      [this.el.btnThemeHome, this.el.btnThemeGame].forEach((btn) =>
        btn.addEventListener('click', () => this.toggleTheme())
      );

      this.el.btnBackHome.addEventListener('click', () => {
        this._forfeitCampaignAttemptIfStarted();
        this.goHome();
      });

      if (this.el.btnEquationHint) {
        this.el.btnEquationHint.addEventListener('click', () => {
          const eq = this.state.equation;
          if (!eq || eq.solved || !eq.hint) return;
          this.sound.playSelect();
          this._showBanner(`💡 ${eq.hint}`, 2400, 'floating-banner--combo2');
        });
      }

      this.el.btnHint.addEventListener('click', () => this.showHint());

      this.el.btnRestart.addEventListener('click', () => {
        if (this.state.isBusy) return;
        this._forfeitCampaignAttemptIfStarted();
        if (this.state.level.id > 0 && this.progress.lives <= 0) {
          this.goHome();
          this.openLivesModal();
          return;
        }
        this.startLevel(this.state.level);
      });

      document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const dlg = document.getElementById(btn.dataset.closeDialog);
          this._closeDialog(dlg);
        });
      });

      [
        this.el.dialogPreview,
        this.el.dialogLives,
        this.el.dialogHowTo,
        this.el.dialogWin,
        this.el.dialogLose,
      ].forEach((dlg) => {
        dlg.addEventListener('click', (e) => {
          if (e.target === dlg) this._closeDialog(dlg);
        });
      });

      this.el.btnNextLevel.addEventListener('click', () => {
        this._closeDialog(this.el.dialogWin);
        const next = getLevelById(this.state.level.id + 1);
        if (next) {
          this.startLevel(next);
        } else {
          this.goHome();
        }
      });

      this.el.btnWinReplay.addEventListener('click', () => {
        this._closeDialog(this.el.dialogWin);
        this.startLevel(this.state.level);
      });

      this.el.btnWinHome.addEventListener('click', () => {
        this._closeDialog(this.el.dialogWin);
        this.goHome();
      });

      this.el.btnLoseRetry.addEventListener('click', () => {
        this._closeDialog(this.el.dialogLose);
        this.progress = this.store.syncLives();
        if (this.progress.lives <= 0) {
          this.goHome();
          this.openLivesModal();
          return;
        }
        this.startLevel(this.state.level);
      });

      this.el.btnLoseHome.addEventListener('click', () => {
        this._closeDialog(this.el.dialogLose);
        this.goHome();
      });

      const board = this.el.boardTiles;
      board.addEventListener('pointerdown', (e) => this._onBoardPointerDown(e));
      board.addEventListener('pointermove', (e) => this._onBoardPointerMove(e));
      board.addEventListener('pointerup', (e) => this._onBoardPointerUp(e));
      board.addEventListener('pointercancel', () => {
        this.pointerSwipe = null;
      });

      window.addEventListener('resize', () => this.fx.resize());
    }

    _forfeitCampaignAttemptIfStarted() {
      if (
        this.state.level.id > 0 &&
        this.state.status === 'playing' &&
        this.state.movesMade > 0
      ) {
        const res = this.store.consumeLife();
        this.progress = res.progress;
        this.sound.playHeartLost();
        this._renderLivesUI();
      }
    }

    _startLivesTicker() {
      this._renderLivesUI();
      setInterval(() => {
        const before = this.progress.lives;
        this.progress = this.store.syncLives();
        if (this.progress.lives !== before || this.progress.lives < MAX_LIVES) {
          this._renderLivesUI();
        }
      }, 1000);
    }

    _renderLivesUI() {
      this.progress = this.store.syncLives();
      const lives = this.progress.lives;
      const msLeft = this.store.getMsUntilNextLife();
      const isRegen = lives < MAX_LIVES && msLeft > 0;
      const timerStr = isRegen ? formatDuration(msLeft) : '';

      this.el.homeLivesCount.textContent = `${lives}/${MAX_LIVES}`;
      this.el.gameLivesCount.textContent = String(lives);

      this.el.homeLivesTimer.hidden = !isRegen;
      this.el.gameLivesTimer.hidden = !isRegen;
      if (isRegen) {
        this.el.homeLivesTimer.textContent = timerStr;
        this.el.gameLivesTimer.textContent = timerStr;
      }

      [this.el.btnLivesHome, this.el.btnLivesGame].forEach((pill) => {
        pill.classList.toggle('lives-pill--regen', isRegen);
        pill.classList.toggle('lives-pill--empty', lives <= 0);
      });

      if (this.el.dialogLives.open) {
        this._renderLivesModalContent(lives, msLeft);
      }
    }

    _renderLivesModalContent(lives, msLeft) {
      let heartsHtml = '';
      for (let i = 0; i < MAX_LIVES; i++) {
        const full = i < lives;
        heartsHtml += `<span class="${full ? 'heart-slot--full' : 'heart-slot--empty'}" aria-hidden="true">${full ? '♥' : '♡'}</span>`;
      }
      this.el.livesHeartsRow.innerHTML = heartsHtml;
      this.el.livesModalTitle.textContent = `${lives} / ${MAX_LIVES} Can`;

      if (lives >= MAX_LIVES) {
        this.el.livesModalDesc.textContent =
          'Tüm canların dolu! Bölümlere hemen devam edebilirsin.';
        this.el.btnRefillLives.hidden = true;
      } else {
        this.el.livesModalDesc.textContent = `Yeni cana kalan süre: ${formatDuration(msLeft)} (her 30 dk'da +1 ♥)`;
        this.el.btnRefillLives.hidden = false;
      }
    }

    openLivesModal() {
      this.progress = this.store.syncLives();
      this._renderLivesModalContent(
        this.progress.lives,
        this.store.getMsUntilNextLife()
      );
      this._openDialog(this.el.dialogLives);
    }

    openLevelPreview(lvl) {
      this.progress = this.store.syncLives();
      this.state.previewLevel = lvl;
      const stars = Number(this.progress.levelStars[lvl.id] || 0);

      this.el.previewWorldPill.textContent = lvl.worldName;
      this.el.previewSymbol.textContent = lvl.symbol || '★';
      this.el.previewShapeName.textContent = lvl.shapeName || 'Tam Kare';
      this.el.previewShapeGrid.innerHTML = '';
      const shapeFrag = document.createDocumentFragment();
      for (let r = 0; r < ROWS; r++) {
        const rowStr = lvl.shape ? lvl.shape[r] || '' : '';
        const iceStr = lvl.iceLayout ? lvl.iceLayout[r] || '' : '';
        for (let c = 0; c < COLS; c++) {
          const cell = document.createElement('span');
          const isHole = lvl.shape && rowStr[c] === '.';
          const hasIce = !isHole && Number(iceStr[c] || 0) > 0;
          cell.className = `preview-shape-cell${isHole ? ' preview-shape-cell--hole' : hasIce ? ' preview-shape-cell--ice' : ''}`;
          shapeFrag.appendChild(cell);
        }
      }
      this.el.previewShapeGrid.appendChild(shapeFrag);
      this.el.previewStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      this.el.previewTitle.textContent = lvl.name;
      this.el.previewMoves.textContent = String(lvl.movesLimit);
      this.el.previewScore.textContent = String(lvl.targetScore);

      const fmt = (v) => String(displayTileValue(v, getLevelBase(lvl)));
      if (lvl.targetTileValue && lvl.targetTileCount > 0) {
        this.el.previewTileItem.hidden = false;
        this.el.previewTile.textContent = `${lvl.targetTileCount}× ${fmt(lvl.targetTileValue)}`;
      } else {
        this.el.previewTileItem.hidden = true;
      }

      if (lvl.targetTile2Value && lvl.targetTile2Count > 0) {
        this.el.previewIceItem.hidden = false;
        this.el.previewIce.textContent = `${lvl.targetTile2Count}× ${fmt(lvl.targetTile2Value)}`;
      } else {
        this.el.previewIceItem.hidden = true;
      }

      const outOfLives = this.progress.lives <= 0;
      this.el.previewLivesWarning.hidden = !outOfLives;
      this.el.btnPreviewPlay.textContent = outOfLives ? 'Can Doldur' : 'Oyna';
      this._openDialog(this.el.dialogPreview);
    }

    _applyTheme(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', theme === 'dark' ? '#14171F' : '#F7F8FA');
      }
      const icon = theme === 'dark' ? ICON_SUN : ICON_MOON;
      this.el.btnThemeHome.innerHTML = icon;
      this.el.btnThemeGame.innerHTML = icon;
    }

    _applyMuteIcons() {
      const icon = this.progress.muted ? ICON_VOL_OFF : ICON_VOL_ON;
      this.el.btnSoundHome.innerHTML = icon;
      this.el.btnSoundGame.innerHTML = icon;
    }

    toggleTheme() {
      const next = this.progress.theme === 'dark' ? 'light' : 'dark';
      this.progress = this.store.setTheme(next);
      this._applyTheme(next);
    }

    toggleSound() {
      const next = !this.progress.muted;
      this.progress = this.store.setMuted(next);
      this.sound.setMuted(next);
      this._applyMuteIcons();
      if (!next) this.sound.playSelect();
    }

    _fmtTile(tier, lvl = null) {
      const targetLvl = lvl || (this.state && this.state.level) || null;
      return String(displayTileValue(tier, getLevelBase(targetLvl)));
    }

    _formatLevelDesc(lvl) {
      const goals = [`${lvl.targetScore} puan`];
      if (lvl.targetTileValue && lvl.targetTileCount > 0) {
        goals.push(`${lvl.targetTileCount}× ${this._fmtTile(lvl.targetTileValue, lvl)} taşı`);
      }
      if (lvl.targetTile2Value && lvl.targetTile2Count > 0) {
        goals.push(`${lvl.targetTile2Count}× ${this._fmtTile(lvl.targetTile2Value, lvl)} taşı`);
      }
      return `${lvl.movesLimit} hamlede ${goals.join(', ')} hedefini tamamla.`;
    }

    _buildWorldRoadSvg(count, accentColor) {
      // Winding S-curve path matching row offsets: 20, 44, 78, 56, 26
      const xs = [20, 44, 78, 56, 26];
      const step = 100 / count;
      const points = [];
      for (let i = 0; i < count; i++) {
        points.push({ x: xs[i % xs.length], y: step * (i + 0.5) });
      }
      let d = `M ${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const midY = (prev.y + curr.y) / 2;
        d += ` C ${prev.x} ${midY}, ${curr.x} ${midY}, ${curr.x} ${curr.y}`;
      }
      return `<svg class="saga-road-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="${d}" fill="none" stroke="${accentColor}" stroke-opacity="0.22" stroke-width="5" stroke-linecap="round"/>
        <path d="${d}" fill="none" stroke="${accentColor}" stroke-opacity="0.55" stroke-width="1.6" stroke-dasharray="3.5 3.5" stroke-linecap="round"/>
      </svg>`;
    }

    renderHome() {
      this.progress = this.store.syncLives();
      this._renderLivesUI();

      const currentLvl = getLevelById(this.progress.unlockedLevel) || CAMPAIGN_LEVELS[0];
      this.el.homeWorldPill.textContent = currentLvl.worldName;
      this.el.homeProgressLabel.textContent = `${this.progress.unlockedLevel} / ${CAMPAIGN_LEVELS.length} Açık`;
      this.el.homeCurrentTitle.textContent = currentLvl.name;
      this.el.homeCurrentDesc.textContent = this._formatLevelDesc(currentLvl);

      let totalStars = 0;
      const frag = document.createDocumentFragment();

      for (const world of WORLDS) {
        const worldLevels = CAMPAIGN_LEVELS.filter((l) => l.worldId === world.id);
        let worldStars = 0;
        for (const l of worldLevels) {
          const s = Number(this.progress.levelStars[l.id] || 0);
          worldStars += s;
          totalStars += s;
        }

        const section = document.createElement('div');
        section.className = 'saga-world';
        section.style.setProperty('--w-accent', world.accent);
        section.style.setProperty('--w-end', world.accentEnd);

        const header = document.createElement('div');
        header.className = 'saga-world__header';
        header.innerHTML = `
          <div class="saga-world__left">
            <span class="world-icon-badge" aria-hidden="true">${world.icon}</span>
            <div>
              <h4 class="saga-world__title">${world.name}</h4>
              <p class="saga-world__sub">${world.subtitle}</p>
            </div>
          </div>
          <span class="saga-world__stars">★ ${worldStars} / ${worldLevels.length * 3}</span>
        `;
        section.appendChild(header);

        const pathEl = document.createElement('div');
        pathEl.className = 'saga-path';
        pathEl.innerHTML = this._buildWorldRoadSvg(worldLevels.length, world.accent);

        worldLevels.forEach((lvl, idx) => {
          const stars = Number(this.progress.levelStars[lvl.id] || 0);
          const unlocked = lvl.id <= this.progress.unlockedLevel;
          const isCurrent = lvl.id === this.progress.unlockedLevel;

          const row = document.createElement('div');
          row.className = `saga-node-row saga-node-row--${idx % 5}`;

          const wrap = document.createElement('div');
          wrap.className = 'saga-node-wrap';

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.disabled = !unlocked;
          btn.className = `saga-node${isCurrent ? ' saga-node--current' : ''}${!unlocked ? ' saga-node--locked' : ''}`;
          btn.setAttribute('aria-label', `${lvl.name}${unlocked ? '' : ' (Kilitli)'}`);

          if (isCurrent) {
            const tag = document.createElement('span');
            tag.className = 'saga-node__tag';
            tag.textContent = 'ŞİMDİ';
            btn.appendChild(tag);
          }

          const num = document.createElement('span');
          num.className = 'saga-node__num';
          num.textContent = String(lvl.id);
          btn.appendChild(num);

          const sub = document.createElement('span');
          if (!unlocked) {
            sub.className = 'saga-node__lock';
            sub.textContent = '🔒';
          } else {
            sub.className = 'saga-node__stars';
            sub.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
          }
          btn.appendChild(sub);

          const sym = document.createElement('span');
          sym.className = 'saga-node__symbol';
          sym.setAttribute('aria-hidden', 'true');
          sym.textContent = lvl.symbol;
          btn.appendChild(sym);

          if (unlocked) {
            btn.addEventListener('click', () => this.openLevelPreview(lvl));
          }

          const topic = document.createElement('span');
          topic.className = `saga-node__topic${!unlocked ? ' saga-node__topic--locked' : ''}`;
          topic.textContent = lvl.topic;

          wrap.appendChild(btn);
          wrap.appendChild(topic);
          row.appendChild(wrap);
          pathEl.appendChild(row);
        });

        section.appendChild(pathEl);
        frag.appendChild(section);
      }

      this.el.sagaMap.innerHTML = '';
      this.el.sagaMap.appendChild(frag);
      this.el.homeTotalStars.textContent = `★ ${totalStars} / ${CAMPAIGN_LEVELS.length * 3}`;
      this._renderStarChest(totalStars);
      this._renderDailyReward();
      this._renderEndlessBases();
      this.el.homeEndlessBest.textContent = String(this.progress.endlessHighScore);
      const endlessLvl = { ...ENDLESS_LEVEL, base: this.progress.endlessBase || 2 };
      this.el.homeEndlessMaxTile.textContent = this._fmtTile(this.progress.endlessMaxTile, endlessLvl);
    }

    _vibrate(pattern) {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(pattern);
        }
      } catch (_) {}
    }

    _renderDailyReward() {
      if (!this.el.dailyRewardBar) return;
      const status = this.store.getDailyRewardStatus();
      const names = { hammer: 'Çekiç', plusOne: 'Yükselt', shuffle: 'Karıştır' };
      const rewardName = names[status.nextRewardType] || 'Joker';
      this.el.dailyRewardBar.classList.toggle('daily-reward-bar--claimed', !status.canClaim);
      if (status.canClaim) {
        if (status.isBoosterDay) {
          this.el.dailyRewardTitle.textContent = `3. Gün Seri Ödülü: +1 ${rewardName}!`;
          this.el.dailyRewardDesc.textContent = `Harika seri! Bugünkü özel joker ödülünü al.`;
        } else {
          const daysLeft = 3 - (status.projectedStreak % 3);
          this.el.dailyRewardTitle.textContent = `Günlük Ödül: Tam Can ♥`;
          this.el.dailyRewardDesc.textContent = `Joker ödülüne ${daysLeft} gün kaldı (her 3. günde +1 joker).`;
        }
        this.el.btnClaimDaily.disabled = false;
        this.el.btnClaimDaily.textContent = 'Hediyeyi Al';
      } else {
        this.el.dailyRewardTitle.textContent = `Bugünkü Hediye Alındı ✓`;
        this.el.dailyRewardDesc.textContent = `${status.streak} günlük seri devam ediyor — her 3. günde +1 joker!`;
        this.el.btnClaimDaily.disabled = true;
        this.el.btnClaimDaily.textContent = 'Alındı';
      }
    }

    _renderEndlessBases() {
      if (!this.el.endlessBases) return;
      const activeBase = this.progress.endlessBase || 2;
      const buttons = this.el.endlessBases.querySelectorAll('[data-base]');
      buttons.forEach((btn) => {
        btn.classList.toggle('base-pill--active', Number(btn.dataset.base) === activeBase);
      });
      const endlessLvl = { ...ENDLESS_LEVEL, base: activeBase };
      this.el.homeEndlessMaxTile.textContent = this._fmtTile(this.progress.endlessMaxTile, endlessLvl);
    }

    _scrollToCurrentLevel() {
      if (this.progress.unlockedLevel <= 2) return;
      const currentEl = this.el.sagaMap && this.el.sagaMap.querySelector('.saga-node--current');
      if (currentEl && typeof currentEl.scrollIntoView === 'function') {
        requestAnimationFrame(() => {
          currentEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    }

    _renderStarChest(totalStars) {
      const claimed = this.progress.claimedChests || [];
      const next = STAR_CHEST_MILESTONES.find((m) => !claimed.includes(m)) || null;
      this.nextChestMilestone = next;

      if (!next) {
        this.el.starChestLabel.textContent = '🎁 Tüm Yıldız Sandıkları Açıldı!';
        this.el.starChestFill.style.width = '100%';
        this.el.btnClaimChest.disabled = true;
        this.el.btnClaimChest.textContent = 'Tamam';
        return;
      }

      const pct = Math.min(100, Math.round((totalStars / next) * 100));
      this.el.starChestFill.style.width = `${pct}%`;
      const ready = totalStars >= next;
      this.el.starChestLabel.textContent = ready
        ? `🎁 ${next} ★ Sandığı Hazır! (+1 Joker & Tam Can)`
        : `🎁 Yıldız Sandığı: ${totalStars} / ${next} ★`;
      this.el.btnClaimChest.disabled = !ready;
      this.el.btnClaimChest.textContent = ready ? '🎁 Aç!' : `${next} ★`;
    }

    goHome() {
      this._clearTimers();
      this.sessionToken += 1;
      this.state.screen = 'home';
      this.fx.clear();
      this.el.gameView.hidden = true;
      this.el.homeView.hidden = false;
      this.renderHome();
      this._scrollToCurrentLevel();
    }

    startLevel(level) {
      this._clearTimers();
      this.sessionToken += 1;
      this.fx.clear();
      this.el.floatingScores.innerHTML = '';
      this.el.floatingBanner.classList.remove(
        'floating-banner--visible',
        'floating-banner--combo2',
        'floating-banner--combo3',
        'floating-banner--combo4'
      );
      this.el.boardFrame.classList.remove('board-frame--shake-sm', 'board-frame--shake-lg');

      this.state.screen = 'game';
      this.state.level = level;
      this.state.activeBooster = null;
      this.engine.setMask(level.shape || null);
      this.engine.setBase(getLevelBase(level));
      this.engine.setOperatorChance(0);
      this.sound.startMusic(level.id);
      this._initIceGrid(level);
      this._buildBoardBackground(level.shape || null);
      this.state.equation = null;
      this.state.board = this.engine.createInitialBoard(level.maxSpawnValue);
      this.state.score = 0;
      this.state.displayedScore = 0;
      this.state.movesLeft = level.movesLimit !== null ? level.movesLimit : null;
      this.state.movesMade = 0;
      this.state.forgedCounts = {};
      this.state.highestTile = this._scanHighestTile(this.state.board);
      this.state.selectedPos = null;
      this.state.hintPair = null;
      this.state.clearingKeys = new Set();
      this.state.mergeTargets = {};
      this.state.upgradedIds = new Set();
      this.state.landedIds = new Set();
      this.state.invalidIds = new Set();
      this.state.spawnedIds = new Set();
      this.state.dropDistances = new Map();
      this.state.isBusy = false;
      this.state.status = 'playing';

      this.tileElements.clear();
      this.el.boardTiles.innerHTML = '';

      this.el.homeView.hidden = true;
      this.el.gameView.hidden = false;

      if (level.id === 0) {
        this.el.gameModeKicker.textContent = 'Can Harcamaz · Sınırsız';
        this.el.gameLevelTitle.textContent = 'Sonsuz Sayı Avı';
      } else {
        const parts = level.name.split(' — ');
        this.el.gameModeKicker.textContent = `${level.worldName} · ${parts[0] || `Bölüm ${level.id}`}`;
        this.el.gameLevelTitle.textContent = parts[1] || level.name;
      }

      this._renderLivesUI();
      this._renderBoostersUI();
      this._renderHud(true);
      this._renderEquationBar();
      this._renderBoard({ instant: true, entering: true });
      this._scheduleAutoHint();
    }

    _renderEquationBar() {
      const bar = this.el.equationBar;
      if (!bar) return;
      const eq = this.state.equation;
      if (!eq) {
        bar.hidden = true;
        return;
      }
      bar.hidden = false;
      bar.classList.toggle('equation-bar--solved', Boolean(eq.solved));
      if (this.el.equationExpr) {
        this.el.equationExpr.innerHTML = '';
        for (const part of eq.parts) {
          if (typeof part === 'string') {
            const span = document.createElement('span');
            span.className = 'equation-bar__op';
            span.textContent = part;
            this.el.equationExpr.appendChild(span);
          } else {
            const idx = part.slot;
            const val = eq.needs[idx];
            const isFilled = Boolean(eq.filled[idx]);
            const chip = document.createElement('span');
            chip.className = `equation-slot${isFilled ? ' equation-slot--filled' : ''}`;
            chip.textContent = isFilled ? String(val) : '?';
            chip.removeAttribute('title');
            if (isFilled) {
              chip.style.background = TILE_PALETTE[Math.min(12, val)] || '#4F6EF7';
              if (val === 3 || val === 6) {
                chip.style.color = '#1E293B';
              }
            }
            this.el.equationExpr.appendChild(chip);
          }
        }
      }
      if (this.el.equationTag) {
        this.el.equationTag.textContent = eq.solved ? '🔓 AÇILDI' : '🔒 BONUS';
      }
      if (this.el.btnEquationHint) {
        this.el.btnEquationHint.hidden = Boolean(eq.solved);
      }
      if (this.el.equationReward) {
        this.el.equationReward.textContent = eq.solved
          ? '✓ ÇÖZÜLDÜ'
          : `+${eq.rewardScore} · +${eq.rewardMoves}H`;
      }
    }

    _renderBoostersUI() {
      const b = (this.progress && this.progress.boosters) || { hammer: 0, plusOne: 0, shuffle: 0 };
      this.el.boosterCountHammer.textContent = String(b.hammer);
      this.el.boosterCountPlus.textContent = String(b.plusOne);
      this.el.boosterCountShuffle.textContent = String(b.shuffle);

      this.el.btnBoosterHammer.disabled = b.hammer <= 0 || this.state.status !== 'playing';
      this.el.btnBoosterPlus.disabled = b.plusOne <= 0 || this.state.status !== 'playing';
      this.el.btnBoosterShuffle.disabled = b.shuffle <= 0 || this.state.status !== 'playing';

      this.el.btnBoosterHammer.classList.toggle(
        'booster-btn--active',
        this.state.activeBooster === 'hammer'
      );
      this.el.btnBoosterPlus.classList.toggle(
        'booster-btn--active',
        this.state.activeBooster === 'plusOne'
      );
      this.el.boardFrame.classList.toggle(
        'board-frame--targeting',
        Boolean(this.state.activeBooster)
      );
    }

    toggleBoosterMode(type) {
      if (this.state.isBusy || this.state.status !== 'playing') return;
      this.progress = this.store.load();
      if ((this.progress.boosters[type] || 0) <= 0) return;

      if (this.state.activeBooster === type) {
        this.state.activeBooster = null;
        this.el.floatingBanner.classList.remove('floating-banner--visible');
      } else {
        this.state.activeBooster = type;
        this.state.selectedPos = null;
        this.sound.playSelect();
        this._showBanner(
          type === 'hammer'
            ? '🔨 Kırmak istediğin küpe dokun'
            : '⬆️ Bir sonraki kata yükseltmek istediğin sayıya dokun',
          2400,
          'floating-banner--combo2'
        );
      }
      this._renderBoostersUI();
      this._renderBoard();
    }

    async activateShuffleBooster() {
      if (this.state.isBusy || this.state.status !== 'playing') return;
      const res = this.store.useBooster('shuffle');
      if (!res.ok) return;
      this.progress = res.progress;
      this.state.activeBooster = null;
      this.state.selectedPos = null;
      this.state.hintPair = null;
      this.state.isBusy = true;
      this._renderBoostersUI();

      const token = this.sessionToken;
      this.sound.playBooster();
      this.state.board = this.engine.shuffleBoard(
        this.state.board,
        this.state.level.maxSpawnValue
      );
      this._showBanner('🔀 Tahta Yenilendi!', 1200, 'floating-banner--combo3');
      this._renderBoard({ entering: true });
      await sleep(TIMING.SWAP);
      if (token !== this.sessionToken) return;
      this.state.isBusy = false;
      this._scheduleAutoHint();
    }

    _scanHighestTile(board) {
      let max = 1;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const t = board[r][c];
          if (t && t.value > max) max = t.value;
        }
      }
      return max;
    }

    _clearTimers() {
      if (this.autoHintTimer) {
        clearTimeout(this.autoHintTimer);
        this.autoHintTimer = null;
      }
      if (this.bannerTimer) {
        clearTimeout(this.bannerTimer);
        this.bannerTimer = null;
      }
      if (this.shakeTimer) {
        clearTimeout(this.shakeTimer);
        this.shakeTimer = null;
      }
      if (this.scoreAnimRaf) {
        cancelAnimationFrame(this.scoreAnimRaf);
        this.scoreAnimRaf = null;
      }
    }

    _scheduleAutoHint() {
      if (this.autoHintTimer) {
        clearTimeout(this.autoHintTimer);
      }
      if (this.state.screen !== 'game' || this.state.status !== 'playing') return;
      this.autoHintTimer = setTimeout(() => {
        if (!this.state.isBusy && this.state.status === 'playing' && !this.state.hintPair) {
          this.showHint(true);
        }
      }, TIMING.AUTO_HINT);
    }

    showHint(silent = false) {
      if (this.state.isBusy || this.state.status !== 'playing') return;
      const hint = this.engine.findHintMove(this.state.board);
      if (hint) {
        this.state.hintPair = [hint.a, hint.b];
        if (!silent) this.sound.playSelect();
        this._renderBoard();
      }
    }

    _showBanner(text, duration = 1200, tierClass = '') {
      if (this.bannerTimer) clearTimeout(this.bannerTimer);
      this.el.floatingBanner.classList.remove(
        'floating-banner--combo2',
        'floating-banner--combo3',
        'floating-banner--combo4'
      );
      if (tierClass) {
        this.el.floatingBanner.classList.add(tierClass);
      }
      this.el.floatingBanner.textContent = text;
      this.el.floatingBanner.classList.add('floating-banner--visible');
      this.bannerTimer = setTimeout(() => {
        this.el.floatingBanner.classList.remove('floating-banner--visible');
      }, duration);
    }

    _shakeBoard(size = 'sm') {
      const cls = size === 'lg' ? 'board-frame--shake-lg' : 'board-frame--shake-sm';
      this.el.boardFrame.classList.remove('board-frame--shake-sm', 'board-frame--shake-lg');
      void this.el.boardFrame.offsetWidth;
      this.el.boardFrame.classList.add(cls);
      if (this.shakeTimer) clearTimeout(this.shakeTimer);
      this.shakeTimer = setTimeout(() => {
        this.el.boardFrame.classList.remove('board-frame--shake-sm', 'board-frame--shake-lg');
      }, 360);
    }

    _triggerHudPop(el) {
      if (!el) return;
      el.classList.remove('hud-pop');
      void el.offsetWidth;
      el.classList.add('hud-pop');
    }

    _animateScoreTo(targetScore) {
      if (this.scoreAnimRaf) {
        cancelAnimationFrame(this.scoreAnimRaf);
        this.scoreAnimRaf = null;
      }
      const startScore = this.state.displayedScore;
      if (startScore === targetScore) {
        this.el.hudScore.textContent = String(targetScore);
        return;
      }
      const startTime = performance.now();
      const duration = 220;
      const step = (now) => {
        const t = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const current = Math.round(startScore + (targetScore - startScore) * eased);
        this.state.displayedScore = current;
        this.el.hudScore.textContent = String(current);
        if (t < 1) {
          this.scoreAnimRaf = requestAnimationFrame(step);
        } else {
          this.state.displayedScore = targetScore;
          this.scoreAnimRaf = null;
        }
      };
      this.scoreAnimRaf = requestAnimationFrame(step);
    }

    _spawnFloatingScore(row, col, points) {
      if (!points) return;
      const span = document.createElement('span');
      span.className = 'float-score';
      span.textContent = `+${points}`;
      span.style.left = `${((col + 0.5) / COLS) * 100}%`;
      span.style.top = `${((row + 0.5) / ROWS) * 100}%`;
      this.el.floatingScores.appendChild(span);
      setTimeout(() => {
        if (span.parentNode) span.parentNode.removeChild(span);
      }, 680);
    }

    _renderHud(instantScore = false, goalUpdated = false) {
      const lvl = this.state.level;
      const movesCard = this.el.hudMoves && this.el.hudMoves.parentElement;
      if (this.state.movesLeft === null) {
        this.el.hudMoves.textContent = '∞';
        this.el.hudMoves.classList.remove('hud-card__value--low');
        if (movesCard) movesCard.classList.remove('hud-card--moves-low');
      } else {
        const isLow = this.state.movesLeft <= 4;
        this.el.hudMoves.textContent = String(this.state.movesLeft);
        this.el.hudMoves.classList.toggle('hud-card__value--low', isLow);
        if (movesCard) movesCard.classList.toggle('hud-card--moves-low', isLow);
      }

      if (instantScore) {
        this.state.displayedScore = this.state.score;
        this.el.hudScore.textContent = String(this.state.score);
      } else {
        if (this.state.score > this.state.displayedScore) {
          this._triggerHudPop(this.el.hudScore);
        }
        this._animateScoreTo(this.state.score);
      }

      if (lvl.id === 0) {
        const best = Math.max(this.progress.endlessHighScore, this.state.score);
        this.el.hudTargetScore.textContent = `Rekor ${best}`;
        this.el.hudScoreBar.style.width = `${Math.min(100, (this.state.highestTile / 9) * 100)}%`;
        if (this.el.hudGoalsCard) this.el.hudGoalsCard.hidden = false;
        if (this.el.hudGoalsLabel) this.el.hudGoalsLabel.textContent = 'En Büyük';
        this.el.hudTileGoalCard.hidden = false;
        this.el.hudGoalTileBadge.textContent = this._fmtTile(this.state.highestTile, lvl);
        this.el.hudGoalTileBadge.style.background =
          TILE_PALETTE[Math.min(12, this.state.highestTile)] || '#10B981';
        this.el.hudGoalCount.textContent = '';
        this.el.hudTileGoalCard.classList.remove('goal-chip--done');
        this.el.hudIceGoalCard.hidden = true;
      } else {
        this.el.hudTargetScore.textContent = `/ ${lvl.targetScore}`;
        const pct = Math.min(100, Math.round((this.state.score / lvl.targetScore) * 100));
        this.el.hudScoreBar.style.width = `${pct}%`;

        const hasGoal1 = Boolean(lvl.targetTileValue && lvl.targetTileCount > 0);
        const hasGoal2 = Boolean(lvl.targetTile2Value && lvl.targetTile2Count > 0);
        if (this.el.hudGoalsCard) {
          this.el.hudGoalsCard.hidden = !hasGoal1 && !hasGoal2;
        }
        if (this.el.hudGoalsLabel) {
          this.el.hudGoalsLabel.textContent = 'Hedef';
        }

        if (hasGoal1) {
          this.el.hudTileGoalCard.hidden = false;
          const forged = this.state.forgedCounts[lvl.targetTileValue] || 0;
          const clamped = Math.min(forged, lvl.targetTileCount);
          this.el.hudGoalTileBadge.textContent = this._fmtTile(lvl.targetTileValue, lvl);
          this.el.hudGoalTileBadge.style.background =
            TILE_PALETTE[Math.min(12, lvl.targetTileValue)] || '#FF4F79';
          this.el.hudGoalCount.textContent = `${clamped}/${lvl.targetTileCount}`;
          this.el.hudTileGoalCard.classList.toggle(
            'goal-chip--done',
            forged >= lvl.targetTileCount
          );
          if (goalUpdated) {
            this._triggerHudPop(this.el.hudTileGoalCard);
          }
        } else {
          this.el.hudTileGoalCard.hidden = true;
        }

        if (lvl.targetTile2Value && lvl.targetTile2Count > 0) {
          this.el.hudIceGoalCard.hidden = false;
          const forged2 = this.state.forgedCounts[lvl.targetTile2Value] || 0;
          const clamped2 = Math.min(forged2, lvl.targetTile2Count);
          if (this.el.hudGoalTile2Badge) {
            this.el.hudGoalTile2Badge.textContent = this._fmtTile(lvl.targetTile2Value, lvl);
            this.el.hudGoalTile2Badge.style.background =
              TILE_PALETTE[Math.min(12, lvl.targetTile2Value)] || '#4F6EF7';
          }
          this.el.hudIceCount.textContent = `${clamped2}/${lvl.targetTile2Count}`;
          this.el.hudIceCount.parentElement.classList.toggle(
            'goal-chip--done',
            forged2 >= lvl.targetTile2Count
          );
          if (goalUpdated && this.state.forgedCounts[lvl.targetTile2Value] > 0) {
            this._triggerHudPop(this.el.hudIceGoalCard);
          }
        } else {
          this.el.hudIceGoalCard.hidden = true;
        }
      }
    }

    _renderBoard(options = {}) {
      const { instant = false, entering = false } = options;
      const board = this.state.board;
      const activeIds = new Set();
      const pendingDrops = [];

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const tile = board[r][c];
          if (!tile) continue;
          activeIds.add(tile.id);

          let el = this.tileElements.get(tile.id);
          const isNewlySpawned = this.state.spawnedIds.has(tile.id);
          const dropDist = this.state.dropDistances.get(tile.id) || 0;

          if (!el) {
            el = this._createTileElement(tile, instant, entering);
            this.tileElements.set(tile.id, el);
            this.el.boardTiles.appendChild(el);

            if (!instant && isNewlySpawned && dropDist > 0) {
              el.classList.add('tile--no-anim');
              el.style.opacity = '0';
              el.style.setProperty('--row', String(tile.row - dropDist - 0.35));
              el.style.setProperty('--col', String(tile.col));
              el.style.setProperty('--drop-ms', `${185 + dropDist * 36}ms`);
              pendingDrops.push({ el, targetRow: tile.row });
            } else {
              el.style.setProperty('--row', String(tile.row));
              el.style.setProperty('--col', String(tile.col));
            }
          } else {
            const dropMs = dropDist > 0 ? 185 + dropDist * 36 : 185;
            el.style.setProperty('--drop-ms', `${dropMs}ms`);
            el.style.setProperty('--row', String(tile.row));
            el.style.setProperty('--col', String(tile.col));
          }

          el.dataset.row = String(tile.row);
          el.dataset.col = String(tile.col);

          const key = posKey(tile.row, tile.col);
          const isSelected =
            this.state.selectedPos &&
            this.state.selectedPos.row === tile.row &&
            this.state.selectedPos.col === tile.col;
          const isHint =
            this.state.hintPair &&
            this.state.hintPair.some((p) => p.row === tile.row && p.col === tile.col);
          const mergeTarget = this.state.mergeTargets[key];
          const isClearing = this.state.clearingKeys.has(key);
          const isUpgraded = this.state.upgradedIds.has(tile.id);
          const isLanded = this.state.landedIds.has(tile.id);
          const isInvalid = this.state.invalidIds.has(tile.id);

          el.classList.toggle('tile--selected', Boolean(isSelected));
          el.classList.toggle('tile--hint', Boolean(isHint));
          el.classList.toggle('tile--merging', Boolean(mergeTarget));
          el.classList.toggle('tile--clearing', Boolean(isClearing && !mergeTarget));
          el.classList.toggle('tile--upgraded', Boolean(isUpgraded));
          el.classList.toggle('tile--landed', Boolean(isLanded));
          el.classList.toggle('tile--invalid', Boolean(isInvalid));

          if (mergeTarget) {
            el.style.setProperty('--merge-dx', String(mergeTarget.col - tile.col));
            el.style.setProperty('--merge-dy', String(mergeTarget.row - tile.row));
          } else {
            el.style.removeProperty('--merge-dx');
            el.style.removeProperty('--merge-dy');
          }

          if (instant && !isNewlySpawned) {
            el.classList.add('tile--no-anim');
          } else if (!pendingDrops.some((p) => p.el === el)) {
            el.classList.remove('tile--no-anim');
          }
        }
      }

      if (pendingDrops.length > 0) {
        void this.el.boardTiles.offsetWidth;
        for (const item of pendingDrops) {
          item.el.classList.remove('tile--no-anim');
          item.el.style.opacity = '1';
          item.el.style.setProperty('--row', String(item.targetRow));
        }
      }

      for (const [id, el] of this.tileElements.entries()) {
        if (!activeIds.has(id)) {
          if (el.parentNode) el.parentNode.removeChild(el);
          this.tileElements.delete(id);
        }
      }
    }

    _createTileElement(tile, instant, entering = false) {
      const el = document.createElement('div');
      const isPrism = tile.special === SPECIAL.PRISM;
      const colorClass = isPrism
        ? 'tile--prism'
        : `tile--v${Math.min(12, Math.max(1, tile.value))}`;
      const lightInkClass = !isPrism && (tile.value === 3 || tile.value === 7)
        ? ' tile--light-ink'
        : '';
      const specialClass =
        tile.special !== SPECIAL.NONE && !isPrism
          ? ` tile--special-${tile.special}`
          : '';
      const enterClass = entering ? ' tile--entering' : '';

      el.className = `tile ${colorClass}${lightInkClass}${specialClass}${enterClass}${instant ? ' tile--no-anim' : ''}`;
      if (entering) {
        el.style.setProperty('--enter-delay', `${(tile.row + tile.col) * 16}ms`);
      }

      const shownNum = isPrism ? '∞' : this._fmtTile(tile.value);
      const digitClass =
        !isPrism && shownNum.length >= 4
          ? ' tile__num--4d'
          : !isPrism && shownNum.length === 3
            ? ' tile__num--3d'
            : '';

      el.setAttribute('role', 'gridcell');
      el.setAttribute('tabindex', '0');
      el.setAttribute(
        'aria-label',
        isPrism ? 'Prizma taşı' : `Sayı ${shownNum}`
      );

      const face = document.createElement('div');
      face.className = 'tile__face';
      const sweepHtml =
        tile.special === SPECIAL.ROW || tile.special === SPECIAL.COLUMN
          ? '<span class="tile__sweep" aria-hidden="true"></span>'
          : '';
      const opHtml =
        !isPrism && tile.op === OPERATOR.MUL2
          ? '<span class="tile__op tile__op--mul2" aria-hidden="true">×2</span>'
          : !isPrism && tile.op === OPERATOR.PLUS2
            ? '<span class="tile__op tile__op--plus2" aria-hidden="true">×4</span>'
            : '';
      face.innerHTML =
        buildGlyphSvg(tile.value, tile.special) +
        sweepHtml +
        buildTierAccentsHtml(tile.value, tile.special) +
        `<span class="tile__num${digitClass}">${shownNum}</span>` +
        opHtml +
        buildSpecialOverlaySvg(tile.special);

      el.appendChild(face);
      el.addEventListener('keydown', (e) => this._onTileKeyDown(e));
      return el;
    }

    _cellFromPoint(clientX, clientY) {
      const rect = this.el.boardTiles.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return null;
      const col = Math.min(COLS - 1, Math.max(0, Math.floor((x / rect.width) * COLS)));
      const row = Math.min(ROWS - 1, Math.max(0, Math.floor((y / rect.height) * ROWS)));
      if (!this.engine.isPlayable(row, col)) return null;
      return { row, col };
    }

    _onBoardPointerDown(e) {
      if (this.state.isBusy || this.state.status !== 'playing') return;
      const pos = this._cellFromPoint(e.clientX, e.clientY);
      if (!pos) return;
      this.pointerSwipe = {
        startPos: pos,
        startX: e.clientX,
        startY: e.clientY,
        swiped: false,
      };
    }

    _onBoardPointerMove(e) {
      if (!this.pointerSwipe || this.pointerSwipe.swiped) return;
      const dx = e.clientX - this.pointerSwipe.startX;
      const dy = e.clientY - this.pointerSwipe.startY;
      const threshold = 20;

      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
      if (this.state.activeBooster) return;

      this.pointerSwipe.swiped = true;
      const { row, col } = this.pointerSwipe.startPos;
      let target = null;
      if (Math.abs(dx) > Math.abs(dy)) {
        const nextCol = col + (dx > 0 ? 1 : -1);
        if (this.engine.isPlayable(row, nextCol)) target = { row, col: nextCol };
      } else {
        const nextRow = row + (dy > 0 ? 1 : -1);
        if (this.engine.isPlayable(nextRow, col)) target = { row: nextRow, col };
      }

      if (target) {
        this.attemptSwap(this.pointerSwipe.startPos, target);
      }
    }

    _onBoardPointerUp(e) {
      if (!this.pointerSwipe) return;
      const wasSwiped = this.pointerSwipe.swiped;
      const startPos = this.pointerSwipe.startPos;
      this.pointerSwipe = null;
      if (!wasSwiped) {
        const endPos = this._cellFromPoint(e.clientX, e.clientY) || startPos;
        this._handleTap(endPos);
      }
    }

    _onTileKeyDown(e) {
      if (this.state.isBusy || this.state.status !== 'playing') return;
      const pos = {
        row: Number(e.currentTarget.dataset.row),
        col: Number(e.currentTarget.dataset.col),
      };
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this._handleTap(pos);
      } else if (
        this.state.selectedPos &&
        this.state.selectedPos.row === pos.row &&
        this.state.selectedPos.col === pos.col
      ) {
        const dirs = {
          ArrowUp: [-1, 0],
          ArrowDown: [1, 0],
          ArrowLeft: [0, -1],
          ArrowRight: [0, 1],
        };
        const delta = dirs[e.key];
        if (delta) {
          e.preventDefault();
          const nr = pos.row + delta[0];
          const nc = pos.col + delta[1];
          if (this.engine.isPlayable(nr, nc)) {
            this.attemptSwap(pos, { row: nr, col: nc });
          }
        }
      }
    }

    _handleTap(pos) {
      if (this.state.isBusy || this.state.status !== 'playing') return;
      this.state.hintPair = null;

      if (this.state.activeBooster) {
        this._applyTargetedBooster(pos);
        return;
      }

      if (!this.state.selectedPos) {
        this.state.selectedPos = pos;
        this.sound.playSelect();
        this._renderBoard();
        this._scheduleAutoHint();
        return;
      }

      const prev = this.state.selectedPos;
      if (prev.row === pos.row && prev.col === pos.col) {
        this.state.selectedPos = null;
        this._renderBoard();
        return;
      }

      if (this.engine.isAdjacent(prev, pos)) {
        this.attemptSwap(prev, pos);
      } else {
        this.state.selectedPos = pos;
        this.sound.playSelect();
        this._renderBoard();
        this._scheduleAutoHint();
      }
    }

    _emitStepVfx(pendingStep, b) {
      const effectPositions = pendingStep.clearedPositions || [];
      const specials = pendingStep.activatedSpecialList || [];

      for (const sp of specials) {
        const spColor = sp.value > 0
          ? TILE_PALETTE[Math.min(12, sp.value)] || '#2563EB'
          : '#A855F7';
        if (sp.special === SPECIAL.ROW) {
          this.fx.burstLineBeam(sp.row, sp.col, 'row', spColor);
        } else if (sp.special === SPECIAL.COLUMN) {
          this.fx.burstLineBeam(sp.row, sp.col, 'column', spColor);
        } else if (sp.special === SPECIAL.BLAST) {
          this.fx.burstRing(sp.row, sp.col, spColor, 2.2);
        } else if (sp.special === SPECIAL.PRISM) {
          this.fx.burstRing(sp.row, sp.col, '#A855F7', 2.4);
        }
      }

      if (pendingStep.prismOrigin) {
        const origin = pendingStep.prismOrigin;
        for (const p of effectPositions.slice(0, 24)) {
          const t = this.state.board[p.row][p.col];
          const rayColor = t && t.value > 0
            ? TILE_PALETTE[Math.min(12, t.value)] || '#8B5CF6'
            : '#EC4899';
          this.fx.burstPrismRay(origin.row, origin.col, p.row, p.col, rayColor);
        }
      }

      for (const p of effectPositions.slice(0, 20)) {
        const t = this.state.board[p.row][p.col];
        const color = t && t.value > 0
          ? TILE_PALETTE[Math.min(12, t.value)] || '#2563EB'
          : '#A855F7';
        this.fx.burstAt(p.row, p.col, color, 6);
      }

      for (const up of pendingStep.spawnedUpgrades || []) {
        const upColor = up.value > 0
          ? TILE_PALETTE[Math.min(12, up.value)] || '#FF4F79'
          : '#A855F7';
        this.fx.burstRing(up.row, up.col, upColor, 1.35);
      }

      const scoreTarget = pendingStep.spawnedUpgrades[0] || effectPositions[0] || b;
      this._spawnFloatingScore(
        scoreTarget.row,
        scoreTarget.col,
        pendingStep.pointsEarned
      );
    }

    async attemptSwap(a, b) {
      if (this.state.isBusy || this.state.status !== 'playing') return;
      const token = this.sessionToken;
      this.state.isBusy = true;
      this.state.selectedPos = null;
      this.state.hintPair = null;
      this.state.landedIds = new Set();
      this.state.upgradedIds = new Set();
      this.state.invalidIds = new Set();
      if (this.autoHintTimer) clearTimeout(this.autoHintTimer);

      this.sound.playSwap();
      this.state.board = this.engine.swapTiles(this.state.board, a, b);
      this._renderBoard();
      await sleep(TIMING.SWAP);
      if (token !== this.sessionToken) return;

      const specialStep = this.engine.resolveSpecialSwap(this.state.board, a, b, 1);
      const initialGroups = specialStep
        ? []
        : this.engine.findMatches(this.state.board, [b, a]);

      if (!specialStep && initialGroups.length === 0) {
        this.sound.playInvalid();
        this._vibrate([12, 24, 12]);
        this.state.board = this.engine.swapTiles(this.state.board, a, b);
        const tileA = this.state.board[a.row][a.col];
        const tileB = this.state.board[b.row][b.col];
        this.state.invalidIds = new Set(
          [tileA && tileA.id, tileB && tileB.id].filter(Boolean)
        );
        this._renderBoard();
        await sleep(TIMING.INVALID_BACK);
        if (token !== this.sessionToken) return;
        this.state.invalidIds = new Set();
        this._renderBoard();
        this.state.isBusy = false;
        this._scheduleAutoHint();
        return;
      }

      this.state.movesMade += 1;
      if (this.state.movesLeft !== null) {
        this.state.movesLeft = Math.max(0, this.state.movesLeft - 1);
        this._renderHud();
      }

      const initialStep =
        specialStep || this.engine.resolveMatches(this.state.board, initialGroups, 1);
      await this._runResolutionLoop(initialStep, b, token);
    }

    async _applyTargetedBooster(pos) {
      const mode = this.state.activeBooster;
      if (!mode || !pos || !this.engine.isPlayable(pos.row, pos.col)) return;
      const tile = this.state.board[pos.row][pos.col];
      if (!tile) return;

      if (mode === 'plusOne' && tile.value <= 0) {
        this._showBanner('Sayı küpü seçmelisin!', 1000);
        return;
      }

      const used = this.store.useBooster(mode);
      if (!used.ok) return;
      this.progress = used.progress;
      this.state.activeBooster = null;
      this.state.isBusy = true;
      this.state.selectedPos = null;
      this.state.hintPair = null;
      if (this.autoHintTimer) clearTimeout(this.autoHintTimer);
      this._renderBoostersUI();

      const token = this.sessionToken;
      this.sound.playBooster();

      if (mode === 'hammer') {
        const step = this.engine.smashSingleTile(this.state.board, pos, 1);
        await this._runResolutionLoop(step, pos, token);
        return;
      }

      // mode === 'plusOne'
      const upgraded = this.engine.upgradeSingleTile(this.state.board, pos);
      if (!upgraded) {
        this.state.isBusy = false;
        return;
      }
      this.state.board = upgraded.board;
      const newVal = upgraded.upgradedTile.value;
      this.state.forgedCounts[newVal] = (this.state.forgedCounts[newVal] || 0) + 1;
      if (newVal > this.state.highestTile) {
        this.state.highestTile = newVal;
      }
      this.state.upgradedIds = new Set([upgraded.upgradedTile.id]);
      this.fx.burstRing(pos.row, pos.col, TILE_PALETTE[Math.min(12, newVal)] || '#F59E0B', 1.4);
      this._renderBoard();
      this._renderHud(false, newVal === this.state.level.targetTileValue);
      await sleep(TIMING.CLEAR);
      if (token !== this.sessionToken) return;
      this.state.upgradedIds = new Set();

      const groups = this.engine.findMatches(this.state.board, [pos]);
      if (groups.length > 0) {
        const nextStep = this.engine.resolveMatches(this.state.board, groups, 1);
        await this._runResolutionLoop(nextStep, pos, token);
        return;
      }

      if (this.state.level.id === 0) {
        this.progress = this.store.recordEndlessStats(
          this.state.score,
          this.state.highestTile
        );
        this._renderHud();
      } else {
        await this._evaluateCampaignOutcome(token);
      }
      this.state.isBusy = false;
      this._renderBoostersUI();
      if (this.state.status === 'playing') {
        this._scheduleAutoHint();
      }
    }

    _shatterIceForStep(pendingStep) {
      if (this.state.iceRemaining <= 0) return false;
      const keys = pendingStep.allEffectKeys || pendingStep.clearedKeys;
      if (!keys) return false;
      let brokeAny = false;
      for (const key of keys) {
        const parts = key.split(',');
        const r = Number(parts[0]);
        const c = Number(parts[1]);
        if (this.state.iceGrid[r] && this.state.iceGrid[r][c] > 0) {
          this.state.iceGrid[r][c] -= 1;
          this.state.iceRemaining = Math.max(0, this.state.iceRemaining - 1);
          this.fx.burstAt(r, c, '#38BDF8', 7);
          brokeAny = true;
        }
      }
      if (brokeAny) {
        this.sound.playIceBreak();
        this._syncBoardCellClasses();
        this._triggerHudPop(this.el.hudIceGoalCard);
      }
      return brokeAny;
    }

    async _runResolutionLoop(initialStep, focusPos, token) {
      let comboStep = 1;
      let pendingStep = initialStep;

      while (
        pendingStep &&
        (pendingStep.clearedPositions.length > 0 ||
          pendingStep.spawnedUpgrades.length > 0)
      ) {
        if (token !== this.sessionToken) return;

        this.state.clearingKeys = pendingStep.clearedKeys || new Set();
        this.state.mergeTargets = pendingStep.mergeTargets || {};
        this._renderBoard();

        const hasPowerBursts =
          pendingStep.powerBursts && pendingStep.powerBursts.length > 0;
        if (pendingStep.specialActivations > 0 || hasPowerBursts) {
          this.sound.playSpecial();
          this._vibrate([18, 26, 28]);
          this._shakeBoard(
            pendingStep.specialActivations >= 2 ||
              (hasPowerBursts && pendingStep.powerBursts.some((p) => p.tier >= 5))
              ? 'lg'
              : 'sm'
          );
          if (hasPowerBursts) {
            for (const pb of pendingStep.powerBursts) {
              const c = TILE_PALETTE[Math.min(12, pb.tier)] || '#8B5CF6';
              this.fx.burstRing(pb.row, pb.col, c, pb.tier >= 6 ? 2.4 : pb.tier === 5 ? 1.9 : 1.4);
              if (pb.kind === 'crossline') {
                this.fx.burstLineBeam(pb.row, pb.col, 'row', c);
                this.fx.burstLineBeam(pb.row, pb.col, 'column', c);
              }
            }
          }
        } else {
          this.sound.playMatch(comboStep);
          this._vibrate(comboStep >= 2 ? 16 : 10);
          if (comboStep >= 3) {
            this._shakeBoard('sm');
          }
        }

        if (hasPowerBursts && comboStep < 3) {
          const topBurst = pendingStep.powerBursts.reduce((best, p) =>
            p.tier > best.tier ? p : best
          );
          const pbLabel =
            topBurst.kind === 'crossline'
              ? `🌟 ${topBurst.displayValue} SÜPER HAT!`
              : topBurst.kind === 'blast3'
                ? `💥 ${topBurst.displayValue} ŞOK DALGASI!`
                : `⚡ ${topBurst.displayValue} + PATLAMA!`;
          this._showBanner(pbLabel, 1350, 'floating-banner--combo4');
          this.fx.burstConfetti(topBurst.tier >= 5 ? 36 : 22);
        } else if (comboStep >= 2) {
          const seed = this.state.movesMade + comboStep;
          const text =
            comboStep >= 4
              ? `${comboStep}x ${pickPraise(PRAISE_COMBO4, seed)}`
              : comboStep === 3
                ? `3x ${pickPraise(PRAISE_COMBO3, seed)}`
                : `2x ${pickPraise(PRAISE_COMBO2, seed)}`;
          const cls =
            comboStep >= 4
              ? 'floating-banner--combo4'
              : comboStep === 3
                ? 'floating-banner--combo3'
                : 'floating-banner--combo2';
          this._showBanner(text, 1250, cls);
          if (comboStep >= 3) {
            this.fx.burstConfetti(comboStep >= 4 ? 54 : 32);
          }
        } else if (pendingStep.mul2Triggered > 0) {
          this._showBanner('HARİKASIN! ×2 ÇARPAN!', 1200, 'floating-banner--combo3');
          this.fx.burstConfetti(26);
        } else if (pendingStep.plus2Triggered > 0) {
          this._showBanner('SÜPER HAMLE! ×4 SIÇRAMA!', 1200, 'floating-banner--combo3');
          this.fx.burstConfetti(26);
        } else if (pendingStep.primeForged && pendingStep.primeForged.length > 0) {
          this._showBanner(`HARİKASIN! ${this._fmtTile(pendingStep.primeForged[0])} GÜÇ BONUSU!`, 1150, 'floating-banner--combo2');
        } else if (pendingStep.squareMatches > 0 && pendingStep.specialActivations === 0) {
          this._showBanner('MÜTHİŞ! 2×2 KARE (+80)', 1100, 'floating-banner--combo2');
        }

        this._emitStepVfx(pendingStep, focusPos);
        this._shatterIceForStep(pendingStep);

        const forgedSpecial = (pendingStep.spawnedUpgrades || []).find(
          (u) => u.special && u.special !== SPECIAL.NONE
        );
        const hasSpecialAction =
          pendingStep.specialActivations > 0 ||
          Boolean(pendingStep.prismOrigin) ||
          Boolean(forgedSpecial);
        if (forgedSpecial && comboStep < 2) {
          const spLabel =
            forgedSpecial.special === SPECIAL.PRISM
              ? 'DEHA! ∞ SONSUZLUK PRİZMASI!'
              : forgedSpecial.special === SPECIAL.BLAST
                ? 'ŞAHANE! 3×3 MATRİS PATLAMASI!'
                : forgedSpecial.special === SPECIAL.ROW
                  ? 'MUHTEŞEM! ×7 SATIR HATTI!'
                  : 'MUHTEŞEM! ×7 SÜTUN HATTI!';
          this._showBanner(spLabel, 1500, 'floating-banner--combo4');
          this.fx.burstConfetti(42);
        }

        await sleep(hasSpecialAction ? TIMING.SPECIAL_CLEAR : TIMING.CLEAR);
        if (token !== this.sessionToken) return;

        this.state.score += pendingStep.pointsEarned;
        let goalUpdated = false;
        let eqChanged = false;
        let eqJustSolved = false;
        const targetVal = this.state.level.targetTileValue;
        const targetVal2 = this.state.level.targetTile2Value;
        const eq = this.state.equation;
        for (const [valStr, cnt] of Object.entries(pendingStep.forgedValueCounts || {})) {
          const val = Number(valStr);
          this.state.forgedCounts[val] = (this.state.forgedCounts[val] || 0) + cnt;
          if (val === targetVal || val === targetVal2) goalUpdated = true;
          if (eq && !eq.solved) {
            let remaining = cnt;
            for (let i = 0; i < eq.needs.length && remaining > 0; i++) {
              if (!eq.filled[i] && eq.needs[i] === val) {
                eq.filled[i] = true;
                remaining -= 1;
                eqChanged = true;
              }
            }
          }
          if (val > this.state.highestTile) {
            this.state.highestTile = val;
          }
        }
        if (eq && !eq.solved && eq.filled.every(Boolean)) {
          eq.solved = true;
          eqJustSolved = true;
          this.state.score += eq.rewardScore;
          if (this.state.movesLeft !== null) {
            this.state.movesLeft += eq.rewardMoves;
          }
        }
        if (eqChanged || eqJustSolved) {
          this._renderEquationBar();
        }
        if (eqJustSolved) {
          this.fx.burstConfetti(48);
          this.sound.playBonusTick(2);
          const eqPraise = pickPraise(
            PRAISE_EQUATION,
            this.state.level.id + this.state.movesMade
          );
          this._showBanner(
            `🔓 ${eqPraise} +${eq.rewardScore} · +${eq.rewardMoves} HAMLE`,
            1750,
            'floating-banner--combo4'
          );
        }

        this.state.clearingKeys = new Set();
        this.state.mergeTargets = {};
        this.state.board = this.engine.applyClearStep(this.state.board, pendingStep);

        const upgrades = pendingStep.spawnedUpgrades || [];
        this.state.upgradedIds = new Set(upgrades.map((t) => t.id));
        if (upgrades.length > 0) {
          const topUpgrade = upgrades.reduce((best, u) =>
            u.value > best.value ? u : best
          );
          if (topUpgrade.value >= 2) {
            this.sound.playUpgrade(topUpgrade.value);
          }
          if (comboStep === 1 && !eqJustSolved && topUpgrade.special !== SPECIAL.NONE) {
            const label =
              topUpgrade.special === SPECIAL.PRISM
                ? 'Prizma Taşı!'
                : topUpgrade.special === SPECIAL.BLAST
                  ? '3×3 Bomba!'
                  : 'Hat Gücü!';
            this._showBanner(label, 950, 'floating-banner--combo3');
          }
        }

        this._renderBoard();
        this._renderHud(false, goalUpdated);

        const refill = this.engine.applyGravityAndRefill(
          this.state.board,
          this.state.level.maxSpawnValue
        );
        this.state.board = refill.board;
        this.state.spawnedIds = refill.spawnedIds;
        this.state.dropDistances = refill.dropDistances || new Map();
        this._renderBoard();

        await sleep(TIMING.DROP);
        if (token !== this.sessionToken) return;

        const landed = new Set();
        for (const [tileId, dist] of this.state.dropDistances.entries()) {
          if (dist > 0) landed.add(tileId);
        }
        this.state.spawnedIds = new Set();
        this.state.dropDistances = new Map();
        this.state.upgradedIds = new Set();
        this.state.landedIds = landed;

        if (landed.size > 0) {
          this.sound.playLand();
          this._renderBoard();
          await sleep(TIMING.LAND * 0.55);
          if (token !== this.sessionToken) return;
        }

        this.state.landedIds = new Set();
        this.state.highestTile = Math.max(
          this.state.highestTile,
          this._scanHighestTile(this.state.board)
        );
        this._renderHud();

        const nextGroups = this.engine.findMatches(this.state.board);
        if (nextGroups.length === 0) break;
        comboStep += 1;
        pendingStep = this.engine.resolveMatches(this.state.board, nextGroups, comboStep);
      }

      if (this.state.status === 'playing' && !this.engine.findHintMove(this.state.board)) {
        this.state.board = this.engine.shuffleBoard(
          this.state.board,
          this.state.level.maxSpawnValue
        );
        this._showBanner('Tahta Karıştırıldı!', 1400);
        this._renderBoard({ entering: true });
        await sleep(TIMING.SWAP);
        if (token !== this.sessionToken) return;
      }

      if (this.state.level.id === 0) {
        this.progress = this.store.recordEndlessStats(
          this.state.score,
          this.state.highestTile
        );
        this._renderHud();
      } else {
        await this._evaluateCampaignOutcome(token);
      }

      this.state.isBusy = false;
      this._renderBoostersUI();
      if (this.state.status === 'playing') {
        this._scheduleAutoHint();
      }
    }

    async _evaluateCampaignOutcome(token) {
      const lvl = this.state.level;
      const scoreMet = this.state.score >= lvl.targetScore;
      const tileGoalMet =
        !lvl.targetTileValue ||
        !lvl.targetTileCount ||
        (this.state.forgedCounts[lvl.targetTileValue] || 0) >= lvl.targetTileCount;
      const tileGoal2Met =
        !lvl.targetTile2Value ||
        !lvl.targetTile2Count ||
        (this.state.forgedCounts[lvl.targetTile2Value] || 0) >= lvl.targetTile2Count;
      const iceGoalMet = this.state.iceRemaining <= 0;

      if (scoreMet && tileGoalMet && tileGoal2Met && iceGoalMet) {
        this.state.status = 'won';
        this.state.activeBooster = null;
        this._renderBoostersUI();
        const remaining = this.state.movesLeft || 0;
        const prevStars = Number(this.progress.levelStars[lvl.id] || 0);

        this.fx.burstConfetti(52);
        if (remaining > 0) {
          this._showBanner(`Kalan Hamle Bonusu (+${remaining * 150})`, 1400, 'floating-banner--combo4');
          const visualTicks = Math.min(remaining, 8);
          const ptsPerTick = Math.round((remaining * 150) / visualTicks);
          let awarded = 0;

          for (let i = 0; i < visualTicks; i++) {
            if (token !== this.sessionToken) return;
            const add = i === visualTicks - 1 ? remaining * 150 - awarded : ptsPerTick;
            awarded += add;
            this.state.score += add;
            this.state.movesLeft = Math.max(0, remaining - Math.round(((i + 1) / visualTicks) * remaining));
            this.sound.playBonusTick(i);
            const r = Math.floor(Math.random() * ROWS);
            const c = Math.floor(Math.random() * COLS);
            this.fx.burstAt(r, c, CONFETTI_COLORS[i % CONFETTI_COLORS.length], 6);
            this._spawnFloatingScore(r, c, add);
            this._renderHud();
            await sleep(95);
          }
          if (token !== this.sessionToken) return;
          this.state.movesLeft = 0;
          this._renderHud();
        }

        const ratio = this.state.score / lvl.targetScore;
        const stars = ratio >= 1.75 || remaining >= 6
          ? 3
          : ratio >= 1.25 || remaining >= 3
            ? 2
            : 1;

        this.progress = this.store.recordLevelWin(lvl.id, stars);
        this._renderBoostersUI();
        this.sound.playWin();
        this._vibrate([18, 35, 18, 35, 42]);

        this.el.winStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        this.el.winScore.textContent = String(this.state.score);
        const hasNext = Boolean(getLevelById(lvl.id + 1));
        this.el.winTitle.textContent = hasNext ? 'Bölüm Tamamlandı!' : 'Tüm Bölümler Bitti!';
        this.el.winSubtitle.textContent = hasNext
          ? `${stars} yıldızla sonraki bölüme hazırsın!`
          : 'Tebrikler! 60 bölümün tamamını ustalıkla bitirdin.';
        this.el.btnNextLevel.hidden = !hasNext;
        this._openDialog(this.el.dialogWin);
        return;
      }

      if (this.state.movesLeft !== null && this.state.movesLeft <= 0) {
        this.state.status = 'lost';
        const res = this.store.consumeLife();
        this.progress = res.progress;
        this._renderLivesUI();
        this.sound.playHeartLost();
        this.sound.playLose();

        this.el.loseScore.textContent = String(this.state.score);
        this.el.loseLivesLeft.textContent = `${this.progress.lives} / ${MAX_LIVES} ♥`;
        this.el.loseSubtitle.textContent = !scoreMet
          ? `Hedef ${lvl.targetScore} puandı, tekrar dene!`
          : !tileGoalMet
            ? `Hedef ${lvl.targetTileCount}× ${this._fmtTile(lvl.targetTileValue, lvl)} üretmekti!`
            : !tileGoal2Met
              ? `Hedef ${lvl.targetTile2Count}× ${this._fmtTile(lvl.targetTile2Value, lvl)} üretmekti!`
              : `Hamlen bitti, tekrar dene!`;
        this.el.btnLoseRetry.textContent =
          this.progress.lives > 0 ? 'Tekrar Dene' : 'Can Doldur';
        this._openDialog(this.el.dialogLose);
      }
    }
  }

  function bootNumCrush() {
    if (!globalThis.numCrushApp) {
      globalThis.numCrushApp = new NumCrushApp();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootNumCrush);
  } else {
    bootNumCrush();
  }
})();
