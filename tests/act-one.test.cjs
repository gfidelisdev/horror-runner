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
