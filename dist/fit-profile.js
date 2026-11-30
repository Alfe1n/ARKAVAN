// All dimensions are centimetres. Chest, waist, hip, thigh and head are circumferences.
// The published tee chest/length and cargo waist/length are preserved. Other chart
// values, ease targets and the adult display profile are ARKAVAN concept calibrations.
const garmentRegistry = {
  tee: {
    key:'tee', name:'Core Oversized Tee', category:'Atasan', fitType:'top',
    ids:['tee-black','tee-ivory'], image:'catalog/tee-washed-black.webp', asset:'core-tee.glb',
    material:{name:'Cotton combed 24s', roughness:0.91},
    landmarks:['neck','shoulder','underarm','hem','sleeveOpening'], collision:{zones:['torso','upperArms'],clearanceCm:0.45},
    chart:{
      S:{chest:104,shoulder:48,length:67,sleeve:22}, M:{chest:110,shoulder:50,length:69,sleeve:23},
      L:{chest:116,shoulder:52,length:71,sleeve:24}, XL:{chest:122,shoulder:54,length:73,sleeve:25}
    }
  },
  hoodie: {
    key:'hoodie', name:'District Hoodie', category:'Outerwear', fitType:'outerwear',
    ids:['hoodie-olive'], image:'catalog/hoodie-military-olive.webp', asset:'district-hoodie.glb',
    material:{name:'Cotton fleece',roughness:0.96},
    landmarks:['neck','hood','shoulder','elbow','wrist','hem'], collision:{zones:['head','torso','arms'],clearanceCm:0.8},
    chart:{
      S:{chest:110,shoulder:49,length:65,sleeve:57}, M:{chest:116,shoulder:51,length:68,sleeve:59},
      L:{chest:122,shoulder:53,length:71,sleeve:61}, XL:{chest:128,shoulder:55,length:74,sleeve:63}
    }
  },
  jacket: {
    key:'jacket', name:'Form Utility Jacket', category:'Outerwear', fitType:'outerwear',
    ids:['jacket-charcoal'], image:'catalog/jacket-charcoal.webp', asset:'form-jacket.glb',
    material:{name:'Cotton canvas',roughness:0.89},
    landmarks:['collar','shoulder','elbow','wrist','zip','hem'], collision:{zones:['torso','arms'],clearanceCm:0.65},
    chart:{
      S:{chest:106,shoulder:46,length:64,sleeve:58}, M:{chest:112,shoulder:48,length:67,sleeve:60},
      L:{chest:118,shoulder:50,length:70,sleeve:62}, XL:{chest:124,shoulder:52,length:73,sleeve:64}
    }
  },
  cargo: {
    key:'cargo', name:'Transit Cargo Pants', category:'Bawahan', fitType:'bottom',
    ids:['cargo-black'], image:'catalog/cargo-washed-black.webp', asset:'cargo-pants.glb',
    material:{name:'Cotton twill',roughness:0.92},
    landmarks:['waist','hip','crotch','knee','ankle'], collision:{zones:['pelvis','thighs','calves'],clearanceCm:0.55},
    chart:{
      S:{waist:72,hip:96,thigh:59,inseam:72,length:98}, M:{waist:78,hip:102,thigh:62,inseam:74,length:100},
      L:{waist:84,hip:108,thigh:65,inseam:76,length:102}, XL:{waist:90,hip:114,thigh:68,inseam:78,length:104}
    }
  },
  cap: {
    key:'cap', name:'Field 6-Panel Cap', category:'Aksesori', fitType:'cap',
    ids:['cap-sand'], image:'cap-sand.webp', asset:'field-cap.glb',
    material:{name:'Cotton twill',roughness:0.9},
    landmarks:['brow','crown','occiput'], collision:{zones:['head'],clearanceCm:0.25},
    chart:{'One Size':{headMin:54,headMax:62,crownHeight:12}}
  }
};

// The existing tee guide also exposes the published flat chest measurement.
const teeChart = Object.entries(garmentRegistry.tee.chart)
  .map(([size,row])=>({size,width:row.chest/2,length:row.length}));

const fitRanges = {
  height:[145,205], weight:[40,115], chest:[75,125], waist:[60,120], shoulder:[34,52],
  hip:[75,145], inseam:[55,105], head:[48,70]
};
function fitInput(value, key, optional = false) {
  if (value == null || (typeof value === 'string' && !value.trim())) {
    if (optional) return null;
    throw new RangeError('Masukkan ' + key);
  }
  const number = Number(value);
  const [low,high] = fitRanges[key];
  if (!Number.isFinite(number) || number < low || number > high) throw new RangeError(key + ' di luar rentang ' + low + '–' + high);
  return number;
}
function estimateProfile(height, weight, chest, waist, shoulder, hip, inseam, head) {
  height = fitInput(height,'height');
  weight = fitInput(weight,'weight');
  // Scale lengths with stature and cross-sectional girths with sqrt(mass/stature).
  // Region-specific blending models a neutral mannequin; this is not a validated population survey.
  const length = height / 175;
  const girth = Math.sqrt(weight / 65 / length);
  const profile = {
    height, weight, chest:94*(0.65+0.35*girth), waist:80*(0.22+0.78*girth),
    shoulder:43*(0.68+0.32*length)*(0.86+0.14*girth), hip:94*(0.38+0.62*girth),
    thigh:54*(0.28+0.72*girth), inseam:78*length, sleeve:60*length,
    head:57*(0.88+0.12*length), measured:{}
  };
  for (const [name,input] of Object.entries({chest,waist,shoulder,hip,inseam,head})) {
    const actual = fitInput(input,name,true);
    profile.measured[name] = actual !== null;
    if (actual !== null) profile[name] = actual;
  }
  return profile;
}

