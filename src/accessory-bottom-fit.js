import { mannequinY } from './mannequin.js';

function blend(a, b, weight) { return a + (b - a) * weight; }
function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t*t*(3 - 2*t);
}

// Each side of the lower-body pattern is referenced to its own leg centre.
// The panel above the fork is referenced to the centre of the pelvis.
function fitBottom(output, rest, profile, dimensions, entry) {
  const {height, weight, waist} = profile;
  const volume = Math.sqrt((weight / 65) / (height / 175));
  const seat = profile.hip ?? volume * 94;
  const thigh = profile.thigh ?? 54 * (0.28 + 0.72 * volume);
  const waistbandY = mannequinY(1.05, height) + (profile.inseam - 78*height/175)/100 * (1-smooth(.82,1.42,1.05));
  const forkY = waistbandY - (dimensions.length - dimensions.inseam) / 100;
  const hemY = Math.max(0.029, waistbandY - dimensions.length / 100);
  // Each authored M mesh starts at its actual cuff and waistband heights. Referencing
  // that hem keeps the shorts at mid-thigh/knee when changing size or leg length.
  const sample = entry.chart.M;
  const restHem = entry.key === 'cargo' ? .055 : 1.05 - sample.length/100;
  const restFork = entry.key === 'cargo' ? .78 : 1.05 - (sample.length-sample.inseam)/100;
  const legVolume = Math.max(dimensions.thigh / sample.thigh, thigh / (sample.thigh-1));
  const hipVolume = Math.max(dimensions.hip / sample.hip, seat / (sample.hip-1));
  const waistVolume = Math.max(dimensions.waist / sample.waist, waist / (sample.waist+7));
  const legSpacing = 0.77 + 0.23 * volume;
  for (let i = 0; i < rest.length; i += 3) {
    const x = rest[i], y = rest[i+1], z = rest[i+2];
    const hip = smooth(.70,.88,y);
    const band = smooth(.90,1.046,y);
    const leg = blend(0.75 + 0.25 * dimensions.thigh / sample.thigh, legVolume, smooth(.31,.70,y));
    const radius = blend(leg, blend(hipVolume, waistVolume, band), hip);
    const axis = Math.sign(x) * blend(.11,.09,smooth(.43,.82,y)) * (1 - hip);
    const fittedY = y < restFork
      ? blend(hemY, forkY, (y-restHem)/(restFork-restHem))
      : blend(forkY, waistbandY, (y-restFork)/(1.05-restFork));
    output.setXYZ(i / 3, axis * legSpacing + (x-axis)*radius, fittedY, z*radius);
  }
}

function fitCap(output, rest, profile) {
  const h = profile.height / 175;
  const headScale = 1 + (h - 1) * .24;
  const crownY = mannequinY(1.634, profile.height);
  const nominalHead = 57 * headScale;
  // Adjustment uses the actual head input if supplied. Brim projects forward
  // from the crown and retains its manufactured length when the strap changes.
  const fit = Math.min(62, Math.max(54, profile.head ?? nominalHead)) / 57;
  for (let i = 0; i < rest.length; i += 3) {
    const x = rest[i], y = rest[i+1], z = rest[i+2];
    const brim = Math.max(0, z - .093);
    output.setXYZ(i/3, x * fit, crownY + (y - 1.634)*headScale, (z - brim)*fit + brim);
  }
}

export function bindLowerOrCap(garment, bodyMesh, entry) {
  const panels = [];
  garment.traverse(object => {
    if (object.isMesh) panels.push({geometry:object.geometry, rest:object.geometry.attributes.position.array.slice()});
  });
  return (profile, size) => {
    for (const {geometry, rest} of panels) {
      const positions = geometry.attributes.position;
      if (entry.key === 'cap') fitCap(positions, rest, profile);
      else fitBottom(positions, rest, profile, entry.chart[size], entry);
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
  };
}
