const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {readGlb}=require('../scripts/inspect-rigs.cjs');
const original='assets/monsters/Meshy_AI_Nhal_Veyr_o_Devorador_das_Quatro_Faces_20270102_texture_remesh_tri_leve.glb';
const old='assets/monsters/monstro_vortex_rigged.glb';
const rigged='assets/monsters/nhal_veyr_meshy_rigged.glb';
const root=path.resolve(__dirname,'..');
const resolve=f=>path.join(root,f);
test('Nhal’Veyr keeps the source silhouette, PBR maps and legacy runtime bone contract',()=>{
 const source=readGlb(resolve(original)),g=readGlb(resolve(rigged)),legacy=readGlb(resolve(old));
 const prim=g.meshes[0].primitives[0],p=prim.attributes,a=g.accessors;
 assert.equal(a[prim.indices].count,9000);
 assert.equal(a[p.POSITION].count,source.accessors[source.meshes[0].primitives[0].attributes.POSITION].count);
 assert.ok(g.materials[0].pbrMetallicRoughness.baseColorTexture&&g.materials[0].pbrMetallicRoughness.metallicRoughnessTexture&&g.materials[0].normalTexture);
 assert.ok(!g.extensionsRequired?.length);
 assert.ok(g.images.every(i=>['image/png','image/jpeg'].includes(i.mimeType)));
 assert.ok(fs.statSync(resolve(rigged)).size<1800000);
 assert.equal(legacy.skins.length,1);
 const joints=new Set(g.skins[0].joints.map(i=>g.nodes[i].name));
 for(const b of ['Root','Base','Pelvis','Spine1','Spine2','Chest','Neck','Portal'])assert.ok(joints.has(b),b);
 for(const arm of ['ArmUL','ArmUR','ArmLL','ArmLR'])for(const n of [0,1,2,3,4,5,'head','jaw'])assert.ok(joints.has(arm+'_'+n));
 for(let i=0;i<8;i++)for(let j=0;j<3;j++)assert.ok(joints.has('Root'+i+'_'+j));
 assert.equal(joints.size,64);
 const clips=g.animations.map(x=>x.name);
 assert.deepEqual(clips,['Idle','Pursue','Capture','Observe','TentacleReach','Recoil']);
 const portal=g.nodes.findIndex(n=>n.name==='Portal'),rootBone=g.nodes.findIndex(n=>n.name==='Root');
 assert.ok(g.animations.every(clip=>clip.channels.every(c=>c.target.path==='rotation'&&c.target.node!==portal&&c.target.node!==rootBone)));
 const bytes=fs.readFileSync(resolve(rigged)),bin=28+bytes.readUInt32LE(12);
 function values(index,stride,read){
  const ac=a[index],bv=g.bufferViews[ac.bufferView],offset=bin+(bv.byteOffset||0)+(ac.byteOffset||0);
  return Array.from({length:ac.count},(_,i)=>Array.from({length:stride},(_,j)=>read(bytes,offset+i*(bv.byteStride||stride*(ac.componentType===5123?2:4))+j*(ac.componentType===5123?2:4))));
 }
 const joint=values(p.JOINTS_0,4,(b,i)=>b.readUInt16LE(i)),weight=values(p.WEIGHTS_0,4,(b,i)=>b.readFloatLE(i));
 for(let i=0;i<joint.length;i++){
  assert.ok(joint[i].every(n=>n<joints.size));
  assert.ok(weight[i].every(w=>Number.isFinite(w)&&w>=0&&w<=1));
  assert.ok(Math.abs(weight[i].reduce((x,y)=>x+y,0)-1)<1e-5);
  assert.ok(joint[i].every((n,k)=>n!==portal||weight[i][k]===0),'Portal must never deform the skin');
 }
 for(const c of g.animations.filter(x=>['Idle','Pursue','Observe'].includes(x.name)))for(const sampler of c.samplers){
  const q=values(sampler.output,4,(b,i)=>b.readFloatLE(i));assert.deepEqual(q[0],q.at(-1),c.name+' seamless loop');
 }
 const config=vm.runInNewContext(fs.readFileSync(resolve('src/config.js'),'utf8')+'\nASSET_DEFS.old_one_vortex');
 assert.equal(config[0],rigged);assert.equal(config[3],old);
 const height=a[p.POSITION].max[1]-a[p.POSITION].min[1];assert.ok(height>1.9&&height<1.91);
});
test('failed new GLB tries the original once and ignores stale primary callbacks',async()=>{
 const paths=[],pending=[],discarded=[];
 const ctx=vm.createContext({ASSET_DEFS:{old_one_vortex:[rigged,9.66,11.5,old]},window:{GLB_B64:{old_one_vortex:'stale'}},
  THREE:{GLTFLoader:class{load(url,ok,progress,fail){paths.push(url);pending.push({ok,fail});}},Vector3:class{},Box3:class{setFromObject(){return this}getSize(){return{x:1,y:1,z:1}}getCenter(){return{x:0,y:0,z:0}}get min(){return{y:0}}},Group:class{add(o){this.child=o}}},
  console:{warn(){}},setTimeout,clearTimeout,discardUnattachedTrackRoot:o=>discarded.push(o),refreshEntityModels:()=>{}});
 vm.runInContext(fs.readFileSync(resolve('src/assets.js'),'utf8'),ctx);
 const promise=vm.runInContext("readCatalogAsset('old_one_vortex')",ctx);
 pending[0].fail('missing');pending[0].fail('duplicate');
 assert.deepEqual(paths,[rigged,old]);
 const stale={};pending[0].ok({scene:stale});assert.deepEqual(discarded,[stale]);
 const scene={traverse(){},scale:{setScalar(){}},position:{set(){}}};
 pending[1].ok({scene,animations:[{name:'Idle'}]});
 assert.equal(await promise,true);assert.equal(vm.runInContext('ASSETS.old_one_vortex.child',ctx),scene);
});
