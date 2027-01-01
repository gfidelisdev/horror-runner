const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const code=['game/runs','track/finale','track/finale-world']
  .map(file=>fs.readFileSync('src/'+file+'.js','utf8')).join('\n');

test('switching occupied arms leaves route, presence, gestures and other streams unchanged',()=>{
  const plan=vm.runInNewContext(code+`
    (seed,side)=>{
      const r=createRunRandom(seed);
      const forks=planFinalForks(r.route,side,r.finalePose);
      finalLayOut(forks);
      return [forks.map(({blocked,...rest})=>rest),planFinalRolls(r.route),
        r.route(),r.scenery(),r.effects(),r.director()];
    }`);
  for(let seed=0;seed<64;seed++)assert.deepEqual(plan(seed,()=>0),plan(seed,()=>.9));
});

test('reveal at exactly 18 m, with reversible distance-based gestures and comfort mode',()=>{
  const update=vm.runInNewContext(code+'\nupdateFinalWatcher',{
    THREE:{Vector3:class{constructor(x,y,z){Object.assign(this,{x,y,z});}}},
    cam:{position:{distanceTo:()=>20}}
  });
  for(const side of [-1,1])for(const gesture of ['rise','lean']){
    const body={visible:false,position:{copy:p=>body.point=p},rotation:{set:x=>body.pitch=x}};
    const eye={visible:false,scale:{setScalar:s=>eye.size=s},quaternion:{copy(){}},
      material:{uniforms:{gain:{}}}};
    const seg={finalWatcher:{body,eye,anchor:{getWorldPosition(){}}},
      finalFork:{d:384,origin:{x:0,z:0,yaw:0},blocked:side,gesture}};
    update(seg,365.999,false);
    assert.equal(body.point,undefined);
    assert.equal(eye.visible,false);
    update(seg,366,false);
    assert.ok(body.visible&&eye.visible&&body.point.x*side<0);
    const point=body.point;
    update(seg,375,false);
    const size=eye.size;
    assert.ok(size>1&&body.pitch!==0);
    update(seg,375,true);
    assert.equal(eye.size,1);
    assert.ok(body.pitch===0);
    update(seg,375,false);
    assert.equal(eye.size,size);
    update(seg,384,false);
    assert.equal(body.point,point);
    assert.equal(eye.size,1);
  }
});
