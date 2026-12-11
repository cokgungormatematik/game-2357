const test = require('node:test');
const assert = require('node:assert/strict');

const {
  ROWS,
  COLS,
  SPECIAL,
  SQUARE_BONUS,
  MatchEngine,
  posKey,
} = require('../src/engine.js');

function buildBoardFromGrid(engine, grid) {
  return Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (__, c) => {
      const row = grid[r];
      if (!row || c >= row.length) {
        // Non-matching filler values for legacy 7x7 fixture grids on 8x8 board
        const fillerVal = 9 + ((r * 2 + c) % 4);
        return engine.createTile(fillerVal, r, c, SPECIAL.NONE);
      }
      const cell = row[c];
      if (cell === null) return null;
      if (typeof cell === 'number') {
        return engine.createTile(cell, r, c, SPECIAL.NONE);
      }
      return engine.createTile(cell.v, r, c, cell.s || SPECIAL.NONE);
    })
  );
}

function makeSeededRng(seed = 42) {
  let state = seed >>> 0;
  return function () {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('createInitialBoard returns 7x7 non-null board with no matches and at least one hint move', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(123) });
  const board = engine.createInitialBoard(4);

  assert.equal(board.length, ROWS);
  for (let r = 0; r < ROWS; r++) {
    assert.equal(board[r].length, COLS);
    for (let c = 0; c < COLS; c++) {
      assert.ok(board[r][c] !== null, `cell (${r},${c}) must not be null`);
      assert.ok(board[r][c].value >= 1 && board[r][c].value <= 4);
    }
  }

  assert.equal(engine.findMatches(board).length, 0);
  assert.ok(engine.findHintMove(board) !== null);
});

test('3-in-a-row match clears 3 cells and spawns 1 upgraded tile (value + 1, none) at preferred anchor', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(1) });
  const grid = [
    [2, 2, 2, 4, 1, 3, 4],
    [1, 3, 4, 1, 2, 4, 1],
    [3, 4, 1, 2, 3, 1, 2],
    [4, 1, 2, 3, 4, 2, 3],
    [1, 2, 3, 4, 1, 3, 4],
    [2, 3, 4, 1, 2, 4, 1],
    [3, 4, 1, 2, 3, 1, 2],
  ];
  const board = buildBoardFromGrid(engine, grid);
  const groups = engine.findMatches(board, [{ row: 0, col: 2 }]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].spawnSpecial, SPECIAL.NONE);
  assert.deepEqual(groups[0].anchor, { row: 0, col: 2 });

  const step = engine.resolveMatches(board, groups, 1);
  assert.equal(step.spawnedUpgrades.length, 1);
  assert.equal(step.spawnedUpgrades[0].value, 3);
  assert.equal(step.spawnedUpgrades[0].special, SPECIAL.NONE);
  assert.equal(step.spawnedUpgrades[0].row, 0);
  assert.equal(step.spawnedUpgrades[0].col, 2);
  assert.equal(step.forgedValueCounts[3], 1);
  assert.deepEqual(step.mergeTargets[posKey(0, 0)], { row: 0, col: 2 });
  assert.deepEqual(step.mergeTargets[posKey(0, 1)], { row: 0, col: 2 });
  assert.equal(step.mergeTargets[posKey(0, 2)], undefined);

  const afterClear = engine.applyClearStep(board, step);
  assert.equal(afterClear[0][0], null);
  assert.equal(afterClear[0][1], null);
  assert.equal(afterClear[0][2].value, 3);
});

