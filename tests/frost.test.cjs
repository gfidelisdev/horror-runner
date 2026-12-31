const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const api=vm.runInNewContext(['config','track/frost','game/pacing'].map(name=>
  fs.readFileSync(path.join(__dirname,'../src/'+name+'.js'),'utf8')).join('\n')+
  '\n;({LVC,frostPiece,frostSector,frostCanSpawn,physicalRunnerTargetSpeed})');
const {frostPiece,frostSector,frostCanSpawn,LVC}=api;
test('Visiting hours has an uninterrupted straight school and a reachable cell at 2.2 km',()=>{
  assert.equal(LVC[7].next,16);
  assert.equal(LVC[16].next,9);
  assert.deepEqual([0,456,1100,1550,1632,2184].map(frostSector),['ward','garden','school','loop','return','cell']);
  for(let d=1080;d<1536;d+=24)assert.equal(frostPiece(d).type,'straight');
  assert.equal(frostPiece(2184).type,'haven');
  assert.equal(2184+frostPiece(2184).len*.52,LVC[16].goal);
  for(const d of [432,1080,1500,1615,1632,2160,2184])assert.equal(frostCanSpawn(d),false);
  for(const d of [120,600,1344,1740])assert.equal(frostCanSpawn(d),true);
});
test('the roundabout reaches the same doorway with a reversed heading',()=>{
  let x=0,z=0,yaw=0,d=1536;
  for(let i=0;i<7;i++){
    const {dYaw,len}=frostPiece(d);
    for(let j=0;j<12;j++){
      x-=Math.sin(yaw+dYaw/24)*len/12;
      z-=Math.cos(yaw+dYaw/24)*len/12;
      yaw+=dYaw/12;
    }
    d+=len;
  }
  assert.ok(Math.hypot(x,z)<1e-8 && Math.abs(yaw-Math.PI)<1e-8 && Math.abs(d-1632)<1e-8);
});
test('Fractured Glass retains the island and sets a faster pace before Finale',()=>{
  assert.equal(LVC[3].next,17);
  assert.equal(LVC[17].biome,LVC[8].biome);
  assert.equal(LVC[17].next,13);
  for(const d of [0,500,1200,2100]){
    const speed=i=>api.physicalRunnerTargetSpeed(LVC[i],d,LVC[i].goal);
    assert.ok(speed(17)>speed(8));
  }
});
