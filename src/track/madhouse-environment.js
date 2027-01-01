// Sprint 10: authored modular hospital architecture and woodland outskirts.
// No gameplay collision, route selection, spawn or scoring changes.
function supportsMadhouseEnvironment(cfg) {
  return ['ward','twisted','courtyard'].includes(cfg?.id) &&
    !cfg.editorLevel && !cfg.customMapUrl && !cfg.graphMap && !cfg.freeRoam;
}
function madhouseSector(biome,distance,goal) {
  const p=Math.max(0,distance)/Math.max(1,goal);
  if(biome==='courtyard')return p<.25?'cloister':p<.49?'garden':p<.75?'service-yard':'perimeter';
  if(biome==='twisted')return p<.28?'echo':p<.65?'fracture':'rupture';
  return p<.25?'admission':p<.50?'observation':p<.75?'service':'treatment';
}
function madhouseDistortion(biome,distance,goal) {
  if(biome!=='twisted')return 0;
  const p=Math.max(0,Math.min(1,distance/Math.max(1,goal)));
  return .18+.82*p;
}
// Branch directions in track geometry use -dir * rightVec. Leave mouths
// open on the correct side, not a decorative wall across a playable route.
function madhouseWallSpans(seg,side) {
  const len=seg.len,from=seg.isBranchStart?Math.min(len,10.5):0;
  let spans=[[from,len]];
  if(seg.type==='fork'||seg.type==='yfork'||seg.type==='turn'){
    if(seg.type!=='turn'||side===-seg.turnDir)spans=[[from,Math.min(len,5.5)]];
  }else if((seg.type==='sideexit'&&side===-seg.sideDir)||seg.type==='plaza'){
    const mouth=seg.type==='plaza'?11:10;
    spans=[[from,Math.max(from,mouth-5.5)],[Math.min(len,mouth+5.5),len]];
  }
  return spans.filter(([a,b])=>b-a>1);
}
function planMadhouseBays(seg,biome,goal) {
  const sector=madhouseSector(biome,seg.trackStart||0,goal);
  const bays=[];
  for(const side of [-1,1]){
    const r=environmentRandom(environmentSeed('hospital',biome,Math.round(seg.trackStart||0),
      Math.round(seg.startPos?.x||0),Math.round(seg.startPos?.z||0),side));
    for(const [from,to] of madhouseWallSpans(seg,side)){
      const count=Math.max(1,Math.round((to-from)/(biome==='courtyard'?8:5.8))),width=(to-from)/count;
      for(let i=0;i<count;i++){
        const s=from+(i+.5)*width;
        const mode=biome==='courtyard'?(sector==='garden'&&side===1&&r()<.58?'garden':sector==='service-yard'&&r()<.5?'service':'wing'):
          sector==='observation'?(r()<.76?'window':'door'):sector==='service'?(r()<.72?'equipment':'door'):sector==='treatment'?(r()<.76?'treatment':'window'):
          biome==='twisted'?(r()<.35?'window':r()<.67?'door':'equipment'):(r()<.62?'door':'window');
        bays.push({side,s,width:width-.22,mode,seed:Math.floor(r()*4294967296)});
      }
    }
  }
  return {sector,bays,distortion:madhouseDistortion(biome,seg.trackStart||0,goal)};
}
function madhouseHalfWidth(seg,s,y,distortion,side) {
  const d=(seg.trackStart||0)+s;
  return 5.35+distortion*(.23*Math.sin(d*.19+side*1.7)+.20*Math.sin(d*.071)*y/6.5);
}
function madhouseColorGeo(g,key,color) {
  const col=new THREE.Color(color),a=g.attributes.position,colors=[];
  for(let i=0;i<a.count;i++)colors.push(col.r,col.g,col.b);
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return new THREE.Mesh(g,getUrbanPalette()[key]);
}
// Continuous walls with metrically tiled UV, slanted upper planes in the
// Twisted Wing, and physically separated ceramic/paint/baseboard layers.
function madhouseWallBand(seg,side,from,to,y0,y1,key,tint,distortion,offset=0) {
  const p=[],uv=[],c=[],idx=[],color=new THREE.Color(tint),scale=URBAN_SURFACES[key].size;
  const n=Math.max(2,Math.ceil((to-from)/1.5));
  for(let i=0;i<=n;i++){
    const s=from+(to-from)*i/n,sm=seg.sample(s);
    for(const y of [y0,y1]){
      const lat=side*(madhouseHalfWidth(seg,s,y,distortion,side)+offset);
      const pt=sm.pos.clone().addScaledVector(sm.right,lat);
      p.push(pt.x,pt.y+y,pt.z);uv.push(((seg.trackStart||0)+s)/scale,y/scale);
      const shade=y<.3?.72:y>5.5?.76:1;
      c.push(color.r*shade,color.g*shade,color.b*shade);
    }
    if(i<n){const a=i*2;if(side<0)idx.push(a,a+2,a+1,a+1,a+2,a+3);else idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,getUrbanPalette()[key]);mesh.name='madhouse-wall-'+key;return mesh;
}
function hospitalDoor(add,w,mode,twist,r) {
  const color=mode==='treatment'?0x6a6660:0x576764,angle=twist*(r()<.5?-1:1)*(.06+r()*.09);
  const panel=(key,x,y,z,sx,sy,sz,tint)=>{
    const cy=1.64,xx=x*Math.cos(angle)-(y-cy)*Math.sin(angle),yy=cy+x*Math.sin(angle)+(y-cy)*Math.cos(angle);
    add(key,xx,yy,z,sx,sy,sz,tint,{rz:angle});
  };
  panel('concrete',0,1.65,.06,w+.22,3.28,.22,0x76756a);
  panel('metal',0,1.59,.18,w,3.1,.12,color);
  panel('glass',0,2.22,.255,w*.55,.78,.07,0x182226);
  for(let i=-2;i<=2;i++)panel('metal',i*w*.105,2.22,.30,.032,.78,.045,0x767c76);
  panel('metal',w*.35,1.41,.29,.18,.08,.13,0xa1a49a);
  panel('metal',0,.19,.255,w*.87,.27,.025,0x424c4a);
  panel('concrete',0,3.55,.095,.72,.28,.11,0x94968d);
}
function hospitalObservation(add,w,twist,r) {
  const ww=Math.min(2.65,w*.73),h=1.38;
  add('concrete',0,2.12,.10,ww+.2,h+.25,.24,0x8c9182);
  add('glass',0,2.12,.25,ww,h,.075,0x183037);
  add('glass',0,2.62,.296,ww*.92,.22,.028,0x576a6c);
  for(const x of [-ww*.32,0,ww*.32])add('metal',x,2.12,.31,.055,h,.07,0xa2a7a1);
  add('concrete',0,1.34,.27,ww+.32,.13,.43,0x93978c);
  // A glimpse of a curtain in the dark observation room.
  if(r()<.55)add('timber',ww*.31,2.10,.32,ww*.34,1.25,.033,0x879288);
  if(twist>.4){
    add('glass',-.45,4.43,.16,ww*.73,.95,.075,0x201d24,{rz:-twist*.18});
    add('concrete',-.45,3.92,.20,ww*.83,.12,.23,0x756968,{rz:-twist*.18});
  }
}
function hospitalEquipment(add,w,r) {
  add('metal',-.60,.91,.35,1.05,1.78,.65,0x65716b);
  for(let k=0;k<3;k++){
    add('metal',-.60,.45+k*.47,.70,.94,.025,.05,0x424d49);
    add('metal',-.60,.53+k*.47,.735,.24,.09,.07,0xa0a398);
  }
  add('glass',-.60,1.43,.71,.76,.41,.06,0x293c3b);
  // Parked medication trolley, safely recessed near the wall.
  if(w>3){
    add('metal',.95,.75,.82,.88,.095,.65,0x929891);
    add('metal',.95,1.30,.82,.88,.11,.65,0x7f8980);
    for(const x of [.60,1.30])for(const z of [.58,1.04]){
      add('metal',x,.69,z,.06,1.23,.06,0x8f9990);
      add('concrete',x,.13,z,.19,.12,.19,0x272b28,{cylinder:true,rx:Math.PI/2});
    }
    add('plaster',.80,1.45,.80,.19,.23,.18,0xbab9a5);
    add('glass',1.12,1.45,.81,.15,.23,.12,0x677f7b);
  }
}
function hospitalBay(batch,seg,bay,layout,biome) {
  const {side,s,width:w,seed,mode}=bay,r=environmentRandom(seed),twist=layout.distortion;
  const frame=urbanFrame(seg,s,side,madhouseHalfWidth(seg,s,1.65,twist,side)-.12);
  const add=(...args)=>batch.shape(frame,...args);
  const narrow=w<3.2;
  if(mode==='window'||narrow)hospitalObservation(add,w,twist,r);
  else if(mode==='equipment')hospitalEquipment(add,w,r);
  else hospitalDoor(add,Math.min(1.85,w*.61),mode,twist,r);
  // Door surround numbering/sector signage; only meaningful navigational text.
  const sign=layout.sector==='observation'?'observationSign':layout.sector==='treatment'?'treatmentSign':layout.sector==='service'?'serviceSign':'wardSign';
  if(r()<.65)add(sign,0,3.81,.20,Math.min(2.45,w*.82),.37,.10,0xffffff);
  // Cable conduit and opaque discoloured patch, no random eyes every bay.
  add('metal',w*.42,3.00,.11,.067,5.77,.085,twist?0x65504d:0x79857d);
  add('metal',0,4.72,.105,w*.90,.08,.09,0x69726b);
  add('plaster',-w*.29,1.68,.15,w*.19,.42,.028,twist?0x71524c:0x6d796e);
  if(twist>.38){
    // False opening tilted in the upper wall, not an actual passage.
    const a=(side>0?1:-1)*twist*.24;
    add('metal',w*.24,5.42,.13,.65,.73,.17,0x594341,{rz:a});
    add('glass',w*.24,5.42,.23,.49,.58,.07,0x1a1318,{rz:a});
    add('concrete',-w*.32,3.53,.18,.16,1.43,.12,0x392b29,{rz:twist*.62});
  }
}
function buildHospitalLights(batch,seg,twist,sector) {
  const n=Math.max(1,Math.round(seg.len/6));
  for(let i=0;i<n;i++){
    const s=(i+.5)*seg.len/n,sm=seg.sample(s),frame=urbanFrameAt(sm);
    const r=environmentRandom(environmentSeed('hospital-light',seg.trackStart,i));
    const add=(...args)=>batch.shape(frame,...args);
    const lean=twist*(r()-.5)*.37;
    add('concrete',0,6.31,0,10.65,.29,.29,twist?0x6f514f:0x68776d);
    add('metal',0,6.08,0,1.72,.16,.48,0x5b645e,{rz:lean});
    const lit=!twist||r()>.27*twist;
    for(const z of [-.12,.12])add(lit?'lightPanel':'metal',0,5.97,z,1.48,.065,.095,lit?(twist&&i%3===0?0xf1b276:0xd3eee0):0x454545,{rz:lean});
    // Overhead ducts and pipes run high above the player.
    for(const x of [-3.85,3.85]){
      add('metal',x,6.04,0,.19,.19,Math.min(seg.len/n-.05,6.0),twist?0x66534c:0x7b877e);
      add('metal',x,5.98,0,.29,.29,.15,0x505953);
    }
    if(twist>.52&&i%3===1){
      // Inverted bed silhouette hanging overhead; lowest edge > 4.5m.
      add('metal',0,5.28,0,1.85,.16,.82,0x75605c,{rz:lean});
      add('plaster',0,5.14,0,1.70,.21,.72,0x9b8277,{rz:lean});
      for(const x of [-.79,.79])for(const z of [-.32,.32])add('metal',x,5.65,z,.075,.76,.075,0x665450);
    }
  }
}
function buildHospitalInterior(seg,g,biome,sp,art=false) {
  const layout=planMadhouseBays(seg,biome,GOAL),twist=layout.distortion,batch=new EnvironmentBatch();
  const wallColor=biome==='twisted'?0x9c8078:0xb0b9a8,tileColor=biome==='twisted'?0x67504d:0x6d8d81;
  const floorTint=biome==='twisted'?0x72706e:0x8a9389;
  const shade=u=>new THREE.Color(floorTint).multiplyScalar(.83+.17*(.5+.5*Math.cos(((seg.trackStart||0)+u*seg.len)*Math.PI/3)));
  if(seg.type!=='stairs'){
    g.add(urbanStrip(seg,sp,0,10.65,.012,'terrazzo',shade,'madhouse-floor'));
    for(const side of [-1,1]){
      g.add(urbanStrip(seg,sp,side*4.55,1.4,.019,'tile',biome==='twisted'?0x87716b:0x849a90,'madhouse-side-tile'));
      g.add(urbanStrip(seg,sp,side*3.76,.12,.022,'concrete',biome==='twisted'?0x76635d:0xb0b9ad,'madhouse-border'));
    }
  }
  for(const side of [-1,1]){
    for(const [from,to] of madhouseWallSpans(seg,side)){
      g.add(madhouseWallBand(seg,side,from,to,0,.18,'concrete',0x46544c,twist,-.035));
      g.add(madhouseWallBand(seg,side,from,to,.18,1.47,'tile',tileColor,twist));
      g.add(madhouseWallBand(seg,side,from,to,1.47,1.62,'concrete',0x7f877b,twist,-.035));
      g.add(madhouseWallBand(seg,side,from,to,1.62,6.65,'plaster',wallColor,twist));
    }
  }
  const roof=madhouseColorGeo(ribbonGeo(sp,10.68,6.5),'concrete',biome==='twisted'?0x6e534e:0x758278);
  roof.material=roof.material.clone();roof.material.side=THREE.DoubleSide; // do not mutate the shared palette.
  roof.name='madhouse-ceiling';g.add(roof);
  if(['turn','fork','yfork'].includes(seg.type)){
    const end=urbanFrameAt(seg.sample(seg.len));
    batch.shape(end,'plaster',0,3.3,0,10.7,6.6,.4,wallColor);
    batch.shape(end,'tile',0,.75,.24,10.7,1.50,.045,tileColor);
    batch.shape(end,'serviceSign',0,3.75,.25,1.65,.36,.08,0xffffff);
  }
  if(seg.type==='stairs'){
    const steps=18,dy=seg.endPos.y-seg.startPos.y;
    for(let i=0;i<steps;i++){
      const frame=urbanFrameAt(seg.sample((i+.5)/steps*seg.len));
      batch.shape(frame,'terrazzo',0,-.10,0,10.1,Math.abs(dy/steps)+.25,seg.len/steps+.13,floorTint);
      batch.shape(frame,'metal',0,.045,-seg.len/steps*.45,7.8,.04,.065,0x5a615c);
    }
    for(const side of [-1,1])g.add(madhouseWallBand(seg,side,0,seg.len,.94,1.05,'metal',0x777e77,0,-1.4));
  }
  for(const bay of layout.bays)hospitalBay(batch,seg,bay,layout,biome);
  buildHospitalLights(batch,seg,twist,layout.sector);
  if(art){
    wardDetails(batch,seg,g,layout,madhouseArtPlan(seg,biome,layout.sector));
    if(typeof buildAsylumDressing==='function')buildAsylumDressing(seg,g,layout,biome,batch);
  }
  const root=batch.finish(g,'madhouse-interior');
  root.userData.art=art;
  root.userData.sector=layout.sector;root.userData.distortion=twist;root.userData.bays=layout.bays;
  return root;
}

function courtyardBay(batch,seg,bay,sector,art=false){
  const r=environmentRandom(bay.seed),s=bay.s,side=bay.side,w=Math.min(bay.width,seg.type==='curve'?5.3:7.9);
  if(w<1.4)return;
  const frame=urbanFrame(seg,s,side,8.15),add=(...args)=>batch.shape(frame,...args);
  if(bay.mode==='garden'){
    add('foliage',0,.22,-1.05,w,.44,2.2,0x374637);
    const h=5.1+r()*1.1;
    if(!art)for(const x of [-w*.27,w*.22]){
      add('timber',x,h*.38,-1,.23,h*.76,.25,0x51483f,{cylinder:true});
      add('foliage',x,h*.80,-1,.77,h*.55,.85,0x3d5246,{foliage:true});
    }
    if(r()<.42&&w>5){
      // An abandoned basin and broken pedestal in the enclosed garden.
      add('concrete',0,.25,-.85,2.5,.46,2.5,0x737c76,{cylinder:true});
      add('glass',0,.50,-.85,2.21,.055,2.21,0x314047,{cylinder:true});
      add('concrete',0,.88,-.85,.57,.76,.57,0x96998d,{cylinder:true});
      add('concrete',0,1.33,-.85,.94,.16,.94,0x79847a,{cylinder:true});
    }else{
      add('concrete',0,.48,.2,Math.min(2.1,w*.7),.18,.50,0x7e8078);
      for(const x of [-.60,.60])add('concrete',x,.21,.2,.25,.42,.40,0x565f57);
    }
  }else{
    const h=bay.mode==='service'?5.4+r()*1.9:9.2+r()*3.2;
    const brick=r()<.65?0x766963:0x81796f;
    add('brick',0,h*.5,-1.4,w,h,2.8,brick);
    add('concrete',0,.65,.04,w+.03,1.30,.14,0x656b64);
    for(const x of [-w*.44,w*.44])add('concrete',x,h*.5,.08,.31,h,.26,0x96948a);
    const rows=bay.mode==='service'?2:3,ww=Math.min(1.25,w*.30);
    for(let row=0;row<rows;row++)for(const x of [-w*.25,w*.25]){
      const y=2.1+row*(h-2.7)/rows;
      add('concrete',x,y,.12,ww+.21,1.65,.20,0xa2a097);
      const lit=r()<.12;add(lit?'lightPanel':'glass',x,y,.23,ww,1.44,.042,lit?0xd9b982:0x212e32);
      for(const fx of [-.24,0,.24])add('metal',x+fx*ww,y,.29,.048,1.46,.065,0x475450);
      add('concrete',x,y-.80,.18,ww+.26,.12,.30,0x8e9189);
    }
    add('concrete',0,h-.09,.03,w+.13,.30,.40,0x93958e);
    add('roof',0,h+.68,-1.35,w+.16,.17,3.05,0x454c4b,{rx:.12});
    if(r()<.35)add('brick',w*.30,h+1.04,-1.70,.53,1.55,.65,0x6a635d);
  }
  // Short masonry wall and wrought-iron fence; always outside the path.
  const f=urbanFrame(seg,s,side,5.25),rail=(...args)=>batch.shape(f,...args),span=Math.min(w,5.4);
  rail('concrete',0,.38,0,span,.76,.37,0x686f65);
  rail('concrete',0,.79,0,span+.08,.12,.45,0x85887c);
  for(let x=-span/2+.17;x<span/2;x+=.43)rail('metal',x,1.61,0,.065,1.57,.065,0x333e3b);
  for(const y of [1.07,2.25])rail('metal',0,y,0,span,.065,.10,0x434e49);
  for(const x of [-span*.45,span*.45]){
    rail('concrete',x,1.20,0,.36,2.40,.40,0x787d72);
    rail('concrete',x,2.45,0,.50,.16,.49,0x96988d);
  }
}
function buildMadhouseCourtyard(seg,g,sp,trunkSp,art=false){
  const layout=planMadhouseBays(seg,'courtyard',GOAL),batch=new EnvironmentBatch();
  g.add(urbanStrip(seg,trunkSp,0,5.4,.025,'paving',0x687273,'madhouse-courtyard-path'));
  g.add(urbanStrip(seg,trunkSp,0,10.3,.007,'terrazzo',0x777f77,'madhouse-courtyard-walk'));
  g.add(urbanStrip(seg,sp,0,86,-.14,'soil',0x3d4c40,'madhouse-courtyard-ground'));
  for(const bay of layout.bays)courtyardBay(batch,seg,bay,layout.sector,art);
  if(art){
    yardDetails(batch,seg,g,layout,madhouseArtPlan(seg,'courtyard',layout.sector));
    if(typeof buildAsylumDressing==='function')buildAsylumDressing(seg,g,layout,'courtyard',batch);
  }
  else if(!seg.isBranchStart&&!['fork','turn','sideexit','yfork','plaza'].includes(seg.type)){
    for(const side of [-1,1]){
      const f=urbanFrameAt(seg.sample(seg.len*(side<0?.25:.75))),x=side*4.88,add=(...args)=>batch.shape(f,...args);
      add('metal',x,2.28,0,.12,4.50,.12,0x4d5752);
      add('concrete',x,.16,0,.40,.32,.40,0x68716b);
      add('metal',x,4.49,0,.42,.16,.40,0x55584c);
      add('lightPanel',x,4.31,0,.27,.22,.26,0xe9be79);
    }
  }
  const root=batch.finish(g,'madhouse-courtyard');
  root.userData.art=art;
  root.userData.sector=layout.sector;root.userData.bays=layout.bays;
  return root;
}

// City -> woodland fringe, tied to physical route distance, not score bonuses.
function woodlandBoundary(cfg){
  if(cfg?.editorLevel||cfg?.customMapUrl||cfg?.graphMap||cfg?.freeRoam)return null;
  return cfg?.biome==='city_to_woods'?2000:cfg?.biome==='act3_calling'?1000:null;
}
function woodlandBlend(cfg,d){
  const boundary=woodlandBoundary(cfg);
  if(boundary===null)return null;
  const p=Math.max(0,Math.min(1,(d-boundary+360)/600));
  return p*p*(3-2*p);
}
function isWoodlandFringe(cfg,seg){
  const b=woodlandBoundary(cfg),d=seg.trackStart||0;
  return b!==null&&d+seg.len>b-360&&d<b+240;
}
function woodlandTree(batch,seg,s,side,lat,r,p){
  const f=urbanFrame(seg,s,side,lat),h=5.8+r()*5.1,add=(...args)=>batch.shape(f,...args);
  const trunk=[0x574b40,0x665747,0x463e37][Math.floor(r()*3)],lean=(r()-.5)*.18;
  const species=r(),thick=.31+r()*.23;
  add('timber',0,h*.40,0,thick,h*.82,thick*.88,trunk,{cylinder:true,rz:lean});
  if(species<.40){
    // Layered conifers, darker beneath each crown, with irregular widths.
    const colors=[0x354c38,0x405640,0x4b6048,0x55684d];
    for(let j=0;j<4;j++){
      const y=h*(.48+j*.135),w=(2.55-j*.43)*(1+r()*.16);
      add('foliage',(r()-.5)*.30,y,(r()-.5)*.25,w,h*(.37-j*.045),w*(.83+r()*.20),colors[j],{cone:true,rz:lean,ry:r()*6.28});
    }
  }else{
    const bare=species>.90&&p>.35,colors=[0x3d5038,0x526448,0x445d3f,0x66704b,0x344c39];
    // Angular forked limbs and multiple overlapping, asymmetrical leaf clumps.
    for(let i=0;i<(bare?5:4);i++){
      const theta=i*2.40+r()*.48,length=.78+r()*.84,x=Math.cos(theta)*length,z=Math.sin(theta)*length;
      const y=h*(.60+i*.063),branchHeight=h*.25;
      add('timber',x*.5,y-branchHeight*.42,z*.5,thick*.40,branchHeight,thick*.42,trunk,{cylinder:true,rz:-x*.47,rx:z*.47});
      if(bare){
        add('timber',x*1.10,y+.40,z*1.08,thick*.19,1.35,thick*.18,trunk,{cylinder:true,rz:-x*.67,rx:z*.56});
      }else{
        const shade=colors[Math.floor(r()*colors.length)];
        add('foliage',x,y,z,1.03+r()*.38,.78+r()*.45,1.04+r()*.45,shade,{foliage:true,ry:theta,rz:(r()-.5)*.28});
        add('foliage',x*.68,y+.56,z*.70,.80+r()*.37,.75+r()*.39,.86+r()*.25,colors[(i+2)%colors.length],{foliage:true,ry:theta+.5});
      }
    }
    if(!bare)add('foliage',-.13,h*.91,.20,1.1+r()*.30,.92,1.13+r()*.26,colors[1],{foliage:true,ry:r()*6.28});
  }
}
function buildWoodlandFringe(seg,g,sp,trunkSp,cfg){
  const b=woodlandBoundary(cfg),d=seg.trackStart||0,p=woodlandBlend(cfg,d+seg.len*.5),blend=u=>woodlandBlend(cfg,d+u*seg.len);
  const batch=new EnvironmentBatch(),width=u=>6.4-1.2*blend(u);
  const tint=(a,b,u)=>new THREE.Color(a).lerp(new THREE.Color(b),blend(u));
  // Continuous taper, textured shoulders emerge before the actual biome cut.
  g.add(urbanStrip(seg,trunkSp,0,width,.026,'asphalt',u=>tint(0x686a66,0x635b4c,u),'woodland-fringe-road'));
  g.add(urbanStrip(seg,trunkSp,0,u=>10.1-1.9*blend(u),.008,'soil',u=>tint(0x999587,0x5a5b43,u),'woodland-fringe-verge'));
  g.add(urbanStrip(seg,sp,0,86,-.14,'soil',u=>tint(0x737963,0x384b38,u),'woodland-fringe-ground'));
  for(const side of [-1,1]){
    g.add(urbanStrip(seg,trunkSp,u=>side*(width(u)*.5-.08),u=>.12+blend(u)*.34,.029,'soil',u=>tint(0x67675e,0x77745a,u),'woodland-fringe-shoulder'));
  }
  const layout=planUrbanLots(seg,GOAL,'service');
  for(const lot of layout.lots){
    const r=environmentRandom(lot.seed^0x49a71d);
    if(r()<Math.pow(1-p,1.35))buildUrbanLot(batch,seg,{...lot,car:false},'service');
  }
  if(!['fork','turn','sideexit','yfork','plaza'].includes(seg.type)){
    const from=seg.isBranchStart?12:0,span=seg.len-from;
    // Three irregular depth bands: roadside trees, mixed woodland and a
    // broken silhouette deeper off the road. Density increases with progress.
    if(span>2)for(const side of [-1,1])for(let band=0;band<3;band++){
      const count=Math.max(1,Math.round(span/[5.8,5.2,6.1][band]));
      for(let i=0;i<count;i++){
        const r=environmentRandom(environmentSeed('fringe-tree',d,i,side,band));
        const s=Math.max(from+.8,Math.min(seg.len-.8,from+(i+.5+(r()-.5)*.66)*span/count));
        const density=band===0?.18+.76*p:band===1?.09+.83*p:.03+.89*p;
        if(r()>density)continue;
        const lat=[7.25,12.6,18.4][band]+r()*[2.3,3.8,5.0][band];
        woodlandTree(batch,seg,s,side,lat,r,p);
        if(band===0||r()<.6){
          const f=urbanFrame(seg,s,side,band===0?5.45+r()*1.0:lat-1.5);
          for(let j=0;j<3;j++){
            const sz=.58+r()*.46;
            batch.shape(f,'foliage',(r()-.5)*2.9,.21+sz*.27,-r()*.8,sz,.36+r()*.32,sz*.71,[0x43553b,0x586345,0x394f39][j],{foliage:true,ry:r()*6.28});
          }
        }
      }
    }
    // A few remnants of civilization remain between the buildings and woods.
    if(span>5&&p<.86){
      for(const side of [-1,1]){
        const r=environmentRandom(environmentSeed('fringe-fence',d,side));
        if(r()>.78*(1-p))continue;
        const s=from+span*(.3+.4*r()),f=urbanFrame(seg,s,side,5.05+r()*.6);
        for(const x of [-1.8,0,1.8])batch.shape(f,'timber',x,.72,0,.16,1.44,.18,0x625646,{rz:(r()-.5)*.12});
        for(const y of [.45,.97])batch.shape(f,'timber',0,y,0,3.65,.13,.13,0x736455,{rz:(r()-.5)*.04});
      }
    }
  }
  const root=batch.finish(g,'woodland-fringe');
  root.userData.blend=p;root.userData.boundary=b;return root;
}
function applyWoodlandFringeAtmosphere(cfg,d){
  const b=woodlandBoundary(cfg);
  if(b===null||d<b-360||d>=b+360)return;
  const p=woodlandBlend(cfg,d),fade=d<=b+240?1:Math.max(0,(b+360-d)/120),amount=p*fade;
  scene.background.lerp(new THREE.Color(0x53675f),amount*.31);
  hemi.intensity*=1-amount*.13;
  scene.fog.density+=amount*.005;
}
