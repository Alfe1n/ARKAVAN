/**
 * Dress the original Y-up Core Tee. The CAD axes and reference measurements
 * come from tools/generate_tee.py. All vertex positions remain in metres.
 */
const SIZES = {
  S: { width: 0.52, length: 0.67 },
  M: { width: 0.55, length: 0.69 },
  L: { width: 0.58, length: 0.71 },
  XL: { width: 0.61, length: 0.73 }
};

function smoothstep(lo, hi, value) {
  const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

/** Retain the source's smooth normals across separate fabric pattern UVs. */
function seamGroups(positions) {
  const positionsByKey = new Map();
  for (let i = 0; i < positions.length; i += 3) {
    const key = [positions[i], positions[i + 1], positions[i + 2]]
      .map(value => Math.round(value * 1e6)).join(',');
    const group = positionsByKey.get(key);
    if (group) group.push(i / 3);
    else positionsByKey.set(key, [i / 3]);
  }
  return Array.from(positionsByKey.values()).filter(group => group.length > 1);
}

function updateNormals(geometry, seams) {
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  for (const group of seams) {
    let x = 0, y = 0, z = 0;
    for (const index of group) {
      x += normals.getX(index);
      y += normals.getY(index);
      z += normals.getZ(index);
    }
    const length = Math.hypot(x, y, z);
    if (length > 0.001) {
      for (const index of group) normals.setXYZ(index, x / length, y / length, z / length);
    }
  }
  normals.needsUpdate = true;
}

// Intersect the current body with horizontal planes. A slice can contain both
// arms and the torso, so its parity test also works inside the underarm gap.
function bodySlices(mesh) {
  const step = 0.006;
  const slices = [];
  const geometry = mesh.geometry;
  const points = geometry.attributes.position;
  const indices = geometry.index?.array;
  const count = indices?.length ?? points.count;
  for (let i = 0; i < count; i += 3) {
    const a = indices ? indices[i] : i;
    const b = indices ? indices[i + 1] : i + 1;
    const c = indices ? indices[i + 2] : i + 2;
    const ids = [a, b, c];
    const ys = [points.getY(a), points.getY(b), points.getY(c)];
    const first = Math.max(0, Math.ceil(Math.min(...ys) / step));
    const last = Math.ceil(Math.max(...ys) / step);
    for (let row = first; row < last; row++) {
      const y = row * step;
      const hit = [];
      for (let j = 0; j < 3; j++) {
        const k = (j + 1) % 3;
        if ((ys[j] > y) === (ys[k] > y)) continue;
        const t = (y - ys[j]) / (ys[k] - ys[j]);
        const start = ids[j], end = ids[k];
        hit.push(points.getX(start) + t * (points.getX(end) - points.getX(start)),
          points.getZ(start) + t * (points.getZ(end) - points.getZ(start)));
      }
      if (hit.length === 4) (slices[row] ??= []).push(...hit);
    }
  }
  return function correct(positions) {
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
      const segments = slices[Math.round(y / step)];
      if (!segments) continue;
      let inside = false;
      let minSquared = Infinity, nearX = 0, nearZ = 0;
      for (let j = 0; j < segments.length; j += 4) {
        const ax = segments[j], az = segments[j + 1];
        const bx = segments[j + 2], bz = segments[j + 3];
        const dx = bx - ax, dz = bz - az;
        if ((az > z) !== (bz > z) && x < ax + dx * (z - az) / dz) inside = !inside;
        const lengthSquared = dx*dx + dz*dz;
        if (!lengthSquared) continue;
        const t = Math.max(0, Math.min(1, ((x-ax)*dx + (z-az)*dz) / lengthSquared));
        const px = ax + t*dx - x, pz = az + t*dz - z;
        const d2 = px*px + pz*pz;
        if (d2 < minSquared) {
          minSquared = d2; nearX = px; nearZ = pz;
        }
      }
      const gap = 0.0045;
      if (!inside && minSquared >= gap*gap) continue;
      const distance = Math.sqrt(minSquared);
      if (distance < 1e-8) continue;
      const shift = inside ? Math.min(distance + gap, 0.04) : distance - gap;
      positions.setXYZ(i, x + nearX * shift / distance, y, z + nearZ * shift / distance);
    }
  };
}

