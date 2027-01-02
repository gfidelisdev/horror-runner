// Helper: project a 3D world position (x, z) onto the nearest track segment for GTA-style free roam
function projectFreeRoamToTrack(wx, wz) {
  let bestSeg = null, bestS = 0, bestD2 = Infinity, bestSm = null;
  for (let i = 0; i < segs.length; i++) {
    const sg = segs[i];
    if (sg.deadStub) continue;
    const sp = sg.samples;
    for (let j = 0; j < sp.length; j++) {
      const dx = wx - sp[j].pos.x, dz = wz - sp[j].pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestSeg = sg;
        bestS = Number.isFinite(sp[j].s) ? sp[j].s : sg.len*j/(sp.length-1);
      }
    }
  }
  if (!bestSeg) return null;
  // Refine s along the best segment locally
  const smRough = bestSeg.sample(bestS);
  const dx0 = wx - smRough.pos.x, dz0 = wz - smRough.pos.z;
  const along = dx0 * smRough.fwd.x + dz0 * smRough.fwd.z;
  bestS = Math.max(0, Math.min(bestSeg.len, bestS + along));
  if (!Number.isFinite(bestS)) return null;
  bestSm = bestSeg.sample(bestS);
  const lat = (wx - bestSm.pos.x) * bestSm.right.x + (wz - bestSm.pos.z) * bestSm.right.z;
  return { seg: bestSeg, s: bestS, lat, sm: bestSm };
}

// A chapter change can leave stale motion components. Start from rest on
// the current segment if either velocity or the world position is invalid.
function stepFreeRoamMotion(dt,forward,lateral,yaw,maxSpeed,vx,vz){
  const angle=Number.isFinite(yaw)?yaw:0;
  const c=Math.cos(angle),s=Math.sin(angle);
  const length=Math.hypot(forward,lateral);
  const scale=length>0 ? maxSpeed/length : 0;
  const mx=(lateral*c-forward*s)*scale;
  const mz=(-forward*c-lateral*s)*scale;
  const response=Math.min(1,dt*(length>0?12:14));
  const keep=1-response;
  const x=(Number.isFinite(vx)?vx:0)*keep+mx*response;
  const z=(Number.isFinite(vz)?vz:0)*keep+mz*response;
  return {x,z,speed:Math.hypot(x,z),yaw:Math.atan2(-mx,-mz)};
}

window.addEventListener('error', e => {
  console.warn('[OldOneHunts][runtime]', { lv: LV, state, msg: e.message, file: e.filename, line: e.lineno });
});
window.addEventListener('unhandledrejection', e => {
  console.warn('[OldOneHunts][promise]', { lv: LV, state, reason: e.reason });
});

// The first street frames after a freefall preview can have a non-finite
// view or actor orientation even with a valid runner and track sample.
// Never feed camera state back into player motion, lane choice or track yaw.
function recoverSchoolView(){
  const actor=P.quaternion;
  if(!Number.isFinite(actor.x+actor.y+actor.z+actor.w)){
    P.rotation.set(0,curYaw,0,'XYZ');
  }
  const p=cam.position,q=cam.quaternion;
  if(Number.isFinite(p.x+p.y+p.z+q.x+q.y+q.z+q.w))return;
  const frame=curSeg.sample(segS),eye=frame.pos.clone();
  eye.addScaledVector(frame.right,FP?px:px*.55);
  eye.addScaledVector(frame.fwd,FP?.2:-6.2);
  eye.y+=FP?eyeY+py:3.3+py*.3;
  const look=frame.pos.clone().addScaledVector(frame.right,FP?px*.85:px*.3);
  look.addScaledVector(frame.fwd,FP?13:9);
  look.y+=FP?eyeY+py-.52:1.4;
  const blend=Number.isFinite(camB)?camB*camB*(3-2*camB):1;
  const intro=frame.pos.clone().addScaledVector(frame.right,2.5).addScaledVector(frame.fwd,6.5);
  const focus=frame.pos.clone().addScaledVector(frame.fwd,-10);
  intro.y+=2.3;focus.y+=4.2;
  cam.position.copy(intro).lerp(eye,blend);
  cam.up.set(0,1,0);
  cam.quaternion.identity();
  cam.lookAt(focus.lerp(look,blend));
}