test('4-in-a-row horizontal spawns ROW special and 4-in-a-row vertical spawns COLUMN special', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(2) });
  const hGrid = [
    [1, 1, 1, 1, 2, 3, 4],
    [2, 3, 4, 2, 3, 4, 1],
    [3, 4, 1, 3, 4, 1, 2],
    [4, 1, 2, 4, 1, 2, 3],
    [1, 2, 3, 1, 2, 3, 4],
    [2, 3, 4, 2, 3, 4, 1],
    [3, 4, 1, 3, 4, 1, 2],
  ];
  const hBoard = buildBoardFromGrid(engine, hGrid);
  const hGroups = engine.findMatches(hBoard);
  assert.equal(hGroups.length, 1);
  assert.equal(hGroups[0].spawnSpecial, SPECIAL.ROW);
  const hStep = engine.resolveMatches(hBoard, hGroups);
  assert.equal(hStep.spawnedUpgrades[0].value, 2);
  assert.equal(hStep.spawnedUpgrades[0].special, SPECIAL.ROW);

  const vGrid = [
    [3, 1, 2, 4, 1, 2, 3],
    [3, 2, 4, 1, 2, 3, 4],
    [3, 4, 1, 2, 3, 4, 1],
    [3, 1, 2, 3, 4, 1, 2],
    [1, 2, 3, 4, 1, 2, 3],
    [2, 3, 4, 1, 2, 3, 4],
    [4, 1, 2, 3, 4, 1, 2],
  ];
  const vBoard = buildBoardFromGrid(engine, vGrid);
  const vGroups = engine.findMatches(vBoard);
  assert.equal(vGroups.length, 1);
  assert.equal(vGroups[0].spawnSpecial, SPECIAL.COLUMN);
});

test('L-shape and T-shape intersections merge into one MatchGroup and spawn BLAST special', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(3) });
  // L-shape of 2s at (2,1),(2,2),(2,3),(3,1),(4,1)
  const lGrid = [
    [1, 3, 4, 1, 3, 4, 1],
    [4, 1, 3, 4, 1, 3, 4],
    [3, 2, 2, 2, 4, 1, 3],
    [1, 2, 4, 1, 3, 4, 1],
    [4, 2, 1, 3, 4, 1, 2],
    [3, 1, 4, 2, 1, 3, 4],
    [1, 4, 3, 1, 2, 4, 1],
  ];
  const lBoard = buildBoardFromGrid(engine, lGrid);
  const lGroups = engine.findMatches(lBoard);
  assert.equal(lGroups.length, 1);
  assert.equal(lGroups[0].cells.length, 5);
  assert.equal(lGroups[0].spawnSpecial, SPECIAL.BLAST);

  // T-shape of 4s at (1,2),(1,3),(1,4),(2,3),(3,3)
  const tGrid = [
    [1, 2, 3, 1, 2, 3, 1],
    [2, 3, 4, 4, 4, 1, 2],
    [3, 1, 2, 4, 1, 2, 3],
    [1, 2, 3, 4, 2, 3, 1],
    [2, 3, 1, 2, 3, 1, 2],
    [3, 1, 2, 3, 1, 2, 3],
    [1, 2, 3, 1, 2, 3, 1],
  ];
  const tBoard = buildBoardFromGrid(engine, tGrid);
  const tGroups = engine.findMatches(tBoard);
  assert.equal(tGroups.length, 1);
  assert.equal(tGroups[0].cells.length, 5);
  assert.equal(tGroups[0].spawnSpecial, SPECIAL.BLAST);
});

test('5-in-a-row spawns PRISM special (value 0)', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(4) });
  const grid = [
    [1, 2, 3, 4, 1, 2, 3],
    [2, 3, 4, 1, 2, 3, 4],
    [3, 4, 4, 4, 4, 4, 1],
    [4, 1, 2, 3, 1, 2, 3],
    [1, 2, 3, 4, 2, 3, 4],
    [2, 3, 4, 1, 3, 4, 1],
    [3, 4, 1, 2, 4, 1, 2],
  ];
  const board = buildBoardFromGrid(engine, grid);
  const groups = engine.findMatches(board);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].spawnSpecial, SPECIAL.PRISM);

  const step = engine.resolveMatches(board, groups);
  assert.equal(step.spawnedUpgrades.length, 1);
  assert.equal(step.spawnedUpgrades[0].special, SPECIAL.PRISM);
  assert.equal(step.spawnedUpgrades[0].value, 0);
  // 5-in-a-row of 4s still credits forging a 5 toward tile goals
  assert.equal(step.forgedValueCounts[5], 1);
});

