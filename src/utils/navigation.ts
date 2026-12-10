import { ROAD_LINES } from '../data/worldData';

export interface NavPoint {
  x: number;
  z: number;
}

export interface NavigationGuidance {
  waypoints: NavPoint[];
  distanceMeters: number;
  instruction: string;
}

function snapToNearestRoadAxis(val: number): number {
  let best: number = ROAD_LINES[0];
  let bestDist = Math.abs(val - best);
  for (const r of ROAD_LINES) {
    const d = Math.abs(val - r);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  return best;
}

/**
 * Computes shortest Manhattan/intersection-graph route between two city points
 * along the 5x5 Indian avenue grid, plus turn-by-turn GPS instruction.
 */
export function computeCityNavigation(
  fromX: number,
  fromZ: number,
  headingRad: number,
  toX: number,
  toZ: number,
  targetLabel: string
): NavigationGuidance {
  const directDist = Math.hypot(toX - fromX, toZ - fromZ);
  if (directDist <= 14) {
    return {
      waypoints: [
        { x: fromX, z: fromZ },
        { x: toX, z: toZ },
      ],
      distanceMeters: Math.round(directDist),
      instruction: `Park near ${targetLabel} & press E`,
    };
  }

  // Snap player's current position to nearest avenue, then route via intersections
  const dToRoadX = Math.abs(fromX - snapToNearestRoadAxis(fromX));
  const dToRoadZ = Math.abs(fromZ - snapToNearestRoadAxis(fromZ));
  const startOnNS = dToRoadX <= dToRoadZ;

  const targetRoadX = snapToNearestRoadAxis(toX);
  const targetRoadZ = snapToNearestRoadAxis(toZ);

  const waypoints: NavPoint[] = [{ x: fromX, z: fromZ }];

  if (startOnNS) {
    const curRoadX = snapToNearestRoadAxis(fromX);
    if (Math.abs(fromX - curRoadX) > 2) {
      waypoints.push({ x: curRoadX, z: fromZ });
    }
    waypoints.push({ x: curRoadX, z: targetRoadZ });
    if (Math.abs(curRoadX - targetRoadX) > 1) {
      waypoints.push({ x: targetRoadX, z: targetRoadZ });
    }
  } else {
    const curRoadZ = snapToNearestRoadAxis(fromZ);
    if (Math.abs(fromZ - curRoadZ) > 2) {
      waypoints.push({ x: fromX, z: curRoadZ });
    }
    waypoints.push({ x: targetRoadX, z: curRoadZ });
    if (Math.abs(curRoadZ - targetRoadZ) > 1) {
      waypoints.push({ x: targetRoadX, z: targetRoadZ });
    }
  }

  const last = waypoints[waypoints.length - 1];
  if (Math.hypot(last.x - toX, last.z - toZ) > 1) {
    waypoints.push({ x: toX, z: toZ });
  }

  // Deduplicate tiny segments
  const clean: NavPoint[] = [waypoints[0]];
  for (let i = 1; i < waypoints.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(waypoints[i].x - prev.x, waypoints[i].z - prev.z) > 2.5) {
      clean.push(waypoints[i]);
    }
  }

  let totalMeters = 0;
  for (let i = 1; i < clean.length; i++) {
    totalMeters += Math.hypot(
      clean[i].x - clean[i - 1].x,
      clean[i].z - clean[i - 1].z
    );
  }

  // Determine turn instruction from player's current forward vector (-sin(h), -cos(h))
  let instruction = 'Continue straight';
  if (clean.length >= 2) {
    const seg1 = clean[1];
    const dist1 = Math.hypot(seg1.x - fromX, seg1.z - fromZ);
    const fx = Math.sin(headingRad);
    const fz = Math.cos(headingRad);

    if (clean.length >= 3 && dist1 < 130) {
      const dx1 = seg1.x - fromX;
      const dz1 = seg1.z - fromZ;
      const dx2 = clean[2].x - seg1.x;
      const dz2 = clean[2].z - seg1.z;
      const cross = dx1 * dz2 - dz1 * dx2;
      if (Math.abs(cross) > 50) {
        const turnDir = cross > 0 ? 'right' : 'left';
        instruction =
          dist1 < 22
            ? `Take the next ${turnDir}`
            : `Turn ${turnDir} in ${Math.max(10, Math.round(dist1 / 5) * 5)} m`;
      } else {
        instruction = `Continue straight (${Math.round(totalMeters)} m)`;
      }
    } else {
      const tx = seg1.x - fromX;
      const tz = seg1.z - fromZ;
      const dot = fx * tx + fz * tz;
      const cross = fx * tz - fz * tx;
      if (dot < 0 && dist1 > 20) {
        instruction = 'Make a U-turn onto route';
      } else if (Math.abs(cross) > dist1 * 0.45) {
        instruction =
          cross > 0
            ? `Destination on your right (${Math.round(totalMeters)} m)`
            : `Destination on your left (${Math.round(totalMeters)} m)`;
      } else {
        instruction = `Continue straight (${Math.round(totalMeters)} m)`;
      }
    }
  }

  return {
    waypoints: clean,
    distanceMeters: Math.round(totalMeters),
    instruction,
  };
}
