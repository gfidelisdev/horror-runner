const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const ctx=vm.createContext({});
for(const name of ['src/config.js','src/assets.js','src/track/environment.js','src/track/madhouse-environment.js','src/track/madhouse-art.js'])vm.runInContext(read(name),ctx);
const run=s=>vm.runInContext(s,ctx);
test('nine self-contained downloaded GLBs match provenance and bounded triangle counts',()=>{
  const catalog=run('ASYLUM_DRESSING');
  const defs=run('ASSET_DEFS');
  const licenses=read('assets/asylum-kit/README.md');
  for(const [kind,d] of Object.entries(catalog)){
    const p=defs['asylum_'+kind][0],b=fs.readFileSync(path.join(__dirname,'..',p));
    assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
    assert.ok(licenses.includes(crypto.createHash('sha256').update(b).digest('hex')));
    const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    assert.ok(j.buffers.every(b=>!b.uri));assert.ok((j.images||[]).every(i=>!i.uri));
    assert.equal(j.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+j.accessors[p.indices].count/3,0),d.tris);
  }
  assert.equal(Object.keys(catalog).length,9);
});
test('art pack is isolated to its intended inpatient and courtyard phases',()=>{
  for(const id of ['ward','twisted','courtyard']){
    const keys=Array.from(run('levelAssetPlan(LVC.find(c=>c.id==='+JSON.stringify(id)+')).keys'));
    assert.ok(keys.includes('asylum_'+(id==='courtyard'?'bench':'bed')));
  }
  for(const id of ['act2_4_cracks','act4_finale','act3_2_swamp_escape','ch2_to_school']){
    assert.ok(run('!levelAssetPlan(LVC.find(c=>c.id==='+JSON.stringify(id)+')||{}).keys.some(k=>k.startsWith("asylum_"))'));
  }
  assert.ok(run('!titleAssetKeys().some(k=>k.startsWith("asylum_"))'));
});
test('deterministic props respect straight segment, safe runner envelope and per-segment budget',()=>{
  run('Math.random=()=>{throw Error("gameplay RNG used")}');
  const result=run(`(()=>{
    const kinds=new Set(),sectors=new Set();let count=0,maxTriangles=0;
    for(const biome of ['ward','twisted','courtyard'])for(let d=0;d<4000;d+=24){
      const seg={type:'straight',len:24,trackStart:d,startPos:{x:0,z:-d}};
      const layout=planMadhouseBays(seg,biome,4000),p=asylumDressingPlan(seg,layout,biome);
      if(JSON.stringify(p)!==JSON.stringify(asylumDressingPlan(seg,layout,biome)))throw Error('unstable');
      for(const bad of [{type:'curve'},{isBranchStart:true},{special:'bridge'},{type:'stairs'},{type:'fork'}]){
        if(asylumDressingPlan({...seg,...bad},layout,biome).length)throw Error('branch blocked');
      }
      let tris=0;
      for(const o of p){
        const def=ASYLUM_DRESSING[o.kind],r=Math.hypot(def.size[0],def.size[1],def.size[2])*.5;
        if(o.s<2||o.s>22)throw Error('segment edge');
        // Conservative radial bound for tilted props; on-floor bed is aligned to wall.
        const depth=Math.abs(Math.cos(o.turn))*def.size[2]/2+Math.abs(Math.sin(o.turn))*def.size[0]/2;
        const reach=depth+Math.abs(Math.sin(o.roll))*def.size[1];
        if(o.side&&o.y<3.25&&o.lat-reach<3.25)throw Error('lane intruded '+JSON.stringify(o));
        if(!o.side&&o.y-def.size[1]-r*Math.abs(Math.sin(o.roll))<3.25)throw Error('overhead too low');
        tris+=def.tris;kinds.add(o.kind);sectors.add(layout.sector);count++;
      }
      maxTriangles=Math.max(maxTriangles,tris);
    }
    return {kinds:[...kinds],sectors:[...sectors],count,maxTriangles};
  })()`);
  assert.equal(result.kinds.length,9);assert.ok(result.count>500);assert.ok(result.maxTriangles<8000);
});
