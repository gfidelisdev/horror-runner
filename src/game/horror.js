// Presentation only: no ownership of movement, spawns, damage or dread.
const HORROR_CUES = Object.freeze({
  ch1_alley: {
    omen: {pt:'Os passos atrás de você parecem se multiplicar.',en:'The footsteps behind you seem to multiply.'},
    climax: {pt:'Por um instante, o beco parece não ter saída.',en:'For a moment, the alley seems to have no end.'}
  },
  act2_2_shutter: {
    omen: {pt:'A névoa esconde lugares que você reconhece.',en:'The mist conceals places you recognize.'},
    climax: {pt:'A ilha inteira parece prender a respiração.',en:'The entire island seems to hold its breath.'}
  },
  act3_1_calling: {
    omen: {pt:'O barulho da cidade desaparece entre as árvores.',en:'The sounds of the city fade among the trees.'},
    climax: {pt:'A mata ficou silenciosa demais.',en:'The forest has grown too quiet.'}
  },
  act4_1_ward: {
    omen: {pt:'Os olhos atrás das portas parecem acompanhar você.',en:'The eyes behind the doors seem to follow you.'},
    climax: {pt:'A ala parece se repetir como uma memória.',en:'The ward seems to repeat like a memory.'}
  }
});
const HORROR_PRESENTATION = Object.freeze({
  calm: [0,1], omen:[.045,1.04], pressure:[.075,1.10], relief:[0,.86], climax:[.10,1.12]
});
class HorrorDirector {
  constructor() { this.reset(); }
  reset() {
    this.chapter=null; this.phase='calm'; this.dwell=0; this.vignette=0; this.audio=1;
    this.cue=null; this.cueTime=0; this.seen=new Set(); this.lastDread=0; this.atmosphere=0;
  }
  snapshot(comfort=false,visible=true) {
    return {chapter:this.chapter,phase:this.phase,dread:this.lastDread,
      vignette:visible?(comfort?0:this.vignette):0,audio:visible?this.audio:1,
      cue:visible?this.cue:null,atmosphere:visible?this.atmosphere*(comfort ? .68 : 1):0};
  }
  update(dt,{chapter,active=true,paused=false,dread=0,distance=0,pathDistance=distance,goal=1,profile=null,comfort=false,funnel=false}={}) {
    if (!Object.hasOwn(HORROR_CUES,chapter)) { this.reset(); return this.snapshot(comfort,false); }
    if (this.chapter!==chapter) { this.reset(); this.chapter=chapter; }
    if (!active || paused) return this.snapshot(comfort,false);
    dt=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0));
    dread=Math.max(0,Math.min(1,Number.isFinite(dread)?dread:0));
    pathDistance=Number.isFinite(pathDistance)?Math.max(0,pathDistance):0;
    const progress=goal>0?Math.max(0,Math.min(1,pathDistance/goal)):0;
    const alley=chapter==='ch1_alley', calling=chapter==='act3_1_calling', shutter=chapter==='act2_2_shutter';
    const protectedIntro=calling&&pathDistance<350;
    this.lastDread=dread; this.dwell+=dt;
    this.cueTime=Math.max(0,this.cueTime-dt);
    if (!this.cueTime) this.cue=null;
    let next='calm';
    if(protectedIntro)next='calm';
    else if ((alley&&funnel)||(progress>=.85&&dread>=.58)||(calling&&pathDistance>=2000&&dread>.48)) next='climax';
    else if (dread>=.65 || (this.phase==='pressure' && dread>.49)) next='pressure';
    else if ((['pressure','climax'].includes(this.phase) && dread<=.49) ||
        (this.phase==='relief' && this.dwell<5 && dread<.60)) next='relief';
    else if (pathDistance>120 && (dread>=.35 || profile==='clean_stalk' || (alley&&progress>.28) || (calling&&pathDistance>=1000) || (shutter&&progress>.32))) next='omen';
    if (next!==this.phase && (this.dwell>=2 || dread>=.85)) {
      this.phase=next; this.dwell=0;
      const cue=HORROR_CUES[chapter][next];
      if (cue && !this.seen.has(next)) {
        this.seen.add(next); this.cue=cue; this.cueTime=3.5;
      }
    }
    const [v,a]=HORROR_PRESENTATION[this.phase];
    const k=1-Math.exp(-dt*2);
    this.vignette+=(v-this.vignette)*k; this.audio+=(a-this.audio)*k;
    // A visible daylight-to-overcast arc independent of lucky low dread.
    // At the physical funnel the atmosphere is strongest even with rings.
    if(alley){
      const p=Math.max(0,Math.min(1,(progress-.12)/.76));
      const baseline=p*p*(3-2*p)*.77;
      const pressure=this.phase==='climax' ? .2 : this.phase==='pressure' ? .13 : this.phase==='omen' ? .06 : this.phase==='relief' ? -.10 : 0;
      const target=funnel?1:Math.max(0,Math.min(.90,baseline+pressure));
      this.atmosphere+=(target-this.atmosphere)*(1-Math.exp(-dt*.55));
    }
    if(shutter||calling){
      // Add a low-amplitude environmental response to existing scene weather.
      // Physical path distance prevents collectible score from skipping beats.
      const phasePressure={calm:0,omen:.25,pressure:.68,relief:.10,climax:1}[this.phase];
      const p=calling?Math.max(0,Math.min(1,(pathDistance-350)/1650)):Math.max(0,Math.min(1,(progress-.12)/.73));
      const target=protectedIntro?0:Math.min(1,p*.58+phasePressure*.42);
      this.atmosphere+=(target-this.atmosphere)*(1-Math.exp(-dt*.65));
    }
    return this.snapshot(comfort);
  }
}
const horrorDirector=new HorrorDirector();
function syncHorrorCue(cue) {
  const el=document.getElementById('horrorCue');
  if (!el) return;
  const content=cue?(LANG==='pt-BR'?cue.pt:cue.en):'';
  if (el.textContent!==content) el.textContent=content;
  el.hidden=!content;
}
function resetHorrorDirector() { horrorDirector.reset(); syncHorrorCue(null); }
function horrorDirectorStats() { return horrorDirector.snapshot(!!(reduceMotion||reduceFlashes),state==='play'&&!paused); }
