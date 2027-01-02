// Sprint 11: deterministic natural environments. Geometry is decorative;
// the actual path, obstacle positions, collision rules and authored endings stay intact.
const WILDERNESS_CHAPTERS = Object.freeze(['woods','ch3_police_escape','act3_1_calling','act3_2_swamp_escape','act4_finale']);
function supportsWildernessEnvironment(cfg){
  return WILDERNESS_CHAPTERS.includes(cfg?.id)&&!cfg.editorLevel&&!cfg.customMapUrl&&!cfg.graphMap&&!cfg.freeRoam;
}
function wildSmooth(a,b,d){const x=Math.max(0,Math.min(1,(d-a)/(b-a)));return x*x*(3-2*x);}
function wildernessMix(cfg,d){
  let woods=0,swamp=0,rural=0;
  if(cfg.biome==='act3_calling'){
    swamp=wildSmooth(1840,2160,d);woods=1-swamp;
  }else if(cfg.biome==='act3_swamp_rural'){
    rural=wildSmooth(1640,1960,d);swamp=1-rural;
  }else if(cfg.biome==='act4_finale'){
    rural=wildSmooth(3840,4160,d);woods=1-rural;
  }else if(cfg.biome==='swamp')swamp=1;
  else if(cfg.biome==='rural')rural=1;
  else woods=1;
  return {woods,swamp,rural};
}
function wildernessSector(cfg,d,goal=cfg.goal||3000){
  if(cfg.biome==='city_to_woods')return d>=goal-220?'clearing-approach':d>2600?'rainwood':'woodland-edge';
  if(cfg.biome==='act3_calling')return d<1650?'rainwood':d<2160?'drowned-forest':d<goal-240?'blackwater':'ancient-mire';
  if(cfg.biome==='act3_swamp_rural')return d<750?'blackwater':d<1450?'ruined-crossing':d<2110?'drainage':d<goal-300?'farmsteads':'madhouse-approach';
  if(cfg.biome==='act4_finale')return d<1200?'old-growth':d<2450?'broken-forest':d<3750?'nightmare-grove':d<4300?'forest-edge':d<goal-300?'farmsteads':'madhouse-approach';
  return d<goal*.35?'old-growth':d<goal*.7?'broken-forest':'nightmare-grove';
}
function wildernessRoadWidth(m){return 5.2*m.woods+5.0*m.swamp+5.4*m.rural;}
function wildernessPlan(seg,cfg){
  const d=seg.trackStart||0,sector=wildernessSector(cfg,d+seg.len*.5),mix=wildernessMix(cfg,d+seg.len*.5);
  const from=seg.isBranchStart?Math.min(14,seg.len):0;
  const end=seg.len,span=end-from,slots=[];
  if(seg.special==='clearing'||['turn','fork','yfork','sideexit','plaza'].includes(seg.type)||span<4)return {sector,mix,slots,from};
  const dense=seg.denseWoods||sector==='nightmare-grove'||sector==='ancient-mire';
  for(const side of [-1,1]){
    // A loose near woodland, a discontinuous middle canopy and a deeper silhouette.
    for(let band=0;band<3;band++){
      const step=[6.1,7.4,8.9][band]*(dense?.85:1);
      const count=Math.max(1,Math.round(span/step));
      const r=environmentRandom(environmentSeed('wild-slot',cfg.id,Math.round(d),Math.round(seg.startPos?.x||0),Math.round(seg.startPos?.z||0),side,band));
      for(let i=0;i<count;i++){
        const s=Math.max(from+1.2,Math.min(end-1.2,from+(i+.5+(r()-.5)*.70)*span/count));
        const m=wildernessMix(cfg,d+s),density=m.woods*(dense?.96:.84)+m.swamp*(band===0?.74:.54)+m.rural*(band===0?.25:.15);
        if(r()>density)continue;
        const pick=r(),habitat=pick<m.swamp?'swamp':pick<m.swamp+m.rural?'rural':'woods';
        const lat=[7.5,12.6,19.0][band]+r()*[2.5,3.7,5.8][band];
        slots.push({side,s,lat,band,habitat,seed:Math.floor(r()*4294967296)});
      }
    }
  }
  return {sector,mix,slots,from};
}
function wildColor(m,a,b,c){
  // All channels are weighted by physical path distance, continuously across biomes.
  const x=new THREE.Color(a),y=new THREE.Color(b),z=new THREE.Color(c);
  return x.multiplyScalar(m.woods).add(y.multiplyScalar(m.swamp)).add(z.multiplyScalar(m.rural));
}
function wildGroundTint(m){return wildColor(m,0x4e5741,0x3b4940,0x62634a);}
function wildRoadTint(m){return wildColor(m,0x70644e,0x6a6655,0x80735a);}
function wildVergeTint(m){return wildColor(m,0x51563f,0x52634e,0x6d704a);}
function wildIsJunction(seg){return ['turn','fork','yfork','sideexit','plaza'].includes(seg.type);}
// No wide props may overlap a nearby already-generated running line. Reserve
// all junction mouths and the first 14 m of branches before placing any feature.
function wildSiteClear(seg,s,side,lat,radius=1){
  if(lat-radius<3.5||s<0||s>seg.len||wildIsJunction(seg)||seg.isBranchStart&&s<14)return false;
  if(typeof segs==='undefined')return true;
  const sm=seg.sample(s),p=sm.pos.clone().addScaledVector(sm.right,side*lat);
  for(const other of segs){
    if(other===seg||other.deadStub||!other.samples||Math.abs((other.startPos?.y||0)-p.y)>6)continue;
    // Ignore distant path chunks cheaply.
    if(Math.hypot(other.startPos.x-p.x,other.startPos.z-p.z)>other.len+radius+6)continue;
    for(let i=1;i<other.samples.length;i++){
      const a=other.samples[i-1].pos,b=other.samples[i].pos,dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;
      const u=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l)):0;
      if(Math.hypot(p.x-a.x-u*dx,p.z-a.z-u*dz)<3.45+radius)return false;
    }
  }
  return true;
}
// Multi-row ground geometry: a shallow, damp bank descends to water or field.
// Every lateral vertex lies below the running plane. UVs are world-space.
function wildTerrain(seg,g,sp,cfg,side){
  const offsets=[4.45,5.20,7.4,11.0,17,25,38],pos=[],uv=[],col=[],idx=[];
  const mid=wildernessMix(cfg,(seg.trackStart||0)+seg.len*.5);
  const key=mid.rural>.58?'field':mid.swamp>.58?'wetMud':'soil',size=URBAN_SURFACES[key].size;
  for(let i=0;i<sp.length;i++){
    const sm=sp[i],m=wildernessMix(cfg,(seg.trackStart||0)+sm.s),right=rightVec(sm.yaw);
    for(let j=0;j<offsets.length;j++){
      const lat=offsets[j],p=sm.pos.clone().addScaledVector(right,side*lat);
      const dip=wildSmooth(4.45,8.8,lat),wave=.075+.07*Math.sin(p.x*.23+p.z*.16)+.04*Math.sin(p.z*.65);
      const y=-.045-dip*(.09+wave+.64*m.swamp);
      pos.push(p.x,p.y+y,p.z);
      uv.push(p.x/size,p.z/size);
      const shade=.74+.22*(.5+.5*Math.sin(p.x*.23+p.z*.19))+.04*Math.cos(p.z*.51);
      const tint=wildGroundTint(m).multiplyScalar(shade*(j===0?1.12:1));
      col.push(tint.r,tint.g,tint.b);
    }
    if(i<sp.length-1)for(let j=0;j<offsets.length-1;j++){
      const a=i*offsets.length+j,b=a+offsets.length;
      if(side>0)idx.push(a,a+1,b,a+1,b+1,b);else idx.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,getUrbanPalette()[key]);mesh.name='wilderness-terrain';g.add(mesh);
}
function wildGround(seg,g,sp,trunkSp,cfg){
  const mix=u=>wildernessMix(cfg,(seg.trackStart||0)+u*seg.len),mid=mix(.5);
  const b=woodlandBoundary(cfg),blendFringe=u=>b===null?1:wildSmooth(b+240,b+440,(seg.trackStart||0)+u*seg.len);
  const roadTint=u=>new THREE.Color(0x635b4c).lerp(wildRoadTint(mix(u)),blendFringe(u));
  const vergeTint=u=>new THREE.Color(0x5a5b43).lerp(wildVergeTint(mix(u)),blendFringe(u));
  const roadKey=mid.swamp>.62?'wetMud':'trailDirt';
  const boardwalk=mid.swamp>.78&&seg.type==='straight'&&!seg.isBranchStart&&wildernessSector(cfg,seg.trackStart,GOAL)==='ruined-crossing'&&environmentRandom(environmentSeed('plank',seg.trackStart))()<.32;
  g.add(urbanStrip(seg,trunkSp,0,u=>wildernessRoadWidth(mix(u)),.026,boardwalk?'plank':roadKey,roadTint,'wilderness-path'));
  g.add(urbanStrip(seg,trunkSp,0,9.1,.008,'soil',vergeTint,'wilderness-verge'));
  // Low continuous base fills the unused forward stub of Y junctions.
  g.add(urbanStrip(seg,sp,0,86,-.92,'soil',u=>wildGroundTint(mix(u)),'wilderness-ground-base'));
  for(const side of [-1,1]){
    wildTerrain(seg,g,sp,cfg,side);
    // Small shoulders blend the trail into the undergrowth, leaving all lanes unobstructed.
    g.add(urbanStrip(seg,trunkSp,u=>side*(wildernessRoadWidth(mix(u))*.5+.10),.29,.030,'soil',u=>wildVergeTint(mix(u)).multiplyScalar(.92),'wilderness-shoulder'));
    if(mix(0).swamp>0||mid.swamp>0||mix(1).swamp>0){
      const width=u=>Math.max(.025,24*mix(u).swamp);
      const lat=u=>side*(5.6+10*(1-mix(u).swamp)+width(u)*.5);
      g.add(urbanStrip(seg,sp,lat,width,-.27,'water',u=>new THREE.Color(0x344e4c).lerp(new THREE.Color(0x52665a),.16+.12*Math.sin((seg.trackStart+u*seg.len)*.21)),'wilderness-water'));
    }
    // A few wet ruts visible on the path (surface only, not obstacle colliders).
    if(mid.swamp>.55&&!boardwalk){
      g.add(urbanStrip(seg,trunkSp,side*1.45,.40,.029,'wetMud',0x555c4c,'wilderness-rut'));
    }
  }
  return boardwalk;
}
function wildLimb(add,key,a,b,radius,tint){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],h=Math.hypot(dx,dy,dz);
  if(h<.01)return;
  add(key,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,radius*2,h,radius*2,tint,
    {cylinder:true,rx:Math.atan2(dz,dy),rz:-Math.asin(dx/h)});
}
// Original, broad silhouettes: tapered trunks, roots, irregular fractured
// foliage rather than repeating spheres. Different species share two batches.
function wildTree(batch,frame,r,habitat,sector,far=false){
  const add=(...args)=>batch.shape(frame,...args),swamp=habitat==='swamp',h=(swamp?6.3:7.8)+r()*(far?5.3:4.3);
  const bark=[0x5b5144,0x635648,0x443f38,0x76655a][Math.floor(r()*4)],rad=(swamp?.29:.35)+r()*.23;
  const lean=(r()-.5)*(sector==='nightmare-grove'?1.5:.8),lx=lean*.55,lz=(r()-.5)*.60;
  wildLimb(add,'forestBark',[0,-.25,0],[lx*.42,h*.42,lz*.42],rad,bark);
  wildLimb(add,'forestBark',[lx*.42,h*.38,lz*.42],[lx,h*.79,lz],rad*.62,bark);
  wildLimb(add,'forestBark',[lx,h*.73,lz],[lx*1.25,h*.98,lz*1.25],rad*.33,bark);
  if(!far)for(let i=0;i<4;i++){
    const a=i*1.57+r()*.6,reach=.70+r()*.65;
    wildLimb(add,'forestBark',[0,.38,0],[Math.cos(a)*reach,-.13,Math.sin(a)*reach],rad*.39,bark);
  }
  const variant=r(),bare=swamp?variant<.26:variant<(sector==='nightmare-grove'?.35:.14),pine=!swamp&&!bare&&variant<.48;
  if(pine){
    for(let i=0;i<5;i++){
      const w=(3.15-i*.49)*(1+r()*.15),y=h*(.43+i*.119);
      add('forestLeaf',lx*y/h,y,lz*y/h,w,h*(.34-i*.033),w*(.80+r()*.24),[0x354c38,0x405b42,0x435b42,0x53694c,0x586a4d][i],{cone:true,ry:r()*6.28,rz:lean*.13});
    }
  }else{
    const count=bare?5:far?4:5;
    for(let i=0;i<count;i++){
      const a=i*2.40+r()*.56,reach=(swamp?.95:1.3)+r()*.75;
      const y=h*(.52+i*.075),x=lx*.8+Math.cos(a)*reach,z=lz*.8+Math.sin(a)*reach;
      wildLimb(add,'forestBark',[lx*.6,y-h*.15,lz*.6],[x,y,z],rad*.46,bark);
      const x2=x+Math.cos(a+.5)*.67,z2=z+Math.sin(a+.5)*.67;
      wildLimb(add,'forestBark',[x*.79,y-.22,z*.8],[x2,y+.95,z2],rad*.21,bark);
      if(!bare){
        const shades=swamp?[0x3e5044,0x536149,0x495b42]:[0x3b503b,0x506343,0x5c6d4e,0x405a3b];
        const shade=shades[i%shades.length];
        add('forestLeaf',x,y+.43,z,.88+r()*.50,.74+r()*.37,1.0+r()*.48,shade,{crown:true,ry:a,rz:(r()-.5)*.35});
        if(!far)add('forestLeaf',x*.66,y+.95,z*.65,.84+r()*.35,.70+r()*.26,.92+r()*.36,shades[(i+1)%shades.length],{crown:true,ry:a+.42});
        if(swamp&&i%2===0){
          for(let j=0;j<2;j++)add('reed',x+(r()-.5)*.50,y-.60-r()*.30,z+(r()-.5)*.35,.075,.9+r()*1.4,.11,0x587158,{rz:(r()-.5)*.31});
        }
      }
    }
    if(!bare)add('forestLeaf',lx,h*.94,lz,1.20+r()*.32,.92,1.20+r()*.25,0x576b4f,{crown:true});
  }
  if(swamp&&!far)for(let j=0;j<3;j++){
    const a=r()*6.28,reach=.85+r()*.45,hk=.55+r()*.54;
    add('forestBark',Math.cos(a)*reach,hk*.25-.24,Math.sin(a)*reach,.24,hk,.34,bark,{cone:true,rz:(r()-.5)*.30});
  }
}
function wildReeds(batch,frame,r,swamp){
  const add=(...args)=>batch.shape(frame,...args);
  for(let i=0;i<(swamp?11:7);i++){
    const x=(r()-.5)*1.55,z=(r()-.5)*.86,h=(swamp?.58:.27)+r()*(swamp?.90:.51);
    const color=[0x687552,0x556d48,0x829169,0x616744][i%4];
    add('reed',x,h*.48-(swamp?.18:0),z,.085,h,.035,color,{rz:(r()-.5)*.8,ry:r()*6.28});
    if(swamp&&i%4===0)add('forestBark',x,h-.17,z,.09,.17,.10,0x665344,{cylinder:true,rz:(r()-.5)*.2});
  }
}
function wildShrub(batch,frame,r){
  for(let j=0;j<4;j++){
    const size=.43+r()*.40;
    batch.shape(frame,'forestLeaf',(r()-.5)*1.8,.24+size*.20,(r()-.5)*.8,size,.28+r()*.32,size*.65,
      [0x455c40,0x61734d,0x394f39,0x566a44][j],{crown:true,ry:r()*6.28});
  }
}
function wildRock(batch,frame,r,large=false){
  for(let j=0;j<(large?5:3);j++){
    const sx=(large?1.15:.45)+r()*(large?1.0:.60),sy=sx*(.45+r()*.4);
    batch.shape(frame,'stoneRough',(r()-.5)*(large?2.4:1.0),sy*.36,(r()-.5)*.9,sx,sy,sx*(.62+r()*.3),[0x777b70,0x626d65,0x595c58][j%3],{crown:true,ry:r()*6.28,rz:(r()-.5)*.18});
    if(j%2===0)batch.shape(frame,'forestLeaf',0,sy*.87,.2,sx*.54,sy*.12,sx*.42,0x536543,{crown:true});
  }
}
function wildFence(batch,frame,r,stone=false){
  const add=(...args)=>batch.shape(frame,...args);
  if(stone){
    for(let i=0;i<9;i++){
      const x=(i-4)*.53,h=.30+r()*.20;
      add('stoneRough',x,.16,0,.56,h,.46,0x74766a,{rz:(r()-.5)*.13});
      add('stoneRough',x+.10,.43,0,.51,.25,.43,0x696e62,{rz:(r()-.5)*.13});
    }
  }else{
    for(const x of [-2.1,0,2.1])add('forestBark',x,.67,0,.19,1.34,.19,0x776453,{rz:(r()-.5)*.13});
    for(const y of [.50,.98])if(r()>.12)add('plank',0,y,0,4.35,.15,.12,0x776b56,{rz:(r()-.5)*.04});
  }
}
function wildRuralBuilding(batch,frame,r,type){
  const add=(...args)=>batch.shape(frame,...args),barn=type==='barn',hut=type==='hut',h=barn?4.8:hut?2.6:3.4,w=barn?6.2:hut?3.2:4.9,depth=hut?2.7:4.4;
  const brick=type==='gatehouse',wall=brick?'brick':barn||hut?'plank':'plaster',tint=brick?0x77706a:barn?0x77614e:hut?0x605d4b:0x9b9580;
  add('stoneRough',0,.25,-depth*.5,w+.16,.50,depth+.14,0x68695e);
  add(wall,0,h*.5+.30,-depth*.5,w,h,depth,tint);
  add(wall,0,h+.52,-depth*.5,w*.72,.44,depth,tint);
  for(const sign of [-1,1]){
    add('roof',sign*w*.25,h+.56,-depth*.5,w*.60,.20,depth+.55,0x434a45,{rz:-sign*.34});
    add('forestBark',sign*w*.47,h*.5+.35,.08,.16,h+.15,.18,0x625649);
  }
  const doorW=barn?2.30:1.12;
  add('forestBark',0,1.35,.06,doorW+.15,2.74,.17,0x524a42);
  add('plank',0,1.35,.17,doorW,2.50,.09,0x635a49);
  if(barn)add('forestBark',0,1.35,.24,doorW*1.2,.13,.12,0x3e453c,{rz:.72});
  for(const x of [-w*.30,w*.30]){
    add('concrete',x,h*.65,.08,.93,1.05,.15,0x858474);
    add('glass',x,h*.65,.17,.75,.84,.055,0x20312f);
    add('plank',x,h*.65,.25,.87,.16,.10,0x6a6656,{rz:(r()-.5)*.40});
  }
  if(!hut)add('brick',w*.34,h+1.23,-depth*.7,.55,1.60,.57,0x68625a);
  if(type==='gatehouse')add('lightPanel',-.77,2.55,.22,.25,.29,.09,0xe7bf7e);
}
function wildRuinedLandmark(batch,frame,r,sector){
  const add=(...args)=>batch.shape(frame,...args);
  if(sector==='ruined-crossing'){
    wildRuralBuilding(batch,frame,r,'hut');
    // Broken side piles all outside the running path.
    for(let i=0;i<3;i++)add('forestBark',-2+i*.80,.55,-.15,.18,1.48,.20,0x50483e,{cylinder:true,rz:(r()-.5)*.25});
  }else if(sector==='nightmare-grove'||sector==='ancient-mire'){
    for(const x of [-1.2,1.15]){
      add('stoneRough',x,1.37,0,.76,2.74,.78,0x686b5f,{rz:(r()-.5)*.13});
      add('stoneRough',x,2.79,0,.96,.30,.96,0x73776c);
    }
    add('stoneRough',0,2.94,0,2.8,.44,.76,0x646b63,{rz:.13});
    add('forestLeaf',-1.2,1.65,.40,.28,1.18,.27,0x435745,{crown:true});
  }else{
    wildRock(batch,frame,r,true);
    wildLimb(add,'forestBark',[-1.9,.48,.17],[1.8,.85,-.4],.30,0x56473a);
    add('stoneRough',1.82,.84,-.4,.10,.39,.46,0x9a8367,{cylinder:true,rx:Math.PI/2});
  }
}
function wildLandmarkSite(seg,cfg,plan,side,enhanced){
  const span=seg.len-plan.from;
  const r=environmentRandom(environmentSeed('wild-landmark',cfg.id,Math.floor((seg.trackStart||0)/18),side));
  const s=plan.from+span*(.30+r()*.4),lat=plan.mix.rural>.5?11.8+r()*3.4:10.1+r()*2.8;
  const rate=plan.mix.rural>.55?.47:plan.sector==='ruined-crossing'?.36:.25;
  if(r()>=rate+(enhanced?.12:0)||!wildSiteClear(seg,s,side,lat,enhanced?6.45:4.4))return null;
  return {s,lat,r};
}
function buildWildernessEnvironment(seg,g,sp,trunkSp,cfg){
  const plan=wildernessPlan(seg,cfg),batch=new EnvironmentBatch(),d=seg.trackStart||0;
  const boardwalk=wildGround(seg,g,sp,trunkSp,cfg),suppress=wildIsJunction(seg)||seg.special==='clearing';
  const art=useWildArt(cfg)?wildArtStart(seg,g,plan,boardwalk,cfg):null;
  let trees=0,landmarks=0;
  if(!suppress){
    const sites={};
    for(const side of [-1,1])sites[side]=wildLandmarkSite(seg,cfg,plan,side,!!art);
    for(const slot of plan.slots){
      const site=sites[slot.side];
      if(art&&site&&slot.lat<site.lat+5.4){
        const between=slot.lat<site.lat-1.8;
        if(Math.abs(slot.s-site.s)<(between?3.7:5.7))continue;
      }
      if(!wildSiteClear(seg,slot.s,slot.side,slot.lat,slot.band===0?2.9:3.1))continue;
      const r=environmentRandom(slot.seed),frame=urbanFrame(seg,slot.s,slot.side,slot.lat);
      // Swamp trunks emerge from water; roots are visible around the bank.
      if(slot.habitat==='swamp')frame.origin.y-=.27;
      else frame.origin.y-=.12;
      if(art)wildOldTree(art,batch,frame,r,slot,plan.sector);
      else wildTree(batch,frame,r,slot.habitat,plan.sector,slot.band>0);
      trees++;
    }
    const span=seg.len-plan.from;
    if(span>4)for(const side of [-1,1]){
      const n=Math.max(1,Math.round(span/4.6));
      for(let i=0;i<n;i++){
        const r=environmentRandom(environmentSeed('wild-bank',cfg.id,d,i,side));
        const s=plan.from+(i+.5+(r()-.5)*.52)*span/n,m=wildernessMix(cfg,d+s),lat=5.45+r()*.85;
        if(!wildSiteClear(seg,s,side,lat,1.25))continue;
        const frame=urbanFrame(seg,s,side,lat);
        if(art&&m.swamp>.85&&Math.sin((d+s)*.31+side*1.92)>.03)continue;
        if(r()<m.swamp*.90+.12){wildReeds(batch,frame,r,m.swamp>.40);}
        else if(m.rural>.6){
          if(r()<.70){
            const stoneWall=r()<.37;
            wildFence(batch,frame,r,stoneWall);
            if(art)wildAddShadow(art,frame,0,-.06,0,2.4,stoneWall?.68:.52,0,.48);
          }
        }
        else if(r()<.70){
          wildShrub(batch,frame,r);
          if(art)wildAddShadow(art,frame,0,-.06,0,1.25,.95,0,.52);
        }else{
          wildRock(batch,frame,r);
          if(art)wildAddShadow(art,frame,0,-.06,0,1.15,.95,0,.60);
        }
      }
      // One memorable roadside landmark from time to time. No prop in playable lanes.
      if(sites[side]){
        const {s,lat,r}=sites[side],frame=urbanFrame(seg,s,side,lat);
        if(art){
          if(plan.mix.rural>.55)wildEstate(art,batch,frame,r,plan);
          else if(plan.mix.swamp>.62&&r()<.56)wildJetty(art,batch,frame,r);
          else if(r()<.55||plan.sector==='ruined-crossing')wildShrine(art,batch,frame,r);
          else{
            wildRuinedLandmark(batch,frame,r,plan.sector);
            wildAddShadow(art,frame,0,-.08,0,2.4,1.6,0,.64);
          }
        }else if(plan.mix.rural>.55){
          wildRuralBuilding(batch,frame,r,plan.sector==='madhouse-approach'?'gatehouse':r()<.57?'barn':'cottage');
        }else wildRuinedLandmark(batch,frame,r,plan.sector);
        landmarks++;
      }
    }
  }
  if(boardwalk){
    // Timber shoulders run beside the flush wooden surface, not across it.
    for(const side of [-1,1])for(let i=0;i<Math.floor(seg.len/4);i++){
      const s=2+i*4,lat=side*3.82,frame=urbanFrameAt(seg.sample(s));
      if(!wildSiteClear(seg,s,side,Math.abs(lat),.18))continue;
      batch.shape(frame,'forestBark',lat,.12,0,.26,.24,3.91,0x77634d);
    }
  }
  if(art)wildArtFinish(art,batch,cfg,plan);
  const root=batch.finish(g,'wilderness-environment');root.userData.sector=plan.sector;
  if(art){
    art.scenery=root;
    wildArtBindMaterials(art,root);
  }
  root.userData.mix=plan.mix;root.userData.trees=trees;root.userData.landmarks=landmarks;root.userData.boardwalk=boardwalk;return root;
}
// Police clearing: leave the entry open, preserve the existing cars and lights.
function buildWildernessClearing(arch,seg){
  const batch=new EnvironmentBatch();
  for(let i=0;i<24;i++){
    const r=environmentRandom(environmentSeed('clearing',seg.trackStart,i)),a=(i+(r()-.5)*.46)/24*Math.PI*2;
    const rad=16.5+r()*3.8,x=Math.sin(a)*rad,z=-2+Math.cos(a)*rad;
    if(z>7&&Math.abs(x)<6.5)continue;
    const f={origin:new THREE.Vector3(x,0,z),yaw:r()*6.28};wildTree(batch,f,r,'woods','clearing-approach',i%3===0);
    if(i%3===0)wildShrub(batch,{origin:new THREE.Vector3(x*.86,0,z*.86),yaw:r()*6.28},r);
  }
  batch.finish(arch,'wilderness-clearing');
  const geo=new THREE.CircleGeometry(19,36);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,colors=[],uv=geo.attributes.uv,col=new THREE.Color(0x68604e);
  for(let i=0;i<pos.count;i++){colors.push(col.r,col.g,col.b);uv.setXY(i,pos.getX(i)/4,pos.getZ(i)/4);}
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const floor=new THREE.Mesh(geo,getUrbanPalette().trailDirt);floor.position.set(0,.047,-2);arch.add(floor);
}
// Same old iron-gate setpiece, now with recognizable side wings in the distance.
function buildWildernessGateBackdrop(arch,seg){
  const batch=new EnvironmentBatch();
  for(const side of [-1,1]){
    const frame={origin:new THREE.Vector3(side*10.0,0,-7.8),yaw:0},add=(...args)=>batch.shape(frame,...args);
    add('brick',0,4.8,-1.5,10.4,9.6,3.0,0x6c706b);
    add('concrete',0,.68,.08,10.6,1.36,.24,0x81877d);
    add('roof',0,9.62,-1.45,10.8,.34,3.45,0x464b49);
    for(let row=0;row<2;row++)for(let i=0;i<4;i++){
      const x=(i-1.5)*2.20,y=3.1+row*3.1;
      add('concrete',x,y,.08,1.45,1.65,.18,0x8a8f84);
      add('glass',x,y,.20,1.20,1.40,.06,0x293432);
      for(const z of [-.36,0,.36])add('metal',x+z,y,.27,.055,1.43,.08,0x626760);
      add('concrete',x,y-.83,.19,1.55,.12,.32,0x999d91);
    }
    add('concrete',0,9.28,.11,10.65,.28,.32,0x838b80);
  }
  const f={origin:new THREE.Vector3(0,0,-7.8),yaw:0},add=(...args)=>batch.shape(f,...args);
  add('brick',0,5.4,-1.45,9.8,10.8,3.0,0x73756e);
  add('concrete',0,5.1,.12,3.95,10.2,.32,0x777e76);
  add('metal',0,2.45,.32,3.26,4.70,.13,0x303b37);
  for(const x of [-3.42,3.42])for(const y of [3.3,7.0]){
    add('concrete',x,y,.12,1.60,1.90,.23,0x93978b);
    add('glass',x,y,.25,1.35,1.65,.07,0x263533);
    for(const z of [-.40,0,.40])add('metal',x+z,y,.30,.055,1.72,.08,0x626760);
  }
  add('concrete',0,5.21,.35,3.62,.25,.40,0x989c91);
  add('concrete',0,10.65,.04,10.1,.48,.45,0x8a8c82);
  add('roof',0,11.03,-1.40,10.25,.31,3.65,0x444a46);
  batch.finish(arch,'wilderness-gate-wings');
}
// The same distances drive terrain and lighting. Wind phase uses simulation
// time only: changes of biome alter amplitude, never rewind the wave.
function wildResponse(cfg,d,m,fade,seconds,still){
  if(cfg.id==='act4_finale')return null;
  const {woods,swamp,rural}=m;
  const dense=cfg.biome==='woods'?wildSmooth(.63,.77,d/cfg.goal):0;
  const clearing=.5+.5*Math.sin(d*.016+Math.sin(d*.031)*.65);
  const gust=still?0:.72+.18*Math.sin(seconds*.81)+.10*Math.sin(seconds*1.93);
  return {
    woods:woods*fade, swamp:swamp*fade, rural:rural*fade, dense,
    wind:fade*gust*(.76*woods+.42*swamp+1.32*rural),
    light:1+fade*(woods*(.04+.14*clearing-.09*dense)+.055*swamp+.19*rural)
  };
}

