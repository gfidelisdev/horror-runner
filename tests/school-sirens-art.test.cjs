const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({});vm.runInContext(fs.readFileSync('src/track/environment.js','utf8')+'\n'+fs.readFileSync('src/track/school-sirens-art.js','utf8'),c);
const run=s=>vm.runInContext(s,c);
test('G02 is confined to campaign School and the city portion of Sirens',()=>{
  for(const [cfg,seg,story,expected] of [
    [{id:'ch2_to_school',biome:'street'},{special:'school_gate',len:24},true,true],
    [{id:'ch3_police_escape',biome:'city_to_woods'},{special:'school_start',len:24},true,true],
    [{id:'ch3_police_escape',biome:'city_to_woods'},{type:'fork',trackStart:48,len:16},true,true],
    [{id:'ch3_police_escape',biome:'city_to_woods'},{type:'straight',trackStart:1624,len:24},true,false],
    [{id:'ch3_police_escape',biome:'city_to_woods'},{special:'bridge',trackStart:1968,len:24},true,false],
    [{id:'ch1_alley',biome:'alley'},{len:24},true,false],
    [{id:'act2_4_cracks',biome:'dream_cracks'},{len:24},true,false],
    [{id:'ch2_to_school',biome:'street'},{len:24},false,false],
    [{id:'ch3_police_escape',biome:'city_to_woods',freeRoam:true},{len:24},true,false],
    [{id:'ch2_to_school',biome:'street',editorLevel:{}},{len:24},true,false],
    [{id:'ch2_to_school',biome:'street',graphMap:{}},{len:24},true,false],
    [{id:'ch2_to_school',biome:'street',customMapUrl:'x'},{len:24},true,false],
  ])assert.equal(run('schoolSirensArtEligible('+JSON.stringify(cfg)+','+JSON.stringify(seg)+','+story+')'),expected);
});
test('baked textures are deterministic, periodic, distinct and opaque; source is unchanged',()=>{
  const s='new Uint8ClampedArray(64*64*4).fill(200)';
  for(const kind of ['metal','brick','concrete','paving','asphalt']){
    const a=run("g02WeatherPixels("+s+",'"+kind+"',64,64)"),b=run("g02WeatherPixels("+s+",'"+kind+"',64,64)");
    assert.deepEqual(a,b);assert.ok(a.some((v,i)=>i%4!==3&&v!==200));
    assert.ok(a.every((v,i)=>i%4!==3||v===200));
    assert.equal(run("(()=>{const input="+s+";g02WeatherPixels(input,'"+kind+"',64,64);return input.every(x=>x===200)})()"),true);
  }
  const rgb=run("g02WeatherPixels("+s+",'metal',64,64)");assert.ok(rgb.some((v,i)=>i%4===0&&v>rgb[i+1]+22));
  assert.ok(run("Math.abs(g02Noise(225,7)(.13,.42)-g02Noise(225,7)(1.13,.42))<1e-6"));
});
