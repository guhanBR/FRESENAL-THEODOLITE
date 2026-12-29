import { clamp } from '../utils/angles.js';

/**
 * Pure geometry, distance, angular tolerance, line-intersection,
 * and boundary-checking utilities for Fresenal Theodolite.
 */
export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/**
 * Returns the signed shortest angular difference (target - current) in (-180, 180].
 */
export function angularDifferenceDeg(currentDeg, targetDeg) {
  return ((targetDeg - currentDeg + 540) % 360) - 180;
}

export function isWithinAngularTolerance(currentDeg, targetDeg, toleranceDeg) {
  return Math.abs(angularDifferenceDeg(currentDeg, targetDeg)) <= toleranceDeg;
}

export function clampToBounds(x, y, radius, bounds, margin = 12) {
  return {
    x: clamp(x, radius + margin, bounds.width - radius - margin),
    y: clamp(y, radius + margin, bounds.height - radius - margin),
  };
}

export function circleIntersectsRect(cx, cy, r, rect) {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

export function rayToBounds(ox, oy, dx, dy, bounds) {
  let minT = Infinity;
  if (dx > 1e-6) minT = Math.min(minT, (bounds.width - ox) / dx);
  if (dx < -1e-6) minT = Math.min(minT, -ox / dx);
  if (dy > 1e-6) minT = Math.min(minT, (bounds.height - oy) / dy);
  if (dy < -1e-6) minT = Math.min(minT, -oy / dy);
  return minT;
}

export function rayToRect(ox, oy, dx, dy, rect) {
  const invX = Math.abs(dx) > 1e-6 ? 1 / dx : Infinity;
  const invY = Math.abs(dy) > 1e-6 ? 1 / dy : Infinity;

  const t1 = (rect.x - ox) * invX;
  const t2 = (rect.x + rect.w - ox) * invX;
  const t3 = (rect.y - oy) * invY;
  const t4 = (rect.y + rect.h - oy) * invY;

  const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
  const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

  if (tmax < 0 || tmin > tmax) return null;
  const dist = tmin >= 0 ? tmin : tmax;
  if (dist < 0) return null;

  return {
    dist,
    point: { x: ox + dx * dist, y: oy + dy * dist },
  };
}

export function rayToCircle(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const t1 = (-b - sqrtDisc) / 2;
  const t2 = (-b + sqrtDisc) / 2;
  const dist = t1 >= 0 ? t1 : t2 >= 0 ? t2 : null;
  if (dist === null) return null;

  return {
    dist,
    point: { x: ox + dx * dist, y: oy + dy * dist },
  };
}

export function segmentIntersectsRect(ax, ay, bx, by, rect) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return false;
  const hit = rayToRect(ax, ay, dx / len, dy / len, rect);
  return hit !== null && hit.dist <= len;
}

export function lineOfSightClear(ax, ay, bx, by, obstacles = []) {
  for (const obs of obstacles) {
    if (segmentIntersectsRect(ax, ay, bx, by, obs)) {
      return { clear: false, obstacle: obs };
    }
  }
  return { clear: true, obstacle: null };
}
