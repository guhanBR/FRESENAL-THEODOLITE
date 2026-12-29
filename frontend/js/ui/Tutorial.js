/**
 * Interactive Step-by-Step Tutorial overlay for Level 1 (Lighthouse Calibration).
 * Provides animated canvas guidance, beacon node highlights, real-time alignment
 * feedback, hide/show toggle ([H]), and full replay support ([T] or [R]).
 */
export class Tutorial {
  constructor() {
    this.active = false;
    this.visible = true;
    this.stepIndex = 0;
    this.phase = 0;
    this.completed = false;

    this.steps = [
      {
        id: 'rotate',
        title: 'Rotate the Theodolite',
        instruction: 'Move your Mouse or hold Q / E to sweep the beam.',
        keyHint: 'Mouse / Q / E',
      },
      {
        id: 'elevation',
        title: 'Adjust Laser Elevation',
        instruction: 'Scroll the Mouse Wheel or press [ / ] to tilt vertically.',
        keyHint: 'Wheel / [ / ]',
      },
      {
        id: 'beacon1',
        title: 'Align Beacon B-01',
        instruction: 'Aim at B-01 and match EL +8° (±5°). Hold to lock!',
        keyHint: 'Click B-01 / Hold',
        targetBeaconIndex: 0,
      },
      {
        id: 'beacon2',
        title: 'Construct Viaduct to B-02',
        instruction: 'Aim across the chasm at B-02 with EL -6° to build the bridge.',
        keyHint: 'Click B-02 / Hold',
        targetBeaconIndex: 1,
      },
      {
        id: 'done',
        title: 'Calibration Complete!',
        instruction: 'Both beacon nodes are connected by a stable laser viaduct.',
        keyHint: 'T: Replay | N: Next',
      },
    ];
  }

  start(enabled = true) {
    this.active = Boolean(enabled);
    this.visible = true;
    this.stepIndex = 0;
    this.completed = false;
    this.phase = 0;
  }

  replay() {
    this.start(true);
  }

  toggleVisibility() {
    this.visible = !this.visible;
    return this.visible;
  }

  getCurrentStep() {
    return this.steps[this.stepIndex] || this.steps[this.steps.length - 1];
  }

  update(dt, state) {
    if (!this.active) return;
    this.phase += dt;

    const { hasRotated, hasAdjustedElevation, beacons } = state;
    const b1Done = Boolean(beacons[0]?.activated);
    const b2Done = Boolean(beacons[1]?.activated);

    if (this.stepIndex === 0 && hasRotated) {
      this.stepIndex = 1;
    }
    if (this.stepIndex === 1 && hasAdjustedElevation) {
      this.stepIndex = 2;
    }
    if (this.stepIndex === 2 && b1Done) {
      this.stepIndex = 3;
    }
    if (this.stepIndex === 3 && b2Done) {
      this.stepIndex = 4;
      this.completed = true;
    }
  }

