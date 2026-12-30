// Act I. Reuse the town's masonry, clock and overcast light, before the
// supernatural events. No ornament here registers a collider or a trigger.
function supportsActOneArt(cfg){
  return ['ch1_alley','ch2_to_school','ch3_police_escape'].includes(cfg?.id)&&
    !cfg.editorLevel&&!cfg.customMapUrl&&!cfg.graphMap&&!cfg.freeRoam;
}
function actOnePlan(seg,id){
  const d=seg.trackStart||0;
  const open=seg.type==='straight'&&!seg.isBranchStart&&!seg.special&&seg.len>=20;
  const chase=id==='ch3_police_escape',alley=id==='ch1_alley',school=id==='ch2_to_school';
  const district=chase?(d<520?'mixed':'service'):school?(d<680?'residential':d<1370?'commercial':'mixed'):urbanDistrict(d,1800);
  const crosses=(period,offset)=>Math.ceil((d-offset)/period)!==Math.ceil((d+seg.len-offset)/period);
  return {open,chase,alley,school,district,side:Math.floor(d/24)%2?-1:1,
    tank:open&&(alley||chase&&d<1600)&&crosses(120,98),
    crossing:open&&school&&crosses(192,72),
    green:chase&&d>=1660,wood:chase&&d>=2200};
}
function buildActOneStreet(seg,g,sp,trunkSp){
  const plan=actOnePlan(seg,curCfg().id),layout=planUrbanLots(seg,GOAL,plan.district);
  const b=new EnvironmentBatch(),patches=[];
  g.add(urbanStrip(seg,sp,0,86,-.14,'soil',0x525b49,'district-foundation'));
  buildUrbanGround(seg,g,trunkSp,false,6.4,12.5);
  if(!layout.junction)for(const lot of layout.lots){
    if(!wildSiteClear(seg,lot.s,lot.side,lot.setback+1.9,3.95))continue;
    // Reserve an entire plot instead of planting a tree through a storefront.
    if(plan.open&&plan.school&&lot.side===plan.side&&Math.abs(lot.s-seg.len/2)<lot.width/2){
      const frame=urbanFrame(seg,lot.s,lot.side,8.65),r=environmentRandom(lot.seed);
      b.shape(frame,'foliage',0,-.07,0,lot.width,.13,8.9,0x697852);
      b.shape(frame,'brick',0,.28,2.96,lot.width,.58,.38,0x864a37);
      b.shape(frame,'saltStone',0,.61,2.96,lot.width+.05,.12,.43,0xbca888);
      callingGrove(b,frame,r,false);
      for(const offset of [-2.1,2.1])wildShrub(b,urbanFrame(seg,lot.s+offset,lot.side,6.94),r);
      continue;
    }
    buildUrbanLot(b,seg,lot,plan.district);
    patches.push({s:lot.s,side:lot.side,lat:lot.setback-.38,width:lot.width+.5,depth:2.83});
    if(!plan.open||lot.type==='garden')continue;
    const r=environmentRandom(lot.seed);
    if(plan.school&&lot.type==='house'&&r()<.68)continue;
    const f=urbanFrame(seg,lot.s,lot.side,lot.setback+lot.depth+1.89);
    const add=(...args)=>b.shape(f,...args),h=lot.height+1.35+r()*3.45,w=lot.width;
    add('brick',0,h*.5,0,w,h,3.6,plan.chase?0x6a4540:0x986a54);
    add('saltStone',0,h,0,w+.25,.29,3.92,0xa9977d);
    for(let i=-1;i<=1;i++){
      const x=i*w*.30;
      add('glass',x,h-1.31,1.84,1.23,1.7,.15,0x20303b);
      add('saltStone',x,h-2.16,1.91,1.45,.15,.32,0x988673);
      add('metal',x,h-1.28,1.94,.065,1.72,.09,0x524943);
    }
    if(plan.chase&&r()<.48){
      add('brick',w*.31,h+2.3,0,1.12,5.7,1.12,0x71352b,{cylinder:true});
      add('saltStone',w*.31,h+4.92,0,1.35,.41,1.35,0x908277,{cylinder:true});
    }
  }
  buildUrbanContactShadows(seg,g,patches);
  b.finish(g,'act1-street');
}

function actOneTank(b,f){
  const add=(...args)=>b.shape(f,...args);
  for(const z of [-1.5,1.5])for(const x of [-1.5,1.5]){
    add('metal',x,4.9,z,.23,10.2,.23,0x312d2c);
    add('metal',0,7.9,z,.15,5,.17,0x413731,{rz:Math.sign(x)*Math.atan2(3,4)});
  }
  add('metal',0,10,0,4.66,.26,4.66,0x352e2c);
  add('timber',0,12.12,0,3.95,4.15,3.95,0x704b39,{cylinder:true});
  for(let i=0;i<4;i++)add('metal',0,10.4+i*1.15,0,4.09,.15,4.09,0x382f2d,{cylinder:true});
  add('roof',0,14.86,0,4.64,1.58,4.64,0x374542,{cone:true});
}

