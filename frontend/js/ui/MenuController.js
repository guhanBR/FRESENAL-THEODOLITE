export class MenuController {
  constructor({ game, playScene, titleScene, sound, onStateChange }) {
    this.game = game;
    this.playScene = playScene;
    this.titleScene = titleScene;
    this.sound = sound;
    this.onStateChange = onStateChange || (() => {});

    this.overlay = document.getElementById('menu-overlay');
    this.views = {
      main: document.getElementById('menu-view-main'),
      levels: document.getElementById('menu-view-levels'),
      howto: document.getElementById('menu-view-howto'),
      settings: document.getElementById('menu-view-settings'),
    };
    this.toastEl = document.getElementById('menu-toast');
    this.levelGrid = document.getElementById('level-grid');

    this.soundToggleBtn = document.getElementById('menu-sound-btn');
    this.soundMeta = document.getElementById('menu-sound-meta');

    this.settingsSoundToggle = document.getElementById('settings-sound-toggle');
    this.settingsVolumeInput = document.getElementById('settings-volume-input');
    this.settingsVolumeValue = document.getElementById('settings-volume-value');
    this.settingsFogInput = document.getElementById('settings-fog-input');
    this.settingsFogValue = document.getElementById('settings-fog-value');
    this.settingsDebugToggle = document.getElementById('settings-debug-toggle');

    this._toastTimer = null;

    this._renderLevelCards();
    this._bindButtons();
    this._syncSoundUI();
    this.showView('main');
  }

  _renderLevelCards() {
    this.levelGrid.innerHTML = '';
    this.playScene.levels.forEach((level, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-card';
      btn.innerHTML = `
        <span class="level-card-title">${level.name}</span>
        <span class="level-card-meta">Beacons: ${level.beaconDefs.length} &nbsp;|&nbsp; Fog: ${Math.round(level.fogDensity * 100)}%</span>
      `;
      btn.addEventListener('mouseenter', () => this.sound.playHover());
      btn.addEventListener('click', () => {
        this.sound.startAmbience();
        this.sound.playClick();
        this.startLevel(index);
      });
      this.levelGrid.appendChild(btn);
    });
  }

  _bindButtons() {
    // Attach subtle hover chime to all menu buttons
    this.overlay.querySelectorAll('.menu-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => this.sound.playHover());
    });

    // Main menu navigation
    document.getElementById('menu-start-btn').addEventListener('click', () => {
      this.sound.startAmbience();
      this.sound.playClick();
      this.startLevel(this.playScene.levelIndex);
    });

    document.getElementById('menu-levels-btn').addEventListener('click', () => {
      this.sound.playClick();
      this.showView('levels');
    });

    document.getElementById('menu-howto-btn').addEventListener('click', () => {
      this.sound.playClick();
      this.showView('howto');
    });

    document.getElementById('menu-settings-btn').addEventListener('click', () => {
      this.sound.playClick();
      this.showView('settings');
    });

    this.soundToggleBtn.addEventListener('click', () => {
      this.sound.startAmbience();
      this.sound.toggle();
      this._syncSoundUI();
    });

    document.getElementById('menu-exit-btn').addEventListener('click', () => {
      this.sound.playClick();
      this.showView('main');
      this.game.paused = false;
      this.game.scenes.switchTo('title');
      this.showToast('Returned to main menu.');
      this.onStateChange('title');
    });

    // Back buttons
    this.overlay.querySelectorAll('[data-menu-back]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.playClick();
        this.showView('main');
      });
    });

    // Settings controls
    this.settingsSoundToggle.addEventListener('change', () => {
      this.sound.startAmbience();
      this.sound.setEnabled(this.settingsSoundToggle.checked);
      this._syncSoundUI();
      if (this.sound.enabled) this.sound.playClick();
    });

    this.settingsVolumeInput.addEventListener('input', () => {
      const vol = Number.parseFloat(this.settingsVolumeInput.value);
      this.sound.setVolume(vol);
      this.settingsVolumeValue.textContent = `${Math.round(vol * 100)}%`;
    });

    this.settingsFogInput.addEventListener('input', () => {
      const val = Number.parseFloat(this.settingsFogInput.value);
      this.playScene.fog.density = val;
      this.titleScene.fog.density = val * 0.85;
      this.settingsFogValue.textContent = `${Math.round(val * 100)}%`;
      this.onStateChange('fog', val);
    });

    this.settingsDebugToggle.addEventListener('change', () => {
      this.playScene.hud.showDebug = this.settingsDebugToggle.checked;
    });
  }

  _syncSoundUI() {
    const enabled = this.sound.enabled;
    this.soundMeta.textContent = enabled ? 'ON' : 'OFF';
    this.settingsSoundToggle.checked = enabled;
    this.settingsVolumeValue.textContent = `${Math.round(this.sound.volume * 100)}%`;
  }

  showView(name) {
    Object.entries(this.views).forEach(([key, el]) => {
      el.classList.toggle('is-hidden', key !== name);
    });
  }

  setVisible(visible) {
    this.overlay.classList.toggle('is-hidden', !visible);
    if (visible) {
      this.showView('main');
    }
  }

  startLevel(index) {
    this.game.paused = false;
    this.setVisible(false);
    this.game.scenes.switchTo('play', { levelIndex: index });
    this.onStateChange('play', index);
  }

  exitToMenu() {
    this.game.paused = false;
    this.game.scenes.switchTo('title');
    this.setVisible(true);
    this.onStateChange('title');
  }

  showToast(message) {
    this.toastEl.textContent = message;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.toastEl.textContent = '';
    }, 2600);
  }
}
