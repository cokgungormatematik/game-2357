(function (root, factory) {
  const exported = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.NumCrushEngine = exported;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ROWS = 8;
  const COLS = 8;
  const SQUARE_BONUS = 80;

  function displayTileValue(tier, base = 1) {
    if (!tier || tier <= 0) return '';
    return String(tier * (base || 1));
  }

  const SPECIAL = Object.freeze({
    NONE: 'none',
    ROW: 'row',
    COLUMN: 'column',
    BLAST: 'blast',
    PRISM: 'prism',
  });

  const OPERATOR = Object.freeze({
    NONE: null,
    MUL2: 'mul2',
    PLUS2: 'plus2',
  });

  const PRIME_BONUS_VALUES = new Set([5, 7, 11]);

  function isPrimeBonusValue(val) {
    return PRIME_BONUS_VALUES.has(val);
  }

  function posKey(row, col) {
    return `${row},${col}`;
  }

  function parseKey(key) {
    const parts = key.split(',');
    return { row: Number(parts[0]), col: Number(parts[1]) };
  }

  function inBounds(row, col) {
    return row >= 0 && row < ROWS && col >= 0 && col < COLS;
  }

  class MatchEngine {
    constructor(options = {}) {
      this.rng = typeof options.rng === 'function' ? options.rng : Math.random;
      this.nextId = 1;
      this.mask = null;
      this.operatorChance = 0;
      this.base = 2;
    }

    setBase(base) {
      this.base = Number(base) > 0 ? Number(base) : 2;
    }

    setOperatorChance(chance) {
      this.operatorChance = Math.max(0, Math.min(0.25, Number(chance) || 0));
    }

    /**
     * Sets the board shape. `shape` is an array of 7 strings where '.' marks a hole
     * (unplayable cell) and any other character marks a playable cell. Pass null for a full board.
     */
    setMask(shape) {
      if (!shape) {
        this.mask = null;
        return;
      }
      this.mask = Array.from({ length: ROWS }, (_, r) =>
        Array.from({ length: COLS }, (__, c) => {
          const row = shape[r] || '';
          return row[c] !== '.';
        })
      );
    }

    isPlayable(r, c) {
      return inBounds(r, c) && (!this.mask || this.mask[r][c]);
    }

    _allocId() {
      const id = this.nextId;
      this.nextId += 1;
      return id;
    }

    _randomSpawnValue(maxSpawnValue) {
      const cap = Math.max(2, maxSpawnValue || 4);
      return 1 + Math.floor(this.rng() * cap);
    }

    createTile(value, row, col, special = SPECIAL.NONE, op = null) {
      return {
        id: this._allocId(),
        value,
        row,
        col,
        special,
        op,
      };
    }

    _rollOperator() {
      if (!this.operatorChance || this.rng() >= this.operatorChance) return null;
      return this.rng() < 0.55 ? OPERATOR.MUL2 : OPERATOR.PLUS2;
    }

    cloneBoard(board) {
      return board.map((row) =>
        row.map((tile) => (tile ? { ...tile } : null))
      );
    }

    isAdjacent(a, b) {
      if (!a || !b) return false;
      const dr = Math.abs(a.row - b.row);
      const dc = Math.abs(a.col - b.col);
      return dr + dc === 1;
    }

    swapTiles(board, a, b) {
      const next = this.cloneBoard(board);
      const tileA = next[a.row][a.col];
      const tileB = next[b.row][b.col];
      next[a.row][a.col] = tileB ? { ...tileB, row: a.row, col: a.col } : null;
      next[b.row][b.col] = tileA ? { ...tileA, row: b.row, col: b.col } : null;
      return next;
    }

    canSwap(board, a, b) {
      if (!this.isAdjacent(a, b)) return false;
      if (!inBounds(a.row, a.col) || !inBounds(b.row, b.col)) return false;
      const tileA = board[a.row][a.col];
      const tileB = board[b.row][b.col];
      if (!tileA || !tileB) return false;

      if (tileA.special === SPECIAL.PRISM || tileB.special === SPECIAL.PRISM) {
        return true;
      }
      if (tileA.special !== SPECIAL.NONE && tileB.special !== SPECIAL.NONE) {
        return true;
      }

      const swapped = this.swapTiles(board, a, b);
      return this.findMatches(swapped, [a, b]).length > 0;
    }

    /**
     * Finds all horizontal and vertical runs of length >= 3 (positive value, ignoring prism 0),
     * merges intersecting runs of the same value into connected components, classifies special
     * upgrades, and selects an anchor position.
     */
    findMatches(board, preferredPositions = []) {
      const hRuns = [];
      const vRuns = [];

      // Horizontal runs
      for (let r = 0; r < ROWS; r++) {
        let c = 0;
        while (c < COLS) {
          const tile = board[r][c];
          if (!tile || tile.value <= 0) {
            c += 1;
            continue;
          }
          const val = tile.value;
          let end = c + 1;
          while (end < COLS && board[r][end] && board[r][end].value === val) {
            end += 1;
          }
          if (end - c >= 3) {
            const cells = [];
            for (let k = c; k < end; k++) {
              cells.push({ row: r, col: k });
            }
            hRuns.push({ value: val, dir: 'h', cells });
          }
          c = end;
        }
      }

      // Vertical runs
      for (let c = 0; c < COLS; c++) {
        let r = 0;
        while (r < ROWS) {
          const tile = board[r][c];
          if (!tile || tile.value <= 0) {
            r += 1;
            continue;
          }
          const val = tile.value;
          let end = r + 1;
          while (end < ROWS && board[end][c] && board[end][c].value === val) {
            end += 1;
          }
          if (end - r >= 3) {
            const cells = [];
            for (let k = r; k < end; k++) {
              cells.push({ row: k, col: c });
            }
            vRuns.push({ value: val, dir: 'v', cells });
          }
          r = end;
        }
      }

      const allRuns = [...hRuns, ...vRuns];
      const sqRuns = [];
      for (let r = 0; r < ROWS - 1; r++) {
        for (let c = 0; c < COLS - 1; c++) {
          const t00 = board[r][c];
          const t01 = board[r][c + 1];
          const t10 = board[r + 1][c];
          const t11 = board[r + 1][c + 1];
          if (
            t00 &&
            t01 &&
            t10 &&
            t11 &&
            t00.value > 0 &&
            t01.value === t00.value &&
            t10.value === t00.value &&
            t11.value === t00.value
          ) {
            sqRuns.push({
              value: t00.value,
              dir: 'sq',
              cells: [
                { row: r, col: c },
                { row: r, col: c + 1 },
                { row: r + 1, col: c },
                { row: r + 1, col: c + 1 },
              ],
            });
          }
        }
      }
      allRuns.push(...sqRuns);
      if (allRuns.length === 0) return [];

      // Map each cell key -> list of run indices
      const cellToRunIndices = new Map();
      allRuns.forEach((run, idx) => {
        for (const cell of run.cells) {
          const key = posKey(cell.row, cell.col);
          if (!cellToRunIndices.has(key)) {
            cellToRunIndices.set(key, []);
          }
          cellToRunIndices.get(key).push(idx);
        }
      });

      const visitedRuns = new Array(allRuns.length).fill(false);
      const groups = [];

      for (let i = 0; i < allRuns.length; i++) {
        if (visitedRuns[i]) continue;
        const queue = [i];
        visitedRuns[i] = true;
        const componentRuns = [];
        const cellMap = new Map();
        const value = allRuns[i].value;

        while (queue.length > 0) {
          const idx = queue.shift();
          const run = allRuns[idx];
          componentRuns.push(run);
          for (const cell of run.cells) {
            const key = posKey(cell.row, cell.col);
            cellMap.set(key, cell);
            const neighbors = cellToRunIndices.get(key) || [];
            for (const nIdx of neighbors) {
              if (!visitedRuns[nIdx] && allRuns[nIdx].value === value) {
                visitedRuns[nIdx] = true;
                queue.push(nIdx);
              }
            }
          }
        }

        const hasH = componentRuns.some((r) => r.dir === 'h');
        const hasV = componentRuns.some((r) => r.dir === 'v');
        const hasSq = componentRuns.some((r) => r.dir === 'sq');
        const linearRuns = componentRuns.filter(
          (r) => r.dir === 'h' || r.dir === 'v'
        );
        const maxLinearLen = linearRuns.reduce(
          (max, r) => Math.max(max, r.cells.length),
          0
        );

        let spawnSpecial = SPECIAL.NONE;
        if (maxLinearLen >= 5) {
          spawnSpecial = SPECIAL.PRISM;
        } else if ((hasH && hasV) || (hasSq && (hasH || hasV))) {
          spawnSpecial = SPECIAL.BLAST;
        } else if (maxLinearLen === 4) {
          const fourRun = linearRuns.find((r) => r.cells.length === 4);
          spawnSpecial = fourRun.dir === 'h' ? SPECIAL.ROW : SPECIAL.COLUMN;
        }

        // Choose anchor:
        // 1. First preferred position inside this group
        // 2. Intersection cell if H+V
        // 3. Middle cell of the longest run
        let anchor = null;
        for (const pref of preferredPositions) {
          if (pref && cellMap.has(posKey(pref.row, pref.col))) {
            anchor = { row: pref.row, col: pref.col };
            break;
          }
        }

        if (!anchor && hasH && hasV) {
          const hSet = new Set();
          for (const r of componentRuns) {
            if (r.dir === 'h') {
              for (const cell of r.cells) hSet.add(posKey(cell.row, cell.col));
            }
          }
          for (const r of componentRuns) {
            if (r.dir === 'v') {
              for (const cell of r.cells) {
                if (hSet.has(posKey(cell.row, cell.col))) {
                  anchor = { row: cell.row, col: cell.col };
                  break;
                }
              }
            }
            if (anchor) break;
          }
        }

        if (!anchor) {
          const longest = componentRuns.reduce((best, r) =>
            r.cells.length > best.cells.length ? r : best
          );
          const mid = longest.cells[Math.floor(longest.cells.length / 2)];
          anchor = { row: mid.row, col: mid.col };
        }

        groups.push({
          value,
          cells: Array.from(cellMap.values()),
          cellKeys: new Set(cellMap.keys()),
          anchor,
          spawnSpecial,
          isSquare: hasSq,
        });
      }

      return groups;
    }

    _mostCommonValue(board) {
      const counts = new Map();
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const t = board[r][c];
          if (t && t.value > 0) {
            counts.set(t.value, (counts.get(t.value) || 0) + 1);
          }
        }
      }
      let bestVal = 1;
      let bestCount = -1;
      for (const [val, cnt] of counts.entries()) {
        if (cnt > bestCount) {
          bestCount = cnt;
          bestVal = val;
        }
      }
      return bestVal;
    }

    /**
     * Expands cleared cell keys via BFS when special tiles are caught in the clear.
     */
    expandSpecialClears(board, initialClearedKeys, skipAutoPrismKeys = new Set()) {
      const cleared = new Set(initialClearedKeys);
      const queue = Array.from(initialClearedKeys);
      const activatedSpecials = new Set();
      const activatedSpecialList = [];

      while (queue.length > 0) {
        const key = queue.shift();
        if (activatedSpecials.has(key)) continue;

        const { row, col } = parseKey(key);
        if (!inBounds(row, col)) continue;
        const tile = board[row][col];
        if (!tile || tile.special === SPECIAL.NONE) continue;

        if (tile.special === SPECIAL.PRISM && skipAutoPrismKeys.has(key)) {
          activatedSpecials.add(key);
          continue;
        }

        activatedSpecials.add(key);
        activatedSpecialList.push({
          row,
          col,
          special: tile.special,
          value: tile.value,
        });

        const addTarget = (r, c) => {
          if (!this.isPlayable(r, c)) return;
          const cand = board[r][c];
          // Protect hard-earned 16+ (tier >= 4) tiles from accidental bomb blasts
          if (cand && cand.value >= 4 && cand.special === SPECIAL.NONE) return;
          const tKey = posKey(r, c);
          if (!cleared.has(tKey)) {
            cleared.add(tKey);
            queue.push(tKey);
          }
        };

        if (tile.special === SPECIAL.ROW) {
          for (let c = 0; c < COLS; c++) addTarget(row, c);
        } else if (tile.special === SPECIAL.COLUMN) {
          for (let r = 0; r < ROWS; r++) addTarget(r, col);
        } else if (tile.special === SPECIAL.BLAST) {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              addTarget(row + dr, col + dc);
            }
          }
        } else if (tile.special === SPECIAL.PRISM) {
          const targetVal = this._mostCommonValue(board);
          for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
              const candidate = board[r][c];
              if (candidate && candidate.value === targetVal) {
                addTarget(r, c);
              }
            }
          }
        }
      }

      return {
        clearedKeys: cleared,
        specialActivations: activatedSpecials.size,
        activatedSpecialList,
      };
    }

    /**
     * Resolves a swap involving a prism or two special tiles.
     * Returns null if neither condition holds.
     */
    resolveSpecialSwap(board, a, b, comboStep = 1) {
      const tileA = board[a.row][a.col];
      const tileB = board[b.row][b.col];
      if (!tileA || !tileB) return null;

      const isPrismA = tileA.special === SPECIAL.PRISM;
      const isPrismB = tileB.special === SPECIAL.PRISM;
      const isSpecialA = tileA.special !== SPECIAL.NONE;
      const isSpecialB = tileB.special !== SPECIAL.NONE;

      if (!isPrismA && !isPrismB && !(isSpecialA && isSpecialB)) {
        return null;
      }

      const initialKeys = new Set([posKey(a.row, a.col), posKey(b.row, b.col)]);
      const skipAutoPrism = new Set();
      const explicitSpecialList = [];
      let prismOrigin = null;
      let explicitActivations = 0;

      const addCell = (r, c, protectHigh = false) => {
        if (!this.isPlayable(r, c)) return;
        if (protectHigh) {
          const cand = board[r][c];
          if (cand && cand.value >= 4 && cand.special === SPECIAL.NONE) return;
        }
        initialKeys.add(posKey(r, c));
      };

      if (isPrismA && isPrismB) {
        // Prism + Prism: clear entire board
        skipAutoPrism.add(posKey(a.row, a.col));
        skipAutoPrism.add(posKey(b.row, b.col));
        prismOrigin = { row: b.row, col: b.col };
        explicitSpecialList.push(
          { row: a.row, col: a.col, special: tileA.special, value: tileA.value },
          { row: b.row, col: b.col, special: tileB.special, value: tileB.value }
        );
        explicitActivations += 2;
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) addCell(r, c);
        }
      } else if (isPrismA || isPrismB) {
        // Prism + Number: keep all existing target tiles! Transform the Prism + up to 5 small tiles INTO targetVal
        const prismPos = isPrismA ? a : b;
        const otherPos = isPrismA ? b : a;
        const otherTile = isPrismA ? tileB : tileA;
        const targetVal = otherTile.value > 0 ? otherTile.value : 1;
        prismOrigin = { row: prismPos.row, col: prismPos.col };

        const nearCandidates = [];
        const otherCandidates = [];
        const isAdjacentToTarget = (r, c) => {
          const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          for (const [dr, dc] of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            if (nr === otherPos.row && nc === otherPos.col) return true;
            if (nr === prismPos.row && nc === prismPos.col) return true;
            const nt = board[nr][nc];
            if (nt && nt.value === targetVal) return true;
          }
          return false;
        };

        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (!this.isPlayable(r, c)) continue;
            if (r === prismPos.row && c === prismPos.col) continue;
            if (r === otherPos.row && c === otherPos.col) continue;
            const cand = board[r][c];
            if (!cand || cand.special !== SPECIAL.NONE) continue;
            if (cand.value <= 0 || cand.value === targetVal) continue;
            // Protect higher-tier tiles (never downgrade a bigger tile)
            if (cand.value >= Math.max(4, targetVal)) continue;
            if (isAdjacentToTarget(r, c)) {
              nearCandidates.push({ row: r, col: c });
            } else {
              otherCandidates.push({ row: r, col: c });
            }
          }
        }

        const shuffleInPlace = (arr) => {
          for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(this.rng() * (i + 1));
            const tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
          }
        };
        shuffleInPlace(nearCandidates);
        shuffleInPlace(otherCandidates);

        const chosen = [...nearCandidates, ...otherCandidates].slice(0, 5);
        const transformPositions = [prismPos, ...chosen];
        const clearedKeys = new Set();
        const spawnedUpgrades = [];
        for (const p of transformPositions) {
          clearedKeys.add(posKey(p.row, p.col));
          spawnedUpgrades.push(
            this.createTile(targetVal, p.row, p.col, SPECIAL.NONE)
          );
        }

        const forgedValueCounts = { [targetVal]: spawnedUpgrades.length };
        const pointsEarned =
          (spawnedUpgrades.length * targetVal * 25 + 100) * comboStep;

        return {
          clearedPositions: transformPositions,
          clearedKeys,
          spawnedUpgrades,
          pointsEarned,
          forgedValueCounts,
          powerBursts: [],
          specialActivations: 1,
          activatedSpecialList: [
            {
              row: prismPos.row,
              col: prismPos.col,
              special: SPECIAL.PRISM,
              value: targetVal,
            },
          ],
          prismOrigin,
          mergeTargets: {},
          squareMatches: 0,
        };
      } else {
        // Both are non-prism specials
        const spA = tileA.special;
        const spB = tileB.special;
        const isLineA = spA === SPECIAL.ROW || spA === SPECIAL.COLUMN;
        const isLineB = spB === SPECIAL.ROW || spB === SPECIAL.COLUMN;
        explicitActivations += 2;

        if (isLineA && isLineB) {
          // Cross clear at b (protects 16+ tiles)
          explicitSpecialList.push(
            { row: b.row, col: b.col, special: SPECIAL.ROW, value: tileA.value },
            { row: b.row, col: b.col, special: SPECIAL.COLUMN, value: tileB.value }
          );
          for (let c = 0; c < COLS; c++) addCell(b.row, c, true);
          for (let r = 0; r < ROWS; r++) addCell(r, b.col, true);
        } else if (
          (isLineA && spB === SPECIAL.BLAST) ||
          (spA === SPECIAL.BLAST && isLineB)
        ) {
          // 3 rows and 3 columns centered on b (protects 16+ tiles)
          for (let d = -1; d <= 1; d++) {
            if (inBounds(b.row + d, b.col)) {
              explicitSpecialList.push({ row: b.row + d, col: b.col, special: SPECIAL.ROW, value: tileA.value });
            }
            if (inBounds(b.row, b.col + d)) {
              explicitSpecialList.push({ row: b.row, col: b.col + d, special: SPECIAL.COLUMN, value: tileB.value });
            }
          }
          explicitSpecialList.push({ row: b.row, col: b.col, special: SPECIAL.BLAST, value: tileB.value });
          for (let dr = -1; dr <= 1; dr++) {
            for (let c = 0; c < COLS; c++) addCell(b.row + dr, c, true);
          }
          for (let dc = -1; dc <= 1; dc++) {
            for (let r = 0; r < ROWS; r++) addCell(r, b.col + dc, true);
          }
        } else if (spA === SPECIAL.BLAST && spB === SPECIAL.BLAST) {
          // 5x5 blast centered on b (protects 16+ tiles)
          explicitSpecialList.push({ row: b.row, col: b.col, special: SPECIAL.BLAST, value: tileB.value });
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              addCell(b.row + dr, b.col + dc, true);
            }
          }
        }
      }

      const expanded = this.expandSpecialClears(board, initialKeys, skipAutoPrism);
      const totalSpecialActivations = Math.max(
        explicitActivations,
        expanded.specialActivations
      );
      const activatedSpecialList = [
        ...explicitSpecialList,
        ...expanded.activatedSpecialList,
      ];

      let valueSum = 0;
      const clearedPositions = [];
      const forgedValueCounts = {};
      for (const key of expanded.clearedKeys) {
        const pos = parseKey(key);
        clearedPositions.push(pos);
        const t = board[pos.row][pos.col];
        if (t) {
          valueSum += t.value > 0 ? t.value : 5;
          if (t.value > 0) {
            forgedValueCounts[t.value] = (forgedValueCounts[t.value] || 0) + 1;
          }
        }
      }

      // Swapping Prism with a numbered tile also credits one upgraded (V + 1) tile
      if ((isPrismA && !isPrismB) || (!isPrismA && isPrismB)) {
        const otherTile = isPrismA ? tileB : tileA;
        if (otherTile && otherTile.value > 0) {
          const upgradedVal = otherTile.value + 1;
          forgedValueCounts[upgradedVal] =
            (forgedValueCounts[upgradedVal] || 0) + 1;
        }
      }

      const pointsEarned =
        valueSum * 10 * comboStep + totalSpecialActivations * 50;

      return {
        clearedPositions,
        clearedKeys: expanded.clearedKeys,
        spawnedUpgrades: [],
        pointsEarned,
        forgedValueCounts,
        powerBursts: [],
        specialActivations: totalSpecialActivations,
        activatedSpecialList,
        prismOrigin,
        mergeTargets: {},
        squareMatches: 0,
      };
    }

    /**
     * Resolves detected MatchGroups into cleared positions, chained specials,
     * upgraded/special spawned tiles, and points earned.
     */
    resolveMatches(board, groups, comboStep = 1) {
      if (!groups || groups.length === 0) {
        return {
          clearedPositions: [],
          clearedKeys: new Set(),
          spawnedUpgrades: [],
          pointsEarned: 0,
          forgedValueCounts: {},
          specialActivations: 0,
          activatedSpecialList: [],
          prismOrigin: null,
          mergeTargets: {},
          squareMatches: 0,
        };
      }

      const initialKeys = new Set();
      const mergeTargets = {};
      for (const g of groups) {
        const aKey = posKey(g.anchor.row, g.anchor.col);
        for (const key of g.cellKeys) {
          initialKeys.add(key);
          if (key !== aKey) {
            mergeTargets[key] = { row: g.anchor.row, col: g.anchor.col };
          }
        }
      }

      const expanded = this.expandSpecialClears(board, initialKeys);

      const spawnedUpgrades = [];
      const anchorKeys = new Set();
      const forgedValueCounts = {};
      const powerBursts = [];
      let upgradeBonus = 0;
      let plus2Triggered = 0;
      const primeForged = [];

      for (const g of groups) {
        const aKey = posKey(g.anchor.row, g.anchor.col);
        if (anchorKeys.has(aKey)) continue;
        anchorKeys.add(aKey);

        let hasPlus2 = false;
        for (const k of g.cellKeys) {
          const p = parseKey(k);
          const gt = board[p.row][p.col];
          if (gt && gt.op === OPERATOR.PLUS2) {
            hasPlus2 = true;
            break;
          }
        }
        if (hasPlus2) plus2Triggered += 1;

        const isPrism = g.spawnSpecial === SPECIAL.PRISM;
        const newValue = isPrism ? 0 : g.value + (hasPlus2 ? 2 : 1);
        const newTile = this.createTile(
          newValue,
          g.anchor.row,
          g.anchor.col,
          g.spawnSpecial
        );
        spawnedUpgrades.push(newTile);

        if (newValue > 0) {
          forgedValueCounts[newValue] = (forgedValueCounts[newValue] || 0) + 1;
          upgradeBonus += newValue * 25;
          if (isPrimeBonusValue(newValue)) {
            primeForged.push(newValue);
          }
          // Controlled Energy Power Bursts only on major milestone tiers (5+):
          // Tier 5 (32 / 243 / 25 / 35) -> + Cross (4 neighbors)
          // Tier 6+ (64 / 729 / 30 / 42) -> 3x3 Shockwave
          if (newValue >= 5) {
            const kind = newValue >= 6 ? 'blast3' : 'plus';
            powerBursts.push({
              row: g.anchor.row,
              col: g.anchor.col,
              tier: newValue,
              displayValue: displayTileValue(newValue, this.base),
              kind,
            });
            upgradeBonus += newValue >= 6 ? 90 : 45;
          }
        } else {
          // 5-in-a-row Prism still credits forging (g.value + 1) toward tile goals
          const prismCreditVal = g.value + (hasPlus2 ? 2 : 1);
          if (prismCreditVal > 0) {
            forgedValueCounts[prismCreditVal] =
              (forgedValueCounts[prismCreditVal] || 0) + 1;
          }
          upgradeBonus += 100;
        }
      }

      // Expand power bursts from forged 16 / 32 / 64+ tiles (only clears small 2/4/8 clutter, protects 16+!)
      if (powerBursts.length > 0) {
        const powerSeeds = new Set(expanded.clearedKeys);
        const addPowerCell = (r, c) => {
          if (!this.isPlayable(r, c)) return;
          const cand = board[r][c];
          if (cand && cand.value >= 4 && cand.special === SPECIAL.NONE) return;
          powerSeeds.add(posKey(r, c));
        };
        for (const pb of powerBursts) {
          if (pb.kind === 'plus') {
            addPowerCell(pb.row - 1, pb.col);
            addPowerCell(pb.row + 1, pb.col);
            addPowerCell(pb.row, pb.col - 1);
            addPowerCell(pb.row, pb.col + 1);
          } else if (pb.kind === 'blast3') {
            for (let dr = -1; dr <= 1; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                addPowerCell(pb.row + dr, pb.col + dc);
              }
            }
          } else {
            for (let c = 0; c < COLS; c++) addPowerCell(pb.row, c);
            for (let r = 0; r < ROWS; r++) addPowerCell(r, pb.col);
          }
        }
        const reExpanded = this.expandSpecialClears(board, powerSeeds);
        expanded.clearedKeys = reExpanded.clearedKeys;
        expanded.specialActivations = Math.max(
          expanded.specialActivations,
          reExpanded.specialActivations
        );
        expanded.activatedSpecialList = reExpanded.activatedSpecialList;
      }

      let baseSum = 0;
      let mul2Triggered = 0;
      const clearedPositions = [];
      const finalClearedKeys = new Set();

      for (const key of expanded.clearedKeys) {
        const pos = parseKey(key);
        const t = board[pos.row][pos.col];
        if (t) {
          baseSum += t.value > 0 ? t.value : 5;
          if (t.op === OPERATOR.MUL2) {
            mul2Triggered += 1;
          }
          // Tiles blasted by chained ROW/COLUMN/BLAST specials also count toward tile goals
          if (!initialKeys.has(key) && t.value > 0) {
            forgedValueCounts[t.value] = (forgedValueCounts[t.value] || 0) + 1;
          }
        }
        // Anchor cells are replaced by upgraded tiles so they aren't left empty
        if (!anchorKeys.has(key)) {
          finalClearedKeys.add(key);
          clearedPositions.push(pos);
        }
      }

      const squareMatches = groups.filter((g) => g.isSquare).length;
      let pointsEarned =
        baseSum * 10 * comboStep +
        upgradeBonus +
        expanded.specialActivations * 50 +
        squareMatches * SQUARE_BONUS;

      if (primeForged.length > 0) {
        pointsEarned += Math.round(pointsEarned * 0.35);
      }
      if (mul2Triggered > 0) {
        pointsEarned *= 2;
      }

      return {
        clearedPositions,
        clearedKeys: finalClearedKeys,
        allEffectKeys: expanded.clearedKeys,
        spawnedUpgrades,
        pointsEarned,
        forgedValueCounts,
        powerBursts,
        specialActivations: expanded.specialActivations,
        activatedSpecialList: expanded.activatedSpecialList,
        prismOrigin: null,
        mergeTargets,
        squareMatches,
        mul2Triggered,
        plus2Triggered,
        primeForged,
      };
    }

    /**
     * Booster: smashes a single cell (and chains any special on that cell).
     */
    smashSingleTile(board, pos, comboStep = 1) {
      if (!pos || !this.isPlayable(pos.row, pos.col)) return null;
      const target = board[pos.row][pos.col];
      if (!target) return null;

      const initial = new Set([posKey(pos.row, pos.col)]);
      const expanded = this.expandSpecialClears(board, initial);
      let baseSum = 0;
      const clearedPositions = [];
      for (const key of expanded.clearedKeys) {
        const p = parseKey(key);
        clearedPositions.push(p);
        const t = board[p.row][p.col];
        if (t) baseSum += t.value > 0 ? t.value : 5;
      }

      const pointsEarned =
        baseSum * 10 * comboStep + expanded.specialActivations * 50;

      return {
        clearedPositions,
        clearedKeys: expanded.clearedKeys,
        allEffectKeys: expanded.clearedKeys,
        spawnedUpgrades: [],
        pointsEarned,
        forgedValueCounts: {},
        specialActivations: expanded.specialActivations,
        activatedSpecialList: expanded.activatedSpecialList,
        prismOrigin: target.special === SPECIAL.PRISM ? { row: pos.row, col: pos.col } : null,
        mergeTargets: {},
        squareMatches: 0,
      };
    }

    /**
     * Booster: upgrades a positive-value tile by +1 in place (new ID for pop animation).
     */
    upgradeSingleTile(board, pos) {
      if (!pos || !this.isPlayable(pos.row, pos.col)) return null;
      const target = board[pos.row][pos.col];
      if (!target || target.value <= 0) return null;

      const next = this.cloneBoard(board);
      const upgradedTile = this.createTile(
        target.value + 1,
        pos.row,
        pos.col,
        target.special
      );
      next[pos.row][pos.col] = upgradedTile;
      return { board: next, upgradedTile };
    }

    applyClearStep(board, step) {
      const next = this.cloneBoard(board);
      const clearSet = step.clearedKeys || new Set(
        (step.clearedPositions || []).map((p) => posKey(p.row, p.col))
      );

      for (const key of clearSet) {
        const { row, col } = parseKey(key);
        if (inBounds(row, col)) {
          next[row][col] = null;
        }
      }

      for (const up of step.spawnedUpgrades || []) {
        if (inBounds(up.row, up.col)) {
          next[up.row][up.col] = { ...up };
        }
      }

      return next;
    }

    /**
     * Applies downward gravity preserving surviving tile IDs, and spawns new tiles at top.
     */
    applyGravityAndRefill(board, maxSpawnValue) {
      const next = Array.from({ length: ROWS }, () =>
        new Array(COLS).fill(null)
      );
      const spawnedIds = new Set();
      const dropDistances = new Map();

      for (let c = 0; c < COLS; c++) {
        // Each column is split into vertical segments separated by holes.
        // Tiles fall within their segment and each segment refills from its own top.
        let bottom = ROWS - 1;
        while (bottom >= 0) {
          if (!this.isPlayable(bottom, c)) {
            bottom -= 1;
            continue;
          }
          let top = bottom;
          while (top - 1 >= 0 && this.isPlayable(top - 1, c)) {
            top -= 1;
          }

          let writeRow = bottom;
          for (let r = bottom; r >= top; r--) {
            const tile = board[r][c];
            if (tile) {
              next[writeRow][c] = { ...tile, row: writeRow, col: c };
              if (writeRow > r) {
                dropDistances.set(tile.id, writeRow - r);
              }
              writeRow -= 1;
            }
          }
          const spawnCount = writeRow - top + 1;
          while (writeRow >= top) {
            // Anti-cascade smart spawn: avoid accidental 3-in-a-row or 2x2 from newly falling tiles
            const forbidden = new Set();
            const b1 = writeRow + 1 < ROWS ? next[writeRow + 1][c] : null;
            const b2 = writeRow + 2 < ROWS ? next[writeRow + 2][c] : null;
            if (b1 && b2 && b1.value === b2.value) forbidden.add(b1.value);
            const l1 = c - 1 >= 0 ? next[writeRow][c - 1] : null;
            const l2 = c - 2 >= 0 ? next[writeRow][c - 2] : null;
            if (l1 && l2 && l1.value === l2.value) forbidden.add(l1.value);
            const bl = writeRow + 1 < ROWS && c - 1 >= 0 ? next[writeRow + 1][c - 1] : null;
            if (b1 && l1 && bl && b1.value === l1.value && b1.value === bl.value) {
              forbidden.add(b1.value);
            }

            let val = this._randomSpawnValue(maxSpawnValue);
            if (forbidden.has(val)) {
              const allowed = [];
              for (let v = 1; v <= maxSpawnValue; v++) {
                if (!forbidden.has(v)) allowed.push(v);
              }
              if (allowed.length > 0) {
                val = allowed[Math.floor(this.rng() * allowed.length)];
              }
            }
            const spawned = this.createTile(val, writeRow, c, SPECIAL.NONE, this._rollOperator());
            next[writeRow][c] = spawned;
            spawnedIds.add(spawned.id);
            dropDistances.set(spawned.id, spawnCount);
            writeRow -= 1;
          }

          bottom = top - 1;
        }
      }

      // Prevent jarring mid-game deadlocks by nudging 1 newly-spawned tile
      // if the refilled board has no instant match and no valid swap move.
      if (
        spawnedIds.size > 0 &&
        this.findMatches(next).length === 0 &&
        !this.findHintMove(next)
      ) {
        let fixed = false;
        for (let r = 0; r < ROWS && !fixed; r++) {
          for (let c = 0; c < COLS && !fixed; c++) {
            const tile = next[r][c];
            if (!tile || !spawnedIds.has(tile.id)) continue;
            const origVal = tile.value;
            for (let v = 1; v <= maxSpawnValue; v++) {
              if (v === origVal) continue;
              tile.value = v;
              if (this.findHintMove(next)) {
                fixed = true;
                break;
              }
            }
            if (!fixed) tile.value = origVal;
          }
        }
      }

      return { board: next, spawnedIds, dropDistances };
    }

    findHintMove(board) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const current = { row: r, col: c };
          if (c + 1 < COLS) {
            const right = { row: r, col: c + 1 };
            if (this.canSwap(board, current, right)) {
              return { a: current, b: right };
            }
          }
          if (r + 1 < ROWS) {
            const down = { row: r + 1, col: c };
            if (this.canSwap(board, current, down)) {
              return { a: current, b: down };
            }
          }
        }
      }
      return null;
    }

    createInitialBoard(maxSpawnValue) {
      for (let attempt = 0; attempt < 50; attempt++) {
        const board = Array.from({ length: ROWS }, () =>
          new Array(COLS).fill(null)
        );
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (!this.isPlayable(r, c)) continue;
            const forbidden = new Set();
            if (
              c >= 2 &&
              board[r][c - 1] &&
              board[r][c - 2] &&
              board[r][c - 1].value === board[r][c - 2].value
            ) {
              forbidden.add(board[r][c - 1].value);
            }
            if (
              r >= 2 &&
              board[r - 1][c] &&
              board[r - 2][c] &&
              board[r - 1][c].value === board[r - 2][c].value
            ) {
              forbidden.add(board[r - 1][c].value);
            }
            if (
              r >= 1 &&
              c >= 1 &&
              board[r - 1][c] &&
              board[r][c - 1] &&
              board[r - 1][c - 1] &&
              board[r - 1][c].value === board[r][c - 1].value &&
              board[r - 1][c].value === board[r - 1][c - 1].value
            ) {
              forbidden.add(board[r - 1][c].value);
            }

            let val = this._randomSpawnValue(maxSpawnValue);
            let guard = 0;
            while (forbidden.has(val) && guard < 20) {
              val = this._randomSpawnValue(maxSpawnValue);
              guard += 1;
            }
            board[r][c] = this.createTile(val, r, c, SPECIAL.NONE);
          }
        }

        if (this.findMatches(board).length === 0 && this.findHintMove(board)) {
          return board;
        }
      }

      // Deterministic fallback board (respects holes) with a planted guaranteed move
      const k = Math.max(3, maxSpawnValue);
      const fallback = Array.from({ length: ROWS }, (_, r) =>
        Array.from({ length: COLS }, (__, c) => {
          if (!this.isPlayable(r, c)) return null;
          const val = ((r * 2 + c) % k) + 1;
          return this.createTile(val, r, c, SPECIAL.NONE);
        })
      );
      const plant = [1, 2, 1, 1];
      let planted = false;
      for (let r = 0; r < ROWS && !planted; r++) {
        for (let c = 0; c + 3 < COLS && !planted; c++) {
          if ([0, 1, 2, 3].every((d) => this.isPlayable(r, c + d))) {
            plant.forEach((v, d) => {
              fallback[r][c + d] = this.createTile(v, r, c + d, SPECIAL.NONE);
            });
            planted = true;
          }
        }
      }
      for (let c = 0; c < COLS && !planted; c++) {
        for (let r = 0; r + 3 < ROWS && !planted; r++) {
          if ([0, 1, 2, 3].every((d) => this.isPlayable(r + d, c))) {
            plant.forEach((v, d) => {
              fallback[r + d][c] = this.createTile(v, r + d, c, SPECIAL.NONE);
            });
            planted = true;
          }
        }
      }
      return fallback;
    }

    shuffleBoard(board, maxSpawnValue) {
      const pool = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (board[r][c]) {
            pool.push({ ...board[r][c] });
          }
        }
      }

      for (let attempt = 0; attempt < 40; attempt++) {
        const shuffled = pool.slice();
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(this.rng() * (i + 1));
          const tmp = shuffled[i];
          shuffled[i] = shuffled[j];
          shuffled[j] = tmp;
        }

        const candidate = Array.from({ length: ROWS }, () =>
          new Array(COLS).fill(null)
        );
        let idx = 0;
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (!this.isPlayable(r, c) || idx >= shuffled.length) continue;
            const tile = shuffled[idx++];
            candidate[r][c] = { ...tile, row: r, col: c };
          }
        }

        if (
          this.findMatches(candidate).length === 0 &&
          this.findHintMove(candidate)
        ) {
          return candidate;
        }
      }

      return this.createInitialBoard(maxSpawnValue);
    }
  }

  return {
    ROWS,
    COLS,
    SQUARE_BONUS,
    SPECIAL,
    OPERATOR,
    displayTileValue,
    isPrimeBonusValue,
    MatchEngine,
    posKey,
  };
});
