export function normalizeAzimuth(deg) {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerpAngle(current, target, factor) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * factor;
}

export function formatDMS(value, { signed = false, padDeg = 3 } = {}) {
  const sign = value < 0 ? '-' : signed ? '+' : '';
  const abs = Math.abs(value);
  const degrees = Math.floor(abs);
  const minutesFloat = (abs - degrees) * 60;
  const minutes = Math.floor(minutesFloat);
  const seconds = Math.round((minutesFloat - minutes) * 60);

  const adjSeconds = seconds === 60 ? 0 : seconds;
  const adjMinutes = seconds === 60 ? minutes + 1 : minutes;
  const finalMinutes = adjMinutes === 60 ? 0 : adjMinutes;
  const finalDegrees = adjMinutes === 60 ? degrees + 1 : degrees;

  const d = String(finalDegrees).padStart(padDeg, '0');
  const m = String(finalMinutes).padStart(2, '0');
  const s = String(adjSeconds).padStart(2, '0');
  return `${sign}${d}° ${m}' ${s}"`;
}