export function bindTee(garment, mannequin) {
  let bodyVersion = -1, correctContact;
  const panels = [];
  garment.traverse(object => {
    if (!object.isMesh) return;
    const geometry = object.geometry;
    const rest = geometry.attributes.position.array.slice();
    panels.push({ geometry, rest, seams: seamGroups(rest) });
  });

  return function update(profile, size) {
    const chart = SIZES[size] || SIZES.M;
    const heightRatio = profile.height / 175;
    const shoulderRatio = profile.shoulder / 43;
    const chestRatio = profile.chest / 94;
    const waistRatio = profile.waist / 80;
    // Ease is shared between transverse width and front/back volume.
    // The original 0.49 m underarm span includes the drop-shoulder join.
    const grade = chart.width / 0.55;
    const lengthScale = chart.length / 0.722;
    const neckY = 1.492 + (profile.height / 100 - 1.75) * 0.871;
    if (mannequin && mannequin.geometry.attributes.position.version !== bodyVersion) {
      correctContact = bodySlices(mannequin);
      bodyVersion = mannequin.geometry.attributes.position.version;
    }

    for (const { geometry, rest, seams } of panels) {
      const output = geometry.attributes.position;
      for (let i = 0; i < rest.length; i += 3) {
        const x = rest[i], y = rest[i + 1], z = rest[i + 2];
        const side = Math.sign(x), ax = Math.abs(x);
        const chestBand = smoothstep(0.14, 0.47, y);
        const shoulderBand = smoothstep(0.43, 0.68, y);
        const torsoRatio = waistRatio + (chestRatio - waistRatio) * chestBand;
        const bodyWidth = 0.80 + 0.34 * (torsoRatio - 1);
        const widthScale = grade * bodyWidth;
        const upperWidth = shoulderRatio + 0.5 * (grade - 1);
        const across = widthScale + (upperWidth - widthScale) * shoulderBand;
        const sleeve = smoothstep(0.239, 0.31, ax);
        const pivotX = 0.241;
        const sleeveCenter = 0.29 * heightRatio + 0.185 * (shoulderRatio - heightRatio);
        const sleeveX = sleeveCenter + (ax - 0.316) * grade;
        const fittedX = ax * across + (sleeveX - ax * across) * sleeve;
        const outsideNeck = smoothstep(0.075, pivotX, ax);
        // Lift the dropped shoulder seam above the deltoid as the arm descends.
        const shoulderCap = outsideNeck * smoothstep(0.45, 0.61, y);
        const shoulderLift = 0.061 * shoulderCap;
        const fittedY = neckY + (y - 0.729) * lengthScale + shoulderLift;
        // At the hem and rib cage the folded mesh has different native depth.
        const torsoDepth = (1.34 - 0.17 * chestBand) * (0.55 * grade + 0.45 * torsoRatio);
        const neckDepth = 1.03 + 0.37 * (chestRatio - 1);
        const depth = torsoDepth + (neckDepth - torsoDepth) * smoothstep(0.57, 0.72, y);
        const sleeveDepth = 1.22 * (0.6 * grade + 0.4 * chestRatio);
        const fittedZ = z * (depth + (sleeveDepth - depth) * sleeve) +
          0.012 * sleeve - 0.005 * (1 - chestBand) +
          0.037 * shoulderCap * Math.tanh((z - 0.004) / 0.024);
        output.setXYZ(i / 3, side * (fittedX + 0.014 * shoulderCap), fittedY, fittedZ);
      }
      correctContact?.(output);
      output.needsUpdate = true;
      updateNormals(geometry, seams);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
  };
}
