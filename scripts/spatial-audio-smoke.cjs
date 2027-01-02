// Render the shipped door effect through the actual Web Audio graph. Compare
// energy, not exact PCM samples, across browsers and resamplers.
const assert=require('node:assert/strict');

module.exports=async function spatialAudio(page,freshLive) {
  // Offline DSP is independent of a live level or AudioContext. Keep the
  // native work reachable while rendering, then release the entire browser
  // before exercising the real game bridge.
  await page.evaluate(()=>{
    window.spatialReview=(async()=>{
      const decodeCtx=new OfflineAudioContext(1,1,44100);
      const door=await decodeCtx.decodeAudioData(await (await fetch('assets/audio/door.mp3')).arrayBuffer());
      async function render(channels,x,z,hush=0,volume=1) {
        const ctx=new OfflineAudioContext(channels,door.length,door.sampleRate);
        const mix=new RunSoundscape(ctx,ctx.destination);
        mix.scene=soundScene(LVC[7],1250);
        mix.buffers.set('door',{buffer:door});
        mix.listener={x:0,z:0,right:{x:1,z:0},fwd:{x:0,z:-1}};
        mix.effects.gain.value=volume;
        mix.hush=hush;
        mix.shot('door',.25,0,1,{space:mix.scene.space,x,z});
        window.reviewAudioContext=ctx;
        const pcm=await ctx.startRendering();
        delete window.reviewAudioContext;
        return Array.from({length:channels},(_,i)=>{
          const samples=pcm.getChannelData(i);
          let energy=0;
          for(const sample of samples)energy+=sample*sample;
          return Math.sqrt(energy/samples.length);
        });
      }
      const left=await render(2,-4,-4),right=await render(2,4,-4);
      const [mono]=await render(1,-4,-4),[far]=await render(1,-4,-30);
      const [clear]=await render(1,0,-10),[blocked]=await render(1,10,0);
      const [quiet]=await render(1,-4,-4,.84),[mute]=await render(1,-4,-4,0,0);

      return {left,right,mono,far,clear,blocked,quiet,mute};
    })();
  });
  const offline=await page.evaluate(()=>window.spatialReview);
  console.log('Spatial audio offline:',JSON.stringify(offline));
  // Native OfflineAudioContexts and the software-rendered scene must not
  // share a renderer process with the live decode/level-switch stress.
  page=await freshLive();
  await page.evaluate(()=>{
      // Check the live bridge, with a real chapter, listener, and late decode.
      start(7,false,'act2_1_jacob',{seed:19,offset:1250,debug:true});
      updateRunSound(.016);
      window.reviewSlots=[...runSound.buffers.values()];
  });
  // RAF is suspended for this fixture. Let the browser finish native decodes
  // between synchronous evaluations, without keeping a DevTools call pending.
  await page.waitForFunction(()=>window.reviewSlots.length>0 &&
    window.reviewSlots.every(slot=>slot.buffer||slot.failed),null,{polling:50,timeout:60000});
  const session=await page.evaluate(()=>{
      if(window.reviewSlots.some(slot=>slot.failed))throw Error('Spatial audio decode failed');
      delete window.reviewSlots;
      runSound.eventIndex=1; // door
      runSound.untilEvent=0;
      updateRunSound(.016);
      const live=debugSnapshot().audio;
      pauseGame();updateRunSound(.016);
      const pausedCounts=runSound.counts();
      resumeGame();exitToMenu();updateRunSound(.016);
      const menu=runSound.counts();
      return {live,pausedCounts,menu};
  });
  const result={...offline,...session};
  console.log('Spatial audio:',JSON.stringify(result));
  const {left,right,mono,far,clear,blocked,quiet,mute,live,pausedCounts,menu}=result;
  assert.ok(left[0]>left[1]*2 && right[1]>right[0]*2);
  assert.ok(mono>0 && far>0 && far<mono*.5);
  assert.ok(blocked>0 && blocked<clear*.5);
  assert.ok(quiet>0 && quiet<mono*.2);
  assert.equal(mute,0);
  assert.ok(live.spatial===1 && live.shots<=7 && live.peak>=4);
  assert.equal(pausedCounts.spatial+pausedCounts.shots,0);
  assert.equal(menu.spatial+menu.shots+menu.loops,0);
  return result;
};