  render(ctx, width, height, state) {
    if (!this.active || !this.visible) return;

    const step = this.getCurrentStep();
    const { theodolite, beacons, laser } = state;
    const pulse = (Math.sin(this.phase * 4) + 1) * 0.5;

    ctx.save();

    // --- Animated world-space guidance ---
    if (theodolite) {
      // Step 1: Sweeping rotation arc around theodolite
      if (step.id === 'rotate') {
        const arcR = theodolite.radius + 28;
        const startA = -Math.PI * 0.75 + Math.sin(this.phase * 2.2) * 0.5;
        ctx.strokeStyle = `rgba(250, 204, 21, ${(0.45 + pulse * 0.4).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(theodolite.x, theodolite.y, arcR, startA, startA + 1.15);
        ctx.stroke();

        // Arrowhead at end of arc
        const endA = startA + 1.15;
        const ax = theodolite.x + Math.cos(endA) * arcR;
        const ay = theodolite.y + Math.sin(endA) * arcR;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Step 2: Vertical elevation indicator beside theodolite
      if (step.id === 'elevation') {
        const ix = theodolite.x + theodolite.radius + 36;
        const iy = theodolite.y;
        const bob = Math.sin(this.phase * 3.5) * 14;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ix, iy - 28);
        ctx.lineTo(ix, iy + 28);
        ctx.stroke();

        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(ix, iy + bob, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#bae6fd';
        ctx.font = '700 10px Consolas, monospace';
        ctx.textAlign = 'left';
        ctx.fillText('EL ▲▼', ix + 10, iy + 3);
      }

      // Steps 3 & 4: Highlight target beacon node + animated guidance chevron
      if (typeof step.targetBeaconIndex === 'number') {
        const target = beacons[step.targetBeaconIndex];
        if (target && !target.activated) {
          const ringR = target.radius + 16 + pulse * 10;
          ctx.strokeStyle = `rgba(250, 204, 21, ${(0.5 + pulse * 0.45).toFixed(2)})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(target.x, target.y, ringR, 0, Math.PI * 2);
          ctx.stroke();

          // Animated chevron gliding from theodolite toward target beacon
          const dx = target.x - theodolite.x;
          const dy = target.y - theodolite.y;
          const len = Math.hypot(dx, dy);
          if (len > 40) {
            const t = ((this.phase * 0.55) % 0.75) + 0.12;
            const gx = theodolite.x + dx * t;
            const gy = theodolite.y + dy * t;
            const angle = Math.atan2(dy, dx);
            ctx.save();
            ctx.translate(gx, gy);
            ctx.rotate(angle);
            ctx.strokeStyle = `rgba(250, 204, 21, ${(0.85 - t * 0.5).toFixed(2)})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-7, -7);
            ctx.lineTo(4, 0);
            ctx.lineTo(-7, 7);
            ctx.stroke();
            ctx.restore();
          }

          // Floating "TARGET" tag above highlighted beacon
          ctx.fillStyle = '#fef08a';
          ctx.font = '700 10px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`▼ ${target.id} TARGET`, target.x, target.y - target.radius - 26 - pulse * 4);
          ctx.textAlign = 'left';
        }
      }
    }

    // --- Real-time feedback text ---
    let feedback = 'Ready — follow the highlighted guide.';
    let feedbackColor = '#94a3b8';

    if (step.id === 'rotate') {
      feedback = 'Move your cursor across the screen or press Q / E.';
      feedbackColor = '#fde047';
    } else if (step.id === 'elevation') {
      feedback = `Current elevation: ${theodolite.elevation >= 0 ? '+' : ''}${theodolite.elevation.toFixed(1)}°`;
      feedbackColor = '#7dd3fc';
    } else if (typeof step.targetBeaconIndex === 'number') {
      const target = beacons[step.targetBeaconIndex];
      if (target) {
        const elDiff = target.targetElevation - theodolite.elevation;
        const hitting = laser.active && laser.hitBeaconId === target.id;
        if (hitting && Math.abs(elDiff) <= target.elevationTolerance) {
          feedback = `Aligned! Charging ${target.id} (${Math.round(target.charge * 100)}%)`;
          feedbackColor = '#22c55e';
        } else if (hitting) {
          feedback =
            elDiff > 0
              ? `Beam hits ${target.id}! Tilt UP +${elDiff.toFixed(1)}° (Wheel / ])`
              : `Beam hits ${target.id}! Tilt DOWN ${elDiff.toFixed(1)}° (Wheel / [)`;
          feedbackColor = '#fb923c';
        } else if (!laser.active) {
          feedback = 'Laser is on STANDBY — press Space to activate!';
          feedbackColor = '#f87171';
        } else {
          feedback = `Aim laser toward ${target.id} (EL ${target.targetElevation >= 0 ? '+' : ''}${target.targetElevation}°).`;
          feedbackColor = '#fde047';
        }
      }
    } else if (step.id === 'done') {
      feedback = 'Tutorial complete! Press T to replay or N for Level 2.';
      feedbackColor = '#22c55e';
    }

    // --- Compact Tutorial Card (bottom-left above hint strip) ---
    const cardW = Math.min(370, width * 0.45);
    const cardH = 98;
    const cardX = 14;
    const cardY = height - cardH - 42;

    ctx.fillStyle = 'rgba(7, 15, 26, 0.88)';
    ctx.strokeStyle = this.completed ? 'rgba(34, 197, 94, 0.65)' : 'rgba(250, 204, 21, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 10);
    ctx.fill();
    ctx.stroke();

    // Header pill + controls hint
    ctx.fillStyle = this.completed ? '#22c55e' : '#facc15';
    ctx.font = '700 10px Consolas, monospace';
    ctx.fillText(`TUTORIAL  •  STEP ${Math.min(this.stepIndex + 1, this.steps.length)} / ${this.steps.length}`, cardX + 12, cardY + 18);

    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'right';
    ctx.fillText('[H] Hide  [T] Replay', cardX + cardW - 12, cardY + 18);
    ctx.textAlign = 'left';

    // Progress bar
    const barX = cardX + 12;
    const barY = cardY + 25;
    const barW = cardW - 24;
    const progress = this.completed ? 1 : this.stepIndex / (this.steps.length - 1);
    ctx.fillStyle = 'rgba(51, 65, 85, 0.7)';
    ctx.fillRect(barX, barY, barW, 4);
    ctx.fillStyle = this.completed ? '#22c55e' : '#facc15';
    ctx.fillRect(barX, barY, barW * progress, 4);

    // Step title & instruction
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(step.title, cardX + 12, cardY + 48);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 11px system-ui, sans-serif';
    ctx.fillText(step.instruction, cardX + 12, cardY + 66);

    // Live feedback line
    ctx.fillStyle = feedbackColor;
    ctx.font = '600 10px Consolas, monospace';
    ctx.fillText(feedback, cardX + 12, cardY + 86);

    ctx.restore();
  }
}
