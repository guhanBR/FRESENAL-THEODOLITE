/**
 * Laser Viaduct Construction System.
 * Establishes stable, glowing optical bridge spans between the theodolite
 * and correctly aligned & locked beacon nodes across coastal chasms.
 */
export class Viaduct {
  constructor() {
    this.spans = [];
    this.phase = 0;
  }

  reset() {
    this.spans = [];
  }

  hasSpan(beaconId) {
    return this.spans.some((s) => s.beaconId === beaconId);
  }

  getCount() {
    return this.spans.length;
  }

  addSpan(from, to, beaconId) {
    if (this.hasSpan(beaconId)) return false;
    this.spans.push({
      beaconId,
      from: { x: from.x, y: from.y },
      to: { x: to.x, y: to.y },
      progress: 0, // 0..1 construction animation
      pulseOffset: Math.random() * 60,
    });
    return true;
  }

  update(dt) {
    this.phase += dt * 3.2;
    for (const span of this.spans) {
      if (span.progress < 1) {
        span.progress = Math.min(1, span.progress + dt * 1.45);
      }
      span.pulseOffset = (span.pulseOffset + dt * 95) % 80;
    }
  }

  render(ctx) {
    if (!this.spans.length) return;

    ctx.save();
    for (const span of this.spans) {
      const { from, to, progress } = span;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const length = Math.hypot(dx, dy);
      if (length < 2) continue;

      const ux = dx / length;
      const uy = dy / length;
      const nx = -uy; // normal vector
      const ny = ux;
      const halfWidth = 7;

      const endX = from.x + dx * progress;
      const endY = from.y + dy * progress;

      // Soft plasma bridge glow
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.2)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Twin parallel optical bridge rails
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
      [-halfWidth, halfWidth].forEach((offset) => {
        ctx.beginPath();
        ctx.moveTo(from.x + nx * offset, from.y + ny * offset);
        ctx.lineTo(endX + nx * offset, endY + ny * offset);
        ctx.stroke();
      });

      // Truss cross-struts along built length
      const segSize = 22;
      const builtLen = length * progress;
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.42)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let d = 0; d + segSize <= builtLen; d += segSize) {
        const ax = from.x + ux * d;
        const ay = from.y + uy * d;
        const bx = from.x + ux * (d + segSize);
        const by = from.y + uy * (d + segSize);
        ctx.moveTo(ax + nx * halfWidth, ay + ny * halfWidth);
        ctx.lineTo(bx - nx * halfWidth, by - ny * halfWidth);
        ctx.moveTo(ax - nx * halfWidth, ay - ny * halfWidth);
        ctx.lineTo(bx + nx * halfWidth, by + ny * halfWidth);
      }
      ctx.stroke();

      // Traveling energy pulses once span is established
      if (progress >= 0.99) {
        ctx.fillStyle = '#bbf7d0';
        for (let d = span.pulseOffset; d < length; d += 80) {
          const px = from.x + ux * d;
          const py = from.y + uy * d;
          ctx.beginPath();
          ctx.arc(px, py, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Anchor pylons glow rings
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(from.x, from.y, 11 + Math.sin(this.phase) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      if (progress >= 0.98) {
        ctx.beginPath();
        ctx.arc(to.x, to.y, 12 + Math.cos(this.phase) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
