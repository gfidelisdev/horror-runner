const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {validateRefinedMeshes}=require('../scripts/validate-refined-meshes.cjs');
test('four refined GLBs retain valid skinning, bounded triangles and textile UVs',()=>{
  const root=path.resolve(__dirname,'..');
  const rows=validateRefinedMeshes(root,undefined,false);
  assert.equal(rows.length,4);
  assert.deepEqual(rows.map(r=>r.triangles),[11552,13616,14656,13072]);
  assert.ok(rows.every(r=>r.joints===43));
});
