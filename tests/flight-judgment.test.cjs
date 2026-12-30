const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const scope=vm.createContext({});
for(const name of ['dream-environment','flight-judgment']){
  vm.runInContext(fs.readFileSync(__dirname+'/../src/track/'+name+'.js','utf8'),scope);
}
const {flightDreadChange:shift,flightImpact:hit,flightGateChoice:choice,flightStorm:storm}=scope;
test('Gate tracks dread through the last pickup or impact, including ties',()=>{
  assert.equal(choice(.4999),'heaven');
  assert.equal(choice(.5),'heaven');
  assert.equal(choice(.5001),'hell');
  assert.equal(choice(shift(.535,-.055)),'heaven');
  assert.equal(choice(hit(.425,'imp')),'hell');
  assert.ok(storm(.35)<storm(.5)&&storm(.5)<storm(.8));
  assert.equal(storm(.95),1);
});
test('Low dread resists relief and a hit immediately threatens the boundary',()=>{
  for(const d of [0,.12,.25,.3499]){
    assert.ok(shift(d,-.055)>=d-.005);
    for(const kind of ['imp','collision','mist']){
      const result=hit(d,kind);
      assert.ok(result>=.45&&result<=.55);
    }
  }
});
test('Dread cannot skip the resistant bands on a single change',()=>{
  assert.ok(hit(.79,'collision')<.85);
  assert.ok(hit(.81,'collision')<.85);
  assert.ok(shift(.92,-.055)>.9);
  assert.equal(hit(.99,'collision'),1);
  for(const [start,total] of [[.79,.195],[.37,-.055],[.81,-.055]]){
    let d=start;
    for(let i=0;i<60;i++)d=shift(d,total/60);
    assert.ok(Math.abs(shift(start,total)-d)<1e-10);
  }
});
test('Flight tunnel follows connected segments and never closes off the haven',()=>{
  const a={type:'straight',len:24,sample:s=>({x:s})};
  const b=a.next={type:'curve',len:30,sample:s=>({x:24+s})};
  b.next={type:'haven',len:24};
  const path=scope.flightTunnelPath(a,5,10,64);
  assert.equal(path.length,39);
  assert.ok(path.every((v,i)=>v.x===i+15));
  assert.equal(scope.flightTunnelPath(a,2,60,26).length,0);
});
test('Both walls stop outward motion, allow escape and release after exit',()=>{
  scope.curSeg={trackStart:100};
  scope.FLIGHT_FX={setpieces:[{path:[],start:110,length:34}]};
  for(const side of [-1,1]){
    for(let s=10;s<=44;s+=.25){
      Object.assign(scope,{px:5.4*side,flyVx:11*side,segS:s});
      scope.constrainFlightWalls();
      assert.ok(Math.abs(scope.px)<=4.1);
      assert.equal(scope.flyVx,0);
      scope.flyVx=-side*8;scope.constrainFlightWalls();
      assert.equal(scope.flyVx,-side*8);
    }
    Object.assign(scope,{px:5.4*side,segS:55});
    scope.constrainFlightWalls();assert.equal(scope.px,side*5.4);
  }
});
