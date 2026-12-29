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
      score = 0,
      precisionBonus = 0,
      penalties = 0,
      alignmentPct = 0,
      fogPct = 0,
      gameState = 'playing',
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
      carrying = false,
      lastScoreDelta = null,
    } = telemetry;

    ctx.save();

    // Top-left level, score, beacon & alignment badge
    this._drawPanel(ctx, 14, 14, 272, 74);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(levelName.toUpperCase(), 26, 32);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 11px Consolas, monospace';
    ctx.fillText(`SCORE: ${score}`, 26, 49);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 11px Consolas, monospace';
    ctx.fillText(`BEACONS: ${beaconsActive}/${beaconsTotal}  VIADUCT: ${viaductCount}/${beaconsTotal}`, 26, 65);

    const alignColor = alignmentPct >= 88 ? '#22c55e' : alignmentPct >= 60 ? '#facc15' : '#94a3b8';
    ctx.fillStyle = alignColor;
    ctx.fillText(`ALIGN: ${Math.round(alignmentPct)}%  FOG: ${fogPct}%`, 26, 80);

    // Subtle alignment delta pop next to score
    if (lastScoreDelta && lastScoreDelta.timer > 0) {
      ctx.globalAlpha = Math.min(1, lastScoreDelta.timer);
      ctx.fillStyle = lastScoreDelta.value >= 0 ? '#22c55e' : '#f87171';
      ctx.font = '700 11px Consolas, monospace';
      ctx.textAlign = 'right';
      const prefix = lastScoreDelta.value >= 0 ? '+' : '';
      ctx.fillText(`${prefix}${lastScoreDelta.value}`, 274, 49);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    // Top-center Timer & Fog Danger Meter
    const panelW = 236;
    const panelX = width / 2 - panelW / 2;
    this._drawPanel(ctx, panelX, 14, panelW, 56, 'rgba(12, 18, 28, 0.86)');

    let timerText = '∞';
    let urgent = false;
    if (timeLimit > 0) {
      const mins = Math.floor(timeRemaining / 60);
      const secs = Math.floor(timeRemaining % 60);
      timerText = `${mins}:${String(secs).padStart(2, '0')}`;
      urgent = timeRemaining <= 30;
    }
    ctx.fillStyle = urgent ? '#f87171' : '#f8fafc';
    ctx.font = '700 12px Consolas, monospace';
    ctx.fillText(`TIME ${timerText}`, panelX + 12, 33);

    const dangerDisplay = hazardsEnabled ? Math.round(fogDanger * 100) : fogPct;
    const dangerColor = dangerDisplay >= 70 ? '#ef4444' : dangerDisplay >= 40 ? '#f59e0b' : '#38bdf8';
    ctx.fillStyle = dangerColor;
    ctx.textAlign = 'right';
    ctx.fillText(hazardsEnabled ? `DANGER ${dangerDisplay}%` : `FOG ${dangerDisplay}%`, panelX + panelW - 12, 33);
    ctx.textAlign = 'left';

    const bx = panelX + 12;
    const by = 44;
    const bw = panelW - 24;
    ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
    ctx.fillRect(bx, by, bw, 8);
    ctx.fillStyle = dangerColor;
    ctx.fillRect(bx, by, bw * Math.max(0.02, Math.min(1, dangerDisplay / 100)), 8);

    // Top-right angle, beam & FPS telemetry
    this._drawPanel(ctx, width - 252, 14, 238, 74);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 12px Consolas, monospace';
    ctx.fillText(`AZ ${formatDMS(azimuthDeg, { padDeg: 3 })}`, width - 240, 32);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '500 11px Consolas, monospace';
    ctx.fillText(`EL ${formatDMS(elevationDeg, { signed: true, padDeg: 2 })}`, width - 240, 49);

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
    ctx.fillText(`${laserState.toUpperCase()}  ${Math.round(laserLength)}px${carrying ? ' [CARRY]' : ''}`, width - 240, 65);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(this.showDebug ? `${fps} FPS  ${(dt * 1000).toFixed(1)}ms  ${lockLabel}` : lockLabel, width - 240, 80);

    // Step-by-step objectives checklist + progress bar
    if (objectives.length > 0) {
      const doneCount = objectives.filter((o) => o.done).length;
      const boxH = 34 + objectives.length * 17;
      this._drawPanel(ctx, 14, 96, 272, boxH, 'rgba(9, 18, 30, 0.8)');
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 10px Consolas, monospace';
      ctx.fillText(`OBJECTIVES (${doneCount}/${objectives.length})`, 26, 112);

      // Objective progress bar
      ctx.fillStyle = 'rgba(51, 65, 85, 0.7)';
      ctx.fillRect(26, 118, 248, 4);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(26, 118, 248 * (doneCount / objectives.length), 4);

      ctx.font = '500 10px Consolas, monospace';
      objectives.forEach((obj, i) => {
        ctx.fillStyle = obj.done ? '#22c55e' : '#cbd5e1';
        ctx.fillText(`${obj.done ? '✓' : '○'} ${obj.label}`, 26, 136 + i * 17);
      });
    }

    // Bottom hint strip
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(0, height - 30, width, 30);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 11px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      'WASD: Move  |  Mouse/Q/E: Azimuth  |  Wheel/[/]: Elev  |  Click/Tab: Target  |  Space: Laser  |  V: Scope  |  L: Light  |  P: Pause',
      width / 2,
      height - 11
    );
    ctx.textAlign = 'left';

    // Temporary banner message
    if (this.bannerTimer > 0 && this.bannerText && gameState === 'playing') {
      const alpha = Math.min(1, this.bannerTimer);
      this._drawPanel(ctx, width / 2 - 190, 82, 380, 40, `rgba(15, 23, 42, ${(0.9 * alpha).toFixed(2)})`);
      ctx.fillStyle = `rgba(34, 197, 94, ${alpha.toFixed(2)})`;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, width / 2, 107);
      ctx.textAlign = 'left';
    }

    // --- Phase 17 Full Game State Overlays ---
    if (paused || gameState === 'paused') {
      this._drawStateModal(ctx, width, height, {
        title: 'PAUSED',
        titleColor: '#e2e8f0',
        lines: [`Score: ${score}`, `Beacons Connected: ${beaconsActive} / ${beaconsTotal}`],
        hint: 'P: Resume   |   R: Restart Level   |   ESC: Main Menu',
      });
    } else if (gameState === 'completed') {
      this._drawStateModal(ctx, width, height, {
        title: 'SECTOR COMPLETED',
        titleColor: '#22c55e',
        lines: [
          `Final Score: ${score}`,
          `Precision Bonus: +${precisionBonus}   Penalties: -${penalties}`,
          `Beacons Linked: ${beaconsActive} / ${beaconsTotal}`,
        ],
        hint: 'N: Next Sector   |   R: Replay Level   |   ESC: Main Menu',
      });
    } else if (failed || gameState === 'gameover') {
      this._drawStateModal(ctx, width, height, {
        title: 'GAME OVER — TIME EXPIRED',
        titleColor: '#f87171',
        lines: [
          `Final Score: ${score}`,
          `Beacons Linked: ${beaconsActive} / ${beaconsTotal}`,
        ],
        hint: 'R: Instant Restart   |   ESC: Main Menu',
      });
    }

    ctx.restore();
  }

  _drawStateModal(ctx, width, height, { title, titleColor, lines, hint }) {
    ctx.fillStyle = 'rgba(4, 9, 16, 0.72)';
    ctx.fillRect(0, 0, width, height);

    const mw = Math.min(440, width - 48);
    const mh = 152 + lines.length * 22;
    const mx = width / 2 - mw / 2;
    const my = height / 2 - mh / 2;

    this._drawPanel(ctx, mx, my, mw, mh, 'rgba(9, 18, 30, 0.94)');

    ctx.textAlign = 'center';
    ctx.fillStyle = titleColor;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(title, width / 2, my + 48);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 13px Consolas, monospace';
    lines.forEach((line, i) => {
      ctx.fillText(line, width / 2, my + 84 + i * 24);
    });

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 12px Consolas, monospace';
    ctx.fillText(hint, width / 2, my + mh - 24);
    ctx.textAlign = 'left';
  }

  _drawPanel(ctx, x, y, w, h, bg = 'rgba(15, 23, 42, 0.78)') {
    ctx.fillStyle = bg;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }
}
