const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const file=fs.readFileSync('src/entities.js','utf8');
const code=file.slice(file.indexOf('const responseUniformMaterials'),file.indexOf('function refreshResponseStaff'));
test('H08 waits for the adult rig and never writes into the source materials',()=>{
  let ready=false;
  const source={name:'jacket',clone(){return {color:{setHex(hex){this.value=hex;}}};}};
  const make=vm.runInNewContext(code+';makeResponseStaff',{
    protectTrackResources(){},
    cloneAsset(key,scale,clip){
      assert.equal(key,'mc_adult');assert.equal(scale,1.03);assert.equal(clip,'Idle');
      if(!ready)return null;
      return {rotation:{},userData:{rigBones:{}},mesh:{isMesh:true,material:source},traverse(fn){fn(this.mesh);}};
    }
  });
  assert.equal(make('police'),null);
  ready=true;
  const before=make('police',0,false).mesh.material;
  const after=make('police').mesh.material;
  assert.notEqual(before,after);
  assert.equal(after,make('police').mesh.material);
  assert.equal(before.color.value,0x1b2535);
  assert.equal(after.roughness,.94);
  assert.equal(make('police',1).mesh.material.color.value,0x263445);
  assert.equal(source.roughness,undefined);
});