test('special swaps and chained BFS activations clear expected cells without infinite loops', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(5) });

  // Build board with prism at (3,3) swapped with tile 2 at (3,4)
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  grid[3][3] = { v: 0, s: SPECIAL.PRISM };
  grid[3][4] = 2;
  grid[5][2] = 2;

  const board = buildBoardFromGrid(engine, grid);
  const step = engine.resolveSpecialSwap(board, { row: 3, col: 3 }, { row: 3, col: 4 }, 1);
  assert.ok(step !== null);
  // Prism + up to 5 small tiles transform INTO 2; existing 2s at (3,4) and (5,2) are preserved!
  assert.ok(step.clearedKeys.has(posKey(3, 3)));
  assert.equal(step.clearedKeys.has(posKey(3, 4)), false);
  assert.equal(step.clearedKeys.has(posKey(5, 2)), false);
  assert.equal(step.spawnedUpgrades.length, 6);
  assert.ok(step.spawnedUpgrades.every((u) => u.value === 2));
  assert.equal(step.forgedValueCounts[2], 6);
  assert.deepEqual(step.prismOrigin, { row: 3, col: 3 });

  // Chained ROW + COLUMN special swap clears row & column without infinite loops
  const chainGrid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  chainGrid[0][0] = { v: 2, s: SPECIAL.ROW };
  chainGrid[0][1] = { v: 2, s: SPECIAL.COLUMN };
  const chainBoard = buildBoardFromGrid(engine, chainGrid);
  const chainStep = engine.resolveSpecialSwap(chainBoard, { row: 0, col: 0 }, { row: 0, col: 1 }, 1);
  assert.ok(chainStep.clearedKeys.has(posKey(0, 5)));
  assert.ok(chainStep.clearedKeys.has(posKey(5, 1)));

  // Prism + Prism clears entire board (49 cells)
  const prismGrid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  prismGrid[2][2] = { v: 0, s: SPECIAL.PRISM };
  prismGrid[2][3] = { v: 0, s: SPECIAL.PRISM };
  const prismBoard = buildBoardFromGrid(engine, prismGrid);
  const fullStep = engine.resolveSpecialSwap(prismBoard, { row: 2, col: 2 }, { row: 2, col: 3 }, 1);
  assert.equal(fullStep.clearedPositions.length, ROWS * COLS);

  // Blast + Blast clears 5x5 centered on target b
  const blastGrid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  blastGrid[3][2] = { v: 2, s: SPECIAL.BLAST };
  blastGrid[3][3] = { v: 3, s: SPECIAL.BLAST };
  const blastBoard = buildBoardFromGrid(engine, blastGrid);
  const blastStep = engine.resolveSpecialSwap(blastBoard, { row: 3, col: 2 }, { row: 3, col: 3 }, 1);
  assert.equal(blastStep.clearedPositions.length, 25);
});

test('2x2 square of identical tiles matches, upgrades, and awards square bonus', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(11) });
  const grid = [
    [1, 2, 3, 4, 1, 2, 3],
    [2, 3, 4, 1, 2, 3, 4],
    [3, 4, 2, 2, 3, 4, 1],
    [4, 1, 2, 2, 4, 1, 2],
    [1, 3, 4, 1, 2, 3, 4],
    [2, 4, 1, 3, 4, 1, 2],
    [3, 1, 3, 4, 1, 2, 3],
  ];
  const board = buildBoardFromGrid(engine, grid);
  const groups = engine.findMatches(board, [{ row: 3, col: 3 }]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].isSquare, true);
  assert.equal(groups[0].spawnSpecial, SPECIAL.NONE);
  assert.equal(groups[0].cells.length, 4);

  const step = engine.resolveMatches(board, groups, 1);
  assert.equal(step.squareMatches, 1);
  assert.equal(step.clearedPositions.length, 3);
  assert.equal(step.spawnedUpgrades.length, 1);
  assert.equal(step.spawnedUpgrades[0].value, 3);
  // base: 4 tiles * 2 * 10 = 80, upgrade: 3 * 25 = 75, square bonus: 80
  assert.equal(step.pointsEarned, 80 + 75 + SQUARE_BONUS);
});

test('2x2 square overlapping a 3-in-a-row merges into a BLAST special', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(12) });
  const grid = [
    [1, 2, 3, 4, 1, 2, 3],
    [2, 3, 4, 1, 2, 3, 4],
    [3, 4, 2, 2, 2, 4, 1],
    [4, 1, 2, 2, 4, 1, 2],
    [1, 3, 4, 1, 2, 3, 4],
    [2, 4, 1, 3, 4, 1, 2],
    [3, 1, 3, 4, 1, 2, 3],
  ];
  const board = buildBoardFromGrid(engine, grid);
  const groups = engine.findMatches(board);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].isSquare, true);
  assert.equal(groups[0].spawnSpecial, SPECIAL.BLAST);
  assert.equal(groups[0].cells.length, 5);
});

