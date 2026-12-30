// Dread is a fraction. Integrate only the portion of each change inside
// a resistant band at its reduced rate, including large single hits.
function flightDreadChange(value,delta){
  if(delta>0){
    const normal=Math.min(delta,Math.max(0,.8-value));
    return Math.min(1,value+normal+(delta-normal)*.19);
  }
  let amount=-delta;
  if(value>.8){
    const spend=Math.min(amount,(value-.8)/.22);
    value-=spend*.22;
    amount-=spend;
  }
  const normal=Math.min(amount,Math.max(0,value-.35));
  return Math.max(0,value-normal-(amount-normal)*.08);
}

function flightImpact(value,kind,mult=1){
  const gain=(kind==='imp'?.095:kind==='mist'?.065:.195)*mult;
  const minimum=kind==='imp'?.46:kind==='mist'?.45:.485;
  return Math.max(minimum,flightDreadChange(value,gain));
}
function flightGateChoice(value){return value>.5?'hell':'heaven';}
function flightStorm(value){
  // Retain daylight at the starting 45%, reach full storm at 80%.
  return dreamSmooth(.29,.8,value);
}

function flightGateAhead(){
  let seg=curSeg;
  for(let i=0;seg&&i<9;i++,seg=seg.next)if(seg.flightGate)return seg;
  return null;
}
function syncJudgmentGate(seg,value,remaining){
  const gate=seg.flightGate;
  const hell=flightGateChoice(value)==='hell';
  gate.heaven.visible=!hell;
  gate.hell.visible=hell;
  const open=1-dreamSmooth(5,36,remaining);
  const pair=hell?gate.hell:gate.heaven;
  for(const leaf of pair.userData.doors)leaf.rotation.y=-leaf.userData.side*open*1.39;
}

// An open-ended shell follows the physical route, including grades and bends.
// Arc length, not the score with pickup bonuses, drives walls and camera.
const FLIGHT_WARD={width:5.2, margin:1.12, ceiling:9.7};
function flightTunnelLimit(s,len){
  const edge=Math.min(s,len-s);
  const blend=dreamSmooth(-9,-1,edge);
  return 5.4+(FLIGHT_WARD.width-FLIGHT_WARD.margin-5.4)*blend;
}
function flightTunnelAt(seg,s,offset=0){
  if(!seg)return null;
  const distance=seg.trackStart+s+offset;
  for(const piece of FLIGHT_FX.setpieces){
    if(!piece.path)continue;
    const u=distance-piece.start;
    if(u>=-10&&u<=piece.length+10)return {piece,u};
  }
  return null;
}
function constrainFlightWalls(){
  const hit=flightTunnelAt(curSeg,segS);
  if(!hit)return;
  const limit=flightTunnelLimit(hit.u,hit.piece.length);
  if(Math.abs(px)>limit){
    px=Math.sign(px)*limit;
    if(px*flyVx>0)flyVx=0;
  }
}
function keepFlightCameraInside(pos){
  const hit=flightTunnelAt(curSeg,segS,-6.8);
  if(!hit)return;
  const {piece,u}=hit;
  const {path,length}=piece;
  const i=Math.max(0,Math.min(length-1,Math.floor(u)));
  const a=path[i],b=path[i+1];
  const weight=dreamSmooth(-6,0,Math.min(u,length-u));
  const center=a.pos.clone().lerp(b.pos,u-i);
  center.addScaledVector(rightVec(lerp(a.yaw,b.yaw,u-i)),px*.72);
  center.y+=Math.min(FLIGHT_WARD.ceiling-.7,py+1.35);
  pos.lerp(center,weight);
}
function flightTunnelPath(seg,s,lead,len){
  const path=[];
  let at=s+lead;
  for(let i=0;i<=len;i++,at++){
    while(seg&&at>=seg.len){at-=seg.len;seg=seg.next;}
    if(!seg||seg.type==='haven')break;
    path.push({...seg.sample(at),s:i});
  }
  return path;
}

