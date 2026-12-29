const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function setup(extra={}){
  const c=vm.createContext(extra);vm.runInContext(read('src/game/vortex.js'),c);
  return {c,run:s=>vm.runInContext(s,c)};
}
test('Calling vortex scales in on the route and stays active through the final skid',()=>{
  const {run}=setup();
  assert.equal(run("callingVortexStrength(80,'play')"),0);
  const far=run("callingVortexStrength(55,'play')"),near=run("callingVortexStrength(35,'play')");
  assert.ok(far>0&&near>far&&near<1);
  for(const state of ['play','skid_turn','win'])assert.equal(run(`callingVortexStrength(10,'${state}')`),1);
  for(const state of ['title','cutscene','dead','absorbed'])assert.equal(run(`callingVortexStrength(10,'${state}')`),0);
  assert.equal(run("callingVortexStrength(10,'play',true)"),.78);
  assert.equal(run("callingVortexStrength(NaN,'play')"),0);
});
test('only the attached haven on the chosen track is selected, not an abandoned branch',()=>{
  const scene={};
  const {run,c}=setup({scene});
  c.portal={body:{},anchor:{},portal:{},radius:1.1,model:true};
  c.a={group:{parent:scene}};c.b={group:{parent:scene},callingVortex:c.portal};c.a.next=c.b;
  c.stub={group:{parent:scene},callingVortex:c.portal,deadStub:true};
  c.alternative={group:{parent:scene},branches:{right:c.stub},next:c.a};
  assert.equal(run('findCallingVortex(alternative).seg===b'),true);
  c.b.group.parent=null;assert.equal(run('findCallingVortex(a)'),null);
  c.a.next=c.a;assert.equal(run('findCallingVortex(a)'),null);
  assert.equal(run('findCallingVortex(stub)'),null);
});
test('nested body pass preserves original scene masks and excludes scenery even when draw fails',()=>{
  function node(mask=1,children=[],isLight=false){return {layers:{mask},children,isLight,traverse(fn){fn(this);this.children.forEach(c=>c.traverse(fn));}};}
  const actorMesh=node(),body=node(1,[actorMesh]),textureProp=node(),light=node(1,[],true);
  const arch=node(1,[body,textureProp,light]),another=node(1<<30),player=node(),scene=node(1,[arch,another,player]);
  const camera={layers:{mask:1}};const {run,c}=setup({scene,camera,body,player});
  c.draw=()=>{
    assert.equal(camera.layers.mask,1<<30);
    assert.ok(actorMesh.layers.mask&(1<<30));assert.ok(light.layers.mask&(1<<30));assert.ok(player.layers.mask&(1<<30));
    assert.equal(textureProp.layers.mask&(1<<30),0);assert.equal(another.layers.mask&(1<<30),0);
    throw Error('render failed');
  };
  assert.throws(()=>run('withCallingActorLayers(scene,camera,[body,player],draw)'),/render failed/);
  assert.equal(camera.layers.mask,1);assert.equal(actorMesh.layers.mask,1);assert.equal(light.layers.mask,1);
  assert.equal(another.layers.mask,1<<30);assert.equal(textureProp.layers.mask,1);
});
