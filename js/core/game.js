(function (root, factory) {
    var api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    }
    if (root) {
        root.PacmanCore = api;
    }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    // One character represents one grid cell. The original project used two
    // characters per cell; this format keeps parsing and collision checks simple.
    var LEVEL_1_MAP = [
        '############################',
        '#o...........##...........o#',
        '#.####.#####.##.#####.####.#',
        '#.#  #.#   #.##.#   #.#  #.#',
        '#.####.#####.##.#####.####.#',
        '#..........................#',
        '#.####.##.########.##.####.#',
        '#.####.##.########.##.####.#',
        '#......##....##....##......#',
        '#.####.##### ## #####.####.#',
        '#.#  #.##### ## #####.#  #.#',
        '#.#  #.##   GGGG   ##.#  #.#',
        '#.#  #.## ######## ##.#  #.#',
        '#.####.## #      # ##.####.#',
        '#......   #      #   ......#',
        '#.####.## #      # ##.####.#',
        '#.#  #.## ######## ##.#  #.#',
        '#.#  #.##     C    ##.#  #.#',
        '#.#  #.## ######## ##.#  #.#',
        '#.####.## ######## ##.####.#',
        '#............##............#',
        '#.####.#####.##.#####.####.#',
        '#.####.#####.##.#####.####.#',
        '#...##.......PT.......##...#',
        '###.##.##.########.##.##.###',
        '###.##.##.########.##.##.###',
        '#......##....##....##......#',
        '#.##########.##.##########.#',
        '#.##########.##.##########.#',
        '#o........................o#',
        '############################'
    ];

    var DIRECTIONS = Object.freeze({
        up: Object.freeze({ x: 0, y: -1 }),
        down: Object.freeze({ x: 0, y: 1 }),
        left: Object.freeze({ x: -1, y: 0 }),
        right: Object.freeze({ x: 1, y: 0 })
    });
    var DIRECTION_LIST = [DIRECTIONS.up, DIRECTIONS.down, DIRECTIONS.left, DIRECTIONS.right];
    var DEFAULT_OPTIONS = {
        lives: 3,
        playerSpeed: 5.4,
        ghostSpeed: 4.25,
        powerDuration: 8,
        deathDuration: 1.15
    };

    function cellKey(x, y) {
        return x + ',' + y;
    }

    function normalizeDirection(direction) {
        if (typeof direction === 'string') {
            return DIRECTIONS[direction] || null;
        }
        if (!direction) {
            return null;
        }
        for (var i = 0; i < DIRECTION_LIST.length; i += 1) {
            var candidate = DIRECTION_LIST[i];
            if (candidate.x === direction.x && candidate.y === direction.y) {
                return candidate;
            }
        }
        return null;
    }

    function resolveDirection(directionName, heading, cameraMode) {
        var worldDirections = {
            up: DIRECTIONS.up,
            down: DIRECTIONS.down,
            left: DIRECTIONS.left,
            right: DIRECTIONS.right
        };
        if (cameraMode !== 'follow') return worldDirections[directionName] || null;

        var forward = normalizeDirection(heading) || DIRECTIONS.up;
        var right = { x: -forward.y || 0, y: forward.x || 0 };
        if (directionName === 'up') return forward;
        if (directionName === 'down') return { x: -forward.x || 0, y: -forward.y || 0 };
        if (directionName === 'left') return { x: -right.x || 0, y: -right.y || 0 };
        if (directionName === 'right') return right;
        return null;
    }

    function createActor(spawn, direction, speed) {
        return {
            x: spawn.x,
            y: spawn.y,
            fromX: spawn.x,
            fromY: spawn.y,
            toX: spawn.x,
            toY: spawn.y,
            direction: direction ? { x: direction.x, y: direction.y } : { x: 0, y: 0 },
            queuedDirection: null,
            moving: false,
            progress: 0,
            speed: speed,
            eaten: false,
            frightened: false,
            seed: Math.random()
        };
    }

    function resetActor(actor, spawn, direction, speed) {
        actor.x = spawn.x;
        actor.y = spawn.y;
        actor.fromX = spawn.x;
        actor.fromY = spawn.y;
        actor.toX = spawn.x;
        actor.toY = spawn.y;
        actor.direction = direction ? { x: direction.x, y: direction.y } : { x: 0, y: 0 };
        actor.queuedDirection = null;
        actor.moving = false;
        actor.progress = 0;
        actor.speed = speed;
        actor.eaten = false;
        actor.frightened = false;
    }

    function cross(a, b, c) {
        return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    }

    function onSegment(a, b, point) {
        return point.x >= Math.min(a.x, b.x) - 0.00001 &&
            point.x <= Math.max(a.x, b.x) + 0.00001 &&
            point.y >= Math.min(a.y, b.y) - 0.00001 &&
            point.y <= Math.max(a.y, b.y) + 0.00001;
    }

    function segmentsIntersect(a, b, c, d) {
        var epsilon = 0.00001;
        var o1 = cross(a, b, c);
        var o2 = cross(a, b, d);
        var o3 = cross(c, d, a);
        var o4 = cross(c, d, b);

        if (Math.abs(o1) < epsilon && onSegment(a, b, c)) return true;
        if (Math.abs(o2) < epsilon && onSegment(a, b, d)) return true;
        if (Math.abs(o3) < epsilon && onSegment(c, d, a)) return true;
        if (Math.abs(o4) < epsilon && onSegment(c, d, b)) return true;

        return ((o1 > epsilon && o2 < -epsilon) || (o1 < -epsilon && o2 > epsilon)) &&
            ((o3 > epsilon && o4 < -epsilon) || (o3 < -epsilon && o4 > epsilon));
    }

    function pointToSegmentDistance(point, a, b) {
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        if (dx === 0 && dy === 0) {
            return Math.hypot(point.x - a.x, point.y - a.y);
        }
        var t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy);
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
    }

    function actorsTouch(playerBefore, playerAfter, ghostBefore, ghostAfter) {
        if (Math.hypot(playerAfter.x - ghostAfter.x, playerAfter.y - ghostAfter.y) < 0.48) {
            return true;
        }
        // Also catch two actors swapping tiles during a low-frame-rate frame.
        if (segmentsIntersect(playerBefore, playerAfter, ghostBefore, ghostAfter)) {
            return true;
        }
        return pointToSegmentDistance(playerAfter, ghostBefore, ghostAfter) < 0.32 ||
            pointToSegmentDistance(ghostAfter, playerBefore, playerAfter) < 0.32;
    }

    class PacmanGame {
        constructor(map, options) {
            this.map = map || LEVEL_1_MAP;
            this.options = Object.assign({}, DEFAULT_OPTIONS, options || {});
            this.parseMap();
            this.reset();
        }

        parseMap() {
            if (!Array.isArray(this.map) || this.map.length === 0) {
                throw new Error('Pac-Man map must be a non-empty array of rows.');
            }
            this.rows = this.map.map(function (row) { return Array.from(row); });
            this.height = this.rows.length;
            this.width = Math.max.apply(null, this.rows.map(function (row) { return row.length; }));
            this.cells = [];
            this.initialDots = new Map();
            this.playerSpawn = null;
            this.ghostSpawns = [];
            this.decorations = [];

            for (var y = 0; y < this.height; y += 1) {
                if (this.rows[y].length !== this.width) {
                    throw new Error('All map rows must have the same width.');
                }
                this.cells[y] = [];
                for (var x = 0; x < this.width; x += 1) {
                    var cell = this.rows[y][x];
                    this.cells[y][x] = cell === '#' ? '#' : ' ';
                    if (cell === '.') {
                        this.initialDots.set(cellKey(x, y), { x: x, y: y, type: 'dot' });
                    } else if (cell === 'o') {
                        this.initialDots.set(cellKey(x, y), { x: x, y: y, type: 'power' });
                    } else if (cell === 'P') {
                        this.playerSpawn = { x: x, y: y };
                    } else if (cell === 'G') {
                        this.ghostSpawns.push({ x: x, y: y });
                    } else if (cell === 'C') {
                        this.decorations.push({ type: 'solar', x: x, y: y });
                    }
                }
            }

            if (!this.playerSpawn) {
                throw new Error('Pac-Man map needs a P spawn.');
            }
            this.totalDots = this.initialDots.size;
            this.ghostSpawns = this.ghostSpawns.slice(0, 4);
        }

        reset() {
            this.dots = new Map(this.initialDots);
            this.remainingDots = this.totalDots;
            this.score = 0;
            this.lives = this.options.lives;
            this.powerTimer = 0;
            this.deathTimer = 0;
            this.ghostCombo = 0;
            this.elapsed = 0;
            this.state = 'ready';
            this.events = [];
            this.player = createActor(this.playerSpawn, null, this.options.playerSpeed);
            this.ghosts = this.ghostSpawns.map(function (spawn, index) {
                var ghost = createActor(spawn, DIRECTIONS.left, this.options.ghostSpeed);
                ghost.colorIndex = index;
                return ghost;
            }, this);
        }

        start() {
            if (this.state === 'ready' || this.state === 'paused') {
                this.state = 'playing';
            }
        }

        restart() {
            this.reset();
            this.start();
        }

        togglePause() {
            if (this.state === 'playing') {
                this.state = 'paused';
            } else if (this.state === 'paused') {
                this.state = 'playing';
            }
        }

        setDirection(direction) {
            var normalized = normalizeDirection(direction);
            if (!normalized) return false;
            if (this.state === 'ready') this.start();
            if (this.state !== 'playing') return false;

            if (!this.player.moving && this.canMove(this.player, normalized)) {
                this.player.queuedDirection = null;
                this.startMove(this.player, normalized);
            } else {
                this.player.queuedDirection = normalized;
            }
            return true;
        }

        isWalkable(x, y) {
            return y >= 0 && y < this.height && x >= 0 && x < this.width && this.cells[y][x] !== '#';
        }

        canMove(actor, direction) {
            if (!direction || (direction.x === 0 && direction.y === 0)) return false;
            return this.isWalkable(actor.x + direction.x, actor.y + direction.y);
        }

        startMove(actor, direction) {
            if (!this.canMove(actor, direction)) return false;
            actor.fromX = actor.x;
            actor.fromY = actor.y;
            actor.toX = actor.x + direction.x;
            actor.toY = actor.y + direction.y;
            actor.direction = { x: direction.x, y: direction.y };
            actor.moving = true;
            actor.progress = 0;
            return true;
        }

        getPosition(actor) {
            if (!actor.moving) return { x: actor.x, y: actor.y };
            return {
                x: actor.fromX + (actor.toX - actor.fromX) * actor.progress,
                y: actor.fromY + (actor.toY - actor.fromY) * actor.progress
            };
        }

        choosePlayerDirection(actor) {
            var queued = actor.queuedDirection;
            actor.queuedDirection = null;
            if (queued && this.canMove(actor, queued)) return queued;
            if (this.canMove(actor, actor.direction)) return actor.direction;
            return null;
        }

        chooseGhostDirection(ghost) {
            var options = DIRECTION_LIST.filter(function (direction) {
                return this.canMove(ghost, direction);
            }, this);
            if (options.length === 0) return null;

            var reverse = { x: -ghost.direction.x, y: -ghost.direction.y };
            var forwardOptions = options.filter(function (direction) {
                return direction.x !== reverse.x || direction.y !== reverse.y;
            });
            if (forwardOptions.length > 0) options = forwardOptions;

            if (this.powerTimer > 0) {
                return options[Math.floor(Math.random() * options.length)];
            }

            // A little deterministic variation keeps the four ghosts from
            // moving as one identical blob while still giving them chase AI.
            var bestDirection = options[0];
            var bestScore = Infinity;
            for (var i = 0; i < options.length; i += 1) {
                var direction = options[i];
                var distance = Math.abs(ghost.x + direction.x - this.player.x) +
                    Math.abs(ghost.y + direction.y - this.player.y);
                var variation = ((ghost.seed || 0) * 0.7 + i * 0.13) % 0.45;
                var score = distance + variation;
                if (score < bestScore) {
                    bestScore = score;
                    bestDirection = direction;
                }
            }
            return bestDirection;
        }

        advanceActor(actor, delta, chooseDirection, onArrive) {
            var remaining = delta;
            var iterations = 0;
            while (remaining > 0.000001 && iterations < 24) {
                iterations += 1;
                if (!actor.moving) {
                    var nextDirection = chooseDirection ? chooseDirection(actor) : actor.direction;
                    if (!nextDirection || !this.startMove(actor, nextDirection)) break;
                }

                var speed = actor.speed * (actor.frightened ? 0.72 : 1);
                if (speed <= 0) break;
                var timeToCenter = (1 - actor.progress) / speed;
                var step = Math.min(remaining, timeToCenter);
                actor.progress += step * speed;
                remaining -= step;

                if (actor.progress >= 0.999999) {
                    actor.x = actor.toX;
                    actor.y = actor.toY;
                    actor.fromX = actor.x;
                    actor.fromY = actor.y;
                    actor.moving = false;
                    actor.progress = 0;
                    if (onArrive) onArrive(actor);
                    if (actor === this.player && this.state !== 'playing') break;
                }
                if (step <= 0) break;
            }
        }

        collectAtPlayer() {
            var collectible = this.dots.get(cellKey(this.player.x, this.player.y));
            if (!collectible) return;

            this.dots.delete(cellKey(this.player.x, this.player.y));
            this.remainingDots -= 1;
            if (collectible.type === 'power') {
                this.powerTimer = this.options.powerDuration;
                this.ghostCombo = 0;
                this.ghosts.forEach(function (ghost) { ghost.frightened = true; });
                this.score += 50;
                this.emit('power', { points: 50 });
            } else {
                this.score += 10;
                this.emit('dot', { points: 10 });
            }

            if (this.remainingDots === 0) {
                this.state = 'won';
                this.emit('win', { score: this.score });
            }
        }

        emit(type, data) {
            this.events.push(Object.assign({ type: type }, data || {}));
        }

        consumeEvents() {
            return this.events.splice(0, this.events.length);
        }

        eatGhost(ghost) {
            ghost.eaten = true;
            ghost.moving = false;
            ghost.progress = 0;
            ghost.frightened = false;
            this.ghostCombo += 1;
            var points = Math.min(1600, 200 * Math.pow(2, this.ghostCombo - 1));
            this.score += points;
            this.emit('ghost', { points: points, combo: this.ghostCombo });
        }

        loseLife() {
            if (this.state !== 'playing') return;
            this.lives = Math.max(0, this.lives - 1);
            this.state = 'dying';
            this.deathTimer = this.options.deathDuration;
            this.powerTimer = 0;
            this.ghosts.forEach(function (ghost) { ghost.frightened = false; });
            this.emit('death', { lives: this.lives });
        }

        resetPositions() {
            resetActor(this.player, this.playerSpawn, null, this.options.playerSpeed);
            this.ghosts.forEach(function (ghost, index) {
                var spawn = this.ghostSpawns[index] || this.ghostSpawns[0];
                if (spawn) resetActor(ghost, spawn, DIRECTIONS.left, this.options.ghostSpeed);
            }, this);
        }

        checkCollisions(playerBefore, ghostBefore) {
            if (this.state !== 'playing') return;
            var playerAfter = this.getPosition(this.player);
            for (var i = 0; i < this.ghosts.length; i += 1) {
                var ghost = this.ghosts[i];
                if (ghost.eaten) continue;
                var ghostAfter = this.getPosition(ghost);
                if (!actorsTouch(playerBefore, playerAfter, ghostBefore[i], ghostAfter)) continue;

                if (this.powerTimer > 0) {
                    this.eatGhost(ghost);
                } else {
                    this.loseLife();
                    return;
                }
            }
        }

        update(delta) {
            if (!Number.isFinite(delta) || delta <= 0) return;
            delta = Math.min(delta, 0.1);

            if (this.state === 'dying') {
                this.deathTimer -= delta;
                if (this.deathTimer <= 0) {
                    if (this.lives <= 0) {
                        this.state = 'lost';
                        this.emit('lose', { score: this.score });
                    } else {
                        this.resetPositions();
                        this.state = 'playing';
                        this.emit('respawn', { lives: this.lives });
                    }
                }
                return;
            }
            if (this.state !== 'playing') return;

            this.elapsed += delta;
            if (this.powerTimer > 0) {
                this.powerTimer = Math.max(0, this.powerTimer - delta);
                if (this.powerTimer === 0) {
                    this.ghostCombo = 0;
                    this.ghosts.forEach(function (ghost) { ghost.frightened = false; });
                    this.emit('powerEnd');
                }
            }

            var playerBefore = this.getPosition(this.player);
            var ghostBefore = this.ghosts.map(function (ghost) { return this.getPosition(ghost); }, this);
            this.advanceActor(this.player, delta, this.choosePlayerDirection.bind(this), this.collectAtPlayer.bind(this));
            if (this.state !== 'playing') return;

            for (var i = 0; i < this.ghosts.length; i += 1) {
                var ghost = this.ghosts[i];
                ghost.frightened = this.powerTimer > 0;
                if (ghost.eaten) continue;
                this.advanceActor(ghost, delta, this.chooseGhostDirection.bind(this), null);
            }
            this.checkCollisions(playerBefore, ghostBefore);
        }

        getSnapshot() {
            return {
                state: this.state,
                score: this.score,
                lives: this.lives,
                remainingDots: this.remainingDots,
                totalDots: this.totalDots,
                powerTimer: this.powerTimer,
                player: this.getPosition(this.player),
                ghosts: this.ghosts.map(this.getPosition.bind(this))
            };
        }
    }

    return {
        PacmanGame: PacmanGame,
        LEVEL_1_MAP: LEVEL_1_MAP,
        DIRECTIONS: DIRECTIONS,
        cellKey: cellKey,
        normalizeDirection: normalizeDirection,
        resolveDirection: resolveDirection,
        actorsTouch: actorsTouch
    };
}));
