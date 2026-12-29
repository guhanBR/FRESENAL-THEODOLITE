import { formatDMS } from '../utils/angles.js';

export class HUD {
  constructor() {
    this.showDebug = true;
    this.bannerText = '';
    this.bannerTimer = 0;
  }

  showBanner(text, duration = 2.5) {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  update(dt) {
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }
  }

  render(ctx, width, height, telemetry) {
    const {
      fps = 60,
      dt = 0,
      levelName = 'Level 1',
      azimuthDeg = 0,
      elevationDeg = 0,
      beaconsActive = 0,
      beaconsTotal = 0,
      paused = false,
      laserActive = true,
      laserState = 'scanning',
      laserLength = 0,
      laserHit = null,
      hitObstacleLabel = null,
      missReason = null,
      viaductCount = 0,
      refractionDeg = 0,
      refractionActive = false,
      hazardsEnabled = false,
      fogDanger = 0,
      timeRemaining = 0,
      timeLimit = 0,
      failed = false,
      objectives = [],
      selectedBeaconId = null,
      carrying = false,
    } = telemetry;

    ctx.save();

    // Top-left level & beacon badge
    this._drawPanel(ctx, 14, 14, 264, 62);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(levelName.toUpperCase(), 26, 33);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 11px Consolas, monospace';
    ctx.fillText(`BEACONS: ${beaconsActive}/${beaconsTotal}  VIADUCT: ${viaductCount}/${beaconsTotal}`, 26, 51);
    const stateColor =
      laserState === 'aligned'
        ? '#facc15'
        : laserState === 'blocked'
        ? '#f87171'
        : laserState === 'misaligned'
        ? '#fb923c'
        : laserActive
        ? '#22c55e'
        : '#94a3b8';
    ctx.fillStyle = stateColor;
    ctx.fillText(
      `BEAM: ${laserState.toUpperCase()}  ${Math.round(laserLength)}px${carrying ? '  [CARRY]' : ''}`,
      26,
      67
    );

    // Top-right angle & FPS telemetry
    this._drawPanel(ctx, width - 252, 14, 238, 62);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 12px Consolas, monospace';
    ctx.fillText(`AZ ${formatDMS(azimuthDeg, { padDeg: 3 })}`, width - 240, 33);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '500 11px Consolas, monospace';
    ctx.fillText(`EL ${formatDMS(elevationDeg, { signed: true, padDeg: 2 })}`, width - 240, 51);
    ctx.fillStyle = laserHit ? '#facc15' : '#94a3b8';
    const lockLabel = laserHit
      ? `LOCK ${laserHit}`
      : missReason === 'obstacle'
      ? `BLOCKED (${hitObstacleLabel || 'OBS'})`
      : missReason === 'elevation'
      ? 'ADJUST ELEV'
      : refractionActive && Math.abs(refractionDeg) >= 0.4
      ? `REFRACT ${refractionDeg >= 0 ? '+' : ''}${refractionDeg.toFixed(1)}°`
      : laserActive
      ? 'SCANNING'
      : 'IDLE';
    ctx.fillText(
      this.showDebug ? `${fps} FPS  ${(dt * 1000).toFixed(1)}ms  ${lockLabel}` : lockLabel,
      width - 240,
      67
    );

    // Step-by-step objectives checklist (top-left under level badge)
    if (objectives.length > 0) {
      const boxH = 26 + objectives.length * 17;
      this._drawPanel(ctx, 14, 84, 264, boxH, 'rgba(9, 18, 30, 0.78)');
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 10px Consolas, monospace';
      ctx.fillText('OBJECTIVES', 26, 100);
      ctx.font = '500 10px Consolas, monospace';
      objectives.forEach((obj, i) => {
        ctx.fillStyle = obj.done ? '#22c55e' : '#cbd5e1';
        ctx.fillText(`${obj.done ? '✓' : '○'} ${obj.label}`, 26, 117 + i * 17);
      });
    }

    // Phase 14: Fog Danger Meter & Countdown Timer (top-center)
    if (hazardsEnabled) {
      const panelW = 248;
      const panelX = width / 2 - panelW / 2;
      this._drawPanel(ctx, panelX, 14, panelW, 56, 'rgba(12, 18, 28, 0.86)');

      const mins = Math.floor(timeRemaining / 60);
      const secs = Math.floor(timeRemaining % 60);
      const timerText = timeLimit > 0 ? `${mins}:${String(secs).padStart(2, '0')}` : '--:--';
      const urgent = timeLimit > 0 && timeRemaining <= 30;

      ctx.fillStyle = urgent ? '#f87171' : '#f8fafc';
      ctx.font = '700 12px Consolas, monospace';
      ctx.fillText(`TIMER ${timerText}`, panelX + 12, 33);

      const pct = Math.round(fogDanger * 100);
      const dangerColor = pct >= 70 ? '#ef4444' : pct >= 40 ? '#f59e0b' : '#38bdf8';
      ctx.fillStyle = dangerColor;
      ctx.textAlign = 'right';
      ctx.fillText(`FOG ${pct}%`, panelX + panelW - 12, 33);
      ctx.textAlign = 'left';

      // Danger meter bar
      const bx = panelX + 12;
      const by = 44;
      const bw = panelW - 24;
      ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
      ctx.fillRect(bx, by, bw, 8);
      ctx.fillStyle = dangerColor;
      ctx.fillRect(bx, by, bw * Math.max(0.02, fogDanger), 8);
    }

    // Failure overlay when countdown timer expires
    if (failed) {
      ctx.fillStyle = 'rgba(8, 10, 16, 0.72)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#f87171';
      ctx.font = '800 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TIME EXPIRED', width / 2, height / 2 - 10);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 14px Consolas, monospace';
      ctx.fillText('Press R to retry sector  |  ESC for Main Menu', width / 2, height / 2 + 22);
      ctx.textAlign = 'left';
    }

    // Bottom hint strip
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(0, height - 30, width, 30);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 11px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      'WASD: Move  |  Mouse/Q/E: Azimuth  |  Wheel/[/]: Elev  |  Click/Tab: Target  |  Space: Laser  |  V: Scope  |  L: Light',
      width / 2,
      height - 11
    );
    ctx.textAlign = 'left';

    // Temporary banner message
    if (this.bannerTimer > 0 && this.bannerText) {
      const alpha = Math.min(1, this.bannerTimer);
      this._drawPanel(ctx, width / 2 - 170, 82, 340, 42, `rgba(15, 23, 42, ${(0.9 * alpha).toFixed(2)})`);
      ctx.fillStyle = `rgba(34, 197, 94, ${alpha.toFixed(2)})`;
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, width / 2, 108);
      ctx.textAlign = 'left';
    }

    // Pause overlay
    if (paused) {
      ctx.fillStyle = 'rgba(8, 13, 18, 0.58)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', width / 2, height / 2 - 6);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 13px Consolas, monospace';
      ctx.fillText('Press P or click Resume to continue', width / 2, height / 2 + 22);
      ctx.textAlign = 'left';
    }

    ctx.restore();
  }

  _drawPanel(ctx, x, y, w, h, bg = 'rgba(15, 23, 42, 0.78)') {
    ctx.fillStyle = bg;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }
}
