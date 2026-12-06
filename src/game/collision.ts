import type { ColliderBox, StairSlope, Vec3 } from './types';

export function circleIntersectsBox2D(
  cx: number,
  cz: number,
  radius: number,
  box: ColliderBox
): boolean {
  const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
  const dx = cx - closestX;
  const dz = cz - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

export function groundHeightAt(x: number, z: number, stairs: StairSlope[]): number {
  let height = 0;
  for (const s of stairs) {
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
      let t = 0;
      if (s.axis === 'z') {
        const span = s.maxZ - s.minZ;
        t = span > 0 ? (z - s.minZ) / span : 0;
      } else {
        const span = s.maxX - s.minX;
        t = span > 0 ? (x - s.minX) / span : 0;
      }
      t = Math.max(0, Math.min(1, t));
      const stairY = s.startY + (s.endY - s.startY) * t;
      if (stairY > height) {
        height = stairY;
      }
    }
  }
  return height;
}

/**
 * Resolves sliding circle-vs-AABB collision across XZ axes with sub-stepping
 * so the player never passes through walls, closed doors, or solid furniture.
 */
export function resolvePlayerMovement(
  currentPos: Vec3,
  dx: number,
  dz: number,
  radius: number,
  colliders: ColliderBox[],
  stairs: StairSlope[]
): Vec3 {
  const totalDist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(totalDist / (radius * 0.4)));
  const stepX = dx / steps;
  const stepZ = dz / steps;

  let x = currentPos.x;
  let z = currentPos.z;
  let y = groundHeightAt(x, z, stairs);

  for (let s = 0; s < steps; s++) {
    // Try X axis
    const nextX = x + stepX;
    let blockedX = false;
    for (const box of colliders) {
      if (!box.solid) continue;
      if (box.maxY !== undefined && y >= box.maxY - 0.1) continue;
      if (box.minY !== undefined && y + 1.7 <= box.minY) continue;
      if (circleIntersectsBox2D(nextX, z, radius, box)) {
        blockedX = true;
        break;
      }
    }
    if (!blockedX) {
      x = nextX;
    }

    // Try Z axis
    const nextZ = z + stepZ;
    let blockedZ = false;
    for (const box of colliders) {
      if (!box.solid) continue;
      if (box.maxY !== undefined && y >= box.maxY - 0.1) continue;
      if (box.minY !== undefined && y + 1.7 <= box.minY) continue;
      if (circleIntersectsBox2D(x, nextZ, radius, box)) {
        blockedZ = true;
        break;
      }
    }
    if (!blockedZ) {
      z = nextZ;
    }

    y = groundHeightAt(x, z, stairs);
  }

  return { x, y, z };
}

export function isPositionWalkable(
  x: number,
  z: number,
  radius: number,
  colliders: ColliderBox[]
): boolean {
  for (const box of colliders) {
    if (!box.solid) continue;
    if (circleIntersectsBox2D(x, z, radius, box)) {
      return false;
    }
  }
  return true;
}
