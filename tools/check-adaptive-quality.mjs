import assert from 'node:assert/strict';
import {createQualityController, renderPixelRatio, QUALITY_LEVELS} from '../src/adaptive-quality.js';

const auto=createQualityController('auto');
let now=0;
const frame=(ms,cost)=>auto.sample(ms,cost,now+=ms);
assert.equal(auto.level.name,'Balanced');
for(let i=0;i<14;i++) frame(34,11);
assert.equal(auto.level.name,'Eco');
for(let i=0;i<120;i++) frame(33,2);
assert.equal(auto.level.name,'Eco','upgrade may not bypass cooldown');
for(let i=0;i<300 && auto.level.name==='Eco';i++) frame(33,2);
assert.equal(auto.level.name,'Balanced');
for(let i=0;i<600 && auto.level.name==='Balanced';i++) frame(16.67,2);
assert.equal(auto.level.name,'High Quality');
assert.equal(createQualityController('auto',true).level.name,'Eco');
for(const [mode,level] of [['eco','Eco'],['high','High Quality']]) {
  const fixed=createQualityController(mode);
  for(let i=1;i<=200;i++) fixed.sample(75,35,75*i);
  assert.equal(fixed.level.name,level);
}
assert.ok(renderPixelRatio(QUALITY_LEVELS[2],3000,1000,3,1024)<=1024/3000);
console.log('Governor, cooldown, gradual restoration, fixed modes and DPR cap passed.');