const fitStyles = ['Slim','Regular','Relaxed','Oversized'];
const easeTargets = {
  tank:{chest:[-5,0,5,11],length:[-4,-3,-2,0]},
  top:{chest:[5,10,17,24],shoulder:[2,4,6,9],length:[-1,0,1,3]},
  outerwear:{chest:[10,16,22,29],shoulder:[2,4,6,9],length:[-2,0,1,3],sleeve:[-1,0,1,2]},
  bottom:{waist:[1,2,3,6],hip:[3,6,11,20],thigh:[2,4,7,11],inseam:[-3,-2,-1,0]}
};
const fitPolicies = {
  tank:{keys:['chest','length'],weights:[.88,.12],steps:[6,3],main:'chest',measured:['chest']},
  top:{keys:['chest','shoulder','length'],weights:[0.78,0.12,0.10],steps:[6,2,3],main:'chest',measured:['chest','shoulder']},
  outerwear:{keys:['chest','shoulder','length','sleeve'],weights:[0.65,0.14,0.10,0.11],steps:[6,2,3,3],main:'chest',measured:['chest','shoulder']},
  bottom:{keys:['waist','hip','thigh','inseam'],weights:[0.47,0.27,0.14,0.12],steps:[5,6,3,4],main:'waist',measured:['waist','hip','inseam']}
};
function matchDistance(policy, areas, targets, style) {
  return policy.keys.reduce((sum,key,index) =>
    sum + policy.weights[index]*Math.abs(areas[key]-targets[key][style])/policy.steps[index], 0);
}
function candidateFor(entry, profile, size, row, style) {
  const basePolicy = fitPolicies[entry.sizingPolicy ?? entry.fitType];
  const policy = row.sleeve === 0 ? {...basePolicy, keys:basePolicy.keys.filter(key=>key!=='sleeve')} : basePolicy;
  const targets = easeTargets[entry.sizingPolicy ?? entry.fitType];
  const areas = {};
  for (const key of policy.keys) {
    const reference = key === 'length' ? 0.39 * profile.height : key === 'inseam' ? profile.inseam * (entry.shortsRatio || 1) : profile[key];
    areas[key] = row[key] - reference;
  }
  let closestStyle = 0;
  const distances = fitStyles.map((_,index) => matchDistance(policy,areas,targets,index));
  for (let i=1; i<distances.length; i++) if (distances[i]<distances[closestStyle]) closestStyle=i;
  const enoughRoom = entry.fitType === 'bottom'
    ? areas.waist >= 0 && areas.waist <= 12 && areas.hip >= 1 && areas.thigh >= 1 && Math.abs(areas.inseam) <= 12
    : entry.sizingPolicy==='tank' ? areas.chest >= -8 && areas.chest <= 20 && Math.abs(areas.length)<=13
    : areas.chest >= (entry.fitType==='outerwear' ? 5 : 2) && areas.chest<=40 && areas.shoulder>=-1 && Math.abs(areas.length)<=13;
  return {size, dimensions:row, areas, ease:areas[policy.main], classification:fitStyles[closestStyle],
    score:distances[style], eligible:enoughRoom && distances[style]<=2.3};
}
const fitMeasureNames = {chest:'dada',shoulder:'bahu',waist:'pinggang',hip:'pinggul',inseam:'inseam',thigh:'paha'};
function recommendFit(entry, profile, preference='Regular') {
  const style = fitStyles.indexOf(String(preference).replace(/\s+Fit$/i,'').trim());
  if (style<0) throw new RangeError('Preferensi fit tidak tersedia');
  if (entry.fitType === 'cap') {
    const [size,row] = Object.entries(entry.chart)[0];
    const eligible = profile.head >= row.headMin && profile.head <= row.headMax;
    const candidate = {size,dimensions:row,areas:{head:row.headMax-profile.head},ease:row.headMax-profile.head,
      classification:'Adjustable',eligible,score:0};
    return {best:eligible?candidate:null,alternative:null,candidates:[candidate],
      reason:eligible?'Tali belakang dapat disetel untuk lingkar kepala 54–62 cm.':'Lingkar kepala berada di luar rentang setelan 54–62 cm.',
      reliability:profile.measured.head?'Menggunakan lingkar kepala terukur.':'Estimasi awal. Ukur lingkar kepala untuk memeriksa setelan.'};
  }
  const policy = fitPolicies[entry.sizingPolicy ?? entry.fitType];
  const candidates = Object.entries(entry.chart).map(([size,row]) => candidateFor(entry,profile,size,row,style));
  const eligible = candidates.filter(candidate=>candidate.eligible).sort((a,b)=>a.score-b.score);
  const best = eligible[0] || null;
  const actual = policy.measured.filter(key => profile.measured[key]);
  const reliability = actual.length
    ? 'Menggunakan hasil ukur ' + actual.map(key=>fitMeasureNames[key]).join(', ') + '. Dimensi lain memakai estimasi.'
    : 'Estimasi awal dari tinggi dan berat. Pengukuran langsung dapat memperbaiki pilihan.';
  let reason = 'Belum ada ukuran dalam chart konsep yang memenuhi ruang gerak dan target fit ini.';
  if (best) {
    reason = 'Ruang ' + fitMeasureNames[policy.main] + ' ' + Math.round(best.ease) + ' cm untuk target ' +
      easeTargets[entry.sizingPolicy ?? entry.fitType][policy.main][style] + ' cm.';
    if (entry.fitType==='outerwear') reason += ' Target mencakup ruang untuk lapisan dalam.';
  }
  return {best,alternative:eligible[1]||null,candidates,reason,reliability};
}
