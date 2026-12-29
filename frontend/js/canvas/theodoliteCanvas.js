import { normalizeAzimuth } from '../utils/angles.js';

export class TheodoliteCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = {
      azimuth: 0,
      elevation: 0,
      zones: 6,
      scale: 1,
    };

    this.handleResize = this.handleResize.bind(this);
    window.addEventListener('resize', this.handleResize);
    this.handleResize();
  }

  setState(partial) {
    this.state = { ...this.state, ...partial };
    this.render();
  }

  handleResize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(320, Math.floor(rect.width || 900));
    const height = Math.max(240, Math.floor(rect.height || 540));
    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = width;
    this.height = height;
    this.render();
  }

  render() {
    const { ctx, width, height, state } = this;
    const cx = width / 2;
    const cy = height / 2;
    const baseRadius = Math.min(width, height) * 0.36;

    // Background
    ctx.fillStyle = '#080d12';
    ctx.fillRect(0, 0, width, height);

    // Subtle radial vignette
    const bgGrad = ctx.createRadialGradient(cx, cy, baseRadius * 0.1, cx, cy, baseRadius * 1.45);
    bgGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
    bgGrad.addColorStop(1, 'rgba(8, 13, 18, 0)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Fresnel zone rings (r_n proportional to sqrt(n))
    for (let n = 1; n <= state.zones; n += 1) {
      const r = baseRadius * Math.sqrt(n / state.zones) * state.scale;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = n % 2 === 0 ? 'rgba(56, 189, 248, 0.38)' : 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = n === 1 ? 1.5 : 1;
      ctx.stroke();
    }

    // Outer degree compass ring
    const ringRadius = baseRadius * 1.12;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#233242';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const azRad = (normalizeAzimuth(state.azimuth) * Math.PI) / 180;
    for (let deg = 0; deg < 360; deg += 10) {
      const angle = (deg * Math.PI) / 180 - Math.PI / 2 - azRad;
      const major = deg % 30 === 0;
      const inner = ringRadius - (major ? 12 : 6);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      ctx.lineTo(cx + Math.cos(angle) * ringRadius, cy + Math.sin(angle) * ringRadius);
      ctx.strokeStyle = major ? '#8b9db0' : '#314457';
      ctx.lineWidth = major ? 1.5 : 1;
      ctx.stroke();

      if (deg % 90 === 0) {
        const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : 'W';
        const lx = cx + Math.cos(angle) * (ringRadius + 16);
        const ly = cy + Math.sin(angle) * (ringRadius + 16);
        ctx.fillStyle = deg === 0 ? '#38bdf8' : '#8b9db0';
        ctx.font = '600 11px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, lx, ly);
      }
    }

    // Horizon line shifted by elevation
    const elOffset = (state.elevation / 90) * (baseRadius * 0.9);
    ctx.beginPath();
    ctx.moveTo(cx - baseRadius * 0.95, cy + elOffset);
    ctx.lineTo(cx + baseRadius * 0.95, cy + elOffset);
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.55)';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.setLineDash([]);

    // Fixed optical crosshair
    ctx.beginPath();
    ctx.moveTo(cx - baseRadius, cy);
    ctx.lineTo(cx + baseRadius, cy);
    ctx.moveTo(cx, cy - baseRadius);
    ctx.lineTo(cx, cy + baseRadius);
    ctx.strokeStyle = 'rgba(230, 237, 243, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Center sight point
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
  }

  destroy() {
    window.removeEventListener('resize', this.handleResize);
  }
}
