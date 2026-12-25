(function (root) {
    'use strict';

    class GameHUD {
        constructor(game) {
            this.game = game;
            this.lastOverlayState = null;
            this.toastTimer = null;
            this.elements = {
                container: document.getElementById('game-container'),
                score: document.getElementById('score'),
                lives: document.getElementById('lives'),
                dots: document.getElementById('dots'),
                powerStatus: document.getElementById('power-status'),
                powerBar: document.getElementById('power-bar'),
                gameStatus: document.getElementById('game-status'),
                pauseButton: document.getElementById('pause-button'),
                soundButton: document.getElementById('sound-button'),
                helpButton: document.getElementById('help-button'),
                cameraButton: document.getElementById('camera-button'),
                startScreen: document.getElementById('start-screen'),
                startButton: document.getElementById('start-button'),
                pauseScreen: document.getElementById('pause-screen'),
                resumeButton: document.getElementById('resume-button'),
                pauseRestartButton: document.getElementById('pause-restart-button'),
                endScreen: document.getElementById('end-screen'),
                endKicker: document.getElementById('end-kicker'),
                endTitle: document.getElementById('end-title'),
                endMessage: document.getElementById('end-message'),
                endScore: document.getElementById('end-score'),
                restartButton: document.getElementById('restart-button'),
                helpScreen: document.getElementById('help-screen'),
                closeHelpButton: document.getElementById('close-help-button'),
                helpDoneButton: document.getElementById('help-done-button'),
                toast: document.getElementById('toast')
            };
        }

        setText(element, value) {
            if (element && element.textContent !== String(value)) element.textContent = String(value);
        }

        showToast(message) {
            var toast = this.elements.toast;
            if (!toast) return;
            toast.textContent = message;
            toast.classList.add('is-visible');
            window.clearTimeout(this.toastTimer);
            this.toastTimer = window.setTimeout(function () {
                toast.classList.remove('is-visible');
            }, 2200);
        }

        invalidateOverlay() {
            this.lastOverlayState = null;
        }

        update() {
            var game = this.game;
            var elements = this.elements;
            this.setText(elements.score, String(game.score).padStart(6, '0'));
            this.setText(elements.lives, game.lives);
            this.setText(elements.dots, game.remainingDots + ' / ' + game.totalDots);
            var powered = game.powerTimer > 0;
            this.setText(elements.powerStatus, powered ? game.powerTimer.toFixed(1) + ' s' : 'Siap');
            if (elements.powerBar) elements.powerBar.style.width = Math.min(100, game.powerTimer / game.options.powerDuration * 100) + '%';

            var status = 'Tekan Main untuk mulai';
            if (game.state === 'playing') status = powered ? 'Power mode aktif — buru ghost!' : 'Jelajahi maze dan kumpulkan dot';
            if (game.state === 'paused') status = 'Permainan dijeda';
            if (game.state === 'dying') status = 'Nyawa hilang — menyiapkan respawn';
            if (game.state === 'won') status = 'Maze bersih!';
            if (game.state === 'lost') status = 'Nyawa habis — coba lagi';
            this.setText(elements.gameStatus, status);
            this.setText(elements.pauseButton, game.state === 'paused' ? '▶' : 'Ⅱ');
            elements.pauseButton.setAttribute('aria-label', game.state === 'paused' ? 'Lanjutkan permainan' : 'Jeda permainan');
        }

        updateOverlay() {
            var game = this.game;
            var elements = this.elements;
            if (this.lastOverlayState === game.state) return;
            this.lastOverlayState = game.state;
            elements.startScreen.hidden = game.state !== 'ready';
            elements.pauseScreen.hidden = game.state !== 'paused';
            var ended = game.state === 'won' || game.state === 'lost';
            elements.endScreen.hidden = !ended;
            if (!ended) return;

            var won = game.state === 'won';
            this.setText(elements.endKicker, won ? 'LEVEL COMPLETE' : 'GAME OVER');
            this.setText(elements.endTitle, won ? 'Maze bersih!' : 'Waktunya coba lagi.');
            this.setText(elements.endMessage, won ? 'Kamu berhasil membersihkan semua dot dan menyelamatkan maze.' : 'Ghost terlalu cepat kali ini. Atur strategi dan main lagi.');
            this.setText(elements.endScore, String(game.score).padStart(6, '0'));
        }

        setSoundEnabled(enabled) {
            var button = this.elements.soundButton;
            button.setAttribute('aria-pressed', String(enabled));
            button.textContent = enabled ? '♪' : '×';
            button.title = enabled ? 'Matikan suara' : 'Aktifkan suara';
        }

        setCameraMode(mode) {
            var button = this.elements.cameraButton;
            if (!button) return;
            var follow = mode === 'follow';
            button.textContent = follow ? '⌖' : '▣';
            button.title = follow ? 'Kamera overview (C)' : 'Kamera follow Pac-Man (C)';
            button.setAttribute('aria-label', button.title);
        }
    }

    root.PacmanUI = { GameHUD: GameHUD };
}(typeof globalThis !== 'undefined' ? globalThis : this));
