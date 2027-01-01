const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');

test('wilderness kit is offline, attributed, portable to r128 and within budget',()=>{
  const dir=path.resolve(__dirname,'../assets/wilderness');
  const credits=fs.readFileSync(path.join(dir,'README.md'),'utf8');
  const files=fs.readdirSync(dir).filter(f=>f.endsWith('.glb'));
  assert.equal(files.length,7);
  let total=0;
  for(const file of files){
    const data=fs.readFileSync(path.join(dir,file));
    total+=data.length;
    assert.ok(credits.includes(createHash('sha256').update(data).digest('hex')+'  '+file));
    assert.ok(credits.split('\n').some(row=>row.includes('| '+file+' |')&&row.includes('CC0')&&row.includes('https://')));
    assert.equal(data.toString('ascii',0,4),'glTF');
    assert.equal(data.readUInt32LE(4),2);
    assert.equal(data.readUInt32LE(8),data.length);
    const end=data.readUInt32LE(12)+20;
    const model=JSON.parse(data.toString('utf8',20,end));
    assert.ok(!model.extensionsRequired?.length);
    assert.equal(model.buffers.length,1);
    assert.ok(!model.buffers[0].uri);
    assert.ok(end+8+model.buffers[0].byteLength<=data.length);
    for(const view of model.bufferViews){
      assert.equal(view.buffer,0);
      assert.ok((view.byteOffset||0)+view.byteLength<=model.buffers[0].byteLength);
    }
    const prim=model.meshes[0].primitives[0];
    assert.ok(model.accessors[prim.indices].count<=6000*3);
    assert.ok(model.accessors[prim.attributes.TEXCOORD_0]);
    if(!file.startsWith('wooden_')){
      assert.equal(model.images.length,3);
      assert.ok(model.images.every(i=>!i.uri&&model.bufferViews[i.bufferView]&&i.mimeType==='image/jpeg'));
      assert.ok(model.materials[0].normalTexture&&model.materials[0].pbrMetallicRoughness.metallicRoughnessTexture);
    }
  }
  assert.ok(total<1800000);
});

test('wilderness overlay is opt-in for Woods and excluded from Classic, Cracks and custom maps',()=>{
  let classic=true;
  const env={usesClassicArt:()=>classic};
  for(const file of ['wilderness-environment','wilderness-art'])
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/track/'+file+'.js'),'utf8'),env);
  for(const id of ['woods','act3_1_calling','ch3_police_escape','act3_2_swamp_escape','act4_finale']){
    classic=true;assert.equal(env.useWildArt({id}),false);
    classic=false;assert.equal(env.useWildArt({id}),true);
    assert.equal(env.useWildArt({id,editorLevel:true}),false);
    assert.equal(env.useWildArt({id,customMapUrl:'my-map'}),false);
  }
  assert.equal(env.useWildArt({id:'act2_4_cracks'}),false);
});

test('reused repository CC0 props referenced by WILD_KIT_URLS are valid glTF 2.0 and documented',()=>{
  const root=path.resolve(__dirname,'..');
  const credits=fs.readFileSync(path.join(root,'assets/wilderness/README.md'),'utf8');
  const ctx=vm.createContext({usesClassicArt:()=>false});
  for(const file of ['wilderness-environment','wilderness-art'])
    vm.runInContext(fs.readFileSync(path.join(root,'src/track',file+'.js'),'utf8'),ctx);
  const urls=Object.values(vm.runInContext('WILD_KIT_URLS',ctx));
  assert.ok(urls.length>=4);
  for(const rel of urls){
    const data=fs.readFileSync(path.join(root,rel));
    const hash=createHash('sha256').update(data).digest('hex');
    assert.ok(credits.includes(rel)&&credits.includes(hash),'Missing attribution/hash for '+rel);
    assert.equal(data.toString('ascii',0,4),'glTF');
    assert.equal(data.readUInt32LE(4),2);
  }
});
