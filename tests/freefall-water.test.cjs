const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(){
  const c=vm.createContext({Math,FF:{orbit:{coast:16},vortexCenterX:3,vortexCenterZ:6}});
  for(const file of ['dream-environment','freefall-water'])
    vm.runInContext(fs.readFileSync(__dirname+'/../src/track/'+file+'.js','utf8'),c);
  return c;
}
test('Orbit holds the rim, contracts progressively and leaves three seconds of still water',()=>{
  const c=setup();
  for(const comfort of [true,false]){
    let last=c.ffWhirlpool(0,comfort);
    assert.equal(last.radius,26);
    for(let i=1;i<16*60;i++){
      let s=c.ffWhirlpool(i/60,comfort);
      assert.ok(s.radius<=last.radius&&s.angle>=last.angle&&s.swallow>=last.swallow);
      if(i<180)assert.equal(s.radius,26);
      if(i>=780)assert.ok(s.calm&&s.strength===0&&s.swallow===1&&s.radius<2);
      last=s;
    }
  }
  assert.ok(c.ffWhirlpool(10).angle>2*Math.PI);
  assert.ok(c.ffWhirlpool(10,true).angle<Math.PI);
  assert.equal(vm.runInContext('FF_STRIKE_AT-FF_CALM_AT',c),3);
});
test('Lighthouse travels inward on both a shore arrival and a distant timeout',()=>{
  const c=setup(),g=c.FF.islandGroup={position:{set(x,y,z){Object.assign(this,{x,y,z});}},
    rotation:{set(){}},scale:{setScalar(v){g.size=v;}}};
  for(const distance of [16,264]){
    c.FF.orbit.coast=distance;
    let prev=Infinity;
    for(let i=0;i<207;i++){
      const s=c.ffWhirlpool(i/30);
      c.pullFallIsland(s,s.angle);
      const d=Math.hypot(g.position.x-3,g.position.z-6);
      assert.ok(d<=prev+1e-7&&g.size>0);
      prev=d;
    }
    assert.ok(prev<1);
    c.pullFallIsland(c.ffWhirlpool(7),2);
    assert.ok(!g.visible);
  }
});
test('Surface swell is finite, bounded, and the GPU uses the same crest phases',()=>{
  const c=setup();
  assert.equal(c.ffWave(0,0,0),.24);
  assert.equal(c.ffWaveGLSL().split('\n').length,4);
  for(let i=0;i<500;i++)assert.ok(Math.abs(c.ffWave(i,-i*.72,120-i*.2))<=1.29);
});
