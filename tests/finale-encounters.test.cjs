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
    const seg={finalWatcher:{body,eye,materials:new Map(),actor:{update(){}},anchor:{scale:{setScalar(){}},getWorldPosition(){}}},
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
    assert.ok(Math.abs(body.point.x)<Math.abs(point.x));
    assert.ok(Math.abs(body.point.z)<Math.abs(point.z));
    assert.ok(Math.abs(body.point.y)<1e-8);
    assert.ok(Math.abs(body.pitch-.07)<1e-8);
    const crossing=body.point;
    update(seg,384,false,.04,.04);
    assert.ok(Math.abs(body.point.z)<Math.abs(crossing.z));
    assert.equal(eye.size,1);
  }
});

test('the rotating deck attack closes physically, plants before impact and never follows a dodge',()=>{
  for(const reduceMotion of [true,false])for(const reduceFlashes of [false,true]){
    const ctx={reduceMotion,reduceFlashes};
    const {pose,update,contact}=vm.runInNewContext(code+'\n'+fs.readFileSync('src/game/sprint.js','utf8')+`
      placeFinalTwistHazard=o=>{o.drawn=o.s;};
      ({pose:finalAttackPose,update:updateFinalAttack,contact:runnerContact})`,ctx);
    for(const imp of [false,true]){
      const o={kind:imp?'finale_imp':'finale_stalker',impactS:12,s:12,x:2.4,
        poseAttack(p){this.p=p;}};
      update(o,Infinity);
      assert.equal(o.s,imp?22:21);
      const start=o.s;
      for(const lead of [48,40,32,26,19,15,9,5,1.5,1,0,-1,-3]){
        const previous=o.s;
        ctx.px=lead<26?-2.4:2.4;
        const ds=update(o,lead+(o.s-o.impactS));
        assert.ok(o.s<=previous&&o.s>=o.impactS&&o.s<24);
        assert.equal(o.drawn,o.s);
        assert.ok(Math.abs(ds-(lead+o.s-12))<1e-8);
        assert.equal(o.x,2.4);
        if(lead===19)assert.ok(o.s<start&&o.p.coil>.9);
        if(lead===9)assert.ok(o.s<start-4&&o.p.arc>.9);
        if(lead<=1.5)assert.equal(o.s,12);
        if(reduceMotion||reduceFlashes)assert.ok(o.p.gait===0);
        assert.equal(contact(ds,imp?.93:1.33,0),Math.abs(lead)<(imp?.93:1.33));
      }
      // A single long frame can cross the whole interval during the dive.
      update(o,7);
      const prev=o.s,ds=update(o,-2+(prev-12));
      assert.ok(contact(ds,1.33,9+prev-o.s));
      assert.equal(pose(imp,0,true).lift,pose(imp,0,false).lift);
      assert.equal(pose(imp,0,false).offset,0);
    }
  }
});

test('G07 bridge and ribbon threat variants are reversible and share original geometry and textures',()=>{
  const cache=[];
  class Color{constructor(hex){this.hex=hex;}setHex(h){this.hex=h;return this;}lerp(c,a){this.mix=[c.hex,a];return this;}}
  const make=()=>({color:new Color(0x112233),emissive:new Color(0),roughness:.9,metalness:0,bumpMap:{},bumpScale:.01,
    clone(){return {...this,color:new Color(this.color.hex),emissive:new Color(this.emissive.hex)};}});
  const ctx=vm.createContext({THREE:{Color},protectTrackResources:m=>cache.push(m)});
  vm.runInContext(code,ctx);
  const source=make(),geom={},mesh={isMesh:true,name:'urban-surface-plank',material:source,geometry:geom};
  const root={traverse(f){f(mesh);}};
  ctx.finalG07Skin(root,'bridge');
  const wet=mesh.material;
  assert.notEqual(wet,source);assert.equal(wet.roughness,.62);assert.equal(wet.bumpMap,source.bumpMap);
  assert.equal(mesh.geometry,geom);assert.equal(source.roughness,.9);
  ctx.finalG07Skin(root,'bridge',false);assert.equal(mesh.material,source);
  ctx.finalG07Skin(root,'bridge');assert.equal(mesh.material,wet);
  const enemy={isMesh:true,material:source,geometry:geom};
  const threat={traverse(f){f(enemy);}};
  ctx.finalG07Skin(threat,'imp');const imp=enemy.material;
  assert.notEqual(imp,wet);assert.equal(imp.emissiveIntensity,.44);
  assert.equal(source.emissive.hex,0);assert.equal(enemy.geometry,geom);
  ctx.finalG07Skin(threat,'imp',false);assert.equal(enemy.material,source);
  ctx.finalG07Skin(threat,'imp');assert.equal(enemy.material,imp);
  assert.equal(cache.length,2);
});

test('heavy approach leaves the junction clear, then keeps advancing through capture',()=>{
  const distance=vm.runInNewContext(code+';finalChargeDistance');
  for(const fps of [20,30,60,120])for(const speed of [12,24,35,43]){
    let last=distance(18);
    assert.equal(last,36);
    for(let i=1;i<=Math.ceil(18*fps/speed);i++){
      const lead=Math.max(0,18-i*speed/fps),now=distance(lead);
      assert.ok(now<last&&now>=24&&last-now<speed/fps);
      last=now;
    }
    assert.equal(last,distance(0,0));
    for(let i=1;i<=Math.ceil(3.32*fps);i++){
      const now=distance(0,i/fps);
      assert.ok(now<last&&now>10&&last-now<=4/fps);
      last=now;
    }
    assert.ok(last<12);
  }
});

test('only absorption queues ending-message after its own video',()=>{
  const flow=fs.readFileSync('src/game/flow.js','utf8');
  const clips=[];
  for(const name of ['playWinEndingVideo','playAbsorbedEndingVideo']){
    const start=flow.indexOf('function '+name+'(');
    const run=vm.runInNewContext(flow.slice(start,flow.indexOf('\n}',start)+2)+';'+name,
      {LVC:[{}],playVideoCutscene:paths=>clips.push([...paths])});
    run(0);
  }
  assert.deepEqual(clips,[['assets/videos/ending-manicomio.mp4'],
    ['assets/videos/absorbed.mp4','assets/videos/ending-message.mp4']]);
});
