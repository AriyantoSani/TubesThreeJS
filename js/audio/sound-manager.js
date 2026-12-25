(function (root) {
    'use strict';

    class SoundManager {
        constructor() {
            this.enabled = true;
            this.cache = {};
            this.files = {
                beginning: 'sounds/pacman_beginning.mp3',
                chomp: 'sounds/pacman_chomp.mp3',
                death: 'sounds/pacman_death.mp3',
                ghost: 'sounds/pacman_eatghost.mp3',
                win: 'sounds/win.mp3',
                lose: 'sounds/lose.mp3'
            };
        }

        play(name, volume) {
            if (!this.enabled || !this.files[name] || typeof Audio === 'undefined') return;
            if (!this.cache[name]) {
                this.cache[name] = new Audio(this.files[name]);
                this.cache[name].preload = 'auto';
            }
            var audio = this.cache[name];
            try {
                audio.currentTime = 0;
            } catch (error) {
                // Some browsers require metadata before currentTime can be set.
            }
            audio.volume = typeof volume === 'number' ? volume : 0.32;
            var playback = audio.play();
            if (playback && playback.catch) playback.catch(function () {});
        }

        toggle() {
            this.enabled = !this.enabled;
            if (this.enabled) this.play('chomp', 0.18);
            return this.enabled;
        }
    }

    root.PacmanAudio = { SoundManager: SoundManager };
}(typeof globalThis !== 'undefined' ? globalThis : this));
