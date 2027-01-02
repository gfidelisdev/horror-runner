const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=name=>fs.readFileSync('src/'+name+'.js','utf8');
const code=['config','track/madhouse-environment','track/wilderness-environment','game/night-light'].map(read).join('\n');
const api=vm.runInNewContext(code+'\n({LVC,nightPalette,NIGHT_LIGHT})');

test('story palettes follow the actual chapter catalog and leave dedicated renderers alone',()=>{
  const {LVC,nightPalette}=api;
  for(const cfg of LVC){
    assert.equal(!!nightPalette(cfg,500,true),![9,10,13,14,15,16,17].includes(LVC.indexOf(cfg)),cfg.id);
    assert.equal(nightPalette(cfg,500,false),null);
    for(const flag of ['editorLevel','customMapUrl','graphMap','freeRoam','freefall','flight']){
      assert.equal(nightPalette({...cfg,[flag]:true},500,true),null);
    }
  }
});

test('Calling, Sirens and the fields blend continuously in route metres',()=>{
  const {LVC,nightPalette,NIGHT_LIGHT}=api;
  for(const level of [6,11,12]){
    let last;
    for(let d=0;d<3200;d++){
      const [a,b,k]=nightPalette(LVC[level],d,true);
      assert.ok(k>=0&&k<=1);
      const values=Object.keys(NIGHT_LIGHT).map(key=>(key===a?1-k:0)+(key===b?k:0));
      if(last)assert.ok(values.every((x,i)=>Math.abs(x-last[i])<.006));
      last=values;
    }
  }
});

test('low quality reuses the lights and restores them on early returns and render exceptions',()=>{
  class Value {
    constructor(n){this.n=n;}
    copy(v){this.n=v.n;return this;}
    setHex(n){this.n=n;return this;}
    set(x,y,z){this.n=[x,y,z];return this;}
    lerp(v,k){this.n+=(v.n-this.n)*k;return this;}
  }
  const ctx={THREE:{Color:Value,Vector3:Value},hemi:{intensity:.95},
    scene:{fog:{density:.035,color:new Value(22)}},
    moonL:{color:new Value(15),position:new Value(44),intensity:.75},
    state:'play',highContrast:false,curSeg:{trackStart:128},segS:4,
    adaptiveGraphics:{effective:'low'},usesClassicArt:()=>false,curCfg:()=>api.LVC[1],
    reduceMotion:false,reduceFlashes:false,horrorDirector:{atmosphere:.6}};
  const paint=vm.runInNewContext(code+'\nrenderWithNightLight',ctx);
  const snapshot=()=>JSON.stringify([ctx.moonL,ctx.hemi,ctx.scene]);
  const base=snapshot();
  assert.equal(paint(()=>{assert.notEqual(snapshot(),base);return 7;}),7);
  assert.equal(snapshot(),base);
  assert.throws(()=>paint(()=>{throw Error('interrupted');}),/interrupted/);
  assert.equal(snapshot(),base);
  ctx.highContrast=true;
  assert.equal(paint(snapshot),base);
  ctx.highContrast=false;ctx.curCfg=()=>api.LVC[10];
  assert.equal(paint(snapshot),base);
});

test('campaign storm pulses have one crest at 30, 60 and 120 Hz',()=>{
  const strike=vm.runInNewContext(code+';storyLightning');
  for(const hz of [30,60,120]){
    const values=Array.from({length:.4*hz+1},(_,i)=>strike(.4-i/hz));
    const peak=values.indexOf(Math.max(...values));
    assert.ok(peak>0 && peak<values.length-1 && values[peak]>.6);
    assert.equal(values[0]+values.at(-1),0);
    for(let i=1;i<values.length;i++){
      assert.ok(i<=peak?values[i]>=values[i-1]:values[i]<=values[i-1]);
      assert.ok(Math.abs(values[i]-values[i-1])<.30);
    }
  }
});

test('campaign fill narrows exposure spread without reversing day and dusk',()=>{
  const fill=vm.runInNewContext(code+';campaignFill');
  for(const aspect of [.46,.75,1,1.78]){
    const lit=(level,key)=>{
      const base=api.LVC[level].hemi[2], factor=api.NIGHT_LIGHT[key][2];
      return base*(factor+fill(base*factor,aspect));
    };
    assert.ok(lit(5,'street')>lit(6,'city'));
    assert.ok(lit(5,'street')-lit(2,'twisted')<.95*.88-.68*.76);
    assert.ok(lit(1,'ward')>.82*.69);
  }
  assert.ok(fill(.6,.46)>fill(.6,1));
  assert.ok(fill(.6,.46,1)>fill(.6,.46));
});
