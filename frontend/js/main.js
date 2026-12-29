import { Game } from './engine/Game.js';
import { SoundManager } from './engine/SoundManager.js';
import { TitleScene } from './scenes/TitleScene.js';
import { PlayScene } from './scenes/PlayScene.js';
import { MenuController } from './ui/MenuController.js';
import { DashboardModal } from './ui/DashboardModal.js';
import { fetchHealth } from './services/api.js';
import { recordGameResult } from './services/progressStore.js';
import { formatDMS } from './utils/angles.js';

const canvas = document.getElementById('game-canvas');
const sceneLabel = document.getElementById('scene-label');
const readoutDms = document.getElementById('readout-dms');

const playBtn = document.getElementById('play-btn');
const pauseBtn = document.getElementById('pause-btn');
const resetBtn = document.getElementById('reset-btn');
const nextLevelBtn = document.getElementById('next-level-btn');
const exitMenuBtn = document.getElementById('exit-menu-btn');
const sidebarSoundBtn = document.getElementById('sidebar-sound-btn');
const sidebarDashboardBtn = document.getElementById('sidebar-dashboard-btn');
const menuDashboardBtn = document.getElementById('menu-dashboard-btn');
const healthBtn = document.getElementById('health-btn');

const fogInput = document.getElementById('fog-input');
const fogValue = document.getElementById('fog-value');
const zonesInput = document.getElementById('zones-input');
const zonesValue = document.getElementById('zones-value');

const serverStatus = document.getElementById('server-status');
const dbStatus = document.getElementById('db-status');
const systemMessage = document.getElementById('system-message');

// Core systems
const sound = new SoundManager();
const game = new Game(canvas);
const titleScene = new TitleScene();
const playScene = new PlayScene();

game.scenes.register('title', titleScene);
game.scenes.register('play', playScene);
game.scenes.switchTo('title');
game.start();

function syncSoundLabel() {
  sidebarSoundBtn.textContent = `Sound: ${sound.enabled ? 'ON' : 'OFF'}`;
  const menuMeta = document.getElementById('menu-sound-meta');
  if (menuMeta) menuMeta.textContent = sound.enabled ? 'ON' : 'OFF';
  const toggle = document.getElementById('settings-sound-toggle');
  if (toggle) toggle.checked = sound.enabled;
}

const dashboard = new DashboardModal({ sound });

if (menuDashboardBtn) {
  menuDashboardBtn.addEventListener('click', () => {
    sound.playClick();
    dashboard.open();
  });
}

if (sidebarDashboardBtn) {
  sidebarDashboardBtn.addEventListener('click', () => {
    sound.playClick();
    dashboard.open();
  });
}

const menu = new MenuController({
  game,
  playScene,
  titleScene,
  sound,
  onStateChange(type, payload) {
    if (type === 'fog') {
      fogInput.value = String(payload);
      fogValue.textContent = `${Math.round(payload * 100)}%`;
    }
    syncSoundLabel();
  },
});

// Engine events
game.events.on('scene:changed', ({ name }) => {
  const isPlay = name === 'play';
  sceneLabel.textContent = `Scene: ${isPlay ? 'Active Play' : 'Main Menu'}`;
  pauseBtn.textContent = game.paused ? 'Resume' : 'Pause';
  menu.setVisible(!isPlay);

  if (isPlay) {
    fogInput.value = String(playScene.fog.density);
    fogValue.textContent = `${Math.round(playScene.fog.density * 100)}%`;
    const settingsFog = document.getElementById('settings-fog-input');
    const settingsFogVal = document.getElementById('settings-fog-value');
    if (settingsFog) settingsFog.value = String(playScene.fog.density);
    if (settingsFogVal) settingsFogVal.textContent = `${Math.round(playScene.fog.density * 100)}%`;
  }
});

game.events.on('menu:startRequest', () => {
  sound.startAmbience();
  sound.playClick();
  menu.startLevel(playScene.levelIndex);
});

game.events.on('engine:pause', ({ paused }) => {
  pauseBtn.textContent = paused ? 'Resume' : 'Pause';
});

game.events.on('beacon:activated', ({ id, bonus }) => {
  sound.playBeaconLock();
  systemMessage.textContent =
    bonus > 0
      ? `Beacon ${id} locked! (+250, precision bonus +${bonus})`
      : `Beacon ${id} locked and activated (+250).`;
});

game.events.on('beacon:selected', ({ id }) => {
  sound.playHover();
  systemMessage.textContent = `Target beacon set to ${id}.`;
});

game.events.on('laser:toggled', ({ active }) => {
  sound.playLaserToggle(active);
  systemMessage.textContent = active ? 'Laser connection active.' : 'Laser connection on standby.';
});

game.events.on('penalty:applied', ({ reason }) => {
  sound.playPenalty();
  systemMessage.textContent =
    reason === 'shadow'
      ? 'Penalty: beacon is outside spotlight illumination.'
      : 'Penalty: cannot place instrument inside obstacle.';
});

game.events.on('theodolite:moved', ({ x, y }) => {
  sound.playClick();
  systemMessage.textContent = `Theodolite repositioned (${Math.round(x)}, ${Math.round(y)}).`;
});

