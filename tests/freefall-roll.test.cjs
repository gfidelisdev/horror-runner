const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/../src/freefall.js','utf8');
function rig(){
  const ctx=vm.createContext({FF:{hitCount:0,px:0},reduceMotion:false,screenShakeEnabled:true,
    reduceFlashes:false,dread:0,immortal:false,rnd:()=>.3,thump(){},playFFHitSfx(){},playFFInvertImpact(){}});
  vm.runInContext(source.slice(0,source.indexOf('const FF ='))+
    source.slice(source.indexOf('function intersectsFFContactBand'),source.indexOf('function initFreefall')),ctx);
  ctx.resetFFRoll();
  return ctx;
}
test('Free Fall keeps the sky in view until the player acts, independently of inversion and fps',()=>{
  for(const fps of [30,60,120]){
    const c=rig();
    c.triggerFFTumble(false);
    assert.equal(c.FF.flipped,false);
    c.triggerFFTumble(true,1);
    c.FF.invertT=0;
    for(let i=0;i<fps*10;i++)c.stepFFRoll(1/fps);
    assert.equal(c.FF.rollProgress,1);
    assert.equal(c.FF.rollSign,-1);
    c.FF.recoverQueued=true;
    for(let i=0;i<fps;i++)c.stepFFRoll(1/fps);
    assert.equal(c.FF.rollProgress,0);
    assert.equal(c.FF.flipped,false);
    c.triggerFFTumble(true,-1);
    assert.equal(c.FF.rollSign,1);
  }
});
test('Recovery accepts early input, survives repeated hits, and resets at water or exit',()=>{
  const c=rig();
  c.registerFFImpact({hit:false});
  c.stepFFRoll(.1);
  c.FF.recoverQueued=true;
  c.registerFFImpact({hit:false});
  c.stepFFRoll(.5);
  assert.equal(c.FF.hitCount,2);
  assert.equal(c.FF.flipped,false);
  assert.equal(c.FF.invertT,0);
  c.stepFFRoll(.2);
  assert.ok(c.FF.rollProgress>0 && c.FF.rollProgress<1);
  c.resetFFRoll();
  assert.equal(c.FF.rollProgress,0);
  assert.equal(c.FF.recoverQueued,false);
  for(const name of ['enterUnderwater','cleanupFreefall','initFreefall']){
    const start=source.indexOf('function '+name+'(');
    assert.match(source.slice(start,source.indexOf('\n}',start)),/resetFFRoll\(\)/);
  }
});

test('Gamepad A must be pressed after impact and still acts as a hold for swimming',()=>{
  const input=fs.readFileSync(__dirname+'/../src/game/input.js','utf8');
  const button={pressed:true},pad={connected:true,buttons:[button],axes:[0,0]};
  const ctx=vm.createContext({navigator:{getGamepads:()=>[pad]},keysDown:{},FF:{flipped:false},
    curCfg:()=>({freefall:true}),state:'play',paused:false});
  vm.runInContext(input.slice(input.indexOf('const _gpPrev'),input.indexOf('const runnerSprintButton')),ctx);
  ctx.pollGamepad();
  ctx.FF.flipped=true;
  ctx.pollGamepad();
  assert.ok(!ctx.FF.recoverQueued);
  button.pressed=false;ctx.pollGamepad();
  button.pressed=true;ctx.pollGamepad();
  assert.equal(ctx.FF.recoverQueued,true);
  assert.equal(ctx.keysDown[' '],true);
});
