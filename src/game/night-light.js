// Story-only lighting. The first colour cuts across the architecture, the
// second separates distant silhouettes from the sky. Keep the runner's own
// lamp, visibility range, storm and director in charge of their existing cues.
const NIGHT_LIGHT = Object.freeze({
  alley:       [0xffac75,0x365266,.73,1.09],
  street:      [0xffd18b,0x617a86,.88,1.00],
  city:        [0xff8948,0x564565,.76,1.11],
  woods:       [0x99cdff,0x365365,.72,1.08],
  marsh:       [0x87efcf,0x2d5556,.78,.97],
  rural:       [0xf1bb73,0x4a4556,.76,1.10],
  courtyard:   [0x9ec5ff,0x514758,.72,1.12],
  ward:        [0xa7f2da,0x304e50,.69,1.03],
  twisted:     [0xff7850,0x4e2438,.76,1.04],
  dream_jacob: [0xffac61,0x442337,.74,1.06],
  dream_shutter:[0xbad8ef,0x45586c,.79,1.07]
});

function nightPalette(cfg,d,story){
  if(!story||cfg.id==='act4_4_shore'||cfg.editorLevel||cfg.graphMap||cfg.customMapUrl||cfg.freeRoam||cfg.flight||cfg.freefall)return null;
  if(cfg.biome==='city_to_woods')return ['city','woods',woodlandBlend(cfg,d)];
  if(cfg.biome==='act3_calling'){
    return d<1500 ? ['street','woods',woodlandBlend(cfg,d)] :
      ['woods','marsh',wildernessMix(cfg,d).swamp];
  }
  if(cfg.biome==='act3_swamp_rural')return ['marsh','rural',wildernessMix(cfg,d).rural];
  return Object.hasOwn(NIGHT_LIGHT,cfg.biome)?[cfg.biome,cfg.biome,0]:null;
}

// One small opacity atlas, generated once. A ragged ground bank, shafts
// broken by slats and a bowed figure with hands below its knees. No billboards
// attached to the camera, no depth readback or additional render targets.
function nightAtlas(){
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=128;
  const c=canvas.getContext('2d'),r=environmentRandom(225);
  c.fillStyle='#fff';
  const fog=c.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const u=x/127,v=y/127,k=(y*128+x)*4;
    const edge=Math.sin(u*Math.PI)**2;
    const crest=.59+.09*Math.sin(u*17)+.045*Math.sin(u*42+.8)+.015*Math.cos(u*91);
    const curl=Math.sin(24*u+9*v+2*Math.sin(34*u-8*v));
    const body=Math.exp(-((v-crest)**2)*16);
    fog.data[k]=fog.data[k+1]=fog.data[k+2]=255;
    fog.data[k+3]=255*edge*body*(.74+.18*curl+.08*r());
  }
  c.putImageData(fog,0,0);
  c.save();
  c.translate(128,0);
  const ray=c.createLinearGradient(0,0,0,128);
  ray.addColorStop(0,'#fff0');ray.addColorStop(.21,'#fffd');ray.addColorStop(1,'#fff0');
  c.fillStyle=ray;
  for(const [left,width] of [[8,14],[26,43],[77,5],[86,28]]){
    c.beginPath();c.moveTo(left,128);c.lineTo(left+width,128);
    c.lineTo(74+(left+width)*.42,0);c.lineTo(74+left*.42,0);c.fill();
  }
  c.restore();
  c.translate(256,0);
  c.beginPath();c.ellipse(70,17,10,14,.36,0,Math.PI*2);c.fill();
  c.beginPath();c.moveTo(48,25);
  c.bezierCurveTo(85,13,87,39,89,96);
  c.lineTo(84,92);c.lineTo(76,46);c.lineTo(71,77);c.lineTo(79,119);
  c.lineTo(70,119);c.lineTo(58,81);c.lineTo(48,122);c.lineTo(41,122);
  c.lineTo(46,75);c.lineTo(44,39);c.lineTo(29,68);c.lineTo(33,94);
  c.lineTo(26,88);c.lineTo(23,67);c.closePath();c.fill();
  return new THREE.CanvasTexture(canvas);
}

