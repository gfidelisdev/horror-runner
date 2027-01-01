// Runner encounter pacing. Presentation, input physics and the special modes
// remain independent. Distances are physical track coordinates, not ring score.
const RUNNER_RECOVERY_SECONDS = .82;
const RUNNER_PLAYER_MARGIN = .55;
const RUNNER_JUMP_CLEARANCE = 1.20; // conservative for the 9.2m/s jump at dt<=.05
const RUNNER_DUCK_CLEARANCE = .85; // crouched player top .75 + clearance
function normalizeRunnerLaneIndex(value,count){
  return Number.isFinite(value)?Math.max(0,Math.min(count-1,Math.round(value))):Math.floor(count/2);
}
function supportsRunnerPacing(cfg){
  return !!cfg&&!cfg.flight&&!cfg.freefall&&!cfg.freeRoam&&!cfg.graphMap&&!cfg.editorLevel;
}
function physicalRunnerTargetSpeed(cfg,d,goal,presetSpeed=1,forkSpeed=1){
  d=Math.max(0,d);
  const finale=cfg.biome==='act4_finale';
  const base=cfg.biome==='act3_calling'&&d<200?6.5:
    supportsRunnerPacing(cfg)&&!finale&&cfg.biome!=='dream_cracks'&&
    (typeof usesClassicArt!=='function'||!usesClassicArt())?Math.max(cfg.base,cfg.biome==='dream_shutter'?15.4:18):cfg.base;
  const boost=cfg.maxBoost!=null?cfg.maxBoost:finale?22.5:11;
  const intro=!finale&&d<300?.88+.12*d/300:1;
  const ramp=Math.min(1,Math.max(0,(d-(finale?100:250))/Math.max(1200,goal*(finale?.82:.75))));
  const surge=finale?Math.pow(Math.max(0,(d-2500)/2500),1.4)*3.5:0;
  return Math.min(finale?43:cfg.flight?36:26.5,(base*intro+boost*ramp+surge)*forkSpeed*presetSpeed);
}
function runnerPacingSpec(cfg,{distance,score=distance,currentSpeed=0,preset={speedMult:1,gapMult:1},profile=null}){
  const finale=cfg.biome==='act4_finale',early=distance<(finale?120:300);
  const fraction=Math.min(1,Math.max(0,(distance-(finale?120:300))/(finale?2600:1400)));
  const at=Math.max(distance,score);
  // Requested density is based on normal speed, so Story's wider and
  // Nightmare's tighter spacing don't cancel their speed modifiers.
  const normalSpeed=Math.max(cfg.base||12,physicalRunnerTargetSpeed(cfg,at,cfg.goal,1,profile?.speedMult||1));
  const legacyGap=early?Math.max(finale?26:34,normalSpeed*(finale?1.35:1.85)):
    Math.max(finale?18:22,normalSpeed*(finale?1.16-.36*fraction:1.45-.33*fraction));
  const desiredGap=legacyGap*(preset.gapMult||1)*(profile?.spawnGapMult||1);
  // A generated stretch may be entered during fast_rush or an optional
  // burst even if neither is active when the mesh is created.
  const fast=Math.max(physicalRunnerTargetSpeed(cfg,at,cfg.goal,preset.speedMult||1,1.16),
    physicalRunnerTargetSpeed(cfg,at,cfg.goal,preset.speedMult||1,profile?.speedMult||1));
  const recoverySpeed=Math.max(currentSpeed,fast+Math.min(RUNNER_SPRINT.maxBonus,fast*RUNNER_SPRINT.boost));
  const gapFactor=preset.gapMult||1;
  const recoverySeconds=gapFactor>1?1.15:gapFactor<1?RUNNER_RECOVERY_SECONDS:.92;
  const recoveryGap=recoverySpeed*recoverySeconds;
  const minSpeed=Math.max(6,physicalRunnerTargetSpeed(cfg,at,cfg.goal,preset.speedMult||1,.94)*.88);
  return {early,fraction,desiredGap,recoverySpeed,recoveryGap,recoverySeconds,minSpeed,
    minGap:Math.max(desiredGap,recoveryGap+2)};
}
function runnerEncounterPosition(seg,preferred,spec){
  const previous=seg.pacingAnchor;
  if(!previous)return preferred;
  // Adjust within the segment rather than rounding every requested gap to
  // a multiple of 24m. Leave a clear margin before each segment boundary.
  // The continuous Frost route can use more of a tile at running speed.
  // The recovery distance between contacts is independent of this margin.
  const edge=seg.frostIndex!==undefined?4.8:Math.min(seg.len*.32,8);
  const minLocal=seg.isBranchStart?seg.len*.60:edge;
  const maxLocal=seg.len-edge*.75;
  const required=Math.max(previous.center+spec.minGap,previous.end+spec.recoveryGap+2);
  const local=Math.max(minLocal,required-seg.trackStart);
  return local<=maxLocal+1e-8?Math.min(local,maxLocal):null;
}
function runnerCanSpawn(seg,center,spec){
  const previous=seg.pacingAnchor;
  return !previous||(center-previous.center+1e-7>=spec.minGap&&
      center-previous.end-2+1e-7>=spec.recoveryGap);
}
function runnerHazardBounds(o){
  const b=o.pacingBounds||o;
  const span=o.hd+.35;
  return {o,start:o.s-span,end:o.s+span,x:b.x,hw:b.hw,yb:b.yb,yt:b.yt,
    // Only a known motion envelope can be treated as fixed geometry.
    reactive:!!o.upd&&!o.pacingBounds};
}
function runnerJumpWindow(height){
  // Worst supported simulation step, same semi-implicit integration as main.
  let y=0,v=9.2,n=0;
  for(let step=0;step<16;step++){
    v-=27*.05;y=Math.max(0,y+v*.05);
    if(y>=height)n++;
  }
  return Math.max(0,(n-1)*.05);
}
function runnerRowOptions(row,lanes,spec){
  if(row.some(h=>h.reactive))return [];
  const options=[];
  for(const x of lanes){
    const hits=row.filter(h=>Math.abs(h.x-x)<h.hw+RUNNER_PLAYER_MARGIN);
    if(!hits.length)options.push({x,action:'stand'});
    else{
      const duration=(Math.max(...hits.map(h=>h.end))-Math.min(...hits.map(h=>h.start)))/spec.minSpeed;
      const height=Math.max(...hits.map(h=>h.yt));
      if(hits.every(h=>h.o.kind!=='spikes'&&h.o.kind!=='chain_hook')&&height<=RUNNER_JUMP_CLEARANCE&&duration<=runnerJumpWindow(height))options.push({x,action:'jump'});
      if(hits.every(h=>h.o.kind!=='spikes'&&h.yb>=RUNNER_DUCK_CLEARANCE)&&duration<=.70)options.push({x,action:'duck'});
    }
  }
  return options;
}
// Solve a small encounter, not the full game. Rows with known collision
// volumes have a conservative lane/action witness. Moving attackers without
// a fixed envelope stay as individual reactive encounters, never stacked.
function planRunnerEncounter(obstacles,lanes,spec){
  const hazards=obstacles.map(runnerHazardBounds).sort((a,b)=>a.start-b.start);
  const rows=[];
  for(const hazard of hazards){
    const prev=rows[rows.length-1];
    if(prev&&hazard.start<=prev.end+.15){
      prev.hazards.push(hazard);prev.end=Math.max(prev.end,hazard.end);
    }else rows.push({start:hazard.start,end:hazard.end,hazards:[hazard]});
  }
  const accepted=[],removed=new Set();
  for(const row of rows){
    let hs=row.hazards;
    const reactive=hs.filter(h=>h.reactive);
    if(reactive.length){
      // Retain the authored moving threat; remove only overlapping threats.
      for(const h of hs)if(h!==reactive[0])removed.add(h.o);
      hs=[reactive[0]];
    }
    let options=runnerRowOptions(hs,lanes,spec);
    if(!reactive.length&&!options.length){
      // Minimize removed obstacles, rather than always hollowing the center.
      const candidates=lanes.map(x=>({x,hits:hs.filter(h=>Math.abs(h.x-x)<h.hw+RUNNER_PLAYER_MARGIN)}));
      candidates.sort((a,b)=>a.hits.length-b.hits.length||Math.abs(a.x)-Math.abs(b.x));
      const blockers=new Set(candidates[0].hits);
      for(const h of blockers)removed.add(h.o);
      hs=hs.filter(h=>!blockers.has(h));options=runnerRowOptions(hs,lanes,spec);
    }
    if(!hs.length)continue;
    const start=Math.min(...hs.map(h=>h.start)),end=Math.max(...hs.map(h=>h.end));
    const prev=accepted[accepted.length-1];
    if(prev&&start-prev.end<spec.recoveryGap){
      const shared=prev.options.filter(a=>a.action==='stand'&&options.some(b=>b.action==='stand'&&b.x===a.x));
      if(!shared.length){
        for(const h of hs)removed.add(h.o);
        continue;
      }
      // Closely grouped rows must share one reachable standing lane, not
      // independently claim that incompatible left/right paths are safe.
      prev.options=shared;options=shared;
    }
    accepted.push({start,end,center:(start+end)*.5,options,reactive:!!reactive.length});
  }
  return {removed:[...removed],rows:accepted};
}
function recordRunnerEncounter(seg,plan,remaining,lanes){
  if(!plan.rows.length)return;
  const last=plan.rows[plan.rows.length-1],prev=seg.pacingAnchor;
  const center=lanes[Math.floor(lanes.length/2)];
  const centerThreat=remaining.some(o=>{
    const h=runnerHazardBounds(o);
    return h.reactive||Math.abs(h.x-center)<h.hw+RUNNER_PLAYER_MARGIN;
  });
  // Copy immutable history down each physical branch; no global spawn
  // cursor affected by generating (or abandoning) a different branch.
  seg.pacingAnchor=Object.freeze({center:seg.trackStart+last.center,end:seg.trackStart+last.end,
    centerSafeStreak:centerThreat?0:(prev?.centerSafeStreak||0)+1});
}
