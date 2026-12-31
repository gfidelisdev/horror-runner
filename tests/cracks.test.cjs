const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ch={biome:'dream_cracks',id:'act2_4_cracks'};
function fixture(){
  const ctx=vm.createContext({curCfg:()=>ch,usesClassicArt:()=>false,GOAL:2500});
  for(const name of ['dream-environment','cracks'])
    vm.runInContext(fs.readFileSync(__dirname+'/../src/track/'+name+'.js','utf8'),ctx);
  vm.runInContext('Math.random=()=>{throw Error("game random used")}',ctx);
  return ctx;
}
test('Cracks confines the new ward to the story chapter',()=>{
  const ctx=fixture();
  assert.equal(ctx.cracksStory(),true);
  for(const extra of [{biome:'ward'},{customMapUrl:'map'},{editorLevel:{}},{graphMap:true},{freeRoam:true}]){
    ctx.curCfg=()=>({...ch,...extra});assert.equal(ctx.cracksStory(),false);
  }
  ctx.curCfg=()=>ch;ctx.usesClassicArt=()=>true;assert.equal(ctx.cracksStory(),false);
});
test('Ward progression and overhead motifs stay deterministic, clear of junctions and branch entries',()=>{
  const ctx=fixture();
  const plan=(d,opts={})=>ctx.cracksPlan({type:'straight',trackStart:d,len:24,...opts},ctx.dreamProfile(ch.biome,d+12,2500));
  assert.deepEqual([120,660,1280,2200].map(d=>plan(d).level),[0,1,2,3]);
  let watches=0;
  for(let d=0;d<2500;d+=24){
    const p=plan(d);assert.deepEqual(p,plan(d));
    if(p.watch){watches++;assert.ok(!p.roof&&p.level>1);}
    for(const opts of [{isBranchStart:true},{len:14},...['turn','curve','hill','stairs','yfork','fork','sideexit','plaza','haven'].map(type=>({type}))]){
      const special=plan(d,opts);
      assert.ok(!special.clear&&!special.watch&&!special.roof);
    }
  }
  assert.ok(watches>7&&watches<21);
});
test('Cracks responds to reduced flashes, preserves the timer and opens both leaves based on distance',()=>{
  const ctx=fixture();
  const doors=[-1,1].map(side=>({userData:{side},rotation:{y:0}}));
  Object.assign(ctx,{curSeg:{releaseDoors:doors,trackStart:2500,len:24},reduceFlashes:false,crackLeft:3.1,
    scene:{background:{lerp(){}}},_tmpColA:{setHex(){}},hemi:{intensity:1},tile:{}});
  vm.runInContext("cracksMaps.set('tile3',tile)",ctx);
  ctx.cracksLight(2350,1);
  const normal=ctx.tile.emissiveIntensity;
  assert.ok(doors.every(d=>d.rotation.y===0));
  ctx.reduceFlashes=true;
  ctx.cracksLight(2512,1);
  assert.ok(ctx.tile.emissiveIntensity<normal);
  assert.ok(doors[0].rotation.y>1.3&&doors[1].rotation.y===-doors[0].rotation.y);
  assert.equal(ctx.crackLeft,3.1);
});