test('createInitialBoard never contains a 2x2 square', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const engine = new MatchEngine({ rng: makeSeededRng(seed * 97) });
    const board = engine.createInitialBoard(4);
    assert.equal(engine.findMatches(board).length, 0);
  }
});

test('applyGravityAndRefill drops surviving tiles preserving IDs and creates new IDs at top', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(6) });
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  const board = buildBoardFromGrid(engine, grid);

  const topSurvivorId = board[1][0].id;
  const bottomSurvivorId = board[6][0].id;

  // Clear rows 2..5 in column 0
  for (let r = 2; r <= 5; r++) {
    board[r][0] = null;
  }

  const { board: afterDrop, spawnedIds, dropDistances } = engine.applyGravityAndRefill(board, 4);
  assert.equal(afterDrop[6][0].id, bottomSurvivorId);
  assert.equal(afterDrop[5][0].id, topSurvivorId);
  assert.equal(afterDrop[4][0].row, 4);
  assert.equal(spawnedIds.size, 4);
  assert.equal(dropDistances.get(topSurvivorId), 4);
  assert.equal(dropDistances.get(bottomSurvivorId), undefined);
  for (let r = 0; r < 4; r++) {
    assert.ok(spawnedIds.has(afterDrop[r][0].id));
    assert.equal(dropDistances.get(afterDrop[r][0].id), 4);
  }
});

test('deadlock detection returns null on no-move board and shuffleBoard yields valid playable board', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(7) });
  // Repeating 4-color pattern with zero valid swaps: value = (r * 2 + c) % 7 + 1 (7 unique values -> never 3 identical)
  const deadGrid = Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (__, c) => ((r * 2 + c) % 7) + 1)
  );
  const deadBoard = buildBoardFromGrid(engine, deadGrid);
  assert.equal(engine.findMatches(deadBoard).length, 0);
  assert.equal(engine.findHintMove(deadBoard), null);

  // Board with repeating 1..4 pattern that has no valid swaps but CAN be shuffled into a playable board
  // Checkerboard of 1,2,3,4 where row shift prevents any 2 adjacent pairs lining up
  const noMoveFourColor = [
    [1, 2, 3, 4, 1, 2, 3],
    [3, 4, 1, 2, 3, 4, 1],
    [1, 2, 3, 4, 1, 2, 3],
    [3, 4, 1, 2, 3, 4, 1],
    [1, 2, 3, 4, 1, 2, 3],
    [3, 4, 1, 2, 3, 4, 1],
    [1, 2, 3, 4, 1, 2, 3],
  ];
  const shuffleSource = buildBoardFromGrid(engine, noMoveFourColor);
  assert.equal(engine.findHintMove(shuffleSource), null);

  const shuffled = engine.shuffleBoard(shuffleSource, 4);
  assert.equal(engine.findMatches(shuffled).length, 0);
  assert.ok(engine.findHintMove(shuffled) !== null);
});

test('all 60 campaign level board shapes and crystal layouts are valid and playable', () => {
  const { CAMPAIGN_LEVELS } = require('../src/levels.js');
  assert.equal(CAMPAIGN_LEVELS.length, 60);

  for (const lvl of CAMPAIGN_LEVELS) {
    const engine = new MatchEngine({ rng: makeSeededRng(lvl.id * 31) });
    engine.setMask(lvl.shape || null);
    const board = engine.createInitialBoard(lvl.maxSpawnValue);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (engine.isPlayable(r, c)) {
          assert.ok(board[r][c] !== null, `Level ${lvl.id} cell (${r},${c}) should be filled`);
        } else {
          assert.equal(board[r][c], null, `Level ${lvl.id} hole (${r},${c}) must stay null`);
          if (lvl.iceLayout) {
            const ch = (lvl.iceLayout[r] || '')[c];
            const iceVal = Number(ch) || 0;
            assert.equal(iceVal, 0, `Level ${lvl.id} cannot place crystal on hole (${r},${c})`);
          }
        }
      }
    }

    assert.equal(engine.findMatches(board).length, 0);
    assert.ok(engine.findHintMove(board) !== null, `Level ${lvl.id} must have a valid move`);

    // Clear all playable cells in middle row and verify gravity preserves holes
    for (let c = 0; c < COLS; c++) {
      if (engine.isPlayable(3, c)) board[3][c] = null;
    }
    const { board: refilled } = engine.applyGravityAndRefill(board, lvl.maxSpawnValue);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        assert.equal(refilled[r][c] === null, !engine.isPlayable(r, c));
      }
    }
  }
});

