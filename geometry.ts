import { GeoPoint, HazardZone } from '../types';

export function pointsToSvgString(points: GeoPoint[]): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

export function pointsToPathD(points: GeoPoint[]): string {
  if (points.length === 0) return '';
  return points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

export function interpolateAlongPath(
  path: GeoPoint[],
  progressPct: number
): { point: GeoPoint; angleDeg: number } {
  if (path.length === 0) return { point: { x: 0, y: 0 }, angleDeg: 0 };
  if (path.length === 1) return { point: path[0], angleDeg: 0 };

  const clamped = Math.max(0, Math.min(100, progressPct)) / 100;
  const segLengths: number[] = [];
  let totalLength = 0;

  for (let i = 0; i < path.length - 1; i++) {
    const dx = path[i + 1].x - path[i].x;
    const dy = path[i + 1].y - path[i].y;
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    totalLength += len;
  }

  if (totalLength === 0) return { point: path[0], angleDeg: 0 };

  let targetDist = clamped * totalLength;
  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (targetDist <= segLen || i === segLengths.length - 1) {
      const ratio = segLen === 0 ? 0 : Math.min(1, Math.max(0, targetDist / segLen));
      const p1 = path[i];
      const p2 = path[i + 1];
      const x = p1.x + (p2.x - p1.x) * ratio;
      const y = p1.y + (p2.y - p1.y) * ratio;
      const angleDeg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
      return { point: { x, y }, angleDeg };
    }
    targetDist -= segLen;
  }

  const last = path[path.length - 1];
  return { point: last, angleDeg: 0 };
}

/**
 * Generates an obstacle-avoiding detour polyline that bends smoothly away from a newly blocked midpoint.
 */
export function buildSafeDetourPath(
  origin: GeoPoint,
  destination: GeoPoint,
  blockCenter: GeoPoint,
  existingHazards: HazardZone[]
): GeoPoint[] {
  const dx = destination.x - origin.x;
  const dy = destination.y - origin.y;
  const len = Math.max(1, Math.hypot(dx, dy));

  // Perpendicular unit vector
  const nx = -dy / len;
  const ny = dx / len;

  // Test both perpendicular sides to pick the one farther from existing hazards
  const offsetDist = 92;
  const candA: GeoPoint = {
    x: Math.max(45, Math.min(955, blockCenter.x + nx * offsetDist)),
    y: Math.max(45, Math.min(565, blockCenter.y + ny * offsetDist)),
  };
  const candB: GeoPoint = {
    x: Math.max(45, Math.min(955, blockCenter.x - nx * offsetDist)),
    y: Math.max(45, Math.min(565, blockCenter.y - ny * offsetDist)),
  };

  const minHazardDist = (pt: GeoPoint) =>
    existingHazards.reduce(
      (minD, h) => Math.min(minD, Math.hypot(pt.x - h.center.x, pt.y - h.center.y)),
      Infinity
    );

  const chosenPeak = minHazardDist(candA) >= minHazardDist(candB) ? candA : candB;

  const wp1: GeoPoint = {
    x: origin.x + (chosenPeak.x - origin.x) * 0.55,
    y: origin.y + (chosenPeak.y - origin.y) * 0.55,
  };
  const wp2: GeoPoint = {
    x: chosenPeak.x + (destination.x - chosenPeak.x) * 0.45,
    y: chosenPeak.y + (destination.y - chosenPeak.y) * 0.45,
  };

  return [origin, wp1, chosenPeak, wp2, destination];
}

export function createHazardPolygonAround(center: GeoPoint, radiusX = 56, radiusY = 42): GeoPoint[] {
  const angles = [0, 68, 142, 215, 290];
  return angles.map((deg, idx) => {
    const rad = (deg * Math.PI) / 180;
    const jitter = idx % 2 === 0 ? 1.08 : 0.9;
    return {
      x: Math.max(30, Math.min(970, Math.round(center.x + Math.cos(rad) * radiusX * jitter))),
      y: Math.max(30, Math.min(570, Math.round(center.y + Math.sin(rad) * radiusY * jitter))),
    };
  });
}

export function formatSimClock(secondsElapsed: number): string {
  const baseSeconds = 10 * 3600 + 32 * 60 + 15 + secondsElapsed;
  const hrs = Math.floor(baseSeconds / 3600) % 24;
  const mins = Math.floor((baseSeconds % 3600) / 60);
  const secs = baseSeconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