// Main simulation loop (update), scene initialization, and animation frame driver
function update(dt) {
  if (isDebugOpen()) return;
  if (typeof pollGamepad === 'function') pollGamepad();
  if (typeof syncHudVisibility === 'function') syncHudVisibility();
  if (typeof updateTutorial === 'function') updateTutorial(dt);
  if (typeof updateForkStretch === 'function') updateForkStretch(dt);
  updateRunSound(dt);
  if(paused||state!=='play'||!sirensRoad(curCfg()))clearSirensControls();
  if (paused || state === 'video_cutscene') {
    clearOrdinaryBranchControls();
    clearSchoolControls();
    syncHorrorCue(null);
    if (typeof syncMemoryCue === 'function') syncMemoryCue(null);
    if (typeof stopFlightAudio === 'function') stopFlightAudio();
    if (typeof updatePursuerAudio === 'function') updatePursuerAudio(0, false);
    return;
  }
  if(state==='sirens_capture'){updateSirensCapture(dt);return;}
  if(state==='dead'&&sirensCapture){deathT+=dt;return;}
  if(state==='sirens_intro'){
    updateSirensOpening(dt);
    return;
  }
  if(state==='final_scene'){
    if (typeof syncMemoryCue === 'function') syncMemoryCue(null);
    updateFinalScene(dt);
    return;
  }
  if(state==='play')advanceCloudDrift(dt,curCfg().id,reduceMotion);
  if (curCfg().freefall && typeof updateFreefall === 'function') {
    syncHorrorCue(null);
    if (typeof syncMemoryCue === 'function') syncMemoryCue(null);
    if (typeof updatePursuerAudio === 'function') updatePursuerAudio(0, false);
    updateFreefall(dt);
    return;
  }
  if (typeof updateMixers === 'function') updateMixers(dt);
  const play = state === 'play';
  const cfg = curCfg();
  const guardMotion=play&&sprintModeSupported(cfg);
  if(guardMotion)recoverRunnerMotion();
  const isFinale = cfg.biome === 'act4_finale';
  const speedCap = isFinale ? 43.0 : (cfg.flight ? 36.0 : 26.5);
  const forkSpdMult = (typeof activeForkStretch !== 'undefined' && activeForkStretch && activeForkStretch.profile) ? activeForkStretch.profile.speedMult : 1.0;
  const flightDiveNorm = cfg.flight ? Math.max(0, Math.min(1, -flyVy / 9.5)) : 0;
  const diffPreset = typeof getDifficultyPreset === 'function' ? getDifficultyPreset() : { speedMult: 1.0 };
  let target = play
    ? (cfg.flight && typeof getFlightTargetSpeed === 'function'
      ? Math.min(speedCap, getFlightTargetSpeed(dist, GOAL, flightDiveNorm) * forkSpdMult * diffPreset.speedMult)
      : physicalRunnerTargetSpeed(cfg,dist,GOAL,diffPreset.speedMult,forkSpdMult))
    : state === 'title' ? 5 : 0;
  const frozen = state === 'dead' || state === 'beatdown' || state === 'ch2_static' || state === 'cutscene' || state === 'arrest' || state === 'capture' || state === 'finale_capture' || state === 'ending_bed' || state === 'absorbed' || state === 'skid_turn' || state === 'win';
  let mv = 0, freeRoamSprint = false, passedEncounter = false;
  slow -= dt; inv -= dt; stumbleT = Math.max(0, stumbleT - dt);
  // Earn speed only in the existing lane-runner simulation; panic is the
  // same dread that already drives the pursuer, heartbeats and collision risk.
  const burst=runnerSprint.step(dt,{...runnerSprintContext(),base:target});
  target+=burst.bonus;
  if(finalRun&&play)target=finalSpeed(dist,target);
  if (play && cfg.biome === 'dream_frost') {
    const turn=dreamSmooth(1500,1536,dist)*(1-dreamSmooth(1632,1660,dist));
    target*=1-.32*turn-.72*dreamSmooth(2140,2194,dist);
  }
  if(burst.panic>0)dread+=burst.panic;
  shake = Math.max(0, shake - dt * 1.5);
  flash = Math.max(0, flash - dt * 2.2);

  if (cfg.freeRoam) {
    if (play) {
      t += dt;
      const inFwd = (keysDown.w || keysDown.arrowup ? 1 : 0) - (keysDown.s || keysDown.arrowdown ? 1 : 0);
      const inLat = (keysDown.d || keysDown.arrowright ? 1 : 0) - (keysDown.a || keysDown.arrowleft ? 1 : 0);
      const moving = inFwd !== 0 || inLat !== 0;
      crouching = !!keysDown.control && py < .05;
      if (staminaExhausted && stamina >= .18) staminaExhausted = false;
      const sprinting = !!keysDown.shift && !crouching && moving && !staminaExhausted && stamina > 0;
      freeRoamSprint = sprinting && copGrabT <= 0;
      if (sprinting) {
        stamina = Math.max(0, stamina - dt * .095);
        if (stamina <= .001) staminaExhausted = true;
      } else {
        const regen = moving ? (crouching ? .026 : .016) : .034;
        stamina = Math.min(1, stamina + dt * regen);
      }

      if(copGrabT>0)copGrabT=Math.max(0,copGrabT-dt);
      const maxSpeed=copGrabT>0 ? 1.4 : (crouching?10:sprinting?27.5:19.5)*(slow>0 ? .65 : 1);
      if(!Number.isFinite(frX)||!Number.isFinite(frZ)){
        const origin=curSeg.sample(Number.isFinite(segS)?segS:0);
        frX=origin.pos.x;frZ=origin.pos.z;
        frVx=frVz=0;
      }
      if(!Number.isFinite(frYaw))frYaw=curSeg.startYaw;
      if(!Number.isFinite(frCamYaw))frCamYaw=frYaw;
      const motion=stepFreeRoamMotion(dt,inFwd,inLat,frCamYaw,maxSpeed,frVx,frVz);
      frVx=motion.x;frVz=motion.z;speed=motion.speed;
      frX+=motion.x*dt;frZ+=motion.z*dt;

      if (moving) {
        const targetYaw = motion.yaw;
        let dYaw = targetYaw - frYaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        frYaw += dYaw * Math.min(1, dt * 13);

        // Classic GTA camera auto-orbit when turning with A/D (unless manually orbiting with mouse)
        const mouseActive = (document.pointerLockElement === $('c')) || (typeof frMouseDrag !== 'undefined' && frMouseDrag);
        if (!mouseActive && inFwd >= 0) {
          if (inLat !== 0) {
            frCamYaw -= inLat * dt * 1.45;
          } else {
            let dC = frYaw - frCamYaw;
            while (dC > Math.PI) dC -= Math.PI * 2;
            while (dC < -Math.PI) dC += Math.PI * 2;
            frCamYaw += dC * Math.min(1, dt * 2.0);
          }
        }
      }

      // Project world position onto road/woods corridor (supports 90-degree turns & forks seamlessly!)
      const proj = projectFreeRoamToTrack(frX, frZ);
      if (proj) {
        // Measure forward travel before changing the active road or streaming
        // its successors. Walking back or across a parallel road earns no distance.
        const prevSeg=curSeg;
        const forwardEdge=prevSeg.next===proj.seg ||
          (prevSeg.branches && Object.values(prevSeg.branches).includes(proj.seg));
        const advance=proj.seg===prevSeg ? proj.s-segS :
          forwardEdge ? prevSeg.len-segS+proj.s : 0;
        if(advance>0 && advance<35)dist=Math.min(cfg.goal,dist+advance);
        curSeg = proj.seg;
        segS = proj.s;
        if (curSeg !== prevSeg) {
          if (forwardEdge) {
            recordTrackTransition(prevSeg, curSeg);
          } else traversedTrack.length = 0;
          // If player walked naturally into one of prevSeg's branches, mark junction chosen & stream ahead
          if (prevSeg && prevSeg.branches) {
            for (const k in prevSeg.branches) {
              if (prevSeg.branches[k] === curSeg) {
                prevSeg.chosen = true;
              }
            }
          }
          ensureTrackAhead();
        }
        if (dist >= GOAL && curSeg.type !== 'haven' && !havenSpawned) ensureTrackAhead();
        if (curSeg.type === 'haven' && segS >= curSeg.len * .52) win();

        // Generous corridor bounds — open wide at 90-degree junctions/forks so turning feels completely smooth
        const curBio = resolveBiome(cfg.biome, dist);
        const isJunction = curSeg.type === 'turn' || curSeg.type === 'fork' || curSeg.type === 'yfork' || curSeg.type === 'sideexit' || curSeg.type === 'plaza';
        const maxLat = isJunction ? 11.5 : (curBio === 'woods' ? 7.8 : 5.2);
        if (Math.abs(proj.lat) > maxLat) {
          const clampedLat = Math.sign(proj.lat) * maxLat;
          frX = proj.sm.pos.x + proj.sm.right.x * clampedLat;
          frZ = proj.sm.pos.z + proj.sm.right.z * clampedLat;
          px = clampedLat;
        } else {
          px = proj.lat;
        }
      }

      // Police pursuers only spend stamina once the 2.5s start grace period ends
      if (t >= 2.5) {
        if (copExhausted && copStamina >= .48) copExhausted = false;
        copSprinting = !copExhausted && copStamina > 0 && (policeDist > 11 || sprinting);
        if (copSprinting) {
          copStamina = Math.max(0, copStamina - dt * .13);
          if (copStamina <= .001) {
            copExhausted = true;
            copSprinting = false;
          }
        } else {
          copStamina = Math.min(1, copStamina + dt * .14);
        }
      } else {
        copSprinting = false;
      }
    } else {
      frVx *= Math.max(0, 1 - dt * 8);
      frVz *= Math.max(0, 1 - dt * 8);
      speed = 0;
    }
  } else {
    if (play && copGrabT > 0) copGrabT = Math.max(0, copGrabT - dt);
    const response=guardMotion?sprintResponse(dt,burst.bonus,runnerSprint.cooldown):Math.min(1,dt*(frozen?5:2));
    speed += (target - speed) * response;
    const v = copGrabT > 0 ? speed * .15 : speed * (slow > 0 ? .7 : 1);
    mv = v * dt;
    if (play) {
      if(finalRun){
        mv=finalMovement(dist,mv,dt);
        if(finalRun.scene){updateFinalScene(0);return;}
      }
      t += dt;
      // In II.3 the HUD and checkpoint follow the physical runner, including retries.
      dist = cfg.biome==='dream_frost' ? frostDistance(curSeg,segS+mv,GOAL) : dist+mv;
      // Finale saves only when the scripted ocean escape finishes on the beach.
      if (!finalRun && checkpointsEnabled && GOAL > 2000 && supportsCheckpoint(cfg) && _checkpointDist === 0 && dist >= GOAL * 0.5) {
        captureRunCheckpoint();
        const tb = $('tutBanner');
        if(cfg.biome==='dream_frost'){
          const pt=getLang()==='pt-BR';
          frostNotice={kind:'checkpoint',label:'Checkpoint · '+_checkpointDist.toLocaleString(pt?'pt-BR':'en-US')+' m',remaining:2.4};
        }else if (tb) {
          const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
          tb.textContent = pt
            ? `✦ Checkpoint alcançado (${_checkpointDist.toLocaleString('pt-BR')} m)`
            : `✦ Checkpoint reached (${_checkpointDist.toLocaleString('en-US')} m)`;
          tb.classList.add('on');
          scheduleRunTask(() => { if (tb && (!TUT || !TUT.activeKey)) tb.classList.remove('on'); }, 2600);
        }
      }
      if (cfg.timeLimit && !immortal) {
        timeLeft = Math.max(0, timeLeft - dt);
        if (timeLeft <= 0) die(typeof tUI === 'function' ? tUI('dieTimeOut') : 'Time ran out—they cut off every street.', 'pursuer_caught');
      }
    }
  }

  if (!frozen && curSeg && !cfg.freeRoam) {
    segS += mv;
    if(play&&curSeg.sirensChoice&&!curSeg.chosen&&segS>=curSeg.sirensChoice.deadline){
      const junction=curSeg,optional=junction.type==='sideexit';
      const dir=junction.queuedTurn||(optional?0:getRiskierDir(junction));
      clearSirensControls();
      if(dir===junction.police?.side){
        beginSirensCapture(junction,dir);
        return;
      }
      if(junction.police&&junction.police.side!==0)junction.police.root.visible=false;
      if(dir){
        if(!optional)activateForkChoice(junction,dir,!junction.queuedTurn);
        commitTurn(dir);
      }else junction.chosen=true;
    }
    if (curSeg.type === 'graph') {
      const th = $('turnHint'), ex = curSeg.exits || {};
      const hintZone = Math.max(4, curSeg.len - 18);
      if (play && curSeg.isIntersection && segS >= hintZone && (ex.left || ex.right)) {
        const opts = [];
        if (ex.left) opts.push(curSeg.queuedTurn === -1 ? tUI('hintLeftOk') : tUI('hintLeft'));
        if (ex.straight) opts.push(!curSeg.queuedTurn ? tUI('hintStraightOk') : tUI('hintStraight'));
        if (ex.right) opts.push(curSeg.queuedTurn === 1 ? tUI('hintRightOk') : tUI('hintRight'));
        th.textContent = opts.join(' | ');
        th.classList.add('on');
      } else th.classList.remove('on');
      if (segS >= curSeg.len) {
        let nxt = curSeg.queuedTurn === -1 ? ex.left : curSeg.queuedTurn === 1 ? ex.right : ex.straight;
        if (!nxt) {
          if (ex.left && ex.right) { if (play) hurt('wrong_fork'); nxt = rnd('route') < .5 ? ex.left : ex.right; }
          else nxt = ex.left || ex.right || ex.straight;
        }
        curSeg.queuedTurn = 0;
        $('turnHint').classList.remove('on');
        if (nxt) {
          const prevSeg = curSeg;
          segS -= curSeg.len;
          recordTrackTransition(prevSeg, nxt);
          curSeg = nxt;
          curSeg.queuedTurn = 0;
          clampLaneToSeg(curSeg, prevSeg);
          ensureGraphObs(curSeg.exits && curSeg.exits.straight);
          ensureGraphObs(curSeg.exits && curSeg.exits.left);
          ensureGraphObs(curSeg.exits && curSeg.exits.right);
        } else segS = curSeg.len;
      }
    } else if (curSeg.type === 'turn') {
      $('turnHint').classList.remove('on');
      if (segS >= 12 && !curSeg.chosen) commitTurn(curSeg.turnDir);
    } else if (curSeg.sirensChoice && !curSeg.chosen) {
      // The Sirens prompt also works on the preceding segment.
      $('turnHint').classList.remove('on');
    } else if (curSeg.type === 'fork' || curSeg.type === 'yfork') {
      const th = $('turnHint'), endS = curSeg.type === 'yfork' ? 13.5 : 15.5;
      if (play && segS >= 1.5 && segS < endS && !curSeg.chosen) {
        if (!curSeg._forkSfxPlayed) {
          curSeg._forkSfxPlayed = true;
          if (typeof playForkAppearSfx === 'function') playForkAppearSfx();
        }
        const q = curSeg.queuedTurn || 0;
        th.textContent = typeof formatForkPrompt === 'function'
          ? formatForkPrompt(curSeg, q)
          : ((q === 1 ? tUI('hintLeftOk') : tUI('hintLeft')) + '  |  ' + (q === -1 ? tUI('hintRightOk') : tUI('hintRight')));
        th.classList.add('on');
        // Hesitation mechanic: delaying a choice gradually raises Dread & pulses UI/whisper (no instant death)
        if (!q) {
          dread = Math.min(0.96, dread + dt * 0.085);
          if (typeof setHesitationUI === 'function') setHesitationUI(true);
          if (typeof _hesitateWhisperT !== 'undefined') {
            _hesitateWhisperT -= dt;
            if (_hesitateWhisperT <= 0) {
              _hesitateWhisperT = 0.55;
              if (typeof playHesitationWhisper === 'function') playHesitationWhisper();
            }
          }
        } else if (typeof setHesitationUI === 'function') {
          setHesitationUI(false);
        }
      } else {
        th.classList.remove('on');
        if (typeof setHesitationUI === 'function') setHesitationUI(false);
      }
      if (segS >= endS - 2.2 && !curSeg.chosen && curSeg.queuedTurn) {
        const q = curSeg.queuedTurn;
        curSeg.queuedTurn = 0;
        if (typeof activateForkChoice === 'function') activateForkChoice(curSeg, q, false);
        commitTurn(q);
      } else if (segS >= endS && !curSeg.chosen) {
        // Timeout: auto-select riskier branch with Dread cost (never instant death from indecision)
        const riskDir = typeof getRiskierDir === 'function' ? getRiskierDir(curSeg) : (rnd('route') < .5 ? 1 : -1);
        if (typeof activateForkChoice === 'function') activateForkChoice(curSeg, riskDir, true);
        commitTurn(riskDir);
      }
    } else if (curSeg.type === 'sideexit' || curSeg.type === 'plaza') {
      const th = $('turnHint');
      if (play && segS >= 1.5 && segS < curSeg.len - 2 && !curSeg.chosen) {
        const q = curSeg.queuedTurn || 0;
        if (lastInputMode==='touch') {
          const pt=getLang()==='pt-BR';
          th.textContent=q?(pt?'Desvio selecionado':'Detour selected'):(pt?'Toque na seta para desviar ou siga em frente':'Tap an arrow to turn or continue straight');
        } else if (curSeg.type === 'plaza') {
          const lLbl = q === 1 ? tUI('hintLeftOk') : tUI('hintLeft');
          const sLbl = !q ? tUI('hintStraightOk') : tUI('hintStraight');
          const rLbl = q === -1 ? tUI('hintRightOk') : tUI('hintRight');
          th.textContent = lLbl + ' | ' + sLbl + ' | ' + rLbl;
        } else {
          th.textContent = curSeg.sideDir > 0
            ? (q === 1 ? tUI('hintSideLeftOk') : tUI('hintSideLeft'))
            : (q === -1 ? tUI('hintSideRightOk') : tUI('hintSideRight'));
        }
        th.classList.add('on');
      } else th.classList.remove('on');
      if (segS >= curSeg.len * .58 && !curSeg.chosen && curSeg.queuedTurn) {
        const q = curSeg.queuedTurn;
        curSeg.queuedTurn = 0;
        commitTurn(q);
      } else if (segS >= curSeg.len) {
        if (curSeg.branches) for (const k in curSeg.branches) markSubtreeDead(curSeg.branches[k], true);
        $('turnHint').classList.remove('on');
        if (curSeg.next) { const prevSeg = curSeg; segS -= curSeg.len; recordTrackTransition(prevSeg, curSeg.next); curSeg = curSeg.next; clampLaneToSeg(curSeg, prevSeg); ensureTrackAhead(); } else segS = 0;
      }
    } else if (curSeg.type === 'haven' && segS >= curSeg.len * .52) {
      // Stop cleanly in front of the wall/gate/monster (placed at seg.len * .72)
      segS = curSeg.len * .52;
      if (play) win();
    } else if (segS >= curSeg.len) {
      if (curSeg.type === 'haven') {
        if (play) win();
        segS = curSeg.len * .52;
      } else if (curSeg.next) {
        const prevSeg = curSeg;
        segS -= curSeg.len; recordTrackTransition(prevSeg, curSeg.next); curSeg = curSeg.next; clampLaneToSeg(curSeg, prevSeg); ensureTrackAhead();
      } else {
        // Safety recovery: if a branch end has no next segment yet, spawn ahead immediately instead of looping
        ensureTrackAhead();
        if (curSeg.next) {
          const prevSeg = curSeg;
          segS -= curSeg.len; recordTrackTransition(prevSeg, curSeg.next); curSeg = curSeg.next; clampLaneToSeg(curSeg, prevSeg);
        } else segS = 0;
      }
    }
    if (play && dist >= GOAL && curSeg.type !== 'haven' && !havenSpawned) ensureTrackAhead();
  }

  if(play && curSeg?.frostFork)advanceSchoolFork(curSeg);
  const maxSegsKeep = cfg.freeRoam ? 20 : 14;
  pruneTrackSegments(maxSegsKeep);

  const sm = curSeg.sample(segS);
  // Recover immediately from an invalid heading on a chapter switch.
  // A non-finite prior angle otherwise poisons every later camera transform.
  const heading = followTrackHeading(curYaw,sm.yaw,curSeg.startYaw,dt,cfg.freeRoam);
  setTrackYaw(heading);

  if (play && (!cfg.flight || state === "play")) {
    let bot = py, top = py + (slide > 0 ? .75 : 1.9);
    if (cfg.flight) {
      const ix = (keysDown.arrowright || keysDown.d ? 1 : 0) - (keysDown.arrowleft || keysDown.a ? 1 : 0);
      const iy = (keysDown.arrowup || keysDown.w || keysDown[' '] ? 1 : 0) - (keysDown.arrowdown || keysDown.s ? 1 : 0);
      const sed = (typeof FLIGHT_FX !== 'undefined' && FLIGHT_FX.sedatedT > 0) ? 0.58 : 1.0;
      const resp = (typeof FLIGHT_FX !== 'undefined' && FLIGHT_FX.sedatedT > 0) ? 3.2 : 7.5;
      flyVx += (ix * 11.5 * sed - flyVx) * Math.min(1, dt * resp);
      flyVy += (iy * 9.5 * sed - flyVy) * Math.min(1, dt * resp);
      px = Math.max(-5.4, Math.min(5.4, px + flyVx * dt));
      py = Math.max(.9, Math.min(7.4, py + flyVy * dt));
      constrainFlightWalls();
      bot = py - .42; top = py + .45;
    } else if (cfg.freeRoam) {
      vy -= 27 * dt; py += vy * dt;
      if (py < 0) { py = 0; vy = 0; }
      bot = py; top = py + (crouching ? .82 : 1.9);
    } else {
      recoverRunnerMotion();
      const targetX = getCurrentLaneX();
      const kLane = 220, cLane = 29.6; // crisp athletic sidestep (~0.15s, no skating glide)
      pxVel += ((targetX - px) * kLane - pxVel * cLane) * dt;
      px += pxVel * dt;
      if (Math.abs(targetX - px) < 0.005 && Math.abs(pxVel) < 0.02) { px = targetX; pxVel = 0; }
      vy -= 27 * dt; py += vy * dt;
      if (py < 0) { py = 0; vy = 0; }
      slide = Math.max(0, slide - dt);
      bot = py; top = py + (slide > 0 ? .75 : 1.9);
    }
    if(guardMotion){
      recoverRunnerMotion();
      bot=py;top=py+(slide>0?.75:1.9);
    }
    if(finalRun&&curSeg.finalGap){
      finalContact();
      if(finalRun.scene){updateFinalScene(0);return;}
    }
    for (let i = obs.length - 1; i >= 0; i--) {
      const o = obs[i];
      let ds = segDistFromPlayer(o.seg, o.s);
      const graph = cfg.graphMap || cfg.editorLevel;
      if (o.seg.deadStub || (!cfg.freeRoam && (ds < -10 || (graph && ds === Infinity)))) {
        releaseTrackRoot(o.m);
        obs.splice(i, 1);
        if (graph && o.seg !== curSeg) resetGraphSpawnIfEmpty(o.seg);
        continue;
      }
      // Only a crossed plane matters. No lane, branch, kind or lookahead.
      if(guardMotion && !finalRun && ds<=0 && ds+mv>0)passedEncounter=true;
      let travel=guardMotion?mv:0;
      if(o.poseAttack){
        const previousS=o.s;
        ds=updateFinalAttack(o,ds);
        travel+=previousS-o.s; // Sweep relative travel, including the pounce.
      }else if(o.contactS!==undefined){
        const previous=o.s;
        o.upd(o,dt,ds);
        ds+=previous-o.s;
        travel+=previous-o.s;
      }else if(o.frostTarget!==undefined)ds=updateFrostEnemy(o,ds,dt);
      else if (o.upd) o.upd(o, dt, ds);
      if (cfg.freeRoam) {
        // Oriented bounding box (OBB) 3D collision in obstacle's segment frame so cars, crates, and crouch shortcuts work accurately
        const osm = o.seg.sample(o.s);
        const odx = frX - o.m.position.x, odz = frZ - o.m.position.z;
        const relX = odx * osm.right.x + odz * osm.right.z;
        const relZ = odx * osm.fwd.x + odz * osm.fwd.z;
        if (!o.hit && Math.abs(relX) < o.hw + .3 && Math.abs(relZ) < o.hd + .3 && bot < o.yt && top > o.yb) {
          o.hit = true;
          if (inv <= 0) hurt(o.kind === 'chain_hook' || o.kind === 'spikes' ? 'obs_spikes' : o.kind === 'patrol_cop' ? 'pursuer_caught' : o.yb >= .7 ? 'obs_high' : 'obs_low');
        }
      } else {
        if (!o.hit && runnerContact(ds,o.hd+.35,travel) && Math.abs(o.x - px) < o.hw + .3 && bot < o.yt && top > o.yb) {
          o.hit = true;
          if (cfg.flight && o.kind === 'imp' && typeof attachImpToPlayer === 'function') {
            obs.splice(i, 1);
            attachImpToPlayer(o.m);
          } else if (cfg.flight && o.kind === 'med_cloud' && typeof triggerFlightSedation === 'function') {
            triggerFlightSedation(2.6, o.blurSeconds);
            if (!immortal && inv <= 0) {
              dread = flightImpact(dread,'mist',diffPreset.dreadMult);
              if (dread >= 1) die(null,'dread_max');
            }
          } else if (inv <= 0) {
            hurt(o.kind === 'chain_hook' || o.kind === 'spikes' ? 'obs_spikes' : o.kind === 'patrol_cop' ? 'pursuer_caught' : o.yb >= .7 ? 'obs_high' : 'obs_low');
          }
        }
      }
    }
    for (let i = sigs.length - 1; i >= 0 && (!cfg.flight || state === 'play'); i--) {
      const s = sigs[i], ds = segDistFromPlayer(s.seg, s.s);
      if (s.seg.deadStub || (!cfg.freeRoam && (ds < -10 || ((cfg.graphMap || cfg.editorLevel) && ds === Infinity)))) {
        releaseTrackRoot(s.m); sigs.splice(i, 1);
        if ((cfg.graphMap || cfg.editorLevel) && s.seg !== curSeg) resetGraphSpawnIfEmpty(s.seg);
        continue;
      }
      if (cfg.flight && s.isCherub && typeof updateFlightCherubEntry === 'function') {
        const morphed = updateFlightCherubEntry(s, dt, ds, i);
        if (morphed) { sigs.splice(i, 1); continue; }
      } else {
        s.m.rotation.y += dt * 2.6;
        if (s.m.userData && s.m.userData.wings) {
          const w = Math.sin(t * 10 + i) * .45;
          s.m.userData.wings[0].rotation.z = .35 + w;
          s.m.userData.wings[1].rotation.z = -.35 - w;
        }
      }
      const sy = s.y != null ? s.y : 1.15;
      const hitSig = cfg.flight
        ? (Math.abs(ds) < 1.35 && Math.abs(s.x - px) < 1.35 && Math.abs(sy - py) < 1.35)
        : (runnerContact(ds,1.1,guardMotion?mv:0) && Math.abs(s.x - px) < .95 && py < 1.8 && top > .5);
      if (hitSig) {
        if (cfg.flight && typeof triggerFlightCherubPulse === 'function') {
          triggerFlightCherubPulse(s.m.position);
          if (s.isCherub && typeof startOrbitingCherub === 'function') startOrbitingCherub(s.m);
          else releaseTrackRoot(s.m);
        } else {
          releaseTrackRoot(s.m);
        }
        sigs.splice(i, 1);
        if(cfg.biome==='dream_frost'){
          const before=dread;
          dread=Math.max(frostDreadFloor(dist),dread-.2);
          showFrostNotice(before,dread,true);
        }else{
          dread = cfg.flight ? flightDreadChange(dread,-.055) : Math.max(0, dread - .2);
          if (!finalRun) dist = Math.min(GOAL, dist + 20);
        }
      }
    }
    if (cfg.flight) {
      // Vortices can displace the player after steering.
      constrainFlightWalls();
      if (state === 'play') dread = flightDreadChange(dread,-dt*.004);
    } else if (!cfg.freeRoam) {
      const floor = cfg.biome==='dream_frost' ? frostDreadFloor(dist) : Math.min(.4, .1 + dist / 8000);
      dread = Math.max(floor, dread - dt * .03);
    }
    hb -= dt;
    if (hb <= 0) {
      thump(.1 + dread * .4);
      scheduleRunTask(() => { if (state === 'play' && !paused) thump(.07 + dread * .3); }, 160);
      hb = 1.1 - dread * .7;
    }
  } else if (state === 'dead') {
    deathT += dt;
  } else if (state === 'capture') {
    beatT += dt;
    if (beatT >= 2.6) {
      state = 'win';
      playCutscene('act3_2_end', () => startAct4(1));
    }
  } else if (state === 'skid_turn') {
    beatT += dt;
    // Slide slightly forward while braking in front of the Old One, never crossing seg.len * .62
    if (beatT < .85 && curSeg) {
      segS = Math.min(curSeg.len * .60, segS + (1 - beatT / .85) * 3.5 * dt);
    }
    if (beatT >= .85 && beatT - dt < .85) {
      shake = .55;
      thump(.55);
    }
    if (beatT >= 2.75) {
      state = 'win';
      if(usesClassicArt())finishClassicRun();
      else playCutscene('act3_1_end', () => startAct3(2));
    }
  } else if (state === 'absorbed') {
    beatT += dt;
    if (beatT >= nextHit && beatT < 3.85) {
      nextHit += .48;
      flash = .68;
      shake = .95;
      thump(.78);
    }
    if (beatT >= 4.4) {
      state = 'dead';
      if (typeof vortexFx !== 'undefined') vortexFx.amt = 0;
      const retryLv = LV;
      const runDist = Math.floor(dist);
      const finalBest = best;
      playCutscene('game_ending_absorbed', () => {
        P.scale.setScalar(1);
        if (typeof showGameOverScreen === 'function') {
          showGameOverScreen({
            title: typeof tLevel === 'function' ? tLevel(LVC[retryLv], 'dead') : LVC[retryLv].dead,
            causeText: typeof tDeathCause === 'function' ? tDeathCause('pursuer_caught') : '',
            sub: typeof tUI === 'function'
              ? tUI('dieAbsorbedSub')(runDist.toLocaleString(), GOAL.toLocaleString())
              : 'You ran ' + runDist.toLocaleString() + ' / ' + GOAL.toLocaleString() + ' m before the Old One absorbed you.',
            distM: runDist,
            bestM: finalBest,
            retryLv
          });
        }
      });
    }
  } else if (state === 'finale_capture') {
    beatT += dt;
    if (beatT >= nextHit && beatT < 2.9) {
      nextHit += .5;
      flash = .7;
      shake = .8;
      thump(.6);
    }
    if (beatT >= 3.2) {
      state = 'ending_bed';
      beatT = 0;
      nextHit = .35;
      flash = 1.0;
      thump(.8);
    }
  } else if (state === 'ending_bed') {
    beatT += dt;
    const endDur = typeof ENDING_DUR !== 'undefined' ? ENDING_DUR : 35.5;
    if (beatT >= endDur) {
      state = 'win';
      if (typeof resetEndingScene === 'function') resetEndingScene();
      playCutscene('game_ending', () => {
        bedGroup.visible = false;
        if (typeof showGameOverScreen === 'function') {
          showGameOverScreen({
            title: typeof tLevel === 'function' ? tLevel(LVC[LV], 'winTtl') : LVC[LV].winTtl,
            sub: typeof tLevel === 'function' ? tLevel(LVC[LV], 'winSub') : LVC[LV].winSub,
            distM: GOAL,
            bestM: best,
            retryLv: LV
          });
        }
      });
    }
  } else if (state === 'ch2_static') {
    beatT += dt;
    const ch2Dur = typeof CH2_CUTSCENE_DUR !== 'undefined' ? CH2_CUTSCENE_DUR : 16.5;
    if (beatT >= ch2Dur) {
      state = 'win';
      if (typeof resetCh2Static === 'function') resetCh2Static();
      startChapter3();
    }
  } else if (state === 'arrest') {
    beatT += dt;
    if (beatT >= 2.6) {
      state = 'win';
      if (cfg.freeRoam) {
        if ($('staminaHud')) $('staminaHud').style.display = 'none';
        if (typeof showGameOverScreen === 'function') {
          showGameOverScreen({
            title: typeof tLevel === 'function' ? tLevel(cfg, 'winTtl') : cfg.winTtl,
            sub: typeof tLevel === 'function' ? tLevel(cfg, 'winSub') : cfg.winSub,
            distM: GOAL,
            bestM: best,
            retryLv: LV
          });
        }
      } else {
        if(usesClassicArt())finishClassicRun();
        else playCutscene('ch3_end', () => startAct2(0));
      }
    }
  } else if (state === 'beatdown') {
    beatT += dt;
    if (beatT >= nextHit && beatT < 3.2) {
      nextHit += .38;
      flash = .85;
      shake = .85;
      thump(.6);
    }
    if (beatT >= 3.4) {
      state = 'win';
      if(usesClassicArt())finishClassicRun();
      else playCutscene('ch1_end', () => startChapter2());
    }
  }

  // Player pose (speed-synced stride cycle, smooth slide, landing compression, lateral bank & stumble stagger)
  phase += Math.max(speed, 3) * dt * .82;
  const pWorld = cfg.freeRoam
    ? new THREE.Vector3(frX, sm.pos.y, frZ)
    : sm.pos.clone().addScaledVector(sm.right, px);
  const fallen = state === 'dead' || state === 'beatdown' || state === 'finale_capture';
  const hasRig = !!activePlayerModel?.userData.rigBones;
  const damp = (rate) => typeof actorDampFactor === 'function' ? actorDampFactor(rate, dt) : Math.min(1, dt * rate);
  const stumAmt = stumbleT > 1.8 ? Math.min(1, (stumbleT - 1.8) / 2.4) : 0;
  const stumRoll = stumAmt > 0 && !reduceMotion ? Math.sin(t * 20) * (hasRig ? 0.065 : 0.14) * stumAmt : 0;
  if (state !== 'absorbed') {
    if (state === 'skid_turn') {
      // Brake hard -> drop into low recoil crouch -> scramble up and turn 180 deg away from the Old One
      P.position.set(pWorld.x, pWorld.y, pWorld.z);
      if (beatT < .85) {
        P.rotation.y = heading;
        P.rotation.x += ((hasRig ? -.14 : -.55) - P.rotation.x) * damp(10);
      } else if (beatT < 1.65) {
        P.rotation.y = heading;
        P.rotation.x += ((hasRig ? .08 : -1.45) - P.rotation.x) * damp(10);
      } else {
        const turnP = Math.min(1, (beatT - 1.65) / .65);
        P.rotation.y = heading + Math.PI * turnP;
        P.rotation.x += (0 - P.rotation.x) * damp(8);
      }
      legs[0].rotation.x = 0; legs[1].rotation.x = 0;
      P.rotation.z = copGrabT > 0 ? Math.sin(t * 38) * .16 : 0;
    } else if (cfg.flight) {
      if (typeof updateFlightPresentation === 'function') {
        updateFlightPresentation(dt, sm, pWorld, fallen);
      }
    } else if (cfg.freeRoam) {
      P.rotation.order = 'YXZ';
      const frBob = !hasRig && py < .01 && !fallen && speed > .5 ? Math.abs(Math.sin(phase)) * .06 * (1 - sprintBlend) : 0;
      P.position.set(frX, sm.pos.y + py + frBob, frZ);
      P.rotation.y = frYaw;
      const walkSwing = speed > .4 ? Math.min(1, speed / 10) : 0;
      legs[0].rotation.x = Math.sin(phase) * .9 * walkSwing;
      legs[1].rotation.x = -Math.sin(phase) * .9 * walkSwing;
      P.rotation.z = copGrabT > 0 ? Math.sin(t * 38) * .16 : 0;
      const frDamp = damp(14);
      crouchBlend += ((crouching ? 1 : 0) - crouchBlend) * frDamp;
      P.scale.y += ((activePlayerModel ? 1.0 : crouching ? .72 : 1.0) - P.scale.y) * frDamp;
      P.rotation.x += ((fallen && !playerHasNativeDeath() ? -1.5 : (!activePlayerModel && crouching ? .32 : 0)) - P.rotation.x) * frDamp;
    } else {
      P.rotation.order = 'XYZ';
      const slideDamp = damp(slide > 0 ? 13 : 9); // crisp slide entry, smooth stand-up recovery
      crouchBlend += ((slide > 0 ? 1 : 0) - crouchBlend) * slideDamp;
      P.scale.y += ((activePlayerModel ? 1.0 : 1.0 - crouchBlend * .26) - P.scale.y) * slideDamp;
      // Only add artificial vertical bob on unrigged fallback geometry; rigged
      // characters carry authored hip articulation and stay foot-grounded.
      const stepLift = !hasRig && py < .01 && !fallen ? Math.min(0.06, Math.abs(pxVel) * 0.0055) : 0;
      const runBob = !hasRig && py < .01 && !fallen ? Math.abs(Math.sin(phase)) * .065 * (1-sprintBlend) : 0;
      P.position.set(pWorld.x, pWorld.y + py + stepLift + runBob, pWorld.z);
      P.rotation.y = heading + Math.max(-0.14, Math.min(0.14, -pxVel * 0.018));
      P.rotation.z = copGrabT > 0 ? Math.sin(t * 38) * .16 : Math.max(-0.18, Math.min(0.18, -pxVel * 0.026)) + stumRoll;
      // Subtle forward lean while sprinting, forward duck for primitive fallback (never lying flat!)
      const targetRx = fallen && !playerHasNativeDeath() ? -1.5 : (!activePlayerModel ? (0.35 * crouchBlend + (speed > 2 && crouchBlend < .2 ? 0.08 : 0)) : 0);
      P.rotation.x += (targetRx - P.rotation.x) * damp(fallen ? 5 : 14);
    }
    if (!cfg.flight && typeof FLIGHT_FX !== 'undefined' && FLIGHT_FX.active && typeof resetFlightPresentation === 'function') {
      resetFlightPresentation();
    }
    if (!cfg.flight && state !== 'ch2_static') {
      animatePlayerFrame(dt, crouchBlend, {sprint:cfg.freeRoam ? freeRoamSprint : runnerSprint.active});
      if (!fallen && state !== 'skid_turn' && typeof applyPlayerWeaponPose === 'function') applyPlayerWeaponPose();
    }
    P.visible = state !== 'ending_bed' && (FP || !(inv > 0 && play && Math.sin(t * 40) > 0));
  }
  lampL.intensity = cfg.daylight ? 0 : (2.0 + Math.sin(t * 23) * .25 + Math.sin(t * 7) * .2);

  if (typeof updateWeapon === 'function') updateWeapon(dt);
  if (state === 'beatdown') updateBeatdown(sm, beatT);
  else if (state === 'ch2_static') updateCh2Static(sm, beatT, dt);
  else if (state === 'arrest') updateArrest(sm, beatT, dt);
  else if (state === 'capture') updateCapture(sm, beatT, dt);
  else if (state === 'finale_capture') updateFinaleCapture(sm, beatT);
  else if (state === 'ending_bed') {
    if (typeof updateEndingSequence === 'function') updateEndingSequence(beatT, dt);
    else updateEndingBed(sm, beatT);
  }
  else if (state === 'absorbed') updateAbsorbed(sm, beatT, dt);
  else updatePursuer(sm, dt);
  skyGroup.position.set(pWorld.x, pWorld.y, pWorld.z);

  const physicalDistance=curSeg?curSeg.trackStart+segS:dist;
  const rainDistance=cfg.rainFrom!=null && useWildArt(cfg) ? physicalDistance : dist;
  const raining=cfg.rainFrom!=null && rainDistance>=cfg.rainFrom;
  const rainStrength=wildRainStrength(cfg,rainDistance);
  rainLines.visible = raining;
  if (raining) {
    rainLines.material.opacity=.55*rainStrength;
    rainLines.position.set(pWorld.x, pWorld.y, pWorld.z);
    const rp = rainGeo.attributes.position.array;
    for (let i = 0; i < rainN; i++) {
      rp[i * 6 + 1] -= 22 * dt; rp[i * 6 + 4] -= 22 * dt;
      if (rp[i * 6 + 4] < 0) {
        const y = 14 + rnd() * 5;
        rp[i * 6 + 1] = y; rp[i * 6 + 4] = y - .85;
      }
    }
    rainGeo.attributes.position.needsUpdate = true;
  }

  const mods = getActiveMods();
  const mb = $('modBadge');
  if (mb) {
    const labels = [];
    if (mods.invertLR) labels.push('⇄ INVERTED L/R');
    if (mods.invertUD) labels.push('⇅ INVERTED U/D');
    if (copGrabT > 0) labels.push('HELD BY OFFICER');
    mb.style.display = play && labels.length ? '' : 'none';
    if (labels.length) mb.textContent = labels.join(' · ');
  }

  // Per-edge atmosphere crossfade (~1.2s) for editor levels with mixed biomes
  let effFog = cfg.fog;
  let effNoStorm = cfg.noStorm;
  if (cfg.editorLevel && curSeg && typeof BIOME_PRESETS !== 'undefined') {
    const tb = BIOME_PRESETS[curSeg.edgeBiome || cfg.biome];
    if (tb) {
      const kAtm = Math.min(1, dt * 2.5);
      _tmpColA.setHex(tb.bg);
      bgBase.lerp(_tmpColA, kAtm);
      _tmpColA.setHex(tb.flash);
      bgFlash.lerp(_tmpColA, kAtm);
      scene.fog.density += (tb.fog - scene.fog.density) * kAtm;
      effFog = scene.fog.density;
      _tmpColA.setHex(tb.hemi[0]);
      hemi.color.lerp(_tmpColA, kAtm);
      _tmpColA.setHex(tb.hemi[1]);
      hemi.groundColor.lerp(_tmpColA, kAtm);
      baseHemi += (tb.hemi[2] - baseHemi) * kAtm;
      _tmpColA.setHex(tb.moon);
      moonL.color.lerp(_tmpColA, kAtm);
      _tmpColA.setHex(tb.lamp);
      lampL.color.lerp(_tmpColA, kAtm);
      const isInd = tb.biome === 'ward' || tb.biome === 'twisted' || tb.biome === 'dream_jacob';
      skyGroup.visible = !isInd && !tb.daylight && !!tb.hasSky;
      lamp.visible = !tb.daylight;
      effNoStorm = !!tb.noStorm;
    }
  }

  // Irregular, intense inner-madness fractures (Act II.4 or per-edge cracks modifier) & Twisted Wing events
  let crack = 0;
  if (cfg.twistedEvents && play) {
    if (twistedSpiralLeft > 0) twistedSpiralLeft = Math.max(0, twistedSpiralLeft - dt);
    if (crackLeft > 0) {
      crackLeft = Math.max(0, crackLeft - dt);
      crack = Math.min(1, crackLeft * 1.4);
      shake = Math.max(shake, .45 * crack);
    }
    if (twistedSpiralLeft <= 0 && crackLeft <= 0) {
      if (!twistedComboDone && dist >= GOAL * .78) {
        // Climax near the end of Twisted Wing: BOTH Heavy Sedation spin & tremor+inversion simultaneously (once)
        twistedComboDone = true;
        twistedSpiralLeft = 5.5;
        crackLeft = 5.5;
        crack = 1;
        flash = .95;
        shake = .95;
        thump(.8);
        nextTwistedEvent = 10 + rnd('events') * 5;
      } else {
        nextTwistedEvent -= dt;
        if (nextTwistedEvent <= 0) {
          // Separate events: alternate Heavy Sedation screen spin and 4-6s tremor with inverted controls
          if (twistedLastKind === 'crack') {
            twistedLastKind = 'spiral';
            twistedSpiralLeft = 5.5 + rnd('events') * 2.0;
          } else {
            twistedLastKind = 'crack';
            crackLeft = 4.0 + rnd('events') * 2.0;
            crack = 1;
            flash = .9;
            shake = .9;
            thump(.75);
          }
          nextTwistedEvent = 8 + rnd('events') * 5;
        }
      }
    }
  } else if (mods.cracks && play) {
    if (crackLeft > 0) {
      crackLeft = Math.max(0, crackLeft - dt);
      crack = Math.min(1, crackLeft * 1.4);
      shake = Math.max(shake, .45 * crack);
    } else {
      nextCrack -= dt;
      if (nextCrack <= 0) {
        crackLeft = 4.0 + rnd('events') * 2.0;
        nextCrack = 10 + rnd('events') * 6;
        flash = .9;
        shake = .9;
        thump(.75);
      }
    }
  } else {
    if (twistedSpiralLeft > 0) twistedSpiralLeft = Math.max(0, twistedSpiralLeft - dt * 2);
    if (crackLeft > 0) {
      crackLeft = Math.max(0, crackLeft - dt * 2);
      crack = Math.min(1, crackLeft * 1.4);
    }
  }

  // Dynamic daylight -> rainy woods -> dark nocturnal swamp in Act III.1
  const callingDusk=cfg.biome==='act3_calling'?wildSmooth(1000,2160,physicalDistance):0;
  const isAct3Swamp = cfg.biome === 'act3_calling' && physicalDistance >= 2000;
  if (cfg.flight && typeof FLIGHT_FX !== 'undefined' && FLIGHT_FX.active) {
    // Heaven/Hell dichotomy in src/flight.js owns sky, fog, and lighting during act2_3_clouds
  } else if (effNoStorm && !isAct3Swamp) {
    bolt = 0;
    const dusk = callingDusk;
    hemi.intensity = baseHemi * (1-.28*rainStrength) * (1 - dusk * .35) * (1 - crack * .55);
    scene.background.copy(bgBase);
    if (dusk > 0) scene.background.lerp(_tmpColB.setHex(0x0c1412), dusk * .94);
    else if (raining) scene.background.lerp(_tmpColB.setHex(0x4b5866), .45*rainStrength);
    if (crack > 0) scene.background.lerp(_tmpColC.setHex(0x280408), crack * .95);
    scene.fog.density = effFog + dusk * .024 + crack * .035;
  } else if (state !== 'ending_bed') {
    nextBolt -= dt;
    if (nextBolt <= 0) { bolt = .4; nextBolt = 5 + rnd() * 9; }
    if (!cfg.editorLevel && (cfg.biome === 'woods' || cfg.biome === 'act4_finale')) bgBase.setHex(cfg.bg).lerp(weirdC, weird() * .7);
    if (isAct3Swamp) { bgBase.setHex(cfg.bg).lerp(_tmpColA.setHex(0x0c1412),callingDusk*.94); scene.fog.density=cfg.fog+.024*callingDusk; }
    bolt = Math.max(0, bolt - dt);
    const storyStrike=bolt>0 && typeof nightPalette==='function' &&
      nightPalette(cfg,physicalDistance,!usesClassicArt());
    const rawLv = storyStrike ? storyLightning(bolt) : bolt > 0 ? (Math.sin(bolt * 45) > 0 ? 1 : .25) * Math.min(1, bolt * 4) : 0;
    const lv = (typeof reduceFlashes !== 'undefined' && reduceFlashes) ? rawLv * 0.25 : rawLv;
    hemi.intensity = (isAct3Swamp ? baseHemi*(raining?.72:1)*(1-callingDusk*.35) : baseHemi) + lv * 2.2;
    scene.background.copy(bgBase).lerp(bgFlash, lv * .55);
    if (crack > 0) scene.background.lerp(_tmpColC.setHex(0x280408), crack * .95);
    if (typeof activeForkStretch !== 'undefined' && activeForkStretch && activeForkStretch.profile && activeForkStretch.profile.fogMult !== 1.0) {
      scene.fog.density = cfg.fog * activeForkStretch.profile.fogMult;
    } else if (!isAct3Swamp) {
      scene.fog.density = cfg.fog;
    }
  }
  // Reuse the same physical track progress as the alley generator. Stage
  // colour and diffuse lighting are visibly different, not just a HUD cue.
  const horror=horrorDirector.update(dt,{
    chapter:activeStoryChapterId,active:state==='play'&&!cfg.flight&&!cfg.freefall,
    dread,distance:dist,pathDistance:curSeg.trackStart+segS,goal:GOAL,
    profile:activeForkStretch?.profile.id,comfort:reduceMotion||reduceFlashes,
    funnel:isAlleyFinale(curSeg),random:runRandom.director,
    encounter:passedEncounter,recovering:stumbleT>0||slow>0||copGrabT>0,sprinting:burst.bonus>0,
    protectedArea:!guardMotion || curSeg.type!=='straight' || crack>0 || twistedSpiralLeft>0
  });
  if(activeStoryChapterId==='ch1_alley' && ['play','beatdown'].includes(state)){
    const amount=state==='beatdown'?Math.max(.88,horrorDirector.atmosphere):horror.atmosphere;
    hemi.intensity*=1-.44*amount;
    scene.background.lerp(_tmpColB.setHex(0x55616b),amount*.72);
    // Small haze only; remains well within the existing sight distance.
    scene.fog.density+=.006*amount;
  }
  // The new chapters preserve their existing lighting/biome rules, adding
  // only a subtle, smoothly ramped layer. No new flashes or camera effects.
  if(state==='play' && ['act2_2_shutter','act3_1_calling'].includes(activeStoryChapterId)){
    const amount=horror.atmosphere;
    hemi.intensity*=1-.15*amount;
    scene.background.lerp(_tmpColC.setHex(activeStoryChapterId==='act2_2_shutter'?0x455664:0x263a36),amount*.18);
    scene.fog.density+=.0025*amount;
  }
  if(state==='play'&&horrorDirectorSupportsChapter(activeStoryChapterId)&&!['ch1_alley','act2_2_shutter','act3_1_calling'].includes(activeStoryChapterId)){
    const amount=horror.atmosphere;
    hemi.intensity*=1-.09*amount;
    scene.fog.density+=.0015*amount;
  }
  if (state === 'play' && curSeg) {
    const pathDistance=curSeg.trackStart+segS;
    applyWoodlandFringeAtmosphere(cfg,pathDistance);
    applyWildernessAtmosphere(cfg,pathDistance);
    applyDreamAtmosphere(cfg,pathDistance);
    if (cfg.biome === 'dream_frost') updateFrost(pathDistance);
    if(cfg.biome==='dream_cracks'&&cracksStory())cracksLight(pathDistance,crack);
    if(!usesClassicArt()&&cfg.id==='ch2_to_school'&&supportsActOneArt(cfg))applySchoolAfternoon();
    if(finaleArtEnabled(cfg))applyFinaleLight(pathDistance);
    if(horror.shade){
      hemi.intensity*=1-.13*horror.shade;
      scene.background.lerp(_tmpColB.setHex(0x354553),.18*horror.shade);
    }
  }
  if (state !== 'ending_bed') scene.fog.color.copy(scene.background);

  camB += ((state === 'title' ? 0 : 1) - camB) * Math.min(1, dt * 1.8);
  const e = camB * camB * (3 - 2 * camB);
  eyeY += ((state === 'dead' || state === 'beatdown' ? .35 : (slide > 0 || crouching) ? .96 : (FP ? 2.15 : 1.7)) - eyeY) * Math.min(1, dt * 14);
  if (state === 'ch2_static' && typeof ch2CamPos !== 'undefined') {
    cam.position.copy(ch2CamPos);
    cam.position.x += (rnd() - .5) * shake * .35;
    cam.position.y += (rnd() - .5) * shake * .35;
    cam.lookAt(ch2CamLook);
  } else if (state === 'ending_bed' && typeof endingCamPos !== 'undefined') {
    cam.position.copy(endingCamPos);
    cam.position.x += (rnd() - .5) * shake * .16;
    cam.position.y += (rnd() - .5) * shake * .16;
    cam.lookAt(endingCamLook);
    if (typeof endingCamRoll !== 'undefined' && endingCamRoll) cam.rotateZ(endingCamRoll);
  } else if (cfg.freeRoam) {
    // True GTA III / Vice City / San Andreas 3rd-person (or 1st-person) orbital camera around world position (frX, frZ)
    const cf = fwdVec(frCamYaw);
    const camDist = FP ? 0 : 5.8;
    const camH = FP ? (eyeY + py) : (1.9 + py * .55 + Math.sin(frCamPitch) * 4.2);
    const backHoriz = FP ? -.15 : Math.cos(frCamPitch) * camDist;
    _camPlayPos.set(
      frX - cf.x * backHoriz,
      sm.pos.y + camH,
      frZ - cf.z * backHoriz
    );
    _lookPlay.set(
      frX + cf.x * (FP ? 10 : 4.5),
      sm.pos.y + (FP ? eyeY + py - Math.sin(frCamPitch - .2) * 3 : 1.55 + py * .5),
      frZ + cf.z * (FP ? 10 : 4.5)
    );
    _camTitlePos.copy(sm.pos).addScaledVector(rightVec(heading), 2.5).addScaledVector(fwdVec(heading), 6.5);
    _camTitlePos.y += 2.3;
    _lookTitle.copy(sm.pos).addScaledVector(fwdVec(heading), -10);
    _lookTitle.y += 4.2;
    const effShake = ((typeof screenShakeEnabled === 'undefined' || screenShakeEnabled) && !(typeof reduceMotion !== 'undefined' && reduceMotion)) ? shake : 0;
    cam.position.lerpVectors(_camTitlePos, _camPlayPos, e);
    cam.position.x += (rnd() - .5) * effShake * .5;
    cam.position.y += (rnd() - .5) * effShake * .5;
    cam.lookAt(_lookBlend.lerpVectors(_lookTitle, _lookPlay, e));
  } else {
    // Both ends of the camera blend use this frame's track heading.
    const cf = fwdVec(heading), cr = rightVec(heading);
    const cxOff = cfg.flight ? (FP ? px : px * .8) : (FP ? px : px * .55);
    const cyOff = cfg.flight ? (FP ? py + .25 : py + 1.35) : (FP ? eyeY + py + (py < .01 && state === 'play' ? Math.sin(phase * 2) * .04 : 0) : 3.3 + py * .3);
    const czOff = cfg.flight ? (FP ? -.2 : 6.8) : (FP ? -.2 : 6.2);
    const lxOff = cfg.flight ? (FP ? px : px * .65) : (FP ? px * .85 : px * .3);
    const lyOff = cfg.flight ? (FP ? py + .12 : py + .15) : (FP ? eyeY + py - .52 : 1.4);
    _camPlayPos.copy(sm.pos).addScaledVector(cr, cxOff).addScaledVector(cf, -czOff);
    _camPlayPos.y += cyOff;
    if (cfg.flight && !FP && typeof resolveFlightCameraCollision === 'function') {
      _pCamRef.copy(sm.pos).addScaledVector(cr, px);
      _pCamRef.y += py;
      resolveFlightCameraCollision(_camPlayPos, _pCamRef);
      keepFlightCameraInside(_camPlayPos);
    }
    _camTitlePos.copy(sm.pos).addScaledVector(cr, 2.5).addScaledVector(cf, 6.5);
    _camTitlePos.y += 2.3;
    _lookPlay.copy(sm.pos).addScaledVector(cr, lxOff).addScaledVector(cf, FP ? 13 : 9);
    _lookPlay.y += lyOff;
    if(cfg.biome==='dream_frost')schoolCamera(curSeg,segS,_camPlayPos,_lookPlay);
    // Reveal the portal during the non-interactive final skid. The normal
    // running camera remains unchanged, including during the approach.
    if(cfg.biome==='act3_calling'&&state==='skid_turn'){
      const target=findCallingVortex(curSeg);
      if(target){
        target.anchor.getWorldPosition(_callingFocus);
        _callingFocus.y=sm.pos.y+(_callingFocus.y-sm.pos.y)*.74;
        _lookPlay.lerp(_callingFocus,Math.min(1,beatT/.45));
        if(!FP)_camPlayPos.addScaledVector(cf,-2.8*Math.min(1,beatT/.45));
      }
    }
    _lookTitle.copy(sm.pos).addScaledVector(cf, -10);
    _lookTitle.y += 4.2;
    const effShake = ((typeof screenShakeEnabled === 'undefined' || screenShakeEnabled) && !(typeof reduceMotion !== 'undefined' && reduceMotion)) ? shake : 0;
    cam.position.lerpVectors(_camTitlePos, _camPlayPos, e);
    cam.position.x += (rnd() - .5) * effShake * .5;
    cam.position.y += (rnd() - .5) * effShake * .5;
    cam.lookAt(_lookBlend.lerpVectors(_lookTitle, _lookPlay, e));
  }
  if (mods.spiral && play) {
    // Periodic spiral gravity roll in Heavy Sedation, or active Twisted Wing sedation burst
    const spiralPhase = Math.sin(t * .32);
    const activeSpin = twistedSpiralLeft > 0 || spiralPhase > .55;
    const targetRoll = activeSpin ? (t * 1.15) % (Math.PI * 2) : 0;
    spiralRoll += (targetRoll - spiralRoll) * Math.min(1, dt * 2.5);
    cam.rotateZ(spiralRoll);
  } else if (Math.abs(spiralRoll) > .001) {
    spiralRoll += (0 - spiralRoll) * Math.min(1, dt * 4);
    if (Math.abs(spiralRoll) <= .001) spiralRoll = 0;
    else cam.rotateZ(spiralRoll);
  }
  const fpFovBoost = FP && play ? (cam.aspect < 1 ? 8 : 10) + (guardMotion&&!reduceMotion ? sprintBlend*5 : 0) : 0;
  const flightFovBoost = (cfg.flight && play && typeof FLIGHT_FX !== 'undefined') ? FLIGHT_FX.fovBoost : 0;
  const responsiveBaseFov = typeof computeResponsiveBaseFov === 'function' ? computeResponsiveBaseFov(cam.aspect) : (cam.aspect < 1 ? 84 : 68);
  const baseFov = responsiveBaseFov + fpFovBoost + flightFovBoost + (cfg.freeRoam && play ? Math.min(11, Math.max(0, (speed - 17) * 1.05)) : 0);
  // Subtle forward rim/track illumination in First Person so approaching obstacles read clearly without brightening the dark mood
  if (typeof lampL !== 'undefined' && play && !cfg.daylight) {
    lampL.intensity = FP ? 3.2 : 2.2;
    lampL.distance = FP ? 36 : 24;
  }
  const effFovWobble = (typeof reduceMotion !== 'undefined' && reduceMotion) ? 0 : (cfg.fovWobble || (mods.cracks ? .02 : 0));
  if ((effFovWobble || crack > 0) && play) {
    cam.fov = baseFov + Math.sin(t * 2.1) * (effFovWobble * 120) + crack * 14;
    cam.updateProjectionMatrix();
    cam.rotateZ(Math.sin(t * 1.4) * effFovWobble + crack * .22 * Math.sin(t * 24));
  } else if (Math.abs(cam.fov - baseFov) > .05) {
    cam.fov += (baseFov - cam.fov) * Math.min(1, dt * 5);
    cam.updateProjectionMatrix();
  }
  if (cfg.flight && play) cam.rotateZ(typeof FLIGHT_FX !== 'undefined' ? FLIGHT_FX.camRoll : -flyVx * .018);
  else if (FP) cam.rotateZ(Math.max(-0.09, Math.min(0.09, -pxVel * 0.016)) + stumRoll * 0.65);

  if (state !== 'dead') {
    if (cfg.timeLimit) {
      const secs = Math.ceil(timeLeft), m = Math.floor(secs / 60), s = String(secs % 60).padStart(2, '0');
      const distTxt = m + ':' + s + ' · ' + Math.min(GOAL, Math.floor(dist)).toLocaleString() + ' m';
      const pbarW = (timeLeft / cfg.timeLimit * 100).toFixed(1) + '%';
      if (_hudCache.dist !== distTxt) { _hudCache.dist = distTxt; $('dist').textContent = distTxt; }
      if (_hudCache.pbar !== pbarW) { _hudCache.pbar = pbarW; $('pbar').style.width = pbarW; }
    } else {
      const shown = Math.min(GOAL, Math.floor(dist));
      const distTxt = shown.toLocaleString() + ' / ' + GOAL.toLocaleString() + ' m';
      const pbarW = (shown / GOAL * 100).toFixed(1) + '%';
      if (_hudCache.dist !== distTxt) { _hudCache.dist = distTxt; $('dist').textContent = distTxt; }
      if (_hudCache.pbar !== pbarW) { _hudCache.pbar = pbarW; $('pbar').style.width = pbarW; }
    }
  }
  const barW = (dread * 100).toFixed(0) + '%';
  if (_hudCache.bar !== barW) { _hudCache.bar = barW; $('bar').style.width = barW; }
  if(cfg.biome==='dream_frost'){
    const dlTxt = tUI('hudDread')+' · '+Math.round(dread*100)+'%';
    if (_hudCache.dreadLabel !== dlTxt) { _hudCache.dreadLabel = dlTxt; $('dreadLabel').textContent = dlTxt; }
    updateFrostNotice(dt);
  }else if (cfg.flight) {
    const dl=$('dreadLabel');
    const pct=dread>.5 && dread<.505?'>50':Math.round(dread*100);
    const dlTxt = tUI('hudDread')+' · '+pct+'%';
    if(dl && _hudCache.dreadLabel !== dlTxt){ _hudCache.dreadLabel = dlTxt; dl.textContent = dlTxt; }
  } else if (cfg.freeRoam) {
    const dl = $('dreadLabel');
    if (dl) {
      const copState = copSprinting ? tUI('hudSprinting') : copExhausted ? tUI('hudWinded') : '';
      const dlTxt = tUI('hudPoliceProx') + ' · ' + Math.max(0, Math.round(policeDist)) + ' m' + copState;
      if (_hudCache.dreadLabel !== dlTxt) { _hudCache.dreadLabel = dlTxt; dl.textContent = dlTxt; }
    }
    const sb = $('staminaBar'), sl = $('staminaLabel');
    if (sb) {
      const sbW = (stamina * 100).toFixed(1) + '%';
      const sbBg = staminaExhausted
        ? 'linear-gradient(90deg, #b81d2c, #ff6a5c)'
        : stamina < .3
          ? 'linear-gradient(90deg, #d68a28, #f5c85c)'
          : 'linear-gradient(90deg, #4cc99a, #a6f2d8)';
      if (_hudCache.staminaW !== sbW) { _hudCache.staminaW = sbW; sb.style.width = sbW; }
      if (_hudCache.staminaBg !== sbBg) { _hudCache.staminaBg = sbBg; sb.style.background = sbBg; }
    }
    if (sl) {
      const slTxt = staminaExhausted ? tUI('hudStaminaExhausted') : crouching ? tUI('hudStaminaCrouching') : tUI('hudStamina');
      if (_hudCache.staminaLabel !== slTxt) { _hudCache.staminaLabel = slTxt; sl.textContent = slTxt; }
    }
  }
  if (typeof vortexFx !== 'undefined' && (curCfg().pursuer !== 'eldritch' || (state !== 'play' && state !== 'title' && state !== 'absorbed'))) {
    vortexFx.amt = 0;
  }
  const schoolJunction=play && cfg.biome==='dream_frost' && schoolApproach();
  if(!schoolJunction)clearSchoolControls();
  const inSirens=play&&sirensRoad(cfg);
  if(inSirens)approachSirensConvoy(curSeg,segS,dt);
  const policeJunction=inSirens&&sirensApproach(curSeg,segS,mv/Math.max(dt,1e-6));
  if(!policeJunction)clearSirensControls();
  if(policeJunction){
    clearOrdinaryBranchControls();
    policeJunction.sirensChoice.open=true;
    if(policeJunction.police&&policeJunction.police.side!==0)signalSirens(policeJunction);
    sirensControls(policeJunction);
  }else if(schoolJunction){
    clearOrdinaryBranchControls();
    schoolControls(schoolJunction);
  }else if(play&&!finalRun&&syncOrdinaryBranchControls(cfg,curSeg,segS)){
    // The shared controls cover optional side exits, plazas and graph intersections.
  }else{
    clearOrdinaryBranchControls();
    $('forkTouchZones')?.classList.remove('on');
  }

  if(play&&cfg.id==='ch2_to_school'&&!usesClassicArt())recoverSchoolView();
  if(finalRun&&state==='play')updateFinalRoad(dt);
  syncHorrorCue(horror.cue);
  if (typeof intrusiveMemories !== 'undefined' && typeof syncMemoryCue === 'function') {
    const ownedFrags = typeof getCollectedFragments === 'function' ? getCollectedFragments() : [];
    const progressSave = typeof getStoryProgress === 'function' ? getStoryProgress() : null;
    const completedList = Array.isArray(progressSave?.completed) ? progressSave.completed : [];
    const criticalBlocked = typeof isCriticalInstructionActive === 'function'
      ? isCriticalInstructionActive(horror.cue)
      : !!horror.cue;
    const memory = intrusiveMemories.update(dt, {
      chapter: activeStoryChapterId,
      active: state === 'play' && !cfg.flight && !cfg.freefall && !cfg.editorLevel && !cfg.customMapUrl,
      paused,
      distance: dist,
      pathDistance: curSeg ? curSeg.trackStart + segS : dist,
      goal: GOAL,
      dread,
      routeMemory: typeof routeMemory !== 'undefined' ? routeMemory : null,
      profile: typeof activeForkStretch !== 'undefined' && activeForkStretch?.profile ? activeForkStretch.profile.id : null,
      ownedFragments: ownedFrags,
      completedChapters: completedList,
      criticalBlocked,
      highStress: stumbleT > 0 || slow > 0 || copGrabT > 0 || crack > 0.2 || twistedSpiralLeft > 0,
      comfort: !!(reduceMotion || reduceFlashes)
    });
    syncMemoryCue(memory.cue);
  }
  if (typeof updatePursuerAudio === 'function') {
    updatePursuerAudio(dread, play && !cfg.flight && !cfg.freefall,horror.audio);
  }
  const vigOp = (state === 'dead' ? 1 : state === 'win' ? .1 : Math.min(1,.15 + dread * .85 + horror.vignette)).toFixed(2);
  if (_hudCache.vig !== vigOp) { _hudCache.vig = vigOp; $('vig').style.opacity = vigOp; }
  const hitOp = flash.toFixed(2);
  if (_hudCache.hit !== hitOp) { _hudCache.hit = hitOp; $('hit').style.opacity = hitOp; }
  if(guardMotion)recoverRunnerMotion();
}

