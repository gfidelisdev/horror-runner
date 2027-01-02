const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({});vm.runInContext(fs.readFileSync('src/track/hospital-materials.js','utf8'),c);
const run=s=>vm.runInContext(s,c);
test('G03 only applies to campaign hospital chapters and not custom or classic',()=>{
 for(const [cfg,chapter,bio,expected] of [
  [{biome:'ward'},'act4_1_ward','ward',true],
  [{biome:'twisted'},'act4_2_twisted','twisted',true],
  [{biome:'courtyard'},'act4_3_courtyard','courtyard',true],
  [{biome:'ward'},null,'ward',false],
  [{biome:'twisted'},'act2_4_cracks','twisted',false],
  [{biome:'ward',freeRoam:true},'act4_1_ward','ward',false],
  [{biome:'ward',editorLevel:{}},'act4_1_ward','ward',false],
  [{biome:'ward',customMapUrl:'x'},'act4_1_ward','ward',false],
  [{biome:'ward',graphMap:{}},'act4_1_ward','ward',false]
 ])assert.equal(run('hospitalMaterialsEligible('+JSON.stringify(cfg)+','+JSON.stringify(chapter)+','+JSON.stringify(bio)+')'),expected);
});
test('G03 ceramic and plaster maps are repeatable, bounded, distinct and have discontinuous light pools',()=>{
 for(const kind of ['ward','twisted','yard','tile','plaster']){
  const expr=`(()=>{const out=[];for(let i=0;i<31;i++)for(let j=0;j<31;j++)out.push(...g03Pixel('${kind}',(i+.3)/31,(j+.4)/31));return out})()`;
  const a=run(expr),b=run(expr);assert.deepEqual(a,b);assert.ok(a.every(x=>x>=0&&x<=255));
  assert.ok(run(`g03Pixel('${kind}',.131,.382).every((x,i)=>Math.abs(x-g03Pixel('${kind}',1.131,-.618)[i])<1e-6)`));
 }
 assert.notDeepEqual(run("g03Pixel('ward',.24,.125)"),run("g03Pixel('twisted',.24,.375)"));
 assert.ok(run("g03Pixel('ward',.24,.132)[1]>g03Pixel('ward',.24,.23)[1]"));
});
