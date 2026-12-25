(function (root) {
    'use strict';

    function showFatalError(message) {
        var card = document.querySelector('#start-screen .overlay-card');
        if (!card) return;
        card.innerHTML = '<span class="panel-kicker">WEBGL / ERROR</span>' +
            '<h1>Game belum bisa jalan.</h1>' +
            '<p class="overlay-lead"></p>' +
            '<button class="primary-button" type="button" onclick="location.reload()">Muat ulang</button>';
        card.querySelector('.overlay-lead').textContent = message;
    }

    if (!root.THREE || !root.PacmanCore || !root.PacmanRender || !root.PacmanUI || !root.PacmanUI.Minimap || !root.PacmanAudio) {
        showFatalError('Modul game, renderer, UI, atau audio tidak berhasil dimuat.');
        return;
    }

    var game = new root.PacmanCore.PacmanGame(root.PacmanCore.LEVEL_1_MAP);
    var hud = new root.PacmanUI.GameHUD(game);
    var soundManager = new root.PacmanAudio.SoundManager();
    var elements = hud.elements;
    var sceneRenderer = null;
    var minimap = null;
    var previousFrameTime = 0;
    var helpPausedGame = false;

    function processEvents(events) {
        events.forEach(function (event) {
            if (event.type === 'dot') soundManager.play('chomp', 0.14);
            if (event.type === 'power') {
                soundManager.play('ghost', 0.28);
                hud.showToast('POWER MODE! Sentuh ghost untuk mendapat poin.');
            }
            if (event.type === 'ghost') {
                soundManager.play('ghost', 0.32);
                hud.showToast('+' + event.points + ' poin • Ghost tertangkap!');
            }
            if (event.type === 'death') {
                soundManager.play('death', 0.35);
                hud.showToast('Nyawa berkurang. Siap-siap respawn!');
            }
            if (event.type === 'respawn') hud.showToast('Nyawa tersisa ' + event.lives + '. Ayo lanjut!');
            if (event.type === 'win') soundManager.play('win', 0.4);
            if (event.type === 'lose') soundManager.play('lose', 0.4);
        });
    }

    function startGame() {
        if (game.state === 'won' || game.state === 'lost') game.restart();
        else game.start();
        elements.helpScreen.hidden = true;
        hud.invalidateOverlay();
        soundManager.play('beginning', 0.24);
        if (sceneRenderer) sceneRenderer.snapCamera();
        hud.updateOverlay();
    }

    function restartGame() {
        game.restart();
        elements.helpScreen.hidden = true;
        hud.invalidateOverlay();
        soundManager.play('beginning', 0.24);
        if (sceneRenderer) sceneRenderer.snapCamera();
        hud.updateOverlay();
    }

    function togglePause() {
        if (game.state !== 'playing' && game.state !== 'paused') return;
        game.togglePause();
        hud.invalidateOverlay();
        hud.updateOverlay();
    }

    function openHelp() {
        helpPausedGame = game.state === 'playing';
        if (helpPausedGame) game.state = 'paused';
        elements.helpScreen.hidden = false;
        hud.invalidateOverlay();
        hud.updateOverlay();
    }

    function closeHelp() {
        elements.helpScreen.hidden = true;
        if (helpPausedGame && game.state === 'paused') game.state = 'playing';
        helpPausedGame = false;
        hud.invalidateOverlay();
        hud.updateOverlay();
    }

    function toggleSound() {
        hud.setSoundEnabled(soundManager.toggle());
    }

    function toggleCameraMode() {
        if (!sceneRenderer) return;
        var mode = sceneRenderer.toggleCameraMode();
        hud.setCameraMode(mode);
        hud.showToast(mode === 'follow' ? 'Kamera follow Pac-Man aktif.' : 'Overview maze aktif.');
    }

    function resolveDirection(directionName) {
        var cameraMode = sceneRenderer ? sceneRenderer.getCameraMode() : 'overview';
        return root.PacmanCore.resolveDirection(directionName, game.player.direction, cameraMode);
    }

    function bindUi() {
        elements.startButton.addEventListener('click', startGame);
        elements.restartButton.addEventListener('click', restartGame);
        elements.pauseRestartButton.addEventListener('click', restartGame);
        elements.resumeButton.addEventListener('click', function () {
            game.start();
            hud.invalidateOverlay();
            hud.updateOverlay();
        });
        elements.pauseButton.addEventListener('click', togglePause);
        if (elements.cameraButton) elements.cameraButton.addEventListener('click', toggleCameraMode);
        elements.soundButton.addEventListener('click', toggleSound);
        elements.helpButton.addEventListener('click', openHelp);
        elements.closeHelpButton.addEventListener('click', closeHelp);
        elements.helpDoneButton.addEventListener('click', closeHelp);

        document.querySelectorAll('[data-direction]').forEach(function (button) {
            function handleDirection(event) {
                event.preventDefault();
                if (game.state === 'ready') startGame();
                game.setDirection(resolveDirection(button.getAttribute('data-direction')));
            }
            button.addEventListener('pointerdown', handleDirection);
            button.addEventListener('click', function (event) {
                if (event.detail === 0) handleDirection(event);
            });
        });

        document.addEventListener('keydown', function (event) {
            var key = event.key.toLowerCase();
            if (key === 'escape') {
                if (!elements.helpScreen.hidden) closeHelp();
                else togglePause();
                event.preventDefault();
                return;
            }
            if (!elements.helpScreen.hidden) return;
            if (key === 'p') {
                togglePause();
                event.preventDefault();
                return;
            }
            if (key === 'r') {
                restartGame();
                event.preventDefault();
                return;
            }
            if (key === 'c') {
                toggleCameraMode();
                event.preventDefault();
                return;
            }
            if (key === 'enter' || key === ' ') {
                if (game.state === 'ready' || game.state === 'won' || game.state === 'lost') startGame();
                else if (game.state === 'paused') {
                    game.start();
                    hud.invalidateOverlay();
                    hud.updateOverlay();
                }
                event.preventDefault();
                return;
            }
            var directions = {
                arrowup: 'up', w: 'up',
                arrowdown: 'down', s: 'down',
                arrowleft: 'left', a: 'left',
                arrowright: 'right', d: 'right'
            };
            if (directions[key]) {
                if (game.state === 'ready') startGame();
                game.setDirection(resolveDirection(directions[key]));
                event.preventDefault();
            }
        });

        root.addEventListener('resize', function () {
            if (sceneRenderer) sceneRenderer.resize();
        });
        document.addEventListener('visibilitychange', function () {
            if (document.hidden && game.state === 'playing') {
                game.state = 'paused';
                hud.invalidateOverlay();
                hud.updateOverlay();
            }
        });
    }

    function animate(now) {
        var delta = previousFrameTime ? Math.min((now - previousFrameTime) / 1000, 0.05) : 0;
        previousFrameTime = now;
        if (game.state === 'playing' || game.state === 'dying') {
            game.update(delta);
            processEvents(game.consumeEvents());
        }
        if (sceneRenderer) {
            sceneRenderer.update(delta);
            sceneRenderer.render();
        }
        hud.update();
        hud.updateOverlay();
        if (minimap) minimap.draw();
        root.requestAnimationFrame(animate);
    }

    try {
        sceneRenderer = root.PacmanRender.createSceneRenderer(game, elements.container);
        minimap = new root.PacmanUI.Minimap(game, document.getElementById('minimap'));
        sceneRenderer.buildWorld();
        bindUi();
        sceneRenderer.resize();
        hud.setSoundEnabled(soundManager.enabled);
        hud.setCameraMode('follow');
        hud.update();
        hud.updateOverlay();
        sceneRenderer.update(0);
        sceneRenderer.render();
        minimap.draw();
        root.requestAnimationFrame(animate);
    } catch (error) {
        console.error(error);
        showFatalError('WebGL tidak tersedia atau ada aset yang gagal dimuat. Coba buka melalui local server.');
    }
}(typeof globalThis !== 'undefined' ? globalThis : this));
