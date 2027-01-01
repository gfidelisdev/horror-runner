const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const run=s=>vm.runInNewContext(read('src/config.js')+'\n'+read('src/assets.js')+'\n'+s,{});
test('CC0 vehicle binaries are self-contained GLBs with reproducible source hashes',()=>{
  const hashes={police:'41c9be03b5789ac22998b702276075c0b11eff0b7f38d2937d7054dec0c6b080',ambulance:'04b12defdc961ca6f67eeb4f218b87518c2eca74ec0b32d2149dc84e54f0a3d4',sedan:'00049bc36f86a7ddf2ee392bd439dd6fcf2c0f326a9c75eda96ccc2661270d4a'};
  for(const [name,hash] of Object.entries(hashes)){
    const b=fs.readFileSync(path.join(__dirname,'../assets/vehicles',name+'.glb'));
    assert.equal(crypto.createHash('sha256').update(b).digest('hex'),hash);
    assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
    const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    assert.ok(gltf.meshes.length>=5);assert.ok(gltf.images.every(i=>i.bufferView!==undefined&&!i.uri));
    assert.ok(gltf.buffers.every(i=>!i.uri));
  }
});
test('emergency models load only when relevant; the original title pack stays small',()=>{
  for(const [id,keys] of [['ch3_police_escape',['mc_adult','vehicle_police','vehicle_sedan']],['ch3_police_escape_freeroam',['mc_adult','vehicle_police']],['ch2_to_school',['vehicle_police','vehicle_sedan']],['act3_2_swamp_escape',['vehicle_ambulance','mc_adult']]]){
    const pack=Array.from(run('levelAssetPlan(LVC.find(c=>c.id==='+JSON.stringify(id)+')).keys'));
    for(const key of keys)assert.ok(pack.includes(key),id+' '+key);
  }
  assert.ok(!run("titleAssetKeys().some(k=>k.startsWith('vehicle_'))"));
});
test('vehicle hitbox and capture gameplay remain in simulation ownership',()=>{
  const src=read('src/entities.js');
  assert.match(src,/addObs\(car, seg, s, x, \{ hw: \.95, hd: 1\.5, yb: 0, yt: 1\.65 \}/);
  assert.match(src,/kind: 'patrol_cop', hw: \.55, hd: \.55, yb: 0, yt: 2\.15/);
  assert.match(src,/wardShadowGroup.visible = !gateOrderlyModel/);
  assert.match(src,/gateOrderly.position.copy\(wardShadowGroup.position\)/);
});
