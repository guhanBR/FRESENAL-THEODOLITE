import { TheodoliteCanvas } from './canvas/theodoliteCanvas.js';
import { fetchHealth } from './services/api.js';
import { formatDMS } from './utils/angles.js';

const canvasEl = document.getElementById('theodolite-canvas');
const azimuthInput = document.getElementById('azimuth-input');
const elevationInput = document.getElementById('elevation-input');
const zonesInput = document.getElementById('zones-input');
const scaleInput = document.getElementById('scale-input');

const azimuthValue = document.getElementById('azimuth-value');
const elevationValue = document.getElementById('elevation-value');
const zonesValue = document.getElementById('zones-value');
const scaleValue = document.getElementById('scale-value');
const readoutDms = document.getElementById('readout-dms');

const serverStatus = document.getElementById('server-status');
const dbStatus = document.getElementById('db-status');
const systemMessage = document.getElementById('system-message');

const resetBtn = document.getElementById('reset-btn');
const healthBtn = document.getElementById('health-btn');

const viewport = new TheodoliteCanvas(canvasEl);

function updateReadouts() {
  const azimuth = Number.parseFloat(azimuthInput.value);
  const elevation = Number.parseFloat(elevationInput.value);
  const zones = Number.parseInt(zonesInput.value, 10);
  const scale = Number.parseFloat(scaleInput.value);

  azimuthValue.textContent = `${azimuth.toFixed(1)}°`;
  elevationValue.textContent = `${elevation.toFixed(1)}°`;
  zonesValue.textContent = String(zones);
  scaleValue.textContent = `${scale.toFixed(1)}×`;

  readoutDms.textContent = `AZ ${formatDMS(azimuth, { padDeg: 3 })} | EL ${formatDMS(elevation, { signed: true, padDeg: 2 })}`;

  viewport.setState({ azimuth, elevation, zones, scale });
}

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
      setBadge(dbStatus, `MySQL: connected`, 'ok');
      systemMessage.textContent = `API healthy. Connected to MySQL database "${health.database.database}".`;
    } else {
      setBadge(dbStatus, 'MySQL: standby', 'warn');
      systemMessage.textContent = `API healthy. MySQL not connected (${health.database?.error || 'unavailable'}). Configure .env and run backend/sql/schema.sql when ready.`;
    }
  } catch (error) {
    setBadge(serverStatus, 'Server: offline', 'err');
    setBadge(dbStatus, 'MySQL: unknown', 'err');
    systemMessage.textContent = `Health check failed: ${error.message}`;
  }
}

[azimuthInput, elevationInput, zonesInput, scaleInput].forEach((input) => {
  input.addEventListener('input', updateReadouts);
});

resetBtn.addEventListener('click', () => {
  azimuthInput.value = '0';
  elevationInput.value = '0';
  zonesInput.value = '6';
  scaleInput.value = '1';
  updateReadouts();
  systemMessage.textContent = 'Instrument zeroed.';
});

healthBtn.addEventListener('click', checkSystemHealth);

updateReadouts();
checkSystemHealth();
