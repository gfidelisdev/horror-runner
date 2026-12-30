// Free Fall only. One swell definition drives the ocean vertices, the camera
// and the contacts of the two hands. Frequencies are in world metres/seconds.
const FF_SWELLS = [
  [.14,.09,1.65,.52,0],[-.11,.18,-1.35,.42,0],
  [.27,-.23,2.25,.24,Math.PI/2],[.43,.43,-2.9,.11,0]
];
function ffWave(x,z,time){
  let h=0;
  for(const [a,b,s,k,phase] of FF_SWELLS)h+=k*Math.sin(x*a+z*b+time*s+phase);
  return h;
}
function ffWaveGLSL(){
  return FF_SWELLS.map(([a,b,s,k,phase])=>
    'w += sin(dot(p,vec2('+a+','+b+')) + t*('+s+') + '+phase.toFixed(7)+')*'+k+';'
  ).join('\n');
}

// Project the overhead window along the actual view ray. At glancing angles
// the sky gives way to total internal reflection. No solid light cones.
function buildDrownedSchool(field){
  const root=new THREE.Group();
  root.name='freefall-drowned-school';
  FF.uwGroup.add(root);
  const uniforms={
    clock:{value:0},field:{value:field},depth:{value:0},plunge:{value:0}
  };
  const water=new THREE.ShaderMaterial({
    uniforms,side:THREE.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      uniform float clock,depth,plunge;
      uniform sampler2D field;
      varying vec3 ray;
      float f(vec2 uv){return texture2D(field,uv).r;}
      void main(){
        vec3 D=normalize(ray);
        float transmission=exp(-.028*depth);
        vec2 xz=cameraPosition.xz+D.xz*(depth+1.6)/max(.12,D.y);
        vec2 uv=xz*.006;
        vec2 wind=vec2(.008,-.004)*clock;
        vec2 wave=vec2(f(uv+wind),f(uv.yx-wind*.83))-.5;
        vec2 ripples=vec2(f(uv*3.7+wave*.07-wind),f(uv.yx*3.3+wind))-.5;
        vec2 slope=wave*.72+ripples*.39;
        vec3 normal=normalize(vec3(slope.x,1.,slope.y));
        float mu=dot(normal,D);
        float window=smoothstep(.62,.73,mu)*smoothstep(.26,.54,D.y);
        vec3 skyRay=refract(D,-normal,1.333);
        vec3 sun=normalize(vec3(.43,.24,-1.));
        float shine=max(dot(skyRay,sun),0.);
        float clouds=f(skyRay.xz*.42+wind*.28);
        vec3 sky=mix(vec3(.22,.67,.83),vec3(.96,.94,.77),smoothstep(.48,.73,clouds));
        sky+=vec3(1.,.83,.53)*(.8*pow(shine,23.)+1.25*pow(shine,186.));
        vec3 glow=vec3(.03,.43,.47)*pow(max(0.,D.y),2.);
        vec3 water=mix(vec3(.002,.019,.043),vec3(.012,.145,.215),smoothstep(-.57,.55,D.y));
        water+=glow*transmission*(.52+.95*wave.y);
        float filaments=1.-smoothstep(.0,.065,abs(f(uv*2.2+wave*.12+wind)-.51));
        water=mix(water,sky*vec3(.76,.96,1.),window*transmission*.88);
        water+=vec3(.33,.86,.94)*filaments*window*(.09+.33*pow(shine,4.));
        // Long, broken fans of light centred on the refracted sun.
        vec3 delta=D-vec3(.29,.705,-.65);
        vec2 radial=normalize(vec2(delta.x+.4*delta.z,delta.y+.96*delta.z)+.0001);
        float beam=f(radial*.34+wind*.38);
        float falloff=exp(-2.15*length(delta));
        water+=vec3(.72,1.,.96)*transmission*falloff*(.37+.87*smoothstep(.4,.83,beam));
        float churn=f(D.xy*.47+wind*5.+wave*.12);
        water+=vec3(.33,.64,.72)*plunge*smoothstep(.33,.71,churn)*smoothstep(.08,.32,D.y);
        gl_FragColor=vec4(water,1.);
      }`
  });
  const dome=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),water);
  dome.frustumCulled=false;dome.renderOrder=-20;
  root.add(dome);

  // An impossible flooded courtyard around the existing memories. Keep the
  // ascent corridor clear. All masonry is static, batched and non-colliding.
  const b=new EnvironmentBatch(),r=environmentRandom(9082);
  for(const side of [-1,1]){
    for(let j=0;j<4;j++){
      const top=-3-r()*11;
      const f={origin:new THREE.Vector3(side*(10.8+j*1.34),top,-6-j*7),yaw:-side*(1.15-r()*.38)};
      const add=(...args)=>b.shape(f,...args);
      add('brick',0,-17,0,6.6,34,1.4,0x43565b);
      for(let k=0;k<5;k++){
        const y=-k*5.9;
        add('saltStone',0,y,.1,6.97,.42,1.94,0x789598);
        for(const x of [-1.44,1.44])finaleLancet(add,x,y-3,.76,false);
      }
      for(const x of [-3,3]){
        add('saltStone',x,-16,.84,.48,33,.65,0x738889);
        add('metal',x,.99,.82,.18,1.9,.18,0x192934);
      }
      for(let k=0;k<10;k++)add('stoneRough',r()*6-3,r()*1.6-.3,0,.72,.75,.81,0x405963,{crown:true});
    }
  }
  const clockFrame={origin:new THREE.Vector3(-3,-14,-22),yaw:.22};
  const add=(...args)=>b.shape(clockFrame,...args);
  add('brick',0,-13,0,10,36,2,0x42515a);
  add('saltStone',0,5,0,11,.72,3,0x879d97);
  callingDial(add,0,0,1.38,3.9,0xbad5c1,false,[-Math.PI/2,-Math.PI/12]);
  for(let i=0;i<5;i++)finaleLancet(add,(i-2)*1.94,-7,1.04,false);
  b.finish(root,'submerged-courtyard');
  // Fine particles at a different depth and rate from the large air bubbles.
  const positions=new Float32Array(1152*3);
  for(let i=0;i<positions.length;i+=3){
    positions[i]=r()*24-12;positions[i+1]=-r()*56;positions[i+2]=-r()*19;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const silt=new THREE.Points(geo,new THREE.PointsMaterial({
    color:0xb3f8ed,size:.051,transparent:true,opacity:.46,depthWrite:false,
    map:FF.uwBubbles.material.map,blending:THREE.AdditiveBlending
  }));
  root.add(silt);
  FF.deepWater={root,uniforms,silt};
}

function updateDrownedSchool(){
  const {root,uniforms,silt}=FF.deepWater;
  root.visible=FF.subPhase==='sink'||FF.subPhase==='swim';
  if(!root.visible)return;
  const depth=Math.max(0,-FF.uwY);
  uniforms.clock.value=t;
  uniforms.depth.value=depth;
  uniforms.plunge.value=FF.subPhase==='sink'?1-dreamSmooth(.15,1.9,FF.subT):0;
  const light=Math.exp(-depth*.058);
  scene.fog.color.setRGB(.009+.015*light,.094+.17*light,.145+.18*light);
  scene.fog.density=.041+.032*(1-light);
  hemi.intensity=.71+.67*light;
  silt.position.set(.42*Math.cos(t*.61),1.8*Math.sin(t*.34),.33*Math.sin(t*.45));
}

// Two short-lived world-space wakes and a fixed pool of ballistic droplets.
// The water itself occludes fingers and catches descending droplets.
function makeStrokeWater(){
  const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),
    new THREE.MeshBasicMaterial({color:0xd8f7ff,transparent:true,opacity:.81,depthWrite:false}),56);
  drops.frustumCulled=false;drops.count=0;drops.visible=false;
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  FF.oceanGroup.add(drops);
  const r=environmentRandom(2047);
  const jets=Array.from({length:28},(_,i)=>{
    const angle=i*2.4,rad=.29+r()*1.12;
    return [rad*Math.cos(angle),.74+r()*1.96,rad*Math.sin(angle),.004+r()*.012];
  });
  const hands=FF.oceanMat.uniforms.uWakes.value.map(wake=>({
    wake,tip:new THREE.Vector3(),armed:false,entries:0
  }));
  FF.strokeWater={drops,jets,hands,pose:new THREE.Object3D(),turn:new THREE.Quaternion(),sample:null};
}
function clearStrokeWater(){
  if(!FF.strokeWater)return;
  const {hands,drops}=FF.strokeWater;
  FF.oceanMat.uniforms.uStrokePlane.value.set(0,0,0);
  drops.count=0;drops.visible=false;
  for(const hand of hands){
    hand.armed=false;hand.wake.z=-1;hand.entries=0;
  }
}
function playStrokeSplash(pool){
  if(!AC||muted||sfxVol<=0)return;
  if(!pool.sample){
    const sample=pool.sample=AC.createBuffer(1,Math.floor(AC.sampleRate*.29),AC.sampleRate);
    const data=sample.getChannelData(0),r=environmentRandom(829);
    for(let i=0;i<data.length;i++)data[i]=(r()*2-1)*Math.exp(-13*i/AC.sampleRate);
  }
  const noise=AC.createBufferSource(),filter=AC.createBiquadFilter(),gain=AC.createGain();
  const now=AC.currentTime;
  noise.buffer=pool.sample;noise.playbackRate.value=.94+.09*Math.sin(t*3);
  filter.type='bandpass';filter.Q.value=.6;
  filter.frequency.setValueAtTime(2650,now);
  filter.frequency.exponentialRampToValueAtTime(430,now+.22);
  gain.gain.value=.19*sfxVol;
  noise.connect(filter);filter.connect(gain);gain.connect(AC.destination);
  noise.start();
}
function ffContactHeight(x,z){
  const plane=FF.oceanMat.uniforms.uStrokePlane.value;
  return cam.position.y-plane.z+(x-cam.position.x)*plane.x+(z-cam.position.z)*plane.y;
}
function updateStrokeWater(dt){
  const pool=FF.strokeWater,{drops,hands,pose,jets}=pool;
  const rig=FF.surfArms;
  rig.root.updateMatrixWorld(true);
  let count=0;
  for(let i=0;i<hands.length;i++){
    const h=hands[i],arm=rig.arms[i],wake=h.wake;
    const tip=h.tip.set(0,.158,0).applyMatrix4(arm.hand.matrixWorld);
    const gap=tip.y-ffContactHeight(tip.x,tip.z);
    if(wake.z>=0)wake.z+=dt;
    if(gap>.044)h.armed=true;
    if(h.armed&&gap<=0&&dt>0){
      h.armed=false;
      h.entries++;
      wake.set(tip.x,tip.z,0);
      playStrokeSplash(pool);
    }
    const age=wake.z;
    if(age<0||age>.65)continue;
    const n=reduceMotion?8:jets.length;
    for(let j=0;j<n;j++){
      const [vx,vy,vz,w]=jets[j];
      const height=(vy-4.91*age)*age;
      if(height<=0)continue;
      const x=wake.x+age*vx,z=wake.y+age*vz;
      pose.position.set(x-FF.uwX,ffContactHeight(x,z)+height,z-FF.uwZ);
      pose.scale.set(w,w*(1.1+Math.abs(vy-9.82*age)),w);
      pose.rotation.set(vz*.47,0,-vx*.47);
      pose.updateMatrix();
      drops.setMatrixAt(count++,pose.matrix);
    }
  }
  drops.visible=count>0;drops.count=count;drops.instanceMatrix.needsUpdate=true;
}

function surfaceStrokeCamera(dt,amp){
  const wave=amp*ffWave(FF.uwX,FF.uwZ,t);
  const bob=reduceMotion?0:Math.sin(FF.swimKickT*2)*.025;
  const clearance=.315+bob;
  const eye=wave+clearance;
  const plane=FF.oceanMat.uniforms.uStrokePlane.value;
  const slope=(dx,dz)=>amp*(ffWave(FF.uwX+dx,FF.uwZ+dz,t)-ffWave(FF.uwX-dx,FF.uwZ-dz,t));
  plane.set(slope(.5,0),slope(0,.5),clearance);
  FF.uwY=eye;
  cam.position.set(FF.uwX,eye,FF.uwZ);
  cam.rotation.set(-.068,FF.surfSwimYaw,reduceMotion?0:.032*Math.cos(FF.swimKickT),'YXZ');
  updateSurfaceSwimArms();
  // Lead with the fingers on entry. Rotate the palm into the catch and
  // release by the hip, keeping the existing two-bone solve intact.
  const rig=FF.surfArms,turn=FF.strokeWater.turn;
  const narrow=1-dreamSmooth(.46,.89,cam.aspect);
  for(const a of rig.arms){
    // Bring the reach toward the centre line in portrait. Pivot both
    // segments around the shoulder so the elbow and wrist remain connected.
    if(narrow>0){
      turn.setFromAxisAngle(rig.up,a.side*.34*narrow);
      a.upper.quaternion.premultiply(turn);
      a.fore.quaternion.premultiply(turn);
      for(const joint of [a.fore,a.hand])
        joint.position.sub(a.upper.position).applyQuaternion(turn).add(a.upper.position);
    }
    const phase=(FF.swimKickT/(2*Math.PI)+(a.side===1?.5:0))%1;
    const pull=dreamSmooth(.07,.46,phase)*(1-dreamSmooth(.5,.83,phase));
    a.hand.rotation.set(-1.84-1.35*pull,a.side*(.08+.34*pull+.21*narrow),a.side*.16,'YXZ');
  }
  updateStrokeWater(dt);
}

// Radius and heading are functions of elapsed seconds, not accumulated
// frame steps. Preserve the first orbit while the beacon is being swallowed.
const FF_CALM_AT=13, FF_STRIKE_AT=16;
function ffWhirlpool(time,comfort=false){
  const settle=dreamSmooth(9.7,FF_CALM_AT,time);
  const strength=dreamSmooth(0,2.6,time)*(1-settle);
  const inward=dreamSmooth(3.1,11.5,time);
  const angle=(2.65*dreamSmooth(0,7,time)+5.15*dreamSmooth(5,12.5,time))*(comfort?.31:1);
  return {
    strength,angle,settle,
    radius:26-24.6*inward,
    swallow:dreamSmooth(.35,6.9,time),
    depth:5.5+10.5*dreamSmooth(3.6,8.5,time),
    calm:time>=FF_CALM_AT
  };
}

function startFFWhirlpool(){
  hideSurfaceSwimArms();
  clearStrokeWater();
  FF.subPhase='surface_vortex';
  FF.subT=0;
  const dx=FF.islandX-FF.uwX,dz=FF.islandZ-FF.uwZ;
  const angle=Math.atan2(-dx,-dz);
  FF.vortexCenterX=FF.uwX-26*Math.sin(angle);
  FF.vortexCenterZ=FF.uwZ-26*Math.cos(angle);
  FF.orbit={
    base:angle,initial:FF.surfSwimYaw,coast:Math.hypot(dx,dz)-26,
    resistance:0,calm:false
  };
  thump(.85);
}

// From the rim the island drifts across the frame as it tilts, recedes
// into the throat and disappears. Its last visible point is the lantern.
function pullFallIsland(s,yaw){
  const group=FF.islandGroup;
  group.visible=s.swallow<1;
  if(!group.visible)return;
  const q=s.swallow;
  const radius=FF.orbit.coast*(1-q);
  const bearing=yaw-.94*Math.sin(q*Math.PI);
  const scale=1-.83*q;
  group.scale.setScalar(scale);
  group.rotation.set(.23*q,s.angle*1.35,-.76*q);
  group.position.set(FF.vortexCenterX-radius*Math.sin(bearing),
    -.4-24*q*q,FF.vortexCenterZ-radius*Math.cos(bearing));
}

function updateFFWhirlpool(dt,play){
  const time=FF.subT,s=ffWhirlpool(time,reduceMotion),orbit=FF.orbit;
  const u=FF.oceanMat.uniforms,amount=s.strength;
  const hint=$('turnHint');
  const waveAmp=.48+.31*amount-.19*s.settle;
  FF.maelstromAmt=amount;
  u.uTime.value=t;
  u.uVortex.value=amount;
  u.uVortexCenter.value.set(FF.vortexCenterX,FF.vortexCenterZ);
  u.uVortexRad.value=42;
  u.uVortexTwist.value=6.6;
  u.uFunnelDepth.value=s.depth;
  u.uFlow.value=time*(reduceMotion?.25:1);
  u.uCoast.value.z=1-dreamSmooth(0,1,time);
  u.uWaveAmp.value=waveAmp;
  u.uEldritch.value=.65*amount*dreamSmooth(5.4,9,time);
  scene.background.setHex(0x92b6ce).lerp(new THREE.Color(0x162b3d),amount*.86);
  scene.fog.color.copy(scene.background);
  scene.fog.density=.0026+.012*amount;
  hemi.intensity=1.25-.64*amount;
  u.uFogColor.value.copy(scene.background);u.uFogDensity.value=scene.fog.density;

  if(!orbit.calm){
    const steer=(keysDown.arrowright||keysDown.d?1:0)-(keysDown.arrowleft||keysDown.a?1:0);
    const effort=ffSwimForwardHeld()||steer;
    if(play)orbit.resistance+=((effort?1:0)-orbit.resistance)*Math.min(1,dt*3);
    const yaw=orbit.base+s.angle,rad=s.radius+orbit.resistance*amount*1.15;
    FF.uwX=FF.vortexCenterX+rad*Math.sin(yaw);
    FF.uwZ=FF.vortexCenterZ+rad*Math.cos(yaw);
    pullFallIsland(s,yaw);
    const rn=rad/u.uVortexRad.value;
    const funnel=-s.depth*Math.exp(-rn*rn*5.2);
    const lip=s.depth*.22*Math.exp(-((rn-.58)**2)*12.96);
    const swirl=Math.sin(rad*.35-t*4.2)*Math.exp(-rn*rn*2.4)*.85;
    // Match the vertex shader along the orbit. Keep enough clearance to
    // see over the rim, and descend with the water as the eye closes.
    const y=waveAmp*ffWave(FF.uwX,FF.uwZ,t)+amount*(funnel+lip+swirl*.35);
    FF.uwY=y+.31+amount*(reduceMotion?1.25:1.86);
    cam.position.set(FF.uwX,FF.uwY,FF.uwZ);
    const startDelta=Math.atan2(Math.sin(orbit.initial-orbit.base),Math.cos(orbit.initial-orbit.base));
    const lookYaw=yaw+startDelta*(1-dreamSmooth(0,1.5,time))-.24*Math.sin(Math.PI*s.swallow);
    const pitch=-.068+amount*(.34*(1-s.swallow)-.62*dreamSmooth(4.2,8.8,time));
    cam.rotation.set(pitch,lookYaw,reduceMotion?0:amount*(.08+.045*Math.sin(time*2)),'YXZ');
    if(s.calm){
      orbit.calm=true;
      FF.surfSwimYaw=yaw;
      FF.swimKickT=0;
    }
  }
  if(s.calm){
    if(play)stepFFSurfaceSwim(dt);
    surfaceStrokeCamera(dt,waveAmp);
  }
  FF.oceanGroup.position.set(FF.uwX,0,FF.uwZ);
  FF.surfSpray.visible=amount>.01;
  if(FF.surfSpray.visible){
    FF.surfSpray.position.set(FF.vortexCenterX-FF.uwX,.3,FF.vortexCenterZ-FF.uwZ);
    fallSpindrift(u.uFlow.value,amount,42,s.depth);
    FF.surfSpray.material.opacity=amount*.79;
  }
  setFFWind(.034+.23*amount,390-180*amount);
  if(!s.calm){
    hb-=dt;
    if(hb<=0){thump(.16+.53*amount);hb=.98-.57*amount;}
  }
  hint.textContent=tUI('hintVortexPull');
  hint.classList.toggle('on',time<3.6);
  $('hudLabel').textContent=tUI('hudSurface');
  $('dist').textContent=s.calm?'':Math.round(s.radius)+' m';
  $('pbar').style.width=s.calm?'100%':(s.radius/26*100).toFixed(1)+'%';
  $('vig').style.opacity=(.12+.43*amount).toFixed(2);
  if(time>=FF_STRIKE_AT)beginFFAmbush();
}

function beginFFAmbush(){
  // No depth jump or warning during the lull. The mouth has to close
  // before the full downward acceleration starts.
  setFallHorizon(false);
  hideSurfaceSwimArms();clearStrokeWater();
  FF.subPhase='bite';FF.subT=0;
  FF.strikeY=FF.uwY;
  FF.deepWater.root.visible=false;
  clearFFMemories();
  FF.uwBubbles.material.size=.28;
  FF.uwBigBubbles.material.size=.85;
  FF.uwBigBubbles.material.opacity=.92;
  // The attack can happen hundreds of metres from the original bubble plume.
  for(const positions of [FF.uwBubblePos,FF.uwBigBubblePos]){
    for(let i=0;i<positions.length;i+=3){
      positions[i]=FF.uwX+Math.sin(i*3.29)*(2+i%6);
      positions[i+1]=-1-(i*.618)%14;
      positions[i+2]=FF.uwZ+Math.cos(i*3.29)*(2+i%6);
    }
  }
  FF.oceanGroup.visible=false;FF.uwGroup.visible=true;
  FF.uwLegsGroup.visible=FF.uwBiteGroup.visible=true;
  FF.uwLegsGroup.position.set(FF.uwX,FF.uwY,FF.uwZ-.65);
  FF.uwBiteGroup.position.copy(FF.uwLegsGroup.position);
  animateFallMaw(FF.uwBiteHead,0,0);
  if($('uwTint'))$('uwTint').style.opacity='1';
  if(screenShakeEnabled&&!reduceMotion)shake=.58;
  playFFSplash();
}