function buildFlightTunnel(lead,length,ambush){
  const path=flightTunnelPath(curSeg,segS,lead,length);
  if(path.length<10)return;
  const group=new THREE.Group(),b=new EnvironmentBatch();
  const {width,ceiling}=FLIGHT_WARD;
  const wall=flightSurface('ward'),floor=flightSurface('floor');
  for(const side of [-1,1]){
    const geo=wallGeo(path,()=>side*width,-.25,ceiling);
    group.add(new THREE.Mesh(geo,wall));
  }
  for(const y of [-.25,ceiling]){
    const geo=ribbonGeo(path,width*2,y);
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3,uv.getY(i)*2.5);
    group.add(new THREE.Mesh(geo,floor));
  }
  for(let k=0;k<path.length;k+=4){
    const frame=urbanFrameAt(path[k]),add=(...args)=>b.shape(frame,...args);
    for(const side of [-1,1]){
      const x=side*(width-.10);
      add('rustedMetal',x,4.65,0,.19,9.8,.27,0x4b4742);
      if(k+3>=path.length)continue;
      const f=urbanFrameAt(path[k+2]);
      b.shape(f,'lightPanel',x,4.35,0,.12,3.4,2.48,ambush?0x88b6a9:0xaf5340);
      for(const z of [-.9,-.45,0,.45,.9])
        b.shape(f,'rustedMetal',side*(width-.22),4.35,z,.11,3.66,.085,0x302c2b);
      for(const y of [2.6,4.95,6.12])
        b.shape(f,'rustedMetal',side*(width-.22),y,0,.14,.13,2.66,0x423933);
    }
    add('rustedMetal',0,ceiling-.13,0,2*width,.26,.52,0x453b36);
    add('lightPanel',0,ceiling-.31,0,3.2,.12,.38,ambush?0xd3f2e1:0xffad75);
  }
  b.finish(group,'flight-ward-bars');
  FLIGHT_FX.group.add(ownTrackRoot(group));
  FLIGHT_FX.setpieces.push({kind:'ward',mesh:group,path,length:path.length-1,
    start:curSeg.trackStart+segS+lead,ambush,impsReleased:false});
  playFlightObsSfx('bell');
}

// Shared albedo/relief maps. Bake mineral bands, worn edges and oxidation
// into repeatable 256px tiles. No per-frame canvas work or texture downloads.
const flightSurfaces=new Map();
function flightSurface(kind){
  if(flightSurfaces.has(kind))return flightSurfaces.get(kind);
  const n=256,cv=document.createElement('canvas');cv.width=cv.height=n;
  const ctx=cv.getContext('2d'),img=ctx.createImageData(n,n);
  const rng=environmentRandom(environmentSeed('cloud-walk',kind));
  const field=Float32Array.from({length:n*n},rng);
  function noise(x,y,step){
    const u=x%step/step,v=y%step/step;
    const a=x-x%step,b=y-y%step,c=(a+step)%n,d=(b+step)%n;
    const l=u*u*(3-2*u),m=v*v*(3-2*v);
    return lerp(lerp(field[b*n+a],field[b*n+c],l),lerp(field[d*n+a],field[d*n+c],l),m);
  }
  const metal=kind==='brass'||kind==='iron',infernal=kind==='basalt'||kind==='iron';
  const tile=kind==='ward'||kind==='floor';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const coarse=noise(x,y,64),grain=noise(x,y,8),fine=field[y*n+x]-.5;
    const strata=coarse*.46+noise(x,y,32)*.28+grain*.18+noise(x,y,2)*.08;
    const wave=Math.sin((2*x+y)*Math.PI/128+strata*12);
    const vein=Math.pow(1-Math.abs(wave),6);
    let r,g,b;
    if(tile){
      const joint=Math.min(x%64,y%32),age=42*(coarse-.5)+fine*19;
      const v=joint<2?65:joint===2?242:183+age+grain*39-49*vein;
      r=v*.88;g=v;b=v*.94;
      if(kind==='ward'&&y>163){r*=.38;g*=.6;b*=.62;}
    }else if(metal){
      const pit=Math.max(0,(.51-strata)*4);
      const edge=Math.min(x%64,63-x%64,y%128,127-y%128);
      const v=159+grain*63+fine*42+Math.sin(y*2.7)*6+(edge===0?-74:edge===1?39:0);
      r=v-pit*122;g=v*.91-pit*51;b=v*.7+pit*15;
      if(infernal){r=v*.65+pit*78;g=v*.54-pit*49;b=v*.53-pit*64;}
    }else{
      const v=147+strata*117+fine*19-93*vein;
      r=v;g=v-13*vein;b=v-34*vein;
      if(infernal){
        r=62+strata*95+vein*134;g=44+grain*69+vein*35;b=50+grain*66;
      }
    }
    const idx=(y*n+x)*4;
    img.data[idx]=r;img.data[idx+1]=g;img.data[idx+2]=b;img.data[idx+3]=255;
  }
  ctx.putImageData(img,0,0);
  const tex=new THREE.CanvasTexture(cv);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=2;
  const mat=new THREE.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:metal?.046:.088,
    metalness:metal?.32:.04,roughness:metal?.45:tile?.58:.79,
    vertexColors:!tile,side:tile?THREE.DoubleSide:THREE.FrontSide});
  if(infernal){mat.emissive.setHex(0x6a1909);mat.emissiveMap=tex;}
  flightSurfaces.set(kind,mat);protectTrackResources(mat);
  return mat;
}