game.events.on('level:complete', async ({ name, score }) => {
  sound.playVictory();
  const res = await recordGameResult({
    levelId: playScene.level.id,
    levelName: name,
    score: score ?? playScene.score,
    precisionBonus: playScene.precisionBonus,
    penalties: playScene.penalties,
    beaconsConnected: playScene.level.getActivatedCount(),
    beaconsTotal: playScene.level.beacons.length,
    completed: true,
    durationSeconds:
      playScene.level.timeLimit > 0
        ? Math.max(0, Math.round(playScene.level.timeLimit - playScene.timeRemaining))
        : null,
  });
  systemMessage.textContent = `${name} completed! Score: ${score ?? 0} (saved to ${res.storage}).`;
});

game.events.on('level:failed', async ({ name, score }) => {
  sound.playFailure();
  const res = await recordGameResult({
    levelId: playScene.level.id,
    levelName: name,
    score: score ?? playScene.score,
    precisionBonus: playScene.precisionBonus,
    penalties: playScene.penalties,
    beaconsConnected: playScene.level.getActivatedCount(),
    beaconsTotal: playScene.level.beacons.length,
    completed: false,
    durationSeconds: playScene.level.timeLimit || null,
  });
  systemMessage.textContent = `${name} failed — time expired. Score: ${score ?? 0} (saved to ${res.storage}).`;
});

// Header telemetry sync
setInterval(() => {
  if (game.scenes.activeScene === playScene && playScene.level?.theodolite) {
    const az = playScene.level.theodolite.getAzimuthDeg();
    const active = playScene.level.getActivatedCount();
    const total = playScene.level.beacons.length;
    readoutDms.textContent = `AZ ${formatDMS(az, { padDeg: 3 })} | BEACONS ${active}/${total}`;
  } else {
    readoutDms.textContent = `FPS ${game.fps} | READY`;
  }
}, 150);

// Sidebar controls
playBtn.addEventListener('click', () => {
  sound.startAmbience();
  sound.playClick();
  menu.startLevel(playScene.levelIndex);
});

pauseBtn.addEventListener('click', () => {
  if (game.scenes.activeScene !== playScene) return;
  sound.playClick();
  game.togglePause();
});

resetBtn.addEventListener('click', () => {
  sound.playClick();
  if (game.scenes.activeScene !== playScene) {
    menu.startLevel(0);
    return;
  }
  playScene.resetLevel();
  systemMessage.textContent = 'Level reset.';
});

nextLevelBtn.addEventListener('click', () => {
  sound.playClick();
  if (game.scenes.activeScene !== playScene) {
    menu.startLevel(0);
    return;
  }
  playScene.nextLevel();
  fogInput.value = String(playScene.fog.density);
  fogValue.textContent = `${Math.round(playScene.fog.density * 100)}%`;
});

exitMenuBtn.addEventListener('click', () => {
  sound.playClick();
  menu.exitToMenu();
  systemMessage.textContent = 'Returned to main menu.';
});

sidebarSoundBtn.addEventListener('click', () => {
  sound.startAmbience();
  sound.toggle();
  syncSoundLabel();
});

fogInput.addEventListener('input', () => {
  const val = Number.parseFloat(fogInput.value);
  playScene.fog.density = val;
  titleScene.fog.density = val * 0.85;
  fogValue.textContent = `${Math.round(val * 100)}%`;
  const settingsFog = document.getElementById('settings-fog-input');
  const settingsFogVal = document.getElementById('settings-fog-value');
  if (settingsFog) settingsFog.value = String(val);
  if (settingsFogVal) settingsFogVal.textContent = `${Math.round(val * 100)}%`;
});

zonesInput.addEventListener('input', () => {
  const val = Number.parseInt(zonesInput.value, 10);
  zonesValue.textContent = String(val);
  if (playScene.level?.theodolite) {
    playScene.level.theodolite.fresnelZones = val;
  }
});

function setBadge(el, text, variant) {
  el.textContent = text;
  el.className = `status-badge status-${variant}`;
}

async function checkSystemHealth() {
  setBadge(serverStatus, 'Server: checking…', 'pending');
  setBadge(dbStatus, 'MySQL: checking…', 'pending');

  try {
    const health = await fetchHealth();
    setBadge(serverStatus, 'Server: online', 'ok');
    if (health.database?.connected) {
      setBadge(dbStatus, 'MySQL: connected', 'ok');
      systemMessage.textContent = `API healthy. Connected to MySQL "${health.database.database}".`;
    } else {
      setBadge(dbStatus, 'MySQL: standby', 'warn');
      systemMessage.textContent = `API healthy. MySQL standby (${health.database?.error || 'unavailable'}).`;
    }
  } catch (error) {
    setBadge(serverStatus, 'Server: offline', 'err');
    setBadge(dbStatus, 'MySQL: unknown', 'err');
    systemMessage.textContent = `Health check failed: ${error.message}`;
  }
}

healthBtn.addEventListener('click', checkSystemHealth);
syncSoundLabel();
checkSystemHealth();
