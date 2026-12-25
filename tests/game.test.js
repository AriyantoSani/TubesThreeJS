'use strict';

const assert = require('assert');
const {
    PacmanGame,
    LEVEL_1_MAP,
    cellKey,
    actorsTouch,
    resolveDirection
} = require('../js/core/game.js');

function step(game, seconds, frame = 1 / 60) {
    let elapsed = 0;
    while (elapsed < seconds) {
        const delta = Math.min(frame, seconds - elapsed);
        game.update(delta);
        elapsed += delta;
    }
}

function testMapIsPlayable() {
    const game = new PacmanGame(LEVEL_1_MAP);
    assert.strictEqual(game.width, 28);
    assert.strictEqual(game.height, 31);
    assert.strictEqual(game.ghostSpawns.length, 4);
    assert.strictEqual(game.totalDots, 274);

    const visited = new Set([cellKey(game.playerSpawn.x, game.playerSpawn.y)]);
    const queue = [game.playerSpawn];
    while (queue.length) {
        const current = queue.shift();
        [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }].forEach((direction) => {
            const x = current.x + direction.x;
            const y = current.y + direction.y;
            const key = cellKey(x, y);
            if (game.isWalkable(x, y) && !visited.has(key)) {
                visited.add(key);
                queue.push({ x, y });
            }
        });
    }
    game.initialDots.forEach((dot, key) => assert.ok(visited.has(key), `Unreachable dot at ${key}`));
    game.ghostSpawns.forEach((spawn) => assert.ok(visited.has(cellKey(spawn.x, spawn.y)), 'Ghost spawn is isolated'));
}

function testMovementAndWalls() {
    const game = new PacmanGame([
        '#####',
        '#P#.#',
        '#####'
    ]);
    game.start();
    game.setDirection('right');
    step(game, 0.25);
    assert.strictEqual(game.player.x, 1, 'Pac-Man must not enter a wall');
    assert.strictEqual(game.player.y, 1);

    const moving = new PacmanGame([
        '#####',
        '#P..#',
        '#####'
    ]);
    moving.start();
    moving.setDirection('right');
    step(moving, 0.25);
    assert.strictEqual(moving.player.x, 2, 'Pac-Man should enter the next walkable cell');
    assert.strictEqual(moving.score, 10, 'Entering a dot cell should award points');
    assert.strictEqual(moving.remainingDots, 1);
}

function testPauseStopsSimulation() {
    const game = new PacmanGame([
        '#####',
        '#P..#',
        '#####'
    ]);
    game.start();
    game.setDirection('right');
    game.togglePause();
    const before = game.getPosition(game.player);
    step(game, 0.5);
    assert.strictEqual(game.state, 'paused');
    assert.deepStrictEqual(game.getPosition(game.player), before);
    game.start();
    step(game, 0.25);
    assert.notDeepStrictEqual(game.getPosition(game.player), before);
}

function testPowerModeEatsGhost() {
    const game = new PacmanGame([
        '######',
        '#PoG.#',
        '######'
    ], { ghostSpeed: 0 });
    game.start();
    game.setDirection('right');
    step(game, 0.6);
    assert.ok(game.powerTimer > 0, 'Power pellet should activate power mode');
    assert.ok(game.ghosts[0].eaten, 'Pac-Man should eat a frightened ghost');
    assert.ok(game.score >= 250, 'Power pellet and ghost should both award points');
}

function testLivesAndGameOver() {
    const game = new PacmanGame([
        '######',
        '#PG..#',
        '######'
    ], { playerSpeed: 0, deathDuration: 0.2 });
    game.start();

    for (let life = 2; life >= 0; life -= 1) {
        step(game, 0.2);
        assert.strictEqual(game.lives, life, 'A normal ghost collision should remove one life');
        assert.strictEqual(game.state, 'dying');
        let guard = 0;
        while (game.state === 'dying' && guard < 30) {
            game.update(1 / 60);
            guard += 1;
        }
        if (life > 0) assert.strictEqual(game.state, 'playing', 'Pac-Man should respawn after a life is lost');
    }
    assert.strictEqual(game.state, 'lost');
    assert.ok(game.consumeEvents().some((event) => event.type === 'lose'));
}

function testWinAndRestart() {
    const game = new PacmanGame([
        '####',
        '#P.#',
        '####'
    ]);
    game.start();
    game.setDirection('right');
    step(game, 0.3);
    assert.strictEqual(game.state, 'won');
    assert.strictEqual(game.remainingDots, 0);
    assert.ok(game.consumeEvents().some((event) => event.type === 'win'));

    game.restart();
    assert.strictEqual(game.state, 'playing');
    assert.strictEqual(game.score, 0);
    assert.strictEqual(game.lives, 3);
    assert.strictEqual(game.remainingDots, game.totalDots);
}

function testCrossingCollision() {
    assert.ok(actorsTouch(
        { x: 0, y: 0 }, { x: 1, y: 0 },
        { x: 1, y: 0 }, { x: 0, y: 0 }
    ), 'Actors swapping tiles in one frame should collide');
    assert.ok(!actorsTouch(
        { x: 0, y: 0 }, { x: 0, y: 0 },
        { x: 2, y: 0 }, { x: 2, y: 0 }
    ), 'Distant stationary actors should not collide');
}

function testCameraRelativeControls() {
    assert.deepStrictEqual(resolveDirection('left', { x: 0, y: -1 }, 'follow'), { x: -1, y: 0 });
    assert.deepStrictEqual(resolveDirection('right', { x: 1, y: 0 }, 'follow'), { x: 0, y: 1 });
    assert.deepStrictEqual(resolveDirection('up', { x: 0, y: -1 }, 'follow'), { x: 0, y: -1 });
    assert.deepStrictEqual(resolveDirection('left', { x: 1, y: 0 }, 'overview'), { x: -1, y: 0 });
}

function testEatenGhostDoesNotRespawnAutomatically() {
    const game = new PacmanGame([
        '######',
        '#P.G.#',
        '######'
    ], { ghostSpeed: 0 });
    game.start();
    game.powerTimer = 5;
    game.eatGhost(game.ghosts[0]);
    step(game, 4);
    assert.strictEqual(game.ghosts[0].eaten, true, 'Eaten ghost must stay hidden without a respawn timer');
    game.resetPositions();
    assert.strictEqual(game.ghosts[0].eaten, false, 'Ghosts revive after a life reset');
}

const tests = [
    testMapIsPlayable,
    testMovementAndWalls,
    testPauseStopsSimulation,
    testPowerModeEatsGhost,
    testLivesAndGameOver,
    testWinAndRestart,
    testCrossingCollision,
    testCameraRelativeControls,
    testEatenGhostDoesNotRespawnAutomatically
];

tests.forEach((test) => {
    test();
    console.log(`✓ ${test.name}`);
});
console.log(`\n${tests.length} gameplay tests passed.`);