function finishFlightStone(batch,g,name){
  const root=batch.finish(g,name);
  const finishes={marble:'ivory',stoneRough:'basalt',metal:'brass',rustedMetal:'iron'};
  for(const mesh of root.children){
    const finish=finishes[mesh.name.slice('urban-surface-'.length)];
    if(finish)mesh.material=flightSurface(finish);
  }
  return root;
}

// Both outcomes are owned by the haven segment. Only the selected one draws.
function buildJudgmentGate(arch,seg){
  const frame={origin:new THREE.Vector3(),yaw:0};
  const gate=seg.flightGate={};
  for(const hell of [false,true]){
    const variant=new THREE.Group(),batch=new EnvironmentBatch();
    const rock=hell?'stoneRough':'marble',metal=hell?'rustedMetal':'metal';
    const stone=hell?0xb2a0ae:0xfff8e2,trim=hell?0xc48260:0xffcc75;
    const fire=hell?0xff4d12:0xffedaa;
    const add=(...args)=>batch.shape(frame,...args);
    variant.name=hell?'hell':'heaven';gate[variant.name]=variant;
    arch.add(variant);
    for(const s of [-1,1]){
      const x=s*7.86;
      for(let i=0;i<9;i++){
        const w=2.42-i*.062;
        add(rock,x,i*1.59-.25,0,w,1.55,2.84,stone,{cylinder:!hell});
      }
      for(const y of [.48,1.05,8.86,9.44,13.3])
        add(metal,x,y,0,2.84,.29,3.04,trim);
      for(const dx of [-.6,.6])add('lightPanel',x+dx,4.96,1.46,.084,7.61,.12,fire);
      add(metal,x,15.71,0,2.9,5.1,2.98,trim,{cone:true,rz:hell?-s*.47:0});
      for(let i=0;i<6;i++){
        const a=(i+.5)*Math.PI/12;
        add(rock,s*7.2*Math.cos(a),8.95+7.2*Math.sin(a),0,1.92,1.07,1.97,stone,{rz:Math.PI/2+s*a});
        add('lightPanel',s*6.69*Math.cos(a),8.95+6.69*Math.sin(a),1.01,1.69,.135,.14,fire,{rz:Math.PI/2+s*a});
        if(hell)add(metal,s*7.68*Math.cos(a),8.95+7.68*Math.sin(a),0,1,3.5,1.33,trim,{cone:true,rz:-s*(Math.PI/2-a)});
      }
      // Outstretched primary feathers or spines silhouette the gate from afar.
      for(let i=0;i<8;i++){
        const len=9-i*.68;
        add(hell?rock:metal,s*(8.5+len*.36),10.6-i*.89,-.55,hell?.88:1.12,len,.86,
          hell?stone:trim,{cone:true,rz:-s*(.68+i*.116)});
      }
    }
    if(!hell){
      flightRose((k,...args)=>add(k==='lit'?'lightPanel':metal,...args),0,11.83,1.15,2.87,trim,fire);
    }else{
      for(const s of [-1,1]){
        add(rock,2.36*s,12.35,1.08,1.23,6.16,1.5,stone,{cone:true,rz:-s*.6});
        add('lightPanel',s*1.14,11.18,1.97,2.15,.43,.24,fire,{rz:s*.32});
      }
      add(rock,0,10.39,1,2.76,3.48,1.16,stone,{cone:true,rz:Math.PI});
    }
    // Steps beyond the threshold lead up into the light or down into the pit.
    for(let i=0;i<15;i++){
      const y=-.38+(hell?-.19:.29)*i;
      const w=11.6-i*.68,z=-.65-i*.88;
      add(rock,0,y,z,w,.48,.91,stone);
      add('lightPanel',0,y+.18,z+.46,w,.055,.05,fire);
    }
    finishFlightStone(batch,variant,'judgment-frame');
    const doors=variant.userData.doors=[];
    for(const s of [-1,1]){
      const b=new EnvironmentBatch(),bar=(...args)=>b.shape(frame,...args);
      for(let j=0;j<10;j++){
        const x=-s*(.35+j*.69);
        bar(metal,x,4.22,0,.115,8.94,.2,trim);
        bar(metal,x,8.87,0,.34,.68,.35,trim,{cone:true});
        bar('lightPanel',x,4.17,.14,.06,6.81,.06,fire);
      }
      for(const y of [.3,1.1,4.38,7.7,8.6])bar(metal,-s*3.45,y,0,6.9,.24,.38,trim);
      const leaf=finishFlightStone(b,variant,'judgment-door');
      leaf.position.x=s*6.9;leaf.userData.side=s;doors.push(leaf);
    }
    variant.add(flightPassage(hell));
  }
  syncJudgmentGate(seg,dread,Infinity);
}

