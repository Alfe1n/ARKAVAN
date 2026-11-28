import { bodySlices, seamGroups, updateNormals } from './tee-fit.js';
import { mannequinY } from './mannequin.js';

const clamp = (n, low, high) => Math.min(high, Math.max(low,n));
function blend(low,high,value) {
  const n = clamp((value-low)/(high-low),0,1);
  return n*n*(3-2*n);
}
const mix = (a,b,t) => a+(b-a)*t;

// The outerwear library shares the same shoulder block and metre-based rest pose.
export function bindOuterwear(garment, body, entry) {
  const hasHood = entry.key === 'hoodie' || entry.key === 'zip-hoodie';
  const hasSleeves = entry.chart.M.sleeve > 0;
  const panels = [];
  const normals = new Set();
  garment.traverse(mesh => {
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry;
    // glTF can share accessor buffers between the fabric and zip primitives.
    // Each primitive computes normals from its own triangles after deformation.
    if (normals.has(geometry.attributes.normal)) {
      geometry.setAttribute('normal', geometry.attributes.normal.clone());
    }
    normals.add(geometry.attributes.normal);
    const rest = geometry.attributes.position.array.slice();
    panels.push({geometry,rest,seams:seamGroups(rest)});
  });
  let lastVersion = -1, projectContact;
  return function update(profile, size) {
    const row = entry.chart[size] || entry.chart.M, reference = entry.chart.M;
    const grade = row.chest / reference.chest;
    const height = profile.height / 175, shoulder = profile.shoulder / 43;
    const bulk = .55*profile.chest/94 + .45*profile.waist/80;
    const wristX = .185*shoulder + .160*height;
    const neck = mannequinY(1.493,profile.height);
    const sleeveLength = row.sleeve / 100;
    const length = row.length / 100;
    if (body && body.geometry.attributes.position.version !== lastVersion) {
      projectContact = bodySlices(body,entry.collision.clearanceCm/100);
      lastVersion = body.geometry.attributes.position.version;
    }
    for (const {geometry, rest, seams} of panels) {
      const position = geometry.attributes.position;
      for (let i=0;i<rest.length;i+=3) {
        const x=rest[i], y=rest[i+1], z=rest[i+2], ax=Math.abs(x), hand=Math.sign(x);
        const sleeve = hasSleeves ? blend(.235,.315,ax) : 0;
        const hood = hasHood ? blend(.677,.745,y)*(1-blend(.122,.178,ax)) : 0;
        const cap = blend(.08,.235,ax)*blend(.436,.614,y);
        const across = mix(.84*grade+.18*(bulk-1),shoulder*(row.shoulder/reference.shoulder),blend(.43,.68,y));
        let px = ax * across + .012*cap;
        let py = neck + (y-.720)*length/.702 + .061*cap;
        let pz = z*(1.35*grade+.22*(bulk-1))+.038*cap*Math.tanh((z-.004)/.023);
        // Fit wrists to the A-pose arm line while retaining the sleeve's volume.
        const along = clamp((.59-y)/.48,0,1);
        const sourceCenter = .263+.109*along+.075*Math.sin(Math.PI*along);
        const targetCenter = mix(.221*shoulder,wristX,along);
        px = mix(px,targetCenter+(ax-sourceCenter)*grade,sleeve);
        py = mix(py,mannequinY(1.455,profile.height)+(y-.614)*sleeveLength/.505,sleeve);
        pz = mix(pz,z*(1.34*grade+.12*(bulk-1)) + .033*along,sleeve);
        // The hood encloses the head. Grading its height like the jacket body
        // would place the crown below the head for short garment sizes.
        const headScale = 1+.24*(height-1);
        px = mix(px,ax*1.06*headScale,hood);
        py = mix(py,neck+(y-.71)*1.10*headScale,hood);
        pz = mix(pz,z*1.10*headScale+.009,hood);
        position.setXYZ(i/3,hand*px,py,pz);
      }
      projectContact?.(position);
      position.needsUpdate=true;
      updateNormals(geometry,seams);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
  };
}
