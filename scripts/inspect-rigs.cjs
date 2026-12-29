// Inspect the actual GLB JSON chunk without decoding mesh buffers.
// This validates the runtime contract, not artistic quality or all glTF rules.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const ACTORS = ['mc_boy','mc_adult','mc_hat','mc_straitjacket','old_one_vortex'];
function readGlb(file) {
  const data = fs.readFileSync(file);
  assert.ok(data.length >= 20, file);
  assert.equal(data.readUInt32LE(0),0x46546c67, file+' magic');
  assert.equal(data.readUInt32LE(4),2,file+' version');
  assert.equal(data.readUInt32LE(8),data.length,file+' length');
  const len=data.readUInt32LE(12);
  assert.equal(data.readUInt32LE(16),0x4e4f534a,file+' JSON chunk');
  assert.ok(len+20<=data.length,file+' chunk bounds');
  return JSON.parse(data.subarray(20,20+len).toString('utf8').trim());
}
function inspectRigs(dir) {
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(root,'src/config.js'),'utf8')+'\n'+
    fs.readFileSync(path.join(root,'src/game/animation.js'),'utf8'),ctx);
  const catalog=vm.runInContext('ASSET_DEFS',ctx);
  return ACTORS.map(key=>{
    const gltf=readGlb(path.join(dir,catalog[key][0]));
    const nodes=gltf.nodes||[], skins=gltf.skins||[], animations=gltf.animations||[];
    const joints=new Set(skins.flatMap(s=>s.joints||[]));
    assert.ok(joints.size>0,key+' has no skeleton');
    for(const i of joints) assert.ok(Number.isInteger(i)&&nodes[i],key+' invalid joint '+i);
    for(const animation of animations) for(const c of animation.channels||[]) {
      assert.ok(animation.samplers[c.sampler],key+' invalid animation sampler');
      if(c.target.node!=null) assert.ok(nodes[c.target.node],key+' invalid animation target');
    }
    ctx.clips=animations.map(a=>({name:a.name||''}));
    const supported=vm.runInContext('Object.keys(resolveActorClips(clips))',ctx);
    return {key,skins:skins.length,joints:joints.size,clips:animations.map(a=>a.name||'(unnamed)'),supported};
  });
}
if(require.main===module) console.log(JSON.stringify(inspectRigs(path.resolve(process.argv[2]||path.join(root,'dist'))),null,2));
module.exports={inspectRigs,readGlb};
