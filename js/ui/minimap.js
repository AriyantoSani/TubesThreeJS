(function (root) {
    'use strict';

    class Minimap {
        constructor(game, canvas) {
            this.game = game;
            this.canvas = canvas;
            this.context = canvas ? canvas.getContext('2d') : null;
            this.lastDrawTime = -Infinity;
        }

        draw() {
            if (!this.context) return;
            var now = performance.now();
            if (now - this.lastDrawTime < 50) return;
            this.lastDrawTime = now;

            var game = this.game;
            var canvas = this.canvas;
            var context = this.context;
            var width = canvas.width;
            var height = canvas.height;
            var padding = 8;
            var cellSize = Math.min((width - padding * 2) / game.width, (height - padding * 2) / game.height);
            var offsetX = (width - cellSize * game.width) / 2;
            var offsetY = (height - cellSize * game.height) / 2;

            context.clearRect(0, 0, width, height);
            context.fillStyle = '#070d20';
            context.fillRect(0, 0, width, height);
            context.fillStyle = '#0d1730';
            context.fillRect(offsetX, offsetY, cellSize * game.width, cellSize * game.height);

            for (var y = 0; y < game.height; y += 1) {
                for (var x = 0; x < game.width; x += 1) {
                    if (game.cells[y][x] !== '#') continue;
                    context.fillStyle = '#46536e';
                    context.fillRect(offsetX + x * cellSize, offsetY + y * cellSize, cellSize + 0.4, cellSize + 0.4);
                }
            }

            game.dots.forEach(function (dot) {
                context.beginPath();
                context.fillStyle = dot.type === 'power' ? '#ff8ba7' : '#ffe6a3';
                context.arc(offsetX + (dot.x + 0.5) * cellSize, offsetY + (dot.y + 0.5) * cellSize, cellSize * (dot.type === 'power' ? 0.2 : 0.09), 0, Math.PI * 2);
                context.fill();
            });

            var ghostColors = ['#ff5c7a', '#62e6ff', '#ffa64d', '#b58cff'];
            game.ghosts.forEach(function (ghost, index) {
                if (ghost.eaten) return;
                var position = game.getPosition(ghost);
                context.beginPath();
                context.fillStyle = ghostColors[index % ghostColors.length];
                context.arc(offsetX + (position.x + 0.5) * cellSize, offsetY + (position.y + 0.5) * cellSize, cellSize * 0.28, 0, Math.PI * 2);
                context.fill();
            });

            var playerPosition = game.getPosition(game.player);
            var playerX = offsetX + (playerPosition.x + 0.5) * cellSize;
            var playerY = offsetY + (playerPosition.y + 0.5) * cellSize;
            var direction = game.player.direction;
            var angle = direction.x === 0 && direction.y === 0 ? -Math.PI / 2 : Math.atan2(direction.y, direction.x);
            context.save();
            context.translate(playerX, playerY);
            context.rotate(angle);
            context.beginPath();
            context.fillStyle = '#ffd84d';
            context.strokeStyle = '#fff3b0';
            context.lineWidth = 1.5;
            context.arc(0, 0, cellSize * 0.34, 0, Math.PI * 2);
            context.fill();
            context.stroke();
            context.beginPath();
            context.moveTo(cellSize * 0.48, 0);
            context.lineTo(cellSize * 0.12, -cellSize * 0.18);
            context.lineTo(cellSize * 0.12, cellSize * 0.18);
            context.closePath();
            context.fillStyle = '#171407';
            context.fill();
            context.restore();
        }
    }

    root.PacmanUI.Minimap = Minimap;
}(typeof globalThis !== 'undefined' ? globalThis : this));
