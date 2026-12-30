const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function fixture(){
  const ui=[];
  const context=vm.createContext({state:'play',trackEpoch:3,obs:[],curCfg:()=>({pursuer:'ward_shadow'}),
    setLoadingProgress:p=>ui.push(p),getLang:()=>'pt-BR'});
  const run=expr=>vm.runInContext(expr,context);
  for(const name of ['config','assets'])run(fs.readFileSync(__dirname+'/../src/'+name+'.js','utf8'));
  run(`
    assetLoadingStarted=true;
    assetQueue.load=()=>new Promise(()=>{});
    cloneAsset=(key,scale,clip)=>({key,clip});
    const root={children:['body'],remove(node){this.children.splice(this.children.indexOf(node),1)},add(node){this.children.push(node)}};
    const enemy={x:-3,s:22,go:1,pendingEnemy:pendingEnemy(root,['surgeon'],m=>enemy.model=m,'Walk')};
    root.add('tentacles');
    obs.push(enemy);
  `);
  return {run,ui};
}
test('Only the pending actor gets opening priority. Late replacement preserves attack and attachments',()=>{
  const {run,ui}=fixture();
  assert.equal(run('waitingForOpeningEnemies(0)'),true);
  assert.equal(run("assetQueue.entries.get('surgeon').priority"),-1);
  assert.equal(run('assetQueue.entries.size'),1);
  run("refreshTrackEnemies('monster_nurse')");
  assert.equal(run('root.children[0]'),'body');
  run("refreshTrackEnemies('surgeon');refreshTrackEnemies('surgeon')");
  assert.equal(run("enemy.go===1&&enemy.x===-3&&enemy.s===22&&enemy.model.clip==='Walk'"),true);
  assert.equal(run("root.children.length===2&&root.children[0]==='tentacles'&&root.children[1]===enemy.model"),true);
  run("assetQueue.entries.get('surgeon').status='ready'");
  assert.equal(run('waitingForOpeningEnemies(45)'),false);
  assert.equal(ui.at(-1),100);
});
test('Failure, timeout and menu exit all release first frame. A pruned enemy stays detached',()=>{
  for(const reason of ["assetQueue.entries.get('surgeon').status='failed'","state='title'","trackEpoch++;obs.length=0",""]){
    const {run,ui}=fixture();
    assert.equal(run('waitingForOpeningEnemies(5)'),true);
    run(reason);
    assert.equal(run('waitingForOpeningEnemies('+(reason?6:3505)+')'),false);
    assert.equal(ui.at(-1),100);
    run("obs.length=0;refreshTrackEnemies('surgeon')");
    assert.equal(run('root.children[0]'),'body');
  }
});
test('A cached start never waits and a late obstacle cannot pause an active run',()=>{
  const {run,ui}=fixture();
  assert.equal(run('obs.length=0;waitingForOpeningEnemies(0)'),false);
  assert.equal(run('obs.push(enemy);waitingForOpeningEnemies(100)'),false);
  assert.equal(ui.length,0);
});
