const fs=require('node:fs'),path=require('node:path');
module.exports=async(page,saveImage,dir)=>{
  await page.setViewportSize({width:600,height:720});
  const review=await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;
    await assetQueue.request('mc_adult',0,true);
    resize();
    const old=makeResponseStaff('police',0,false);
    const next=makeResponseStaff('police',0);
    const fallback=cops[0].fb.clone();
    const view=new THREE.Scene();
    view.background=new THREE.Color(0x606871);
    view.add(new THREE.HemisphereLight(0xe7efff,0xb6a995,1.45));
    const key=new THREE.DirectionalLight(0xffebd4,1.75);
    key.position.set(3,5,4);view.add(key);
    const lens=new THREE.OrthographicCamera(-1.25,1.25,1.5,-1.5,.01,20);
    const images={}, cost={}, contacts=[];
    const frame=(actor,id,angle=0,zoom=1)=>{
      actor.visible=true;
      actor.rotation.y=angle;
      view.add(actor);
      lens.zoom=zoom;
      lens.updateProjectionMatrix();
      const y=zoom===1?1.26:2.21;
      lens.position.set(0,y,6);lens.lookAt(0,y,0);
      const times=[];
      for(let i=0;i<4;i++){
        R.info.reset();
        const t=performance.now();
        R.render(view,lens);
        images[id]=R.domElement.toDataURL('image/jpeg',.94);
        if(i)times.push(performance.now()-t);
      }
      times.sort((a,b)=>a-b);
      cost[id]={calls:R.info.render.calls,triangles:R.info.render.triangles,
        textures:R.info.memory.textures,p50:times[1],p95:times[2]};
      view.remove(actor);
    };
    frame(fallback,'loading');
    for (const [actor,name] of [[old,'original'],[next,'h08']]) {
      updateResponseStaff(actor,.05,false,0);
      frame(actor,name);
      frame(actor,name+'-face',0,3.4);
      frame(actor,name+'-side',Math.PI/2);
      frame(actor,name+'-back',Math.PI);
      actor.rotation.y=0;
    }
    if(images.original===images.h08 || cost.h08.calls>=cost.original.calls ||
       cost.h08.triangles>18000 || officerKit.size!==3) throw Error(JSON.stringify(cost));
    for (const [id,part] of officerKit) {
      const node=next.getObjectByName(part.name);
      if(!node?.parent.isBone || node.geometry!==part.geometry || old.getObjectByName(part.name))
        throw Error('Independent rig detail '+id);
    }
    // Compare both rigs at each simulation tick and capture opposite contacts.
    for(let i=0;i<60;i++) {
      for(const a of [old,next])updateResponseStaff(a,1/60,true,13);
      const sample=a=>['LeftFoot','RightFoot','LeftHand','RightHand','Head'].map(
        k=>a.userData.rigBones[k].bone.getWorldPosition(new THREE.Vector3()));
      const a=sample(old),b=sample(next);
      if(a.some((p,j)=>!(p.distanceTo(b[j])<1e-6)))throw Error('Gait diverged');
      const cycle=next.userData.responseCycle;
      if(contacts.length<2 && cycle>=.09+.5*contacts.length){
        const side=contacts.length?'right':'left';
        contacts.push({side,cycle,feet:b.slice(0,2).map(p=>p.toArray())});
        for(const [m,name] of [[next,'h08'],[old,'original']]){
          frame(m,name+'-'+side,Math.PI*.35);
          m.rotation.y=0;
        }
      }
    }
    if(contacts.length!==2 || images['h08-left']===images['h08-right'])throw Error('Missing running poses');
    const bytes=[...officerKit.values()].reduce((t,m)=>t+Object.values(m.geometry.attributes)
      .reduce((n,a)=>n+a.array.byteLength,0),0);
    return {images,cost,contacts,bytes,scale:next.children[0].scale.y*next.scale.y};
  });
  for(const [id,img] of Object.entries(review.images))saveImage('g06-'+id+'.jpg',img);
  delete review.images;
  fs.writeFileSync(path.join(dir,'g06-cost.json'),JSON.stringify(review,null,2));
  console.log('G06',JSON.stringify(review));
};