test('smashSingleTile and upgradeSingleTile booster helpers operate accurately', () => {
  const engine = new MatchEngine({ rng: makeSeededRng(77) });
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(2));
  grid[2][2] = { v: 4, s: SPECIAL.ROW };
  const board = buildBoardFromGrid(engine, grid);

  // Hammer on ROW special clears the whole row
  const smashStep = engine.smashSingleTile(board, { row: 2, col: 2 }, 1);
  assert.equal(smashStep.clearedPositions.length, COLS);
  assert.equal(smashStep.specialActivations, 1);

  // +1 upgrade increments value and preserves special
  const up = engine.upgradeSingleTile(board, { row: 2, col: 2 });
  assert.equal(up.upgradedTile.value, 5);
  assert.equal(up.upgradedTile.special, SPECIAL.ROW);
  assert.equal(up.board[2][2].value, 5);
});

test('math operator tiles (x2, +2), Prime bonus, and level equations work accurately', () => {
  const { OPERATOR } = require('../src/engine.js');
  const { CAMPAIGN_LEVELS, getLevelEquation } = require('../src/levels.js');

  const engine = new MatchEngine({ rng: makeSeededRng(99) });
  // Base 3-in-a-row of 4s -> forges prime 5 (triggers Prime bonus!)
  const gridBase = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      gridBase[r][c] = ((r * 2 + c) % 3) + 1;
    }
  }
  gridBase[3][1] = 4;
  gridBase[3][2] = 4;
  gridBase[3][3] = 4;
  const boardPrime = buildBoardFromGrid(engine, gridBase);
  const groupsPrime = engine.findMatches(boardPrime);
  const stepPrime = engine.resolveMatches(boardPrime, groupsPrime, 1);
  assert.equal(stepPrime.spawnedUpgrades[0].value, 5);
  assert.deepEqual(stepPrime.primeForged, [5]);

  // Same match with x2 operator doubles pointsEarned
  const boardMul = engine.cloneBoard(boardPrime);
  boardMul[3][2].op = OPERATOR.MUL2;
  const stepMul = engine.resolveMatches(boardMul, engine.findMatches(boardMul), 1);
  assert.equal(stepMul.mul2Triggered, 1);
  assert.equal(stepMul.pointsEarned, stepPrime.pointsEarned * 2);

  // Match with +2 operator jumps value + 2 (4 -> 6)
  const boardPlus2 = engine.cloneBoard(boardPrime);
  boardPlus2[3][2].op = OPERATOR.PLUS2;
  const stepPlus2 = engine.resolveMatches(boardPlus2, engine.findMatches(boardPlus2), 1);
  assert.equal(stepPlus2.plus2Triggered, 1);
  assert.equal(stepPlus2.spawnedUpgrades[0].value, 6);

  // Every campaign level 1..60 has a valid solvable equation whose answer NEVER overlaps HUD targets
  for (const lvl of CAMPAIGN_LEVELS) {
    const eq = getLevelEquation(lvl);
    assert.ok(eq && Array.isArray(eq.needs) && eq.needs.length >= 1, `Level ${lvl.id} equation`);
    assert.ok(eq.rewardScore > 0 && eq.rewardMoves >= 1);
    assert.ok(eq.hint && eq.hint.length > 0, `Level ${lvl.id} must have a non-spoiler hint`);
    for (const ans of eq.needs) {
      assert.notEqual(ans, lvl.targetTileValue, `Level ${lvl.id} equation answer must not match targetTileValue`);
      assert.notEqual(ans, lvl.targetTile2Value, `Level ${lvl.id} equation answer must not match targetTile2Value`);
    }
  }
});
