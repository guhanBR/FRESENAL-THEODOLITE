import { clamp, formatDMS } from '../utils/angles.js';

/**
 * Optical Transit Scope overlay rendered on the canvas.
 * Displays horizontal azimuth vernier, vertical elevation arc,
 * target beacon direction cues, angular deltas, and calibration lock state.
 */
export class TransitScope {
  constructor() {
    this.visible = true;
    this.radius = 78;
  }

  toggle() {
    this.visible = !this.visible;
    return this.visible;
  }

  render(ctx, width, height, data) {
    if (!this.visible) return;

    const {
      azimuthDeg = 0,
      elevationDeg = 0,
      targetAzimuthDeg = null,
      targetElevationDeg = null,
      azError = 0,
      elError = 0,
      targetId = null,
      aligned = false,
      beaconHit = false,
      beaconActivated = false,
      distance = 0,
    } = data;

    const r = this.radius;
    const cx = width - r - 24;
    const cy = height - r - 48;

    ctx.save();

    // Backdrop bezel shadow
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(4, 10, 18, 0.86)';
    ctx.fill();

    // Calibration status border color
    const stateColor = beaconActivated
      ? '#22c55e'
      : aligned
      ? '#facc15'
      : beaconHit
      ? '#f97316'
      : '#38bdf8';

    ctx.strokeStyle = stateColor;
    ctx.lineWidth = aligned || beaconActivated ? 2.4 : 1.6;
    ctx.stroke();

    // Clip inside optical eyepiece
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // Optical glass gradient
    const glass = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    glass.addColorStop(0, aligned ? 'rgba(250, 204, 21, 0.12)' : 'rgba(14, 116, 144, 0.16)');
    glass.addColorStop(1, 'rgba(3, 8, 16, 0.94)');
    ctx.fillStyle = glass;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Concentric Fresnel stadia rings
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * (i / 3.4), 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Center crosshairs
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Azimuth & elevation projected target prism indicator
    if (targetId !== null && targetAzimuthDeg !== null && targetElevationDeg !== null) {
      const dx = clamp(azError / 40, -1, 1) * (r * 0.78);
      const dy = clamp(-elError / 28, -1, 1) * (r * 0.78);

      // Guide arrow when target is outside inner ring
      const distNorm = Math.hypot(dx, dy);
      if (distNorm > 10) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + dx, cy + dy);
        ctx.strokeStyle = aligned ? 'rgba(250, 204, 21, 0.55)' : 'rgba(56, 189, 248, 0.4)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Target prism diamond reticle inside scope
      const tx = cx + dx;
      const ty = cy + dy;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = stateColor;
      ctx.fillStyle = aligned ? 'rgba(250, 204, 21, 0.35)' : 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.restore();
    }

    // Center sight dot
    ctx.beginPath();
    ctx.arc(cx, cy, aligned ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fillStyle = stateColor;
    ctx.fill();

    // Top horizontal azimuth readout inside bezel
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 9px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`AZ ${formatDMS(azimuthDeg, { padDeg: 3 })}`, cx, cy - r + 15);

    // Bottom vertical elevation readout inside bezel
    ctx.fillStyle = '#bae6fd';
    ctx.fillText(`EL ${elevationDeg >= 0 ? '+' : ''}${elevationDeg.toFixed(1)}°`, cx, cy + r - 10);

    ctx.restore(); // end clip

    // Calibration info card directly above scope
    const cardW = 166;
    const cardH = 56;
    const cardX = cx - cardW / 2;
    const cardY = cy - r - cardH - 18;

    ctx.fillStyle = 'rgba(9, 18, 30, 0.88)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '600 10px Consolas, monospace';
    if (targetId) {
      ctx.fillStyle = stateColor;
      const statusText = beaconActivated
        ? `${targetId} LOCKED`
        : aligned
        ? `${targetId} ALIGNED • HOLD`
        : Math.abs(elError) > 3.5 && beaconHit
        ? elError < 0
          ? `ELEV ↑ (+${Math.abs(elError).toFixed(1)}°)`
          : `ELEV ↓ (-${Math.abs(elError).toFixed(1)}°)`
        : `TARGET ${targetId} (${Math.round(distance)}px)`;
      ctx.fillText(statusText, cardX + 9, cardY + 17);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 10px Consolas, monospace';
      ctx.fillText(
        `ΔAZ ${azError >= 0 ? '+' : ''}${azError.toFixed(1)}°  ΔEL ${elError >= 0 ? '+' : ''}${elError.toFixed(1)}°`,
        cardX + 9,
        cardY + 34
      );
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(
        `NEED EL ${targetElevationDeg >= 0 ? '+' : ''}${targetElevationDeg.toFixed(0)}°  [V] Scope`,
        cardX + 9,
        cardY + 49
      );
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('NO TARGET SELECTED', cardX + 9, cardY + 31);
    }

    ctx.restore();
  }
}
