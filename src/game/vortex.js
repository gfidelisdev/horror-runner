// The Calling uses a real stationary Ancient One in a track segment. Its
// portal shares the pursuit shader, but has its own world-space radius and
// a protected body render pass. No global pursuit FX state is written.
function callingVortexStrength(distance,gameState,comfort=false){
  if(!['play','skid_turn','win'].includes(gameState)||!Number.isFinite(distance)||distance< -1)return 0;
  const p=Math.max(0,Math.min(1,(62-distance)/34));
  return p*p*(3-2*p)*(comfort?.78:1);
}

// Register the concrete setpiece instead of the global D pursuer. The bone
// is the exact position used by the title and absorbed sequences as well.
function registerCallingVortex(seg,body,anchor,portal,radius,model=false){
  seg.callingVortex={body,anchor,portal,radius,model};
  body.name='calling-old-one-body';
  if(portal)portal.scale.setScalar(.0001);
}
function findCallingVortex(current){
  const seen=new Set();
  // Follow only the current route, never an abandoned branch's haven.
  for(let seg=current,hops=0;seg&&hops<5&&!seen.has(seg);seg=seg.next,hops++){
    seen.add(seg);
    if(seg.deadStub)break;
    if(seg.callingVortex&&seg.group.parent===scene)return {seg,...seg.callingVortex};
  }
  return null;
}
function callingVortexFrame(camera){
  if(curCfg().biome!=='act3_calling'||!curSeg)return null;
  const target=findCallingVortex(curSeg);
  if(!target)return null;
  // An Idle clip can contain scale tracks. Conceal only the Portal bone,
  // after the mixer update, so all four heads, arms and tentacles remain.
  if(target.portal)target.portal.scale.setScalar(.0001);
  const distance=segDistFromPlayer(target.seg,target.seg.len*.72+2);
  const strength=callingVortexStrength(distance,state,reduceMotion||reduceFlashes);
  if(strength<=.005)return null;
  return projectedPortal(camera,target,strength);
}
function projectedPortal(camera,target,strength,position=null){
  const center=position||target.anchor.getWorldPosition(new THREE.Vector3());
  camera.updateMatrixWorld();
  const projected=center.clone().project(camera);
  if(![projected.x,projected.y,projected.z].every(Number.isFinite)||projected.z< -1||projected.z>1)return null;
  // Measure the actual projected aperture size. The shader's inner core
  // extends to ~0.54 of uCoreRad, not the entire gravitational radius.
  const up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1).normalize();
  const edge=center.clone().addScaledVector(up,target.radius).project(camera);
  const visualRadius=Math.abs(edge.y-projected.y)*.5;
  if(!Number.isFinite(visualRadius)||visualRadius<=.0001)return null;
  const core=Math.max(.025,Math.min(.72,visualRadius/.54));
  const outer=Math.max(core*1.5,Math.min(.95,core*1.85));
  const x=(projected.x+1)*.5,y=(projected.y+1)*.5;
  if(x<-outer/camera.aspect||x>1+outer/camera.aspect||y<-outer||y>1+outer)return null;
  return {root:target.body,anchor:center,x,y,amt:strength,time:(t+(state==='skid_turn'?beatT:0))*(reduceMotion?.45:1),dread:.65,core,outer,
    model:target.model,protectBody:true};
}

// Use a reserved temporary camera layer to render a nested track actor,
// without reparenting it or accidentally showing disconnected scenery.
// Three recursively visits children even if the parent's layers don't match.
// Include normally visible lights, including the setpiece's point light.
function withCallingActorLayers(rootScene,camera,roots,draw){
  const layer=1<<30,oldCamera=camera.layers.mask,changes=[],included=new Set();
  for(const root of roots)if(root)root.traverse(node=>included.add(node));
  rootScene.traverse(node=>{
    if(!node.layers)return;
    const old=node.layers.mask;
    const allow=(included.has(node)||node.isLight)&&!!(old&oldCamera);
    const next=(old&~layer)|(allow?layer:0);
    if(next!==old){changes.push([node,old]);node.layers.mask=next;}
  });
  camera.layers.mask=layer;
  try{return draw();}
  finally{
    camera.layers.mask=oldCamera;
    for(const [node,mask] of changes)node.layers.mask=mask;
  }
}
