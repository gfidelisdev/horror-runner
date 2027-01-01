// Optional short bursts for lane runners. Existing free-roam stamina is separate.
const RUNNER_SPRINT = Object.freeze({duration:2.4,recovery:4.5,boost:.55,maxBonus:12,panicRate:.095,startLimit:.78,panicCap:.94});
// Rapid push-off, then ease back into the normal speed curve.
function sprintResponse(dt,burst,cooldown){
  if(burst>0)return 1-Math.exp(-12*dt);
  if(cooldown>RUNNER_SPRINT.recovery-.42)return 1-Math.exp(-8*dt);
  return Math.min(1,dt*2);
}
// When a low frame rate skips the entire collision interval, check the
// crossed plane too. Keep the usual contact window everywhere else.
function runnerContact(ds,halfDepth,travel){
  return Math.abs(ds)<halfDepth || (ds<=-halfDepth && ds+travel>=halfDepth);
}
function sprintModeSupported(cfg) {
  return !!cfg&&!cfg.freeRoam&&!cfg.flight&&!cfg.freefall;
}
class RunnerSprint {
  constructor(){this.reset();}
  reset(){this.remaining=0;this.cooldown=0;this.active=false;}
  request({enabled=false,blocked=false,dread=1}={}){
    if(!enabled||blocked||this.active||this.cooldown>0||!Number.isFinite(dread)||dread>=RUNNER_SPRINT.startLimit)return false;
    this.remaining=RUNNER_SPRINT.duration;this.active=true;return true;
  }
  cancel(){
    if(this.active){this.remaining=0;this.active=false;this.cooldown=RUNNER_SPRINT.recovery;}
  }
  step(dt,{enabled=false,blocked=false,base=0,dread=0}={}){
    dt=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0));
    if(!enabled){this.cancel();return {bonus:0,panic:0};}
    if(blocked)this.cancel();
    if(!this.active){
      this.cooldown=Math.max(0,this.cooldown-dt);
      if(this.cooldown<1e-8)this.cooldown=0;
      return {bonus:0,panic:0};
    }
    const activeDt=Math.min(dt,this.remaining);
    this.remaining=Math.max(0,this.remaining-activeDt);
    const bonus=Math.min(RUNNER_SPRINT.maxBonus,Math.max(0,Number.isFinite(base)?base:0)*RUNNER_SPRINT.boost);
    const panic=Math.max(0,Math.min(RUNNER_SPRINT.panicRate*activeDt,RUNNER_SPRINT.panicCap-(Number.isFinite(dread)?dread:1)));
    if(this.remaining<1e-8){this.cancel();this.cooldown=Math.max(0,this.cooldown-(dt-activeDt));}
    return {bonus:dt>0?bonus*(activeDt/dt):0,panic};
  }
  status({enabled=false,blocked=false,dread=1}={}){
    if(!enabled)return 'hidden';
    if(this.active)return 'active';
    if(this.cooldown>0)return 'recover';
    if(!Number.isFinite(dread)||dread>=RUNNER_SPRINT.startLimit)return 'panic';
    return blocked?'blocked':'ready';
  }
}
const runnerSprint=new RunnerSprint();
function runnerSprintContext(){
  const enabled=state==='play'&&!paused&&sprintModeSupported(curCfg());
  const blocked=!curSeg||curSeg.type==='haven'||slide>0||stumbleT>0||slow>0;
  return {enabled,blocked,dread};
}
function requestRunnerSprint(){
  const ctx=runnerSprintContext();
  if(py>.05)ctx.blocked=true; // no mid-air activation
  const accepted=runnerSprint.request(ctx);
  if (accepted) recordRunAction('sprint');
  syncRunnerSprintHud();
  return accepted;
}
function syncRunnerSprintHud(show=true){
  const el=document.getElementById('runnerSprintBtn');
  if(!el)return;
  const ctx=runnerSprintContext();
  if(!runnerSprint.active&&py>.05)ctx.blocked=true;
  const status=show?runnerSprint.status(ctx):'hidden';
  el.hidden=status==='hidden';
  if(el.hidden)return;
  el.disabled=status!=='ready';
  el.dataset.status=status;
  const seconds=Math.ceil(status==='active'?runnerSprint.remaining:runnerSprint.cooldown);
  const key={ready:'sprintReady',active:'sprintActive',recover:'sprintRecovery',panic:'sprintPanic',blocked:'sprintBlocked'}[status];
  const suffix=typeof lastInputMode!=='undefined'?(lastInputMode==='touch'?'':lastInputMode==='gp'?' · LT/L3':' · Shift'):' · Shift';
  let label=tUI(key)+(status==='active'||status==='recover'?' · '+seconds+'s':status==='ready'?suffix:'');
  if(curCfg().biome==='dream_frost'){
    const hurtTime=Math.max(stumbleT,slow,0);
    if(status==='panic')label=tUI('frostPanic');
    if(status==='blocked'){
      if(hurtTime>0)label=tUI('frostHurt')+' · '+Math.ceil(hurtTime)+'s';
      else if(slide>0)label=tUI('frostSlide');
      else if(py>.05)label=tUI('frostAir');
      else label=tUI('frostEnd');
    }
    const fraction=status==='recover'?1-runnerSprint.cooldown/RUNNER_SPRINT.recovery:
      status==='active'?runnerSprint.remaining/RUNNER_SPRINT.duration:null;
    if(fraction!==null){
      const fill=Math.round(fraction*100)+'%';
      if(el.style.getPropertyValue('--sprint-fill')!==fill)el.style.setProperty('--sprint-fill',fill);
    }else if(el.style.getPropertyValue('--sprint-fill'))el.style.removeProperty('--sprint-fill');
  }else if(el.style.getPropertyValue('--sprint-fill'))el.style.removeProperty('--sprint-fill');
  if(el.textContent!==label)el.textContent=label;
}
