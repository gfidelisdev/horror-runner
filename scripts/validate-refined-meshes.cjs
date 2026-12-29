// Verify the assets themselves, not only the declared triangle count.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..');
const PLAYER_MODELS=['main_char_boy','main_char','main_char_hat','main_char_straitjacket'];
const WIDTH={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const SIZE={5121:1,5123:2,5125:4,5126:4};
function readGLB(file){
  const b=fs.readFileSync(file);
  assert.equal(b.readUInt32LE(0),0x46546c67);
  assert.equal(b.readUInt32LE(4),2);
  assert.equal(b.readUInt32LE(8),b.length);
  const n=b.readUInt32LE(12);
  assert.equal(b.readUInt32LE(16),0x4e4f534a);
  const json=JSON.parse(b.subarray(20,20+n));
  assert.equal(b.readUInt32LE(24+n),0x004e4942);
  const bin=b.subarray(28+n,28+n+b.readUInt32LE(20+n));
  return {json,bin};
}
function accessor(g,i){
  const a=g.json.accessors[i],v=g.json.bufferViews[a.bufferView];
  const width=WIDTH[a.type],bytes=SIZE[a.componentType],start=(v.byteOffset||0)+(a.byteOffset||0);
  const stride=v.byteStride||width*bytes;
  assert.ok(start+(a.count-1)*stride+width*bytes<=g.bin.length);
  const rows=[];
  const read={5121:'readUInt8',5123:'readUInt16LE',5125:'readUInt32LE',5126:'readFloatLE'}[a.componentType];
  for(let k=0;k<a.count;k++){
    const row=[];
    for(let j=0;j<width;j++)row.push(g.bin[read](start+k*stride+j*bytes));
    rows.push(row);
  }
  return rows;
}
const tri=g=>g.json.meshes.reduce((n,m)=>n+m.primitives.reduce((n,p)=>n+g.json.accessors[p.indices].count/3,0),0);
function inspectDerivative(file,original){
  const g=readGLB(file),j=g.json;
  assert.ok(j.skins.length>0);
  let vertices=0;
  const joints=j.skins[0].joints.length;
  for(const m of j.meshes)for(const p of m.primitives){
    const a=p.attributes,pos=accessor(g,a.POSITION),normal=accessor(g,a.NORMAL),skin=accessor(g,a.JOINTS_0),weight=accessor(g,a.WEIGHTS_0);
    const idx=accessor(g,p.indices);
    vertices+=pos.length;
    assert.equal(normal.length,pos.length);
    assert.equal(skin.length,pos.length);
    assert.equal(weight.length,pos.length);
    for(const row of pos)assert.ok(row.every(Number.isFinite));
    for(const row of normal)assert.ok(row.every(Number.isFinite)&&Math.abs(Math.hypot(...row)-1)<.003,'normal');
    for(const row of skin)assert.ok(row.every(n=>Number.isInteger(n)&&n>=0&&n<joints),'joint index');
    for(const row of weight)assert.ok(row.every(n=>n>=0&&n<=1)&&Math.abs(row.reduce((a,b)=>a+b,0)-1)<.0001,'skin weights');
    for(const [i] of idx)assert.ok(Number.isInteger(i)&&i>=0&&i<pos.length,'triangle vertex');
    assert.equal(idx.length%3,0);
    const mat=j.materials[p.material];
    if(mat.normalTexture){
      assert.ok(a.TEXCOORD_0!==undefined,'normal map UV');
      assert.equal(accessor(g,a.TEXCOORD_0).length,pos.length);
    }
  }
  const triangles=tri(g);
  assert.ok(triangles>=10000&&triangles<=16000,'triangle budget');
  assert.ok(j.materials.some(m=>m.normalTexture),'fabric texture');
  assert.ok(j.animations.some(a=>a.name==='Walk')&&j.animations.some(a=>a.name==='Idle'));
  let sourceTriangles=null;
  if(original){
    const old=readGLB(original),o=old.json;
    sourceTriangles=tri(old);
    assert.equal(triangles,sourceTriangles*4);
    assert.deepEqual(j.nodes,o.nodes,'node hierarchy and transforms');
    assert.equal(j.skins.length,o.skins.length);
    j.skins.forEach((s,i)=>{
      assert.deepEqual(s.joints,o.skins[i].joints);
      assert.equal(s.skeleton,o.skins[i].skeleton);
      assert.deepEqual(accessor(g,s.inverseBindMatrices),accessor(old,o.skins[i].inverseBindMatrices),'bind matrices');
    });
    assert.equal(j.animations.length,o.animations.length);
    j.animations.forEach((a,i)=>{
      const b=o.animations[i];
      assert.equal(a.name,b.name);assert.deepEqual(a.channels,b.channels);
      a.samplers.forEach((s,k)=>{
        const t=b.samplers[k];assert.equal(s.interpolation,t.interpolation);
        assert.deepEqual(accessor(g,s.input),accessor(old,t.input),'keyframe times');
        assert.deepEqual(accessor(g,s.output),accessor(old,t.output),'keyframe values');
      });
    });
  }
  return {file:path.basename(file),vertices,sourceTriangles,triangles,joints,bytes:fs.statSync(file).size};
}
function validateRefinedMeshes(root=ROOT,sourceDir=path.join(root,'assets/pessoas'),requireOriginals=true){
  return PLAYER_MODELS.map(name=>{
    const original=path.join(sourceDir,name+'_rigged.glb');
    if(requireOriginals)assert.ok(fs.existsSync(original),'Missing original: '+original);
    return inspectDerivative(path.join(root,'assets/pessoas',name+'_refined.glb'),fs.existsSync(original)?original:null);
  });
}
if(require.main===module) console.log(JSON.stringify(validateRefinedMeshes(ROOT,process.argv[2]||undefined,process.argv.includes('--require-originals')),null,2));
module.exports={validateRefinedMeshes,inspectDerivative};
