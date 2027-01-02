const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');

function fixture(){
  const nodes={},actions=[];
  function element(){
    const classes=new Set(),attrs={};
    return {classList:{add:(...keys)=>keys.forEach(k=>classes.add(k)),remove:(...keys)=>keys.forEach(k=>classes.delete(k)),contains:k=>classes.has(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)},
      style:{},dataset:{},disabled:false,attrs,setAttribute:(k,v)=>attrs[k]=v,removeAttribute:k=>delete attrs[k]};
  }
  const cfg={biome:'ward'},ctx=vm.createContext({state:'play',paused:false,curSeg:null,
    curCfg:()=>cfg,getActiveMods:()=>({invertLR:ctx.invert}),recordRunAction:a=>actions.push(a),
    $:id=>nodes[id]??=element(),getLang:()=>'pt-BR'});
  const code=fs.readFileSync('src/game/input.js','utf8').split('// UI Bindings')[0];
  vm.runInContext(code,ctx);
  return {ctx,cfg,nodes,actions};
}
const plain=x=>JSON.parse(JSON.stringify(x));

test('side exits expose exactly the valid command on approach and in the junction',()=>{
  const {ctx,cfg}=fixture();
  for(const sideDir of [1,-1])for(const invert of [true,false]){
    const fork={type:'sideexit',sideDir,len:24},prev={type:'straight',len:24,next:fork};
    const command=-sideDir*(invert?-1:1);
    assert.equal(ctx.ordinaryBranchTouchState(cfg,prev,5,invert),null);
    const plan=ctx.ordinaryBranchTouchState(cfg,prev,6,invert);
    assert.deepEqual(plain(plan),{left:command===-1,right:command===1,selected:0,optional:true});
    ctx.invert=invert;ctx.curSeg=prev;
    assert.equal(ctx.chooseBranch(-command),false);
    assert.equal(ctx.chooseBranch(command),true);
    assert.equal(fork.queuedTurn,sideDir);
    assert.equal(ctx.ordinaryBranchTouchState(cfg,fork,8,invert).selected,command);
    assert.equal(ctx.ordinaryBranchTouchState(cfg,fork,22,invert),null);
    fork.chosen=true;assert.equal(ctx.ordinaryBranchTouchState(cfg,fork,8,invert),null);
  }
});

test('plaza, graph exits and mandatory forks use their original queue sign and timing',()=>{
  const {ctx,cfg}=fixture();
  const plaza={type:'plaza',len:24};
  ctx.curSeg=plaza;
  assert.deepEqual(plain(ctx.ordinaryBranchTouchState(cfg,plaza,0)),{left:true,right:true,selected:0,optional:true});
  assert.ok(ctx.chooseBranch(1));assert.equal(plaza.queuedTurn,-1);
  const graph={type:'graph',len:40,isIntersection:true,exits:{straight:{},right:{}}};
  cfg.graphMap=true;ctx.curSeg=graph;
  assert.equal(ctx.ordinaryBranchTouchState(cfg,graph,20),null);
  assert.deepEqual(plain(ctx.ordinaryBranchTouchState(cfg,graph,23)),{left:false,right:true,selected:0,optional:true});
  assert.ok(ctx.chooseBranch(1));assert.equal(graph.queuedTurn,1);
  delete cfg.graphMap;
  for(const type of ['fork','yfork']){
    const fork={type,len:24};assert.equal(ctx.ordinaryBranchTouchState(cfg,fork,1),null);
    assert.ok(ctx.ordinaryBranchTouchState(cfg,fork,2));
    assert.equal(ctx.ordinaryBranchTouchState(cfg,fork,16),null);
  }
});

test('ordinary buttons reset visibility, disabled state and labels before specialized controls',()=>{
  const {ctx,cfg,nodes}=fixture();
  const fork={type:'sideexit',sideDir:1,len:24};
  assert.ok(ctx.syncOrdinaryBranchControls(cfg,fork,2));
  assert.equal(nodes.forkTouchZones.attrs['aria-hidden'],'false');
  assert.equal(nodes.forkTouchR.style.visibility,'hidden');
  assert.equal(nodes.forkTouchR.disabled,true);
  assert.equal(nodes.forkTouchL.dataset.route,'Desvio');
  ctx.clearOrdinaryBranchControls();
  assert.equal(nodes.forkTouchZones.classList.contains('on'),false);
  assert.equal(nodes.forkTouchZones.attrs['aria-hidden'],'true');
  assert.equal(nodes.forkTouchR.disabled,false);
  assert.equal(nodes.forkTouchR.style.visibility,'');
  assert.equal(nodes.forkTouchL.dataset.route,undefined);
  assert.equal(ctx.ordinaryBranchTouchState(cfg,{...fork,police:{}},2),null);
  for(const disabled of [{freeRoam:true},{flight:true},{freefall:true},{biome:'dream_frost'}])
    assert.equal(ctx.ordinaryBranchTouchState({...cfg,...disabled},fork,2),null);
  ctx.paused=true;ctx.curSeg=fork;
  assert.equal(ctx.chooseBranch(-1),false);
  assert.equal(fork.queuedTurn,undefined);
});

test('clear Sirens streets keep the same dedicated decision window as traps',()=>{
  const {ctx,cfg}=fixture();
  for(const type of ['fork','sideexit']){
    const junction={type,sideDir:1,len:24,sirensChoice:{open:false}};
    ctx.curSeg={type:'straight',len:24,next:junction};
    assert.equal(ctx.ordinaryBranchTouchState(cfg,ctx.curSeg,22),null);
    assert.equal(ctx.ordinaryBranchTouchState(cfg,junction,3),null);
    assert.equal(ctx.chooseBranch(-1),false);
    junction.sirensChoice.open=true;
    assert.equal(ctx.chooseBranch(-1),true);
    assert.equal(junction.queuedTurn,1);
  }
});
