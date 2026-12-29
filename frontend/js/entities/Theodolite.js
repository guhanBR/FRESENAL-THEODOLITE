import { clamp, lerpAngle, normalizeAzimuth, radToDeg } from '../utils/angles.js';

export class Theodolite {
  constructor({ x = 220, y = 280, angle = 0, radius = 24, maxRange = 900 } = {}) {
    this.x = x;
    this.y = y;
    this.angle = angle; // radians
    this.targetAngle = angle;
    this.elevation = 0; // degrees (-45..45)
    this.radius = radius;
    this.maxRange = maxRange;
    this.turnSpeed = 10;
    this.active = true;
    this.fresnelZones = 5;
    this.carrying = false;
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
  }

  adjustElevation(deltaDeg) {
    this.setElevation(this.elevation + deltaDeg);
  }

  aimAt(targetX, targetY) {
    this.targetAngle = Math.atan2(targetY - this.y, targetX - this.x);
  }

  setElevation(deg) {
    this.elevation = clamp(deg, -45, 45);
  }

  getAzimuthDeg() {
    // 0° = North (up), clockwise
    return normalizeAzimuth(radToDeg(this.angle) + 90);
  }

  getEmitterOrigin() {
    const barrelLength = this.radius + 14;
    return {
      x: this.x + Math.cos(this.angle) * barrelLength,
      y: this.y + Math.sin(this.angle) * barrelLength,
    };
  }

  update(dt, input) {
    const fineMode = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    const rotRate = fineMode ? 0.55 : 1.9;
    const elevRate = fineMode ? 10 : 32;

    if (input.isDown('KeyQ')) this.targetAngle -= rotRate * dt;
    if (input.isDown('KeyE')) this.targetAngle += rotRate * dt;
    if (input.isDown('BracketLeft')) this.adjustElevation(-elevRate * dt);
    if (input.isDown('BracketRight')) this.adjustElevation(elevRate * dt);

    if (input.mouse.inside && !this.carrying) {
      this.aimAt(input.mouse.x, input.mouse.y);
    }

    const factor = 1 - Math.exp(-this.turnSpeed * dt);
    this.angle = lerpAngle(this.angle, this.targetAngle, factor);
  }

  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Fresnel alignment rings around the instrument base
    for (let n = 1; n <= this.fresnelZones; n += 1) {
      const r = this.radius + Math.sqrt(n) * 18;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = n % 2 === 0 ? 'rgba(56, 189, 248, 0.16)' : 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Tripod base
    for (let i = 0; i < 3; i += 1) {
      const a = (i * Math.PI * 2) / 3 + Math.PI / 6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (this.radius + 10), Math.sin(a) * (this.radius + 10));
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Degree ring
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Rotating optical barrel
    ctx.rotate(this.angle);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-10, -7, this.radius + 22, 14, 4);
    ctx.fill();
    ctx.stroke();

    // Emitter lens
    ctx.beginPath();
    ctx.arc(this.radius + 12, 0, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = this.active ? '#38bdf8' : '#64748b';
    ctx.fill();

    // Center cap
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#0ea5e9';
    ctx.fill();

    ctx.restore();
  }
}
