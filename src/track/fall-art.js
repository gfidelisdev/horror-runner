// Free Fall. The cloud alpha and directional lighting are baked once. The
// falling obstacle list stays independent of these camera-facing vapour banks.
function fallCloudTexture(){
  const field=flightNoise(),bytes=field.image.data,n=field.image.width;
  const pixel=(x,y)=>bytes[4*((y&255)*n+(x&255))]/255;
  const map=new Uint8Array(bytes.length);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),u=2*x/n-1,v=2*y/n-1;
    const h=pixel(x,y),d=Math.hypot(u,v);
    const mass=1-d+.9*(h-.5)+.13*Math.sin(u*9+v*4);
    const sun=Math.min(1,Math.max(0,.64+.30*v+.85*(h-pixel(x-6,y+8))));
    map[i]=141+114*sun;map[i+1]=168+86*sun;map[i+2]=194+58*sun;
    map[i+3]=255*dreamSmooth(.12,.66,mass)*(1-dreamSmooth(.76,1,d));
  }
  field.dispose();
  const tex=new THREE.DataTexture(map,n,n,THREE.RGBAFormat);
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipMapLinearFilter;
  tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  return tex;
}
function fallCloudOpacity(progress){
  return .76*(1-dreamSmooth(.14,.97,progress));
}
function fallMemory(b,frame,i){
  const add=(...args)=>b.shape(frame,...args);
  if(i%3===0){
    callingDial(add,0,0,0,6.1,0xfce5ac,true);
    for(let k=0;k<2;k++){
      const a=k?.42:2.34,l=k?4.7:3.2;
      add('metal',l*.5*Math.cos(a),l*.5*Math.sin(a),.14,l,.24,.2,0x242532,{rz:a});
    }
  }else if(i%3===1){
    // Torn school frontage and cornice drifting away together.
    add('brick',0,0,-.62,10,6.25,1,0x92523e);
    add('saltStone',0,3.12,0,10.51,.51,1.5,0xbca580);
    for(let j=-1;j<=1;j++)finaleLancet(add,3*j,.03,0,j===0);
  }else{
    // A section of the iron gate, seen again at the far end of Finale.
    finaleFence(b,frame,10.8);
  }
}
function buildFallCoast(group){
  const b=new EnvironmentBatch(),r=environmentRandom(49820);
  const f={origin:new THREE.Vector3(4,0,2),yaw:0};
  const add=(...a)=>b.shape(f,...a);
  for(const h of [24,28,32])add('brick',0,h,0,3.7,1.48,3.7,0xa53523,{cylinder:true});
  add('metal',0,34.1,0,5.76,.54,5.76,0x383739,{cylinder:true});
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    add('metal',2.2*Math.cos(a),35.8,2.2*Math.sin(a),.16,3.45,.16,0x282b2f);
  }
  shutterGlow(group,new THREE.Vector3(4,35.9,4.45),23,1);
  // Break up the old spherical hillside with a wooded rim and basalt.
  for(let i=0;i<21;i++){
    const a=i*2.4,x=Math.cos(a)*23-4,z=Math.sin(a)*15-4;
    const y=4.5+17.28*Math.sqrt(Math.max(0,1-((x+4)/32.4)**2-((z+4)/25.2)**2));
    const frame={origin:new THREE.Vector3(x,y-2.8,z),yaw:a};
    b.shape(frame,'stoneRough',0,-1,0,6+r()*2,4+r()*1.4,5,0x475648,{crown:true});
    if(i%4!==0)shutterPine(b,frame,r);
  }
  buildFallRocks(b,r);
  b.finish(group,'freefall-beacon');
}
function buildFallRocks(b,r){
  for(let j=0;j<16;j++){
    const a=2*Math.PI*j/16;
    const f={origin:new THREE.Vector3(Math.cos(a)*34,0,Math.sin(a)*27),yaw:-a};
    const h=2.4+5.5*r();
    b.shape(f,'stoneRough',0,.22,0,5+r()*4,h,5+r()*5,0x55575c,{crown:true});
    if(j%3!==0){f.origin.y=h*.72;shutterPine(b,f,r);}
  }
}
// The island starts 290 m away, outside the standard 260 m frustum.
// Restore the original clipping plane on submersion, retry and exit.
function setFallHorizon(surface){
  if(surface){
    if(FF.savedFar==null)FF.savedFar=cam.far;
    cam.far=Math.max(FF.savedFar,390);
  }else{
    if(FF.savedFar==null)return;
    cam.far=FF.savedFar;FF.savedFar=null;
  }
  cam.updateProjectionMatrix();
}
