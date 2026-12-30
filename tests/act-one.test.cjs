const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({});
for(const file of ['environment','act-one'])vm.runInContext(fs.readFileSync(__dirname+'/../src/track/'+file+'.js','utf8'),ctx);
test('Act I scenery excludes free roam, maps and non-campaign chapters',()=>{
  for(const id of ['ch1_alley','ch2_to_school','ch3_police_escape']){
    assert.ok(ctx.supportsActOneArt({id}));
    for(const key of ['freeRoam','graphMap','editorLevel','customMapUrl'])assert.ok(!ctx.supportsActOneArt({id,[key]:true}));
  }
  for(const id of ['woods','act3_1_calling','ch3_police_escape_freeroam'])assert.ok(!ctx.supportsActOneArt({id}));
});
test('Act I landmarks are paced by physical distance and avoid intersections',()=>{
  const plan=(id,d,opts={})=>ctx.actOnePlan({trackStart:d,len:24,type:'straight',...opts},id);
  assert.ok(plan('ch1_alley',96).tank&&plan('ch2_to_school',72).crossing);
  assert.ok(!plan('ch3_police_escape',1200).green&&plan('ch3_police_escape',1800).green&&plan('ch3_police_escape',2544).wood);
  for(let d=0;d<3000;d+=17)for(const opts of [{isBranchStart:true},{special:'school_gate'},{special:'bridge'},{len:12},...['curve','turn','fork','yfork','sideexit','plaza','hill','haven'].map(type=>({type}))]){
    for(const id of ['ch1_alley','ch2_to_school','ch3_police_escape']){
      const p=plan(id,d,opts);assert.ok(!p.open&&!p.tank&&!p.crossing);
    }
  }
});

function captureDetails(){
  const scene=vm.createContext({
    urbanFrameAt:s=>s,urbanFrame:(seg,s,side,lat)=>({s,side,lat}),
    wildSiteClear:()=>false, environmentRandom:ctx.environmentRandom,environmentSeed:ctx.environmentSeed
  });
  vm.runInContext(fs.readFileSync(__dirname+'/../src/track/act-one.js','utf8'),scene);
  const shapes=[],seg={len:24,trackStart:1968,sample:s=>({s})};
  const batch={shape:(frame,key,x,y,z,w,h,d,color,rotation={})=>shapes.push({frame,key,x,y,z,w,h,d,color,...rotation})};
  return {ctx:scene,shapes,batch,seg};
}

test('Clotheslines have supports at both ends and the cloth stays attached when tilted',()=>{
  for(const half of [2.41,3.41,4.61,5.07]){
    const {ctx,shapes,batch,seg}=captureDetails();
    ctx.actOneLine(batch,seg,12,half,ctx.environmentRandom(339),true,half<5);
    const wires=shapes.filter(p=>p.color===0x2b2927);
    assert.equal(wires.length,12);
    for(const side of [-1,1]){
      const tip=side<0?wires[0]:wires.at(-1);
      const y=tip.y+side*tip.w*.5*Math.sin(tip.rz);
      assert.ok(shapes.some(p=>p.x===side*half&&p.h>2&&p.y+p.h/2>=y&&p.frame.s===12));
    }
    const sheets=shapes.filter(p=>p.key==='plaster');
    assert.equal(sheets.length,5);
    for(const p of sheets){
      const x=p.x-.5*p.h*Math.sin(p.rz),drop=.5*p.h*Math.cos(p.rz);
      assert.ok(Math.abs(p.z+drop*Math.sin(p.rx))<.001);
      assert.ok(wires.some(w=>Math.abs(w.x-x)<w.w/2&&Math.abs(w.y+(x-w.x)*Math.tan(w.rz)-p.y-drop*Math.cos(p.rx))<.02));
      assert.ok(p.y-drop>3.25);
    }
  }
});
test('Bridge knee braces meet both the post and the overhead beam on either side',()=>{
  const {ctx,shapes,batch,seg}=captureDetails();
  ctx.actOneBridge(batch,seg);
  const knees=shapes.filter(p=>p.color===0x573c36);
  assert.equal(knees.length,8);
  for(const knee of knees){
    const x=knee.x+.5*knee.h*Math.sin(knee.rz),top=knee.y+.5*knee.h*Math.cos(knee.rz);
    assert.ok(shapes.some(p=>p.frame===knee.frame&&p.h>6&&Math.abs(p.x-x)<p.w/2));
    assert.ok(shapes.some(p=>p.frame===knee.frame&&p.w>8&&Math.abs(p.y-top)<p.h/2));
  }
});