// A recessed, feathered opening gives the steps and doors real parallax.
// A single textured mesh per destination, with no postprocessing pass.
function flightPassage(hell){
  const cv=document.createElement('canvas');cv.width=cv.height=512;
  const ctx=cv.getContext('2d'),rng=environmentRandom(hell?741:276);
  const grad=ctx.createRadialGradient(0,0,0,0,0,256);
  const colors=hell?['#080312','#1d0310','#8d1011','#ff4811','#771718']:
    ['#ffffff','#fffef1','#ffea9b','#ffc074','#a9ddff'];
  colors.forEach((c,i)=>grad.addColorStop(i/4,c));
  ctx.translate(256,256);ctx.fillStyle=grad;ctx.fillRect(-256,-256,512,512);
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<560;i++){
    ctx.rotate(rng()*Math.PI*2);
    const r=55+rng()*170,span=18+rng()*122;
    ctx.strokeStyle=hell?'#ff5012':'#fffada';
    ctx.globalAlpha=.04+rng()*.29;
    ctx.lineWidth=.6+Math.pow(rng(),5)*11;
    ctx.beginPath();ctx.moveTo(r,0);
    if(hell)ctx.quadraticCurveTo(r+span*.7,span*.12,r+span*.76,span*.77);
    else ctx.lineTo(r+span,0);
    ctx.stroke();
    ctx.fillStyle=hell?'#ffac35':'#ffffff';ctx.globalAlpha=.85;
    ctx.fillRect(r,0,1+rng()*4,1+rng()*2);
  }
  ctx.globalCompositeOperation='destination-in';ctx.globalAlpha=1;
  const fade=ctx.createRadialGradient(0,0,155,0,0,255);
  fade.addColorStop(0,'#fff');fade.addColorStop(1,'transparent');
  ctx.fillStyle=fade;ctx.fillRect(-256,-256,512,512);
  const geo=new THREE.RingGeometry(0,8.6,48,10),a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
    const r=Math.hypot(a.getX(i),a.getY(i))/8.6;
    a.setZ(i,-2-14*(1-r*r));
  }
  const passage=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,fog:false
  }));
  passage.position.y=hell?3.1:5.2;
  return passage;
}
