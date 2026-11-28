// Run with node tools/check-sizing.cjs. Pure calculator tests do not need DOM/WebGL.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname,'../dist',file+'.js'),'utf8');
const dataFiles=['fit-profile','library-tops','library-outer','library-bottoms','library'];
const catalog = read('app').split('const categories=')[0];
const {garmentRegistry:r,products,estimateProfile,recommendFit} = vm.runInNewContext(
  dataFiles.map(read).join('\n')+'\n'+catalog+'\n;({garmentRegistry,products,estimateProfile,recommendFit})'
);
assert.equal(Object.keys(r).length,25);
assert.equal(new Set(products.map(p=>p.id)).size,73);
for (const item of products) {
  assert.ok(fs.existsSync(path.join(__dirname,'../dist/assets',item.img)),item.img);
  assert.ok(fs.existsSync(path.join(__dirname,'../dist/assets',item.asset)),item.asset);
}
const slimBody = estimateProfile(175,55);
const regularBody = estimateProfile(175,65);
const tee = recommendFit(r.tee,slimBody,'Oversized');
assert.equal(tee.best.size,'L');
assert.ok(tee.alternative && tee.alternative.size !== tee.best.size);
assert.equal(tee.best.dimensions.chest,116);
assert.equal(tee.best.ease,116-slimBody.chest);
assert.ok(recommendFit(r.tee,slimBody,'Regular').best.dimensions.chest < tee.best.dimensions.chest);
assert.equal(recommendFit(r.tee,estimateProfile(175,55,92),'Oversized').best.ease,24);
const measured = estimateProfile(175,65,100,82,44,105,76);
assert.equal(measured.hip,105);
assert.equal(measured.measured.hip,true);
assert.equal(measured.measured.head,false);
assert.match(recommendFit(r.cargo,measured,'Regular').reliability,/pinggul/);
assert.equal(recommendFit(r.tank,regularBody,'Regular').best.size,'L');
assert.ok(recommendFit(r.vest,regularBody,'Relaxed').best);
assert.ok(recommendFit(r['cargo-shorts'],regularBody,'Regular').best);
const pants = recommendFit(r.cargo,regularBody,'Regular');
assert.ok(pants.best);
assert.equal(pants.best.ease,pants.best.dimensions.waist - regularBody.waist);
assert.ok(pants.best.areas.thigh !== undefined && pants.best.areas.inseam !== undefined);
assert.equal(pants.best.areas.chest,undefined);
assert.ok(recommendFit(r.hoodie,regularBody,'Regular').best);
assert.ok(recommendFit(r.jacket,regularBody,'Relaxed').best);
assert.equal(recommendFit(r.cargo,estimateProfile(175,65,undefined,120,undefined,145),'Regular').best,null);
assert.equal(recommendFit(r.tee,estimateProfile(175,65,125),'Slim').best,null);
assert.equal(recommendFit(r.cap,regularBody,'Regular').best.size,'One Size');
assert.equal(recommendFit(r.cap,estimateProfile(175,65,null,null,null,null,null,65),'Relaxed').best,null);
for(const invalid of [null,undefined,'','  ',-1,130,212,NaN,Infinity]) {
  assert.throws(()=>estimateProfile(invalid,65));
}
for(const invalid of [null,'',-1,NaN,Infinity,0]) assert.throws(()=>estimateProfile(175,invalid));
assert.throws(()=>estimateProfile(175,65,999));
assert.throws(()=>recommendFit(r.tee,slimBody,'Unknown'));
assert.equal(estimateProfile(175,55,92).chest,estimateProfile(175,90,92).chest);
for(const product of Object.values(r)) {
  for(const preference of ['Slim','Regular','Relaxed','Oversized']) {
    const result = recommendFit(product,regularBody,preference);
    assert.deepEqual(Array.from(result.candidates,x=>x.size),Object.keys(product.chart));
    if(result.best) assert.ok(result.best.eligible);
    for(const candidate of result.candidates) assert.ok(Number.isFinite(candidate.score));
  }
}
console.log('Smart Fit checks passed for 25 designs, 73 SKUs, four preferences, direct measurements, range and no-match cases.');