const _camPlayPos = new THREE.Vector3();
const _camTitlePos = new THREE.Vector3();
const _lookPlay = new THREE.Vector3();
const _lookTitle = new THREE.Vector3();
const _lookBlend = new THREE.Vector3();
const _pCamRef = new THREE.Vector3();
const _callingFocus = new THREE.Vector3();
const _hudCache = { dist: '', pbar: '', bar: '', dreadLabel: '', staminaW: '', staminaBg: '', staminaLabel: '', vig: '', hit: '' };
function resetHudCache() {
  for (const k in _hudCache) _hudCache[k] = '';
}

// Procedural screen-space gravitational vortex & space-distortion post-processing pass
// Warps ONLY the 3D environment (_vortexRT), keeping the Ancient One (_monsterRT) unwarped from another reality
let _vortexRT = null, _monsterRT = null, _vortexPostScene = null, _vortexPostCam = null, _vortexPostMat = null;
function ensureVortexPost() {
  const scale = currentGraphicsProfile().postScale;
  const w = Math.max(1, Math.round(R.domElement.width * scale));
  const h = Math.max(1, Math.round(R.domElement.height * scale));
  const aspect = Math.max(1, R.domElement.width) / Math.max(1, R.domElement.height);
  if (!_vortexRT) {
    const rtOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat
    };
    _vortexRT = new THREE.WebGLRenderTarget(w, h, rtOpts);
    _monsterRT = new THREE.WebGLRenderTarget(w, h, rtOpts);
    _vortexPostScene = new THREE.Scene();
    _vortexPostCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    _vortexPostMat = new THREE.ShaderMaterial({
      uniforms: {
        uScene: { value: _vortexRT.texture },
        uMonster: { value: _monsterRT.texture },
        uTime: { value: 0 },
        uAmt: { value: 0 },
        uCenter: { value: new THREE.Vector2(0.5, 0.8) },
        uAspect: { value: aspect },
        uDread: { value: 0 },
        uCoreRad: { value: VORTEX_CFG.coreRadius },
        uDistRad: { value: VORTEX_CFG.distortRadius },
        uTwist: { value: VORTEX_CFG.twistStrength },
        uPull: { value: VORTEX_CFG.pullStrength },
        uProtectBody: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uScene;
        uniform sampler2D uMonster;
        uniform float uTime;
        uniform float uAmt;
        uniform vec2 uCenter;
        uniform float uAspect;
        uniform float uDread;
        uniform float uCoreRad;
        uniform float uDistRad;
        uniform float uTwist;
        uniform float uPull;
        uniform float uProtectBody;
        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.05 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          // Sample unwarped Ancient One (+ player when depth-sorted with it) at exact screen UV
          vec4 monCol = texture2D(uMonster, vUv);

          vec2 d = vUv - uCenter;
          vec2 da = vec2(d.x * uAspect, d.y);
          float r = length(da);

          // Strict outer cutoff: ZERO distortion outside uDistRad
          float outerR = mix(0.06, uDistRad + uDread * 0.03, uAmt);
          if (r >= outerR) {
            vec3 envCol = texture2D(uScene, vUv).rgb;
            gl_FragColor = vec4(mix(envCol, monCol.rgb, monCol.a), 1.0);
            return;
          }

          float ang = atan(da.y, da.x);
          float rad = mix(0.04, uCoreRad + uDread * 0.02, uAmt);
          float env = smoothstep(outerR, rad * 0.25, r);
          float grav = env * env * uAmt;

          // Warp ONLY the surrounding 3D environment (uScene), never the monster itself
          float ripple = sin(r * 52.0 - uTime * 6.8) * env * 0.006 * uAmt;
          float twist = grav * (uTwist + uDread * 0.8) * (1.0 + 0.12 * sin(r * 28.0 - uTime * 4.5));
          float s = sin(twist), c = cos(twist);
          vec2 rotDa = mat2(c, -s, s, c) * da;

          float pull = 1.0 - grav * uPull * smoothstep(0.0, rad * 0.55, r);
          vec2 dirN = da / max(r, 0.0001);
          vec2 warpedDa = rotDa * pull + dirN * ripple;
          vec2 uvWarped = uCenter + vec2(warpedDa.x / uAspect, warpedDa.y);
          uvWarped = clamp(uvWarped, 0.001, 0.999);

          float ca = grav * (0.011 + uDread * 0.006);
          vec2 caOff = vec2(dirN.x / uAspect, dirN.y) * ca;
          vec3 envWarped;
          envWarped.r = texture2D(uScene, clamp(uvWarped + caOff, 0.001, 0.999)).r;
          envWarped.g = texture2D(uScene, uvWarped).g;
          envWarped.b = texture2D(uScene, clamp(uvWarped - caOff, 0.001, 0.999)).b;

          // Composite unwarped Ancient One cleanly over the warped environment
          vec3 shadedEnv = envWarped * (1.0 - env * uAmt * 0.42);
          // Calling's rig must be protected even where the portal overlaps an
          // arm or neck. The older pursuit choreography keeps its exact look.
          vec3 baseCol = uProtectBody > 0.5 ? shadedEnv : mix(shadedEnv, monCol.rgb, monCol.a);

          // Procedural eldritch spiral filaments & abyssal singularity core (100% seamless 360°, no atan branch cut)
          float logR = log(r + 0.03);
          float spAng = logR * 5.2 - uTime * 3.1;
          float scs = cos(spAng), ssn = sin(spAng);
          vec2 spVec = mat2(scs, -ssn, ssn, scs) * (da / max(rad, 0.01));
          float swirlTex = fbm(spVec * 2.4 + vec2(0.0, r * 6.0 - uTime * 1.4));
          float arms = 0.5 + 0.5 * sin(ang * 3.0 + logR * 11.0 - uTime * 4.4 + swirlTex * 3.0);
          float filament = smoothstep(0.28, 0.88, arms * swirlTex * 1.35);

          float coreMask = smoothstep(rad * 0.54, rad * 0.09, r) * uAmt;
          float rimMask = exp(-pow((r - rad * 0.46) / (rad * 0.26), 2.0)) * env * uAmt;

          vec3 voidCol = vec3(0.012, 0.006, 0.022);
          vec3 purpleCol = vec3(0.24, 0.06, 0.34);
          vec3 eldritchCol = vec3(0.42, 0.82, 0.68);
          vec3 rimCol = mix(purpleCol, eldritchCol, filament * 0.72);

          // Blend vortex filaments & singularity core (keeping monster silhouette unwarped outside the core)
          vec3 col = baseCol + rimCol * rimMask * (0.42 + filament * 1.1) * (uProtectBody > 0.5 ? 1.0 : 1.0 - monCol.a * 0.45);
          col = mix(col, voidCol, clamp(coreMask * (0.88 + 0.12 * swirlTex), 0.0, 0.98));

          if (uProtectBody > 0.5) {
            col = mix(col, monCol.rgb, monCol.a);
            // The event horizon is the only foreground part of the portal.
            // Use the projected aperture, not the animated distortion strength:
            // its opaque center conceals the open neck even in comfort mode.
            // Outside this narrow mask the actor is still sampled unwarped.
            float horizon = 1.0 - smoothstep(uCoreRad * 0.36, uCoreRad * 0.51, r);
            col = mix(col, vec3(0.0), horizon);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
    _vortexPostScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), _vortexPostMat));
  } else if (_vortexRT.width !== w || _vortexRT.height !== h) {
    _vortexRT.setSize(w, h);
    _monsterRT.setSize(w, h);
  }
  _vortexPostMat.uniforms.uAspect.value = aspect;
}