// Pack up to four ordinary segments in one transparent draw. Rebuild only
// at a segment boundary or comfort change. Never follow a branch, sample a
// hazard or retain references to a retired segment.
function createNightMist(){
  const geometry=new THREE.BufferGeometry(),count=4*4*6;
  const pos=new THREE.BufferAttribute(new Float32Array(count*3),3);
  const uv=new THREE.BufferAttribute(new Float32Array(count*2),2);
  geometry.setAttribute('position',pos);geometry.setAttribute('uv',uv);
  const uniforms={atlas:{value:nightAtlas()},haze:{value:new THREE.Color()},key:{value:new THREE.Color()},
    weight:{value:1},drift:{value:0}};
  const mat=new THREE.ShaderMaterial({
    depthWrite:false,transparent:true,uniforms,
    vertexShader:`
      uniform float drift;
      varying vec2 coords;
      varying float depthFade;
      void main(){
        coords=uv;
        vec3 p=position;
        if(uv.x < .333) p.x+=drift;
        vec4 view=modelViewMatrix*vec4(p,1.);
        float d=-view.z;
        depthFade=smoothstep(6.,15.,d)*(1.-smoothstep(24.,47.,d));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform vec3 key,haze;
      uniform float weight;
      varying vec2 coords;
      varying float depthFade;
      void main(){
        float mask=texture2D(atlas,coords).a;
        vec4 ink=coords.x<.333 ? vec4(haze,.47) :
          coords.x<.667 ? vec4(key,.135) : vec4(.014,.012,.025,.81);
        gl_FragColor=vec4(ink.rgb,mask*weight*depthFade*ink.a);
      }`
  });
  const mesh=new THREE.Mesh(geometry,mat);
  mesh.name='story-side-mist';mesh.frustumCulled=false;mesh.visible=false;
  scene.add(mesh);
  let stamp='';
  function layout(start,epoch,comfort){
    const next=epoch+'/'+start.id+'/'+comfort;
    if(next===stamp)return;
    stamp=next;
    let i=0;
    function sheet(sm,kind,x,y,w,h,flip){
      for(const corner of [0,1,2,2,1,3]){
        const u=corner%2,v=corner>>1,offset=x+(u-.5)*w;
        pos.setXYZ(i,sm.pos.x+sm.right.x*offset,sm.pos.y+y+v*h,sm.pos.z+sm.right.z*offset);
        uv.setXY(i++, (kind+.02+.96*(flip?1-u:u))/3,.02+v*.96);
      }
    }
    let seg=start;
    for(let j=0;j<4&&seg&&!seg.deadStub;j++,seg=seg.next){
      if(seg.type!=='straight'||seg.isBranchStart||seg.special||seg.len<18)break;
      const r=environmentRandom(environmentSeed('mist',Math.floor(seg.trackStart)));
      const side=r()<.5?-1:1;
      // The figure retreats into fog before the player reaches it. Never
      // place it on the playable pavement or in front of a junction.
      if(!comfort&&r()<.28&&seg.next?.type==='straight'){
        sheet(seg.sample(seg.len*.79),2,side*4.28,-.08,1.48,2.98,side<0);
      }
      sheet(seg.sample(seg.len*.67),1,-side*4.8,.12,4.6,6.5,side<0);
      sheet(seg.sample(seg.len*.51),0,side*6.3,-1.16,11,4.3,side<0);
      sheet(seg.sample(seg.len*.22),0,-side*6.7,-.65,10,2.7,side>0);
    }
    geometry.setDrawRange(0,i);
    pos.needsUpdate=uv.needsUpdate=true;
  }
  return {mesh,uniforms,layout};
}

let nightRig=null;
// A single soft crest replaces the three on/off pulses within a 400 ms
// strike. The event clock, weather RNG and warning lights are independent.
function storyLightning(remaining) {
  const k=Math.min(1,Math.max(0,remaining/.29),Math.max(0,(.4-remaining)/.11));
  return .64*k*k*(3-2*k);
}

// Correct the chapter's reference exposure, never the instantaneous frame.
// Thus a passing actor, lightning or director cue cannot pump the exposure.
function campaignFill(reference,aspect,forest=0) {
  const portrait=Math.min(1,Math.max(0,(1-aspect)*2));
  const balance=Math.max(-.045,Math.min(.095,(.69-reference)*.52));
  return balance+portrait*.067+forest*(.075+.06*portrait);
}

function renderWithNightLight(draw,grade=true){
  const recipe=!highContrast&&state==='play'&&curSeg&&nightPalette(curCfg(),curSeg.trackStart+segS,!usesClassicArt());
  if(!recipe)return draw();
  const [from,to,blend]=recipe,a=NIGHT_LIGHT[from],b=NIGHT_LIGHT[to];
  if(!nightRig)nightRig={moon:new THREE.Color(),fog:new THREE.Color(),dir:new THREE.Vector3(),
    tint:new THREE.Color(),other:new THREE.Color(),mist:null};
  const rig=nightRig,ambient=hemi.intensity,power=moonL.intensity;
  rig.moon.copy(moonL.color);rig.dir.copy(moonL.position);rig.fog.copy(scene.fog.color);
  const comfort=reduceMotion||reduceFlashes;
  const pressure=comfort?0:horrorDirector.atmosphere;
  try{
    rig.tint.setHex(a[1]).lerp(rig.other.setHex(b[1]),blend);
    scene.fog.color.lerp(rig.tint,.43+.14*pressure);
    moonL.color.setHex(a[0]).lerp(rig.other.setHex(b[0]),blend);
    moonL.position.set(-12,7,-9);
    moonL.intensity=a[3]+(b[3]-a[3])*blend;
    const mix=a[2]+(b[2]-a[2])*blend;
    const aspect=typeof cam==='undefined'?1:cam.aspect;
    // The very dark tree canopy needs more bounce than an open street.
    const treesA=from==='woods'||from==='marsh'?1:0;
    const treesB=to==='woods'||to==='marsh'?1:0;
    const fill=grade?campaignFill(curCfg().hemi[2]*mix,aspect,treesA+(treesB-treesA)*blend):0;
    hemi.intensity=ambient*(mix-.045*pressure)+Math.min(ambient,1)*fill;
    if(adaptiveGraphics.effective==='high'){
      const mist=rig.mist||(rig.mist=createNightMist());
      mist.layout(curSeg,trackEpoch,comfort);
      const u=mist.uniforms;
      u.key.value.copy(moonL.color);
      u.haze.value.copy(rig.tint).lerp(moonL.color,.38);
      u.drift.value=comfort?0:.34*Math.sin(t*.43);
      u.weight.value=comfort?.65:.88+.2*pressure;
      mist.mesh.visible=mist.mesh.geometry.drawRange.count>0;
    }
    return draw();
  }finally{
    if(rig.mist)rig.mist.mesh.visible=false;
    hemi.intensity=ambient;moonL.intensity=power;
    moonL.color.copy(rig.moon);moonL.position.copy(rig.dir);scene.fog.color.copy(rig.fog);
  }
}
