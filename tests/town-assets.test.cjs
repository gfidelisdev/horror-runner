const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const ctx=vm.createContext({});
for(const name of ['src/config.js','src/assets.js','src/track/environment.js','src/track/act-one.js'])vm.runInContext(read(name),ctx);
const run=s=>vm.runInContext(s,ctx);
test('urban GLBs are self-contained, verified CC0 copies within a small download budget',()=>{
  const defs=run('TOWN_DRESSING'),catalog=run('ASSET_DEFS'),licenses=read('assets/urban-kit/README.md');
  let bytes=0;
  for(const [kind,d] of Object.entries(defs)){
    const b=fs.readFileSync(path.join(__dirname,'..',catalog['town_'+kind][0]));bytes+=b.length;
    assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
    assert.ok(licenses.includes(crypto.createHash('sha256').update(b).digest('hex')));
    const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    assert.ok(j.buffers.every(b=>!b.uri));assert.ok((j.images||[]).every(i=>!i.uri));
    assert.equal(j.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+j.accessors[p.indices].count/3,0),d.tris,kind);
  }
  assert.equal(Object.keys(defs).length,16);assert.ok(bytes<500000);
});
test('urban pack is on-demand and confined to the three campaign chapters',()=>{
  for(const id of ['ch1_alley','ch2_to_school','ch3_police_escape']){
    assert.equal(run('levelAssetPlan({id:'+JSON.stringify(id)+'}).keys.filter(k=>k.startsWith("town_")).length'),16);
    for(const flag of ['editorLevel','freeRoam','graphMap','customMapUrl'])assert.ok(run('!levelAssetPlan({id:'+JSON.stringify(id)+','+flag+':true}).keys.some(k=>k.startsWith("town_"))'));
  }
  for(const id of ['act2_4_cracks','act4_finale','act3_1_calling','ward','woods','ch3_police_escape_freeroam']){
    assert.ok(run('!levelAssetPlan({id:'+JSON.stringify(id)+'}).keys.some(k=>k.startsWith("town_"))'));
  }
  assert.ok(run('!titleAssetKeys().some(k=>k.startsWith("town_"))'));
});
test('town placement is deterministic, zoned, avoids junctions and preserves the running envelope',()=>{
  const result=run(`(()=>{
    Math.random=()=>{throw Error('game RNG used')};
    const seen=new Set();let count=0,maxTriangles=0;
    for(const [id,goal] of [['ch1_alley',1800],['ch2_to_school',2000],['ch3_police_escape',3000]]){
      for(let d=0;d<goal;d+=24){
        const seg={type:'straight',len:24,trackStart:d,startPos:{x:0,z:-d}};
        const plan=townStreetPlan(seg,id);
        const lots=id==='ch3_police_escape'&&d+24>1640?[]:planUrbanLots(seg,goal,actOnePlan(seg,id).district).lots;
        const all=[...plan,...lots.flatMap(l=>townLotPlan(seg,l))];
        if(JSON.stringify(plan)!==JSON.stringify(townStreetPlan(seg,id)))throw Error('unstable');
        for(const patch of [{type:'curve'},{isBranchStart:true},{special:'bridge'},{type:'fork'},{len:12}]){
          if(townStreetPlan({...seg,...patch},id).length||lots.some(l=>townLotPlan({...seg,...patch},l).length))throw Error('junction blocked');
        }
        if(id==='ch3_police_escape'&&d>=2200&&plan.length)throw Error('town in forest');
        if(id==='ch3_police_escape'&&d>=1660&&plan.some(p=>p.kind!=='trail'))throw Error('urban in fringe');
        let tris=0;
        for(const p of all){
          const def=TOWN_DRESSING[p.kind],size=p.size||def.size;
          if(p.lat-size[2]/2<3.5)throw Error('lane intruded '+JSON.stringify(p));
          if(p.s<0||p.s>24)throw Error('outside segment');
          tris+=def.tris;seen.add(p.kind);count++;
        }
        maxTriangles=Math.max(maxTriangles,tris);
      }
    }
    return {seen:[...seen],count,maxTriangles};
  })()`);
  assert.equal(result.seen.length,16,JSON.stringify(result));assert.ok(result.count>500);assert.ok(result.maxTriangles<15000,JSON.stringify(result));
});