function releaseVortexPostTargets() {
  if (_vortexRT) { _vortexRT.dispose(); _vortexRT = null; }
  if (_monsterRT) { _monsterRT.dispose(); _monsterRT = null; }
  if (_vortexPostScene) {
    _vortexPostScene.traverse(obj => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose();
    });
    _vortexPostScene = null;
  }
  if (_vortexPostMat) { _vortexPostMat.dispose(); _vortexPostMat = null; }
  _vortexPostCam = null;
}

const _vortexProj = new THREE.Vector3();
const _vortexClearCol = new THREE.Color();
function renderMainFrame() {
  return renderWithNightLight(renderLitFrame);
}
function renderLitFrame() {
  const actOne=state!=='title'&&!usesClassicArt()&&supportsActOneArt(curCfg());
  syncUrbanSky(actOne?false:undefined);
  syncShutterSky(madhouseYardSky()||undefined);
  const coast=FF.active&&(FF.subPhase==='surface_swim'||FF.subPhase==='surface_vortex');
  const extraSky=state!=='title'&&(finaleArtEnabled(curCfg())||coast);
  syncCallingSky(actOne||extraSky?true:undefined);
  if (state !== 'title' && (curCfg().id === 'act2_2_frost' || curCfg().id === 'act4_4_shore')) {
    return renderFrostFrame(curCfg().id === 'act4_4_shore');
  }
  const calling=finalVortex(cam)||callingVortexFrame(cam);
  const fx=calling||vortexFx;
  if (fx.amt > 0.005) {
    let cx = fx.x, cy = fx.y, effAmt = fx.amt;
    if (fx.useWorld) {
      cam.updateMatrixWorld();
      _vortexProj.copy(fx.worldPos).project(cam);
      if (_vortexProj.z > 1.0 || _vortexProj.z < -1.0 || !Number.isFinite(_vortexProj.z)) {
        effAmt = 0;
      } else {
        cx = (_vortexProj.x + 1) * 0.5;
        cy = (_vortexProj.y + 1) * 0.5;
      }
    }
    if (effAmt > 0.005) {
      ensureVortexPost();
      const actors=calling?[P,calling.root]:[D,P];
      const rootVis=actors.map(o=>o.visible);
      const savedBg=scene.background, savedAlpha=R.getClearAlpha();
      R.getClearColor(_vortexClearCol);
      const savedVis=[];
      try {
        // 1: pure world, exclude the body even though it is nested in track.
        actors.forEach(o=>o.visible=false);
        R.setRenderTarget(_vortexRT);
        R.render(scene,cam);
        actors.forEach((o,i)=>o.visible=rootVis[i]);

        // 2: unwarped actors. Use layers only for Calling; retain the exact
        // historic pursuit pass (and its lighting) in all other chapters.
        scene.background=null;
        R.setRenderTarget(_monsterRT);R.setClearColor(0x000000,0);R.clear();
        if(calling){
          withCallingActorLayers(scene,cam,actors,()=>R.render(scene,cam));
        }else{
          for(const ch of scene.children){
            savedVis.push([ch,ch.visible]);
            if(ch!==D&&ch!==P&&!ch.isLight)ch.visible=false;
          }
          R.render(scene,cam);
        }
      } finally {
        for(const [ch,visible] of savedVis)ch.visible=visible;
        actors.forEach((o,i)=>o.visible=rootVis[i]);
        scene.background=savedBg;
        R.setClearColor(_vortexClearCol,savedAlpha);
        R.setRenderTarget(null);
      }

      // Pass 3: Composite warped environment + unwarped Ancient One + procedural vortex core to screen
      R.setRenderTarget(null);
      const isPortrait = cam.aspect < 1;
      const portraitSc = isPortrait ? Math.max(0.42, cam.aspect * 0.92) : 1.0;
      const sc = (fx.scale || 1.0) * portraitSc;
      const effCy = isPortrait && !fx.useWorld && !calling ? Math.max(cy, 0.82) : cy;
      _vortexPostMat.uniforms.uTime.value = fx.time;
      _vortexPostMat.uniforms.uAmt.value = effAmt;
      _vortexPostMat.uniforms.uCenter.value.set(cx, effCy);
      _vortexPostMat.uniforms.uDread.value = fx.dread;
      _vortexPostMat.uniforms.uProtectBody.value = calling ? 1 : 0;
      _vortexPostMat.uniforms.uCoreRad.value = calling ? calling.core : VORTEX_CFG.coreRadius * sc;
      _vortexPostMat.uniforms.uDistRad.value = calling ? calling.outer : VORTEX_CFG.distortRadius * sc;
      _vortexPostMat.uniforms.uTwist.value = VORTEX_CFG.twistStrength;
      _vortexPostMat.uniforms.uPull.value = VORTEX_CFG.pullStrength;
      R.render(_vortexPostScene, _vortexPostCam);
      return;
    }
  }
  R.render(scene, cam);
}

// Only bootstrap calls this, after every dependency has initialized.
function initializeGame() {
  if (typeof applyI18nUI === 'function') applyI18nUI();
  applyLevel(0);
  initTrack();
  startAssetLoading({all: new URLSearchParams(location.search).has('exportBuiltin')});
  if (typeof initRealisticModelManifest === 'function') initRealisticModelManifest();

  R.info.autoReset = false;
  let last = performance.now();
  function loop(now) {
    const elapsedMs = Math.max(0, now - last);
    const dt = Math.min(.05, elapsedMs / 1000);
    last = now;
    if (waitingForOpeningEnemies(now)) { requestAnimationFrame(loop); return; }
    recordFramePerformance(elapsedMs);
    update(dt);
    R.info.reset();
    renderMainFrame();
    requestAnimationFrame(loop);
  }
  // Render once synchronously so bootstrap can catch initial frame failures.
  loop(last);
}
