// Presentation only: no ownership of movement, spawns, damage or dread.
const HORROR_CUES = Object.freeze({
  ch1_alley: {
    omen: {pt:'Os passos atrás de você parecem se multiplicar.',en:'The footsteps behind you seem to multiply.'},
    climax: {pt:'Por um instante, o beco parece não ter saída.',en:'For a moment, the alley seems to have no end.'}
  },
  ch2_to_school: {
    omen: {pt:'O caminho para a escola parece estranhamente familiar.',en:'The road to school feels strangely familiar.'},
    climax: {pt:'O silêncio da escola não parece natural.',en:'The silence of the school feels unnatural.'}
  },
  ch3_police_escape: {
    omen: {pt:'As sirenes já não parecem vir de uma única rua.',en:'The sirens no longer seem to come from one street.'},
    climax: {pt:'A mata é a única direção que ainda parece livre.',en:'The woods are the only direction that still seems open.'}
  },
  act2_1_jacob: {
    omen: {pt:'Você reconhece o corredor, mas não se lembra de onde.',en:'You recognize the corridor, but cannot remember where from.'},
    climax: {pt:'As paredes parecem esconder outra lembrança.',en:'The walls seem to conceal another memory.'}
  },
  act2_4_cracks: {
    omen: {pt:'Há algo errado com a distância entre as coisas.',en:'Something is wrong with the distance between things.'},
    climax: {pt:'Até a próxima curva parece impossível de reconhecer.',en:'Even the next bend seems impossible to recognize.'}
  },
  act3_2_swamp_escape: {
    omen: {pt:'A água se move mesmo quando o vento cessa.',en:'The water moves even when the wind stops.'},
    climax: {pt:'A presença atrás de você não ficou no pântano.',en:'The presence behind you did not stay in the swamp.'}
  },
  act4_2_twisted: {
    omen: {pt:'A ala parece obedecer a uma ordem que você não entende.',en:'The ward seems to follow an order you cannot understand.'},
    climax: {pt:'As lembranças e o corredor começam a se confundir.',en:'Memories and the corridor begin to blur together.'}
  },
  act4_3_courtyard: {
    omen: {pt:'O céu aberto não trouxe a sensação de liberdade.',en:'The open sky brought no feeling of freedom.'},
    climax: {pt:'O pátio parece menor a cada passo.',en:'The courtyard seems smaller with every step.'}
  },
  act4_finale: {
    omen: {pt:'Cada caminho parece levar de volta à mesma lembrança.',en:'Every path seems to lead back to the same memory.'},
    climax: {pt:'A presença antiga já não está apenas atrás de você.',en:'The ancient presence is no longer only behind you.'}
  },
  act2_2_frost: {
    omen: {pt:'O relógio ainda marca três e quinze.',en:'The clock still reads a quarter past three.'},
    climax: {pt:'A chave está do lado de fora.',en:'The key is on the outside.'}
  },
  act4_4_shore: {
    omen: {pt:'A maré acompanha a sua respiração.',en:'The tide follows your breathing.'},
    climax: {pt:'A luz do farol parou em você.',en:'The beam has stopped on you.'}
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
function horrorDirectorSupportsChapter(chapter){return Object.hasOwn(HORROR_CUES,chapter);}
const HORROR_PRESENTATION = Object.freeze({
  calm: [0,1], omen:[.045,1.04], pressure:[.075,1.10], relief:[0,.86], climax:[.10,1.12]
});
class HorrorDirector {
  constructor() { this.reset(); }
  reset(bookmark=null) {
    this.chapter=bookmark?.chapter ?? null; this.phase='calm'; this.dwell=0; this.vignette=0; this.audio=1;
    this.cue=null; this.cueTime=0; this.seen=new Set(bookmark?.seen); this.lastDread=0; this.atmosphere=0;
    this.beat=null; this.lastBeat=bookmark?.lastBeat ?? null;
    this.age=0; this.wait=10; this.sinceEncounter=0; this.rest=0;
    this.shade=0; this.hush=0; this.deferAmbient=false;
  }
  get adaptive() {
    return this.chapter!=='act4_finale' && this.chapter!=='act2_4_cracks';
  }
  checkpoint() {
    // Keep history, but never resume a transient effect or a collision on retry.
    if(!this.chapter || !this.adaptive)return null;
    return {chapter:this.chapter,seen:[...this.seen],lastBeat:this.lastBeat};
  }
  pace(dt,{encounter,recovering,sprinting,protectedArea,random}) {
    this.sinceEncounter=encounter ? 0 : this.sinceEncounter+dt;
    this.rest=Math.max(0,this.rest-dt,recovering ? 3 : 0,sprinting ? 2 : 0);
    const resting=this.rest>0 || this.phase==='relief';
    const blocked=resting || protectedArea || this.cue || this.lastDread>=.65 || this.phase==='climax';
    this.wait=Math.max(0,this.wait-dt);
    if(this.beat){
      // Fade out from the current strength if another moment takes priority.
      if(blocked)this.age=Math.max(this.age,4-this.age);
      this.age+=dt;
      if(this.age>=4)this.beat=null;
    }else if(!blocked && !this.wait && this.sinceEncounter>=1){
      const shade=this.lastBeat ? this.lastBeat==='hush' : random()<.5;
      this.beat=this.lastBeat=shade ? 'shade' : 'hush';
      this.age=0;
      this.wait=17+random()*7;
    }
    // One slow, symmetric swell. Never add fog, change visibility range or pan
    // towards a lane. Leave footsteps, pursuit warnings and dialogue intact.
    const strength=this.beat ? Math.sin(Math.PI*this.age/4)**2 : 0;
    this.shade=this.beat==='shade' ? strength : 0;
    this.hush=strength*(this.beat==='hush' ? .84 : .46);
    this.deferAmbient=!!(this.beat || resting || this.cue);
  }
  snapshot(comfort=false,visible=true) {
    return {chapter:this.chapter,phase:this.phase,dread:this.lastDread,
      beat:visible?this.beat:null,shade:visible&&!comfort?this.shade:0,hush:visible?this.hush:0,
      lastBeat:this.lastBeat,rest:this.rest,sinceEncounter:this.sinceEncounter,
      vignette:visible?(comfort?0:this.vignette):0,audio:visible?this.audio:1,
      cue:visible?this.cue:null,atmosphere:visible?this.atmosphere*(comfort ? .68 : 1):0};
  }
  update(dt,{chapter,active=true,paused=false,dread=0,distance=0,pathDistance=distance,goal=1,profile=null,comfort=false,funnel=false,
    encounter=false,recovering=false,sprinting=false,protectedArea=false,random=()=>.5}={}) {
    if (!horrorDirectorSupportsChapter(chapter)) { this.reset(); return this.snapshot(comfort,false); }
    if (this.chapter!==chapter) { this.reset(); this.chapter=chapter; }
    if (!active || paused) return this.snapshot(comfort,false);
    dt=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0));
    dread=Math.max(0,Math.min(1,Number.isFinite(dread)?dread:0));
    pathDistance=Number.isFinite(pathDistance)?Math.max(0,pathDistance):0;
    const progress=goal>0?Math.max(0,Math.min(1,pathDistance/goal)):0;
    const alley=chapter==='ch1_alley', calling=chapter==='act3_1_calling', shutter=chapter==='act2_2_shutter';
    const protectedIntro=calling&&pathDistance<200;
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
    if(!alley){
      // Add a low-amplitude environmental response to existing scene weather.
      // Physical path distance prevents collectible score from skipping beats.
      const phasePressure={calm:0,omen:.25,pressure:.68,relief:.10,climax:1}[this.phase];
      const p=calling?Math.max(0,Math.min(1,(pathDistance-200)/1800)):Math.max(0,Math.min(1,(progress-.12)/.73));
      const target=protectedIntro?0:Math.min(1,p*.58+phasePressure*.42);
      this.atmosphere+=(target-this.atmosphere)*(1-Math.exp(-dt*.65));
    }
    // Scripted road surprises and the Cracks mix retain their existing timing.
    if(this.adaptive){
      this.pace(dt,{encounter,recovering,sprinting,random,
        protectedArea:protectedArea || protectedIntro || pathDistance<150 || funnel || progress>=.85});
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
function resetHorrorDirector(bookmark) { horrorDirector.reset(bookmark); syncHorrorCue(null); }
function horrorDirectorStats() { return horrorDirector.snapshot(!!(reduceMotion||reduceFlashes),state==='play'&&!paused); }
