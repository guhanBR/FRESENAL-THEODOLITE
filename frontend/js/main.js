import { Game } from './engine/Game.js';
import { TitleScene } from './scenes/TitleScene.js';
import { PlayScene } from './scenes/PlayScene.js';
import { fetchHealth } from './services/api.js';
import { formatDMS } from './utils/angles.js';

const canvas = document.getElementById('game-canvas');
const sceneLabel = document.getElementById('scene-label');
const readoutDms = document.getElementById('readout-dms');

const playBtn = document.getElementById('play-btn');
const pauseBtn = document.getElementById('pause-btn');
const resetBtn = document.getElementById('reset-btn');
const nextLevelBtn = document.getElementById('next-level-btn');
const healthBtn = document.getElementById('health-btn');

const fogInput = document.getElementById('fog-input');
const fogValue = document.getElementById('fog-value');
const zonesInput = document.getElementById('zones-input');
const zonesValue = document.getElementById('zones-value');

const serverStatus = document.getElementById('server-status');
const dbStatus = document.getElementById('db-status');
const systemMessage = document.getElementById('system-message');

// Initialize core 2D engine
const game = new Game(canvas);
const titleScene = new TitleScene();
const playScene = new PlayScene();

game.scenes.register('title', titleScene);
game.scenes.register('play', playScene);
game.scenes.switchTo('title');
game.start();

// Engine event bindings
game.events.on('scene:changed', ({ name }) => {
  sceneLabel.textContent = `Scene: ${name === 'play' ? 'Active Play' : 'Title'}`;
  pauseBtn.textContent = game.paused ? 'Resume' : 'Pause';
  if (name === 'play') {
    fogInput.value = String(playScene.fog.density);
    fogValue.textContent = `${Math.round(playScene.fog.density * 100)}%`;
  }
});

game.events.on('engine:pause', ({ paused }) => {
  pauseBtn.textContent = paused ? 'Resume' : 'Pause';
});

game.events.on('beacon:activated', ({ id }) => {
  systemMessage.textContent = `Beacon ${id} locked and activated.`;
});

game.events.on('level:complete', ({ name }) => {
  systemMessage.textContent = `${name} cleared! All beacons aligned.`;
});

// Sync header telemetry at a gentle interval (decoupled from 60fps loop)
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

// UI controls
playBtn.addEventListener('click', () => {
  game.paused = false;
  pauseBtn.textContent = 'Pause';
  game.scenes.switchTo('play', { levelIndex: playScene.levelIndex });
});

pauseBtn.addEventListener('click', () => {
  if (game.scenes.activeScene !== playScene) return;
  game.togglePause();
});

resetBtn.addEventListener('click', () => {
  if (game.scenes.activeScene !== playScene) {
    game.scenes.switchTo('play', { levelIndex: 0 });
    return;
  }
  playScene.resetLevel();
  systemMessage.textContent = 'Level reset.';
});

nextLevelBtn.addEventListener('click', () => {
  if (game.scenes.activeScene !== playScene) {
    game.scenes.switchTo('play', { levelIndex: 0 });
    return;
  }
  playScene.nextLevel();
  fogInput.value = String(playScene.fog.density);
  fogValue.textContent = `${Math.round(playScene.fog.density * 100)}%`;
});

fogInput.addEventListener('input', () => {
  const val = Number.parseFloat(fogInput.value);
  playScene.fog.density = val;
  titleScene.fog.density = val;
  fogValue.textContent = `${Math.round(val * 100)}%`;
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
checkSystemHealth();