function wildRainStrength(cfg,d){
  if(cfg.rainFrom==null||d<cfg.rainFrom)return 0;
  return useWildArt(cfg)?wildSmooth(cfg.rainFrom,cfg.rainFrom+120,d):1;
}

function applyWildernessAtmosphere(cfg,d){
  if(!supportsWildernessEnvironment(cfg))return;
  const b=woodlandBoundary(cfg),art=useWildArt(cfg);
  if(b!==null&&d<b+240){
    // The next run may reuse the palette of the previous chapter.
    if(art&&wildPalette)wildSetResponse(wildPalette.shared,null);
    return;
  }
  const m=wildernessMix(cfg,d),fade=b===null?1:wildSmooth(b+240,b+420,d);
  const response=art?wildResponse(cfg,d,m,fade,t,reduceMotion||reduceFlashes):null;
  if(art)wildArtFrame(cfg,d,response);
  const sector=response?null:wildernessSector(cfg,d);
  const dense=response ? response.dense : Number(sector==='nightmare-grove'||sector==='ancient-mire');
  const amount=(.10+.22*m.swamp+.10*dense*m.woods+.06*m.rural)*fade;
  scene.background.lerp(wildColor(m,0x354b42,0x243d36,0x4a5350),amount);
  hemi.intensity*=1-(.12*m.swamp+.09*dense*m.woods)*fade;
  if(response){
    // Diffuse fill only. Leave the runner's lights and fog range intact.
    hemi.intensity*=response.light;
    _tmpColA.setHex(0x36546a).multiplyScalar(m.woods);
    _tmpColA.add(_tmpColB.setHex(0x20524e).multiplyScalar(m.swamp));
    _tmpColA.add(_tmpColB.setHex(0x926847).multiplyScalar(m.rural));
    scene.background.lerp(_tmpColA,.16*fade);
    if(wildPalette)wildPalette.shared.skyTint.value.copy(scene.background);
  }
  scene.fog.density+=(.002*m.woods+.005*m.swamp+.001*m.rural)*fade;
}
