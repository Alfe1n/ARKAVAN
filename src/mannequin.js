import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

// Distribute extra height mainly over legs and torso, preserving adult head size.
export function mannequinY(y, heightCm) {
  const delta = heightCm / 100 - 1.75;
  const fraction = y < .9 ? .54 * y / .9 :
    y < 1.47 ? .54 + .32 * (y - .9) / .57 :
    .86 + .14 * (y - 1.47) / .28;
  return y + delta * fraction;
}

export async function createMannequin(signal) {
  const response = await fetch(new URL('assets/studio-mannequin.glb', import.meta.url), { signal });
  if (!response.ok) throw new Error('Mannequin unavailable');
  const buffer = await response.arrayBuffer();
  signal?.throwIfAborted();
  const asset = await new GLTFLoader().parseAsync(buffer, '');
  const mesh = asset.scene.getObjectByProperty('isMesh', true);
  if (signal?.aborted) {
    mesh.geometry.dispose();
    mesh.material.dispose();
    signal.throwIfAborted();
  }
  mesh.castShadow = true;
  const geometry = mesh.geometry;
  const attribute = geometry.getAttribute('position');
  const reference = attribute.array.slice();

  function update({ height, weight, chest, waist, shoulder }) {
    const h = height / 175;
    const volume = Math.sqrt((weight / 65) / h);
    const limb = mix(1, volume, .72);
    const chestRatio = chest / 94;
    const waistRatio = waist / 80;
    const shoulderRatio = shoulder / 43;
    for (let i = 0; i < attribute.count; i++) {
      const x = reference[i*3], y = reference[i*3+1], z = reference[i*3+2];
      const side = x < 0 ? -1 : 1;
      const ax = Math.abs(x);
      // Separate radial volume from limb centre lines so slender limbs remain attached.
      const leg = 1 - smooth(.77, .925, y);
      const arm = smooth(.155, .21, ax) * smooth(.68, .76, y) * (1 - smooth(1.415, 1.475, y));
      const upper = smooth(1.06, 1.26, y);
      let radiusX = mix(waistRatio, chestRatio, upper);
      let radiusZ = radiusX;
      const hip = 1 - smooth(.9, 1.04, y);
      radiusX = mix(radiusX, volume, hip);
      radiusZ = mix(radiusZ, volume, hip);
      radiusX = mix(radiusX, shoulderRatio, smooth(1.29, 1.423, y));
      // Preserve recognizable facial proportions even at the profile limits.
      const head = smooth(1.466, 1.55, y);
      const headScale = mix(1, h, .24);
      let dx = ax * mix(radiusX, headScale, head);
      let dz = z * mix(radiusZ, headScale, head);
      const legCenter = mix(.102, .086, smooth(.47, .85, y));
      dx = mix(dx, legCenter * mix(1, volume, .23) + (ax-legCenter)*limb, leg);
      dz = mix(dz, z * mix(limb, mix(1, h, .62), 1 - smooth(.065, .16, y)), leg);
      const armCenter = .185 + Math.max(0, 1.435 - y)*.307;
      const armTarget = .185*shoulderRatio + (armCenter-.185)*h;
      dx = mix(dx, armTarget + (ax-armCenter)*limb, arm);
      dz = mix(dz, z*limb, arm);
      attribute.setXYZ(i, side * dx, mannequinY(y,height), dz);
    }
    attribute.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }

  return { mesh, update };
}