// Sagged wires with a few faded sheets. Leave the lower half of even the
// narrowest section of the alley clear for the chase and its final camera.
function actOneLine(b,seg,s,half,r,laundry,funnel=false){
  const f=urbanFrameAt(seg.sample(s)),add=(...a)=>b.shape(f,...a);
  const sag=.41+r()*.67,y=6.27+r()*.55;
  for(const side of [-1,1]){
    const x=side*half;
    if(funnel){
      // Anchor just below the shortest garage roof.
      add('metal',x,(y+4)/2,0,.10,y-3.84,.10,0x343334);
      add('metal',x,4.02,0,.42,.17,.30,0x504e4b);
    }else{
      add('timber',x,y/2,0,.19,y+.36,.20,0x524237);
      for(const h of [y-.62,y]){
        add('timber',x,h,0,1.58,.14,.15,0x574331);
        for(const dx of [-.65,.65])add('glass',x+dx,h+.15,0,.13,.23,.13,0x6c8b8b,{cylinder:true});
      }
    }
  }
  const at=x=>y-sag*(1-x*x/(half*half));
  for(let i=0;i<12;i++){
    const x=half*((i+.5)/6-1),angle=Math.atan(2*sag*x/(half*half));
    add('metal',x,at(x),0,half/6/Math.cos(angle)+.03,.042,.042,0x2b2927,{rz:angle});
  }
  if(laundry){
    const tint=[0xc6bba2,0x754034,0x7f9893,0x39475b];
    for(let j=0;j<5;j++){
      const x=half*(j-2)*.26,h=.58+r()*.76,a=Math.atan(2*sag*x/(half*half));
      // Rotate around the hem on the line, never around the sheet's centre.
      const w=Math.min(half*.225,.58+r()*.45),color=tint[Math.floor(r()*4)],tilt=r()*.29;
      const drop=h*.5*Math.cos(a);
      add('plaster',x+h*.5*Math.sin(a),at(x)-drop*Math.cos(tilt),-drop*Math.sin(tilt),
        w,h,.045,color,{rz:a,rx:tilt});
    }
  }
}
function actOneRiverBank(b,seg,side){
  const r=environmentRandom(environmentSeed('bank',seg.trackStart,side));
  const mid=urbanFrame(seg,seg.len/2,side,13.5);
  b.shape(mid,'water',0,-3.20,0,seg.len,.09,24,0x30444b);
  for(let i=0;i<4;i++){
    const s=seg.len*(i+.5)/4,lat=17+3*r();
    if(!wildSiteClear(seg,s,side,lat,6))continue;
    const f=urbanFrame(seg,s,side,lat);
    b.shape(f,'stoneRough',0,-2.54,0,4.5,3.1,4.85,0x393e39,{crown:true});
    if(r()<.82)shutterPine(b,f,r);
    b.shape(f,'stoneRough',1,-3.1,4,2.1,1.12,1.74,0x484c47,{crown:true});
  }
}
function actOneBridge(b,seg){
  for(let i=0;i<=3;i++){
    const f=urbanFrameAt(seg.sample(seg.len*i/3)),add=(...a)=>b.shape(f,...a);
    for(const side of [-1,1]){
      add('rustedMetal',side*4.17,3.29,0,.48,6.7,.42,0x684339);
      add('metal',side*3.27,5.60,0,.22,2.62,.33,0x573c36,{rz:side*Math.PI/4});
      add('lightPanel',side*3.87,3.67,0,.26,.54,.3,0xffad60);
    }
    add('rustedMetal',0,6.55,0,8.71,.56,.46,0x6e493c);
    for(let x=-3;x<=3;x++)add('metal',x,6.55,.24,.12,.12,.06,0x372c2b,{cylinder:true,rx:Math.PI/2});
  }
  for(const side of [-1,1]){
    actOneRiverBank(b,seg,side);
    const mid=urbanFrame(seg,seg.len/2,side,4.17);
    for(const h of [1.39,6.33])b.shape(mid,'rustedMetal',0,h,0,seg.len,.32,.38,0x5a3833);
  }
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const f=urbanFrame(seg,seg.len*(j+.5)/3,side,4.18);
    b.shape(f,'rustedMetal',0,3.86,0,Math.hypot(seg.len/3,4.94),.23,.21,0x674238,
      {rz:(j%2?1:-1)*Math.atan2(4.94,seg.len/3)});
  }
}
function actOneCampus(b,seg,g){
  if(seg.special==='school_gate'){
    const f=urbanFrameAt(seg.sample(seg.len*.52)),add=(...a)=>b.shape(f,...a);
    add('brick',0,5.43,0,4.21,1.83,.84,0x784939);
    add('saltStone',0,6.33,0,4.65,.28,1.07,0xbaab90);
    // 15:30, with the hour hand halfway from three to four.
    callingDial(add,0,5.48,.53,.79,0xfff2d7,false,[-Math.PI/2,-Math.PI/12]);
  }
  for(const side of [-1,1]){
    for(const t of [.19,.73]){
      const f=urbanFrame(seg,seg.len*t,side,7.75);
      const r=environmentRandom(environmentSeed('school-green',seg.trackStart,t,side));
      shutterPine(b,f,r);wildShrub(b,f,r);
    }
    shutterLantern(b,g,urbanFrame(seg,seg.len*.33,side,5.45),curCfg().id!=='ch2_to_school');
    if(seg.special==='school_courtyard'){
      const f=urbanFrame(seg,seg.len*.5,side,10.54);
      const add=(...a)=>b.shape(f,...a);
      for(let j=-2;j<=2;j++){
        add('brick',j*4.8,2.7,0,.61,5.45,.64,0x754734);
        add('saltStone',j*4.8,4.8,0,.87,.36,.91,0xaea08e);
      }
      add('roof',0,5.46,-.81,seg.len,.37,3.71,0x424746);
      add('saltStone',0,5.12,0,seg.len,.28,.85,0xaea08e);
    }
  }
}
function buildActOneDetails(seg,g){
  const plan=actOnePlan(seg,curCfg().id),d=seg.trackStart||0;
  const funnel=isAlleyFinale(seg),campus=seg.special?.startsWith('school_');
  if(!plan.open&&!campus&&!funnel&&seg.special!=='bridge')return;
  const b=new EnvironmentBatch(),r=environmentRandom(environmentSeed('town',curCfg().id,d));
  if(campus)actOneCampus(b,seg,g);
  else if(seg.special==='bridge')actOneBridge(b,seg);
  else if(funnel){
    const t=.46+.14*r();
    actOneLine(b,seg,seg.len*t,alleyWallHalfWidth(seg,t)-.04,r,true,true);
  }else if(plan.green){
    for(const side of [-1,1]){
      const s=seg.len*(side===plan.side?.31:.72);
      if(wildSiteClear(seg,s,side,8.3,4.5))callingGrove(b,urbanFrame(seg,s,side,8.3),r,plan.wood);
      if(wildSiteClear(seg,s,side,10.2,5.96))callingHaze(g,urbanFrame(seg,s,side,10.2),r);
      if(wildSiteClear(seg,seg.len*.5,side,5.51,1.91))callingBank(b,urbanFrame(seg,seg.len*.5,side,5.51),r,plan.wood);
    }
  }else{
    if(plan.tank&&wildSiteClear(seg,seg.len*.53,plan.side,17.4,3.1)){
      actOneTank(b,urbanFrame(seg,seg.len*.53,plan.side,17.4));
    }
    for(const side of [-1,1]){
      const s=seg.len*(side===plan.side?.27:.76);
      if(!wildSiteClear(seg,s,side,5.07,1.42))continue;
      const f=urbanFrame(seg,s,side,5.07),add=(...a)=>b.shape(f,...a);
      if(plan.school){
        add('brick',0,.42,0,.65,.87,.65,0x815543);
        add('saltStone',0,.92,0,.79,.19,.79,0xb3a993);
        add('metal',0,1.56,0,.14,1.23,.14,0x3b3832);
        add('glass',0,2.21,0,.41,.48,.41,0xa2b5b9);
        add('roof',0,2.59,0,.76,.32,.76,0x2b3f45,{cone:true});
      }else if(plan.chase)shutterLantern(b,g,urbanFrame(seg,s,side,4.86));
    }
    if(plan.crossing){
      const f=urbanFrameAt(seg.sample(seg.len*.45));
      for(let i=-5;i<=5;i++)b.shape(f,'concrete',i*.56,.031,0,.31,.007,2.75,0xc9c5a8);
    }
    if(!plan.school){
      const s=seg.len*(.43+.14*r());
      if([-1,1].every(side=>wildSiteClear(seg,s,side,5.07,1.42))){
        actOneLine(b,seg,s,5.07,r,plan.alley&&r()<.57);
      }
    }
  }
  const root=b.finish(g,'act1-details');root.userData.district=plan.district;
}

// Start with the chapter's lighting on each frame. The following chase owns
// the warmer sunset and the storm, even when retrying via the chapter menu.
function applySchoolAfternoon(){
  scene.background.setHex(0xafd3ec);
  scene.fog.density*=.79;
  hemi.intensity*=1.22;
  hemi.color.setHex(0xfff7e6);
  hemi.groundColor.setHex(0x796d57);
  moonL.color.setHex(0xfff0cd);
}
