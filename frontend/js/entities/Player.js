import { clamp } from '../utils/angles.js';

export class Player {
  constructor({ x = 140, y = 280, radius = 14, speed = 210, color = '#38bdf8' } = {}) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = radius;
    this.speed = speed;
    this.facing = 0;
    this.color = color;
    this.stridePhase = 0;
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
  }

  update(dt, input, bounds, obstacles = []) {
    let moveX = 0;
    let moveY = 0;

    if (input.isDown('KeyW') || input.isDown('ArrowUp')) moveY -= 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) moveY += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) moveX -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) moveX += 1;

    const length = Math.hypot(moveX, moveY);
    if (length > 0) {
      moveX /= length;
      moveY /= length;
      this.facing = Math.atan2(moveY, moveX);
      this.stridePhase += dt * 10;
    }

    this.vx = moveX * this.speed;
    this.vy = moveY * this.speed;

    const nextX = clamp(this.x + this.vx * dt, this.radius + 12, bounds.width - this.radius - 12);
    if (!this._collidesAny(nextX, this.y, obstacles)) {
      this.x = nextX;
    }

    const nextY = clamp(this.y + this.vy * dt, this.radius + 12, bounds.height - this.radius - 12);
    if (!this._collidesAny(this.x, nextY, obstacles)) {
      this.y = nextY;
    }
  }

  _collidesAny(cx, cy, obstacles) {
    for (const obs of obstacles) {
      const closestX = clamp(cx, obs.x, obs.x + obs.w);
      const closestY = clamp(cy, obs.y, obs.y + obs.h);
      const dx = cx - closestX;
      const dy = cy - closestY;
      if (dx * dx + dy * dy < this.radius * this.radius) {
        return true;
      }
    }
    return false;
  }

  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Subtle ground shadow
    ctx.beginPath();
    ctx.arc(0, 3, this.radius + 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fill();

    // Orientation ring
    ctx.rotate(this.facing);
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = this.color;
    ctx.stroke();

    // Visor / direction pointer
    ctx.beginPath();
    ctx.moveTo(this.radius + 5, 0);
    ctx.lineTo(this.radius - 5, -5);
    ctx.lineTo(this.radius - 5, 5);
    ctx.closePath();
    ctx.fillStyle = this.color;
    ctx.fill();

    // Inner core pulse
    const core = 4 + Math.sin(this.stridePhase) * 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, core, 0, Math.PI * 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();

    ctx.restore();
  }
}
