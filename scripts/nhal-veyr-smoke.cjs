// G06 single-asset validation: actual Three r128 GLTFLoader and skeleton,
// identical camera/light for legacy and replacement; no route simulation edits.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function(page,saveImage,dir){
 const result=await page.evaluate(async()=>{
  window.requestAnimationFrame=()=>0;assetFullPreload=true;
  if(await assetQueue.request('old_one_vortex',0,true)!=='ready')throw Error('Nhal load');
  const model=cloneAsset('old_one_vortex',1,null,{role:'pursuer'}),ctrl=model.userData.actorAnimation;
  const clips=ASSET_ANIMS.old_one_vortex.map(x=>x.name);
  if(!clips.includes('Pursue')||!clips.includes('Capture'))throw Error('Fallback loaded instead of new rig');
  const gltf=await new Promise((ok,bad)=>getAssetLoader().load(ASSET_DEFS.old_one_vortex[3],ok,undefined,bad));
  const old=gltf.scene,bbox=new THREE.Box3().setFromObject(old),sz=bbox.getSize(new THREE.Vector3()),ctr=bbox.getCenter(new THREE.Vector3());
  const scale=Math.min(14.5/sz.y,11.5/Math.max(sz.x,sz.z));
  old.scale.setScalar(scale);old.position.set(-ctr.x*scale,-bbox.min.y*scale,-ctr.z*scale);
  const review=new THREE.Scene();
  review.background=new THREE.Color(0x24242b);
  review.add(new THREE.HemisphereLight(0xe1d6ec,0x45383e,1.8));
  const lamp=new THREE.DirectionalLight(0xffefe2,1.8);lamp.position.set(5,11,9);review.add(lamp);
  const rim=new THREE.DirectionalLight(0xb7a2ef,1.3);rim.position.set(-5,8,-5);review.add(rim);
  const camera=new THREE.OrthographicCamera(-7,7,6.3,-6.3,.1,100);
  camera.position.set(0,5.1,25);camera.lookAt(0,4.7,0);
  R.setPixelRatio(1);R.setSize(960,540,false);camera.left=-11.2;camera.right=11.2;camera.updateProjectionMatrix();
  const shots=[],metrics=[];
  const point=b=>b.getWorldPosition(new THREE.Vector3()).toArray();
  const bones=Object.fromEntries(ctrl.pose.records.map(r=>[r.bone.name,r.bone]));
  function frame(label,asset){
   review.add(asset);asset.updateMatrixWorld(true);R.info.reset();R.render(review,camera);
   shots.push({name:'nhal-'+label+'.jpg',picture:R.domElement.toDataURL('image/jpeg',.91)});
   metrics.push({label,calls:R.info.render.calls,triangles:R.info.render.triangles});
   review.remove(asset);
  }
  old.traverse(o=>{if(o.isBone&&o.name==='Portal')o.scale.setScalar(.0001);});
  frame('legacy',old);
  ctrl.reset();bones.Portal.scale.setScalar(.0001);
  frame('new-rest',model);
  let signatures=[];
  for(const state of ['idle','pursue','capture']){
   ctrl.reset();
   for(let i=0;i<45;i++)ctrl.update(1/60,state,state==='pursue'?15:0);
   bones.Portal.scale.setScalar(.0001);review.add(model);model.updateMatrixWorld(true);
   signatures.push(['ArmUL_head','ArmUR_head','ArmLL_head','ArmLR_head','Root0_2','Root4_2'].map(k=>point(bones[k]).map(x=>+x.toFixed(4))));
   const p=point(bones.Portal);if(p.some(x=>!Number.isFinite(x)))throw Error('Portal');
   review.remove(model);frame(state,model);
  }
  const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).toArray();
  const loaded=ctrl.pose.records.length,invalid=ctrl.pose.invalidSamples;
  const native=Object.keys(ctrl.clips),independent=model!==ASSETS.old_one_vortex;
  releaseDetachedMixers();
  return {clips,loaded,invalid,native,independent,size,signatures,metrics,shots};
 });
 for(const s of result.shots)saveImage(s.name,s.picture);delete result.shots;
 fs.writeFileSync(path.join(dir,'nhal-metrics.json'),JSON.stringify(result,null,2));
 assert.equal(result.loaded,64);assert.equal(result.invalid,0);assert.ok(result.independent);
 assert.ok(result.native.includes('pursue')&&result.native.includes('capture'));
 assert.equal(new Set(result.signatures.map(x=>JSON.stringify(x))).size,3);
 assert.ok(result.metrics.find(x=>x.label==='new-rest').triangles<=3000);
 console.log('Nhal Veyr rig:',JSON.stringify(result));
};
