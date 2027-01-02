// Presentation only. All offsets are sampled from existing track frames.
function useWildArt(cfg) {
  return supportsWildernessEnvironment(cfg) && !usesClassicArt();
}
// G04 is deliberately narrower than the existing wilderness overlay.
function useWetWoodland(cfg){
  return !!cfg&&useWildArt(cfg)&&['woods','act3_1_calling','act3_2_swamp_escape'].includes(cfg.id);
}
const WILD_KIT_URLS = Object.freeze({
  pallet_01: 'assets/urban-kit/pallet_01.glb',
  walking_trail_fence: 'assets/urban-kit/walking_trail_fence.glb',
  roll_top_chimney: 'assets/urban-kit/roll_top_chimney.glb',
  outdoor_wall_lamp_01: 'assets/asylum-kit/outdoor_wall_lamp_01.glb'
});
const wildModels = new Map();
function wildModel(name) {
  if (!wildModels.has(name)) {
    const url=WILD_KIT_URLS[name]||('assets/wilderness/'+name+'.glb');
    wildModels.set(name,new Promise(resolve=>{
      new THREE.GLTFLoader().load(url,({scene:model})=>{
        const pal=wildMaterials();
        if(name.startsWith('wooden_')||name==='pallet_01'||name==='walking_trail_fence'){
          const wood=pal.woodProp;
          model.traverse(o=>{if(o.isMesh){o.material.dispose();o.material=wood;}});
        }else if(name==='roll_top_chimney'){
          const clay=pal.clayProp;
          model.traverse(o=>{if(o.isMesh){o.material.dispose();o.material=clay;}});
        }else if(name==='outdoor_wall_lamp_01'){
          const iron=pal.ironProp;
          model.traverse(o=>{if(o.isMesh){o.material.dispose();o.material=iron;}});
        }
        protectTrackResources(model);
        resolve(model);
      },undefined,err=>{console.warn('Scenery omitted',url,err);resolve(null);});
    }));
  }
  return wildModels.get(name);
}
function wildPlace(art,frame,name,x,y,z,scale,turn=0,tilt=0,shadowRx=0,shadowRz=0){
  if(shadowRx>0)wildAddShadow(art,frame,x,Math.max(y,-.24),z,shadowRx,shadowRz||shadowRx,turn,.54);
  const epoch=trackEpoch;
  wildModel(name).then(model=>{
    if(!model || epoch!==trackEpoch || art.seg.deadStub)return;
    const obj=model.clone();
    obj.name='wild-'+name;
    obj.position.copy(urbanLocalPoint(frame,x,y,z));
    obj.scale.setScalar(scale);
    obj.rotation.set(0,frame.yaw+turn,tilt,'YXZ');
    art.detail.add(obj);
  });
}

// Seamless 256px procedural PBR set (RGB albedo, tangent-space Sobel normal,
// and roughness map) built once per material and shared across all biomes.
function wildPBRMaps(kind,normalStrength=2.2){
  const n=256,tau=Math.PI*2/n,r=environmentRandom(environmentSeed('wild-pbr',kind));
  const grids=[4,8,16,32].map(f=>({f,g:Float32Array.from({length:f*f},()=>r())}));
  const fine=Float32Array.from({length:n*n},()=>r());
  function sample(o,x,y){
    const fx=x/n*o.f,fy=y/n*o.f,i=Math.floor(fx),j=Math.floor(fy);
    let u=fx-i,v=fy-j;u=u*u*(3-2*u);v=v*v*(3-2*v);
    const f=o.f,i1=(i+1)%f,j1=(j+1)%f,g=o.g;
    return (g[j*f+i]*(1-u)+g[j*f+i1]*u)*(1-v)+(g[j1*f+i]*(1-u)+g[j1*f+i1]*u)*v;
  }
  function fbm(x,y){
    return sample(grids[0],x,y)*.48+sample(grids[1],x,y)*.28+sample(grids[2],x,y)*.15+sample(grids[3],x,y)*.09;
  }
  const albCv=document.createElement('canvas'),nrmCv=document.createElement('canvas'),rghCv=document.createElement('canvas');
  albCv.width=albCv.height=nrmCv.width=nrmCv.height=rghCv.width=rghCv.height=n;
  const albCtx=albCv.getContext('2d'),nrmCtx=nrmCv.getContext('2d'),rghCtx=rghCv.getContext('2d');
  const albImg=albCtx.createImageData(n,n),nrmImg=nrmCtx.createImageData(n,n),rghImg=rghCtx.createImageData(n,n);
  const hBuf=new Float32Array(n*n);
  const clamp=(v,a=0,b=255)=>v<a?a:v>b?b:v;
  const mix=(a,b,t)=>a+(b-a)*t;
  const ss=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const idx=y*n+x,o=idx*4,gn=fine[idx]-.5;
    const f=fbm(x,y),f2=sample(grids[1],(x+97)%n,(y+53)%n),f3=sample(grids[2],(x+173)%n,(y+119)%n);
    const wx=x*tau,wy=y*tau;
    let cr=180,cg=180,cb=180,h=.5,rg=.88;

    if(kind==='forestBark'){
      const warp=f*1.4+Math.sin(wy*2+f2*3.2)*.32;
      const ridge=Math.sin(wx*11+warp*3.6)*.52+Math.sin(wx*22-wy*2+warp*2.4)*.28+Math.cos(wx*6+wy*3+f2*4)*.20;
      const crack=ss(.36,-.44,ridge);
      const moss=ss(.66,.86,f2*.72+f3*.28)*(1-crack*.55);
      h=.52+ridge*.24-crack*.22+gn*.06;
      cr=mix(188,104,crack)+gn*14;cg=mix(168,88,crack)+gn*12;cb=mix(144,72,crack)+gn*10;
      cr=mix(cr,114,moss*.50);cg=mix(cg,144,moss*.50);cb=mix(cb,92,moss*.50);
      rg=.93-crack*.07-moss*.12+gn*.04;
    }else if(kind==='plank'){
      const board=Math.floor(y/32),by=y%32,bHash=grids[1].g[board%64],bHash2=grids[2].g[(board*7+5)%256];
      const jointOff=((board*97+31)%256),jx=(x+jointOff)%256;
      const gap=by<2||jx<2?1:0,bevel=by===2||by===31||jx===2?1:0;
      // Tight, straight longitudinal wood fibers with subtle natural waviness.
      const fiber=Math.sin(wy*42+Math.sin(wx*1+bHash*6.28)*.55+f*1.5)*.5+.5;
      const fineFiber=Math.sin(wy*88+f2*1.8)*.5+.5;
      const grain=fiber*.65+fineFiber*.35;
      const kx=(x+board*71)%256-128,ky=by-16,knot=Math.exp(-(kx*kx*.0018+ky*ky*.024))*ss(.55,.85,bHash2);
      const nail=(Math.abs(jx-9)<1.8&&(Math.abs(by-7)<1.8||Math.abs(by-24)<1.8))?1:0;
      const damp=ss(.60,.86,f2*.65+f*.35);
      h=(gap?.14:bevel?.48:.56+(grain-.5)*.08-knot*.08-nail*.18)+gn*.035;
      const tone=.84+bHash*.26+(grain-.5)*.11-knot*.18;
      cr=(188*tone-gap*92-nail*62+gn*10);
      cg=(168*tone-gap*84-nail*58+gn*9);
      cb=(140*tone-gap*72-nail*52+gn*8);
      cr=mix(cr,116,damp*.28);cg=mix(cg,134,damp*.28);cb=mix(cb,106,damp*.28);
      rg=gap?.97:nail?.52:(.88-grain*.05-damp*.20+gn*.04);
    }else if(kind==='trailDirt'){
      // Compacted natural forest earth with fine pebble grit and soft loam mottling.
      const grit=ss(.86,.97,fine[idx]*.7+f3*.3);
      const damp=ss(.42,.78,f*.65+f2*.35);
      const streak=Math.sin(wx*3+f*2.4)*.5+.5;
      h=.50+(f-.5)*.18+(f3-.5)*.10+grit*.14-damp*.06+gn*.05;
      cr=mix(174,132,damp)+grit*26+(streak-.5)*14+gn*12;
      cg=mix(156,118,damp)+grit*22+(streak-.5)*12+gn*10;
      cb=mix(128,96,damp)+grit*16+(streak-.5)*8+gn*8;
      rg=mix(.95,.68,damp)-grit*.06+gn*.04;
    }else if(kind==='wetMud'){
      // Fine damp peat & silt mud with subtle uneven clods (no wavy plastic ridges).
      const damp=ss(.38,.76,f*.72+f2*.28);
      const clod=ss(.64,.90,f3*.7+fine[idx]*.3);
      const flow=Math.sin(wx*2+f2*2.2)*.5+.5;
      h=.48+(1-damp)*.14+(f3-.5)*.12+clod*.10+gn*.04;
      cr=mix(146,96,damp)+clod*18+(flow-.5)*10+gn*9;
      cg=mix(138,94,damp)+clod*15+(flow-.5)*9+gn*8;
      cb=mix(118,82,damp)+clod*11+(flow-.5)*7+gn*7;
      rg=mix(.88,.44,damp)+clod*.08+gn*.03;
    }else if(kind==='soil'){
      const moss=ss(.42,.76,f*.55+f2*.45);
      const litter=ss(.80,.95,f3*.65+fine[idx]*.35);
      h=.50+(f-.5)*.20+moss*.08+litter*.08+gn*.04;
      cr=mix(144,116,moss)+litter*28+gn*8;
      cg=mix(136,144,moss)+litter*12+gn*8;
      cb=mix(112,100,moss)-litter*10+gn*7;
      rg=mix(.94,.76,moss)-litter*.04+gn*.03;
    }else if(kind==='field'){
      const ridge=Math.sin(wx*4+Math.sin(wy*2)*.6+f*1.8)*.5+.5;
      const thatch=ss(.54,.84,f3*.6+f2*.4);
      h=.48+ridge*.11+(f-.5)*.18+thatch*.08+gn*.04;
      cr=mix(148,176,thatch)-((1-ridge)*14)+gn*9;
      cg=mix(142,164,thatch)-((1-ridge)*12)+gn*8;
      cb=mix(110,120,thatch)-((1-ridge)*9)+gn*7;
      rg=mix(.93,.79,1-ridge)+gn*.04;
    }else if(kind==='stoneRough'){
      // Mottled fractured granite & slate with fine mineral texture and organic moss.
      const strata=Math.sin(wy*3+f*3.2)*.5+.5;
      const hairline=ss(.06,.012,Math.abs(f2-.5+(f3-.5)*.35));
      const moss=ss(.58,.84,f*.5+f2*.5);
      const lichen=ss(.82,.95,f3*.7+fine[idx]*.3);
      h=.52+(f-.5)*.24+(f3-.5)*.16+strata*.08-hairline*.24+gn*.06;
      cr=156+(f-.5)*40+(f3-.5)*22-hairline*48-moss*28+lichen*24+gn*12;
      cg=158+(f-.5)*38+(f3-.5)*20-hairline*44+moss*12+lichen*20+gn*11;
      cb=150+(f-.5)*34+(f3-.5)*18-hairline*42-moss*24+lichen*4+gn*10;
      rg=.88-hairline*.06-moss*.16+lichen*.08+gn*.05;
    }else if(kind==='rustedMetal'){
      const rib=Math.sin(wx*14)*.5+.5;
      const seam=y%128<3?1:0;
      const rivet=(Math.abs((y%128)-8)<2.4&&(x%32<4))?1:0;
      const rust=ss(.30,.74,f*.65+f2*.35+(1-rib)*.14);
      const deepRust=ss(.62,.88,f2*.55+f3*.45);
      h=.48+rib*.26-seam*.24+rivet*.22+(rust-.5)*.10+gn*.05;
      // Bare steel/faded paint -> warm burnt rust -> dark iron oxide pits
      cr=mix(164,198,rust)-deepRust*48-seam*60+gn*14;
      cg=mix(174,116,rust)-deepRust*42-seam*55+gn*12;
      cb=mix(172,74,rust)-deepRust*28-seam*48+gn*10;
      rg=mix(.38,.88,rust)+deepRust*.08+gn*.04;
    }else if(kind==='plaster'){
      const peel=ss(.70,.88,f2*.6+f3*.4);
      const streak=ss(.64,.90,sample(grids[1],x,Math.floor(y*.25)%n));
      h=.54+(f-.5)*.18-peel*.26+gn*.05;
      cr=206+(f-.5)*32-peel*58-streak*26+gn*12;
      cg=200+(f-.5)*30-peel*62-streak*24+gn*12;
      cb=184+(f-.5)*28-peel*68-streak*28+gn*10;
      rg=.88+peel*.08-streak*.14+gn*.04;
    }else if(kind==='brick'){
      const row=Math.floor(y/32),xx=(x+(row%2)*32)%64,yy=y%32;
      const mortar=xx<3||yy<3?1:0,bVar=grids[1].g[((row*7+Math.floor((x+(row%2)*32)/64)*13)%64)];
      const moss=ss(.66,.88,f2);
      h=mortar?.22:(.60+(f-.5)*.18+bVar*.10+gn*.06);
      cr=mortar?142:(194+(bVar-.5)*44+(f-.5)*26-moss*42)+gn*14;
      cg=mortar?140:(142+(bVar-.5)*34+(f-.5)*22+moss*12)+gn*12;
      cb=mortar?132:(124+(bVar-.5)*28+(f-.5)*18-moss*26)+gn*10;
      rg=mortar?.95:(.86-moss*.18+gn*.05);
    }else{ // roof (aged corrugated/slate shingles)
      const row=Math.floor(y/32),xx=(x+(row%2)*16)%32,yy=y%32;
      const lap=yy<3||xx<2?1:0,moss=ss(.64,.88,f2),rust=ss(.72,.92,f3);
      h=(lap?.24:.56+(yy/32)*.14+(f-.5)*.18)+gn*.05;
      cr=150+(f-.5)*34-lap*48-moss*20+rust*52+gn*12;
      cg=156+(f-.5)*32-lap*48+moss*20+rust*10+gn*12;
      cb=152+(f-.5)*30-lap*46-moss*22-rust*26+gn*10;
      rg=.78-moss*.14+rust*.14+gn*.05;
    }

    hBuf[idx]=h;
    albImg.data[o]=clamp(cr);albImg.data[o+1]=clamp(cg);albImg.data[o+2]=clamp(cb);albImg.data[o+3]=255;
    const rv=clamp(rg*255,32,252);
    rghImg.data[o]=rghImg.data[o+1]=rghImg.data[o+2]=rv;rghImg.data[o+3]=255;
  }

  // Periodic Sobel normal derivation from height buffer.
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const xm=(x+n-1)%n,xp=(x+1)%n,ym=(y+n-1)%n,yp=(y+1)%n;
    const hx=(hBuf[ym*n+xp]+2*hBuf[y*n+xp]+hBuf[yp*n+xp])-(hBuf[ym*n+xm]+2*hBuf[y*n+xm]+hBuf[yp*n+xm]);
    const hy=(hBuf[yp*n+xm]+2*hBuf[yp*n+x]+hBuf[yp*n+xp])-(hBuf[ym*n+xm]+2*hBuf[ym*n+x]+hBuf[ym*n+xp]);
    let nx=-hx*normalStrength,ny=-hy*normalStrength,nz=1;
    const inv=1/Math.hypot(nx,ny,nz);nx*=inv;ny*=inv;nz*=inv;
    const o=(y*n+x)*4;
    nrmImg.data[o]=clamp((nx*.5+.5)*255);
    nrmImg.data[o+1]=clamp((ny*.5+.5)*255);
    nrmImg.data[o+2]=clamp((nz*.5+.5)*255);
    nrmImg.data[o+3]=255;
  }
  albCtx.putImageData(albImg,0,0);nrmCtx.putImageData(nrmImg,0,0);rghCtx.putImageData(rghImg,0,0);
  const wrap=cv=>{const tx=new THREE.CanvasTexture(cv);tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.anisotropy=4;return tx;};
  return {map:wrap(albCv),normalMap:wrap(nrmCv),roughnessMap:wrap(rghCv)};
}

// World-space anti-repetition, damp ground-root integration and simulated
// indirect hemisphere bounce. Compatible with Three.js r128 WebGL 1 & WebGL 2.
function wildEnhancePBR(mat,shared,cacheKey,opts={}){
  const macroAmt=opts.macroAmt??.16,groundDamp=opts.groundDamp?1:0,bounceAmt=opts.bounceAmt??.18,roadMode=opts.roadMode||0,vergeMode=opts.vergeMode?1:0;
  mat.customProgramCacheKey=()=>'wild-pbr-'+cacheKey;
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader='varying vec3 vWildPos; varying vec3 vWildNorm;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 wWorldPt = modelMatrix * vec4( transformed, 1.0 );
        vWildPos = wWorldPt.xyz;
        vWildNorm = normalize( mat3( modelMatrix ) * objectNormal );`);
    shader.fragmentShader=`uniform float seconds, pressure, lightLevel; uniform vec3 biome;
      varying vec3 vWildPos; varying vec3 vWildNorm;\n`+shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        float wMacA = sin(vWildPos.x * .11 + sin(vWildPos.z * .09) * 1.4) * cos(vWildPos.z * .13 - vWildPos.x * .07);
        float wMacB = sin(vWildPos.x * .31 - vWildPos.z * .27 + vWildPos.y * .45) * cos(vWildPos.z * .23 + vWildPos.x * .19);
        float wMacro = wMacA * .62 + wMacB * .38;
        diffuseColor.rgb *= (1.0 + wMacro * ${macroAmt.toFixed(3)});
        diffuseColor.rgb *= vec3(1.0 + wMacB * .045, 1.0 + wMacA * .035, 1.0 - wMacB * .045);
        // Broken blue light under trees, green reflected light at the water,
        // warm grazing light in fields. Reuse the world-space material masks.
        float wGap = smoothstep(-.27, .58, wMacro);
        diffuseColor.rgb *= 1.0 + biome.x * vec3(-.05,.04,.18) * wGap
          + biome.y * vec3(-.09,.09,.075) + biome.z * vec3(.24,.09,-.095);
        ${groundDamp?`
          float wRoot = smoothstep(.95, -.08, vWildPos.y);
          float wMossBand = wRoot * (.45 + .55 * smoothstep(-.2, .55, wMacB));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.58, .69, .54), wMossBand * .52);
        `:''}
        ${vergeMode?`
          float wVLat = abs(vUv.x) * 4.0;
          float wVSide = vUv.x < 0.0 ? -1.0 : 1.0;
          float wVMeander = sin(vWildPos.z * .21 + wVSide * 1.73 + vWildPos.x * .14) * .34
            + sin(vWildPos.z * .63 - wVSide * 2.41 + vWildPos.x * .47) * .20
            + wMacB * .32;
          float wPatch = smoothstep(-.38, .56, wMacA + wMacB * .55);
          // Dead-grass / leaf-litter transition belt near the trail fading organically into outer biome ground.
          float wDeadZone = (1.0 - smoothstep(2.65, 4.35, wVLat - wVMeander)) * smoothstep(1.35, 2.35, wVLat - wVMeander * .6);
          vec3 wDeadCol = biome.z * vec3(.33, .28, .16) + biome.x * vec3(.21, .19, .13) + biome.y * vec3(.17, .21, .15);
          vec3 wOuterCol = biome.z * vec3(.29, .26, .15) + biome.x * vec3(.14, .20, .13) + biome.y * vec3(.14, .20, .16);
          float wOuterBlend = smoothstep(3.05, 4.45, wVLat - wVMeander * .5);
          diffuseColor.rgb *= (.78 + .24 * wPatch);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .52, wDeadCol, .66 + biome.z * .18), wDeadZone * (.56 + .36 * wPatch));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .68, wOuterCol, .48 + biome.z * .28), wOuterBlend * (.58 + biome.z * .24));
        `:''}
        ${roadMode>0?`
          vec2 wRoadP = vUv * 4.0;
          float wRoadSide = vUv.x < 0.0 ? -1.0 : 1.0;
          float wLat = abs(wRoadP.x);
          vec2 wCanopyUv = wRoadP + vec2(sin(wRoadP.y * 1.66 + wRoadP.x), cos(wRoadP.x * 2.6 - wRoadP.y * .55)) * .47;
          float wCanopy = texture2D(map, wCanopyUv * .108).r;
          float wFineEdge = texture2D(map, vWildPos.xz * .23 + vec2(wRoadSide * .37, .19)).r;
          // Asymmetric multi-frequency meander so left & right trail edges weave naturally through dead grass and litter.
          float wMeander = sin(vWildPos.z * .21 + wRoadSide * 1.73 + vWildPos.x * .14) * .38
            + sin(vWildPos.z * .63 - wRoadSide * 2.41 + vWildPos.x * .47) * .22
            + cos(vWildPos.z * 1.55 + vWildPos.x * 1.18 + wRoadSide * .91) * .11
            + (wCanopy - .5) * .62 + (wFineEdge - .5) * .38;
          float wTrailEdge = 2.08 + biome.z * .16 - biome.y * .10 + wMeander;
          float wFalloff = 1.0 - .32 * smoothstep(wTrailEdge - .85, wTrailEdge + .45, wLat);
          float wCanopyLt = sin(wCanopyUv.x * 2.1 + wCanopyUv.y * 1.3 + vWildPos.z * .05) * cos(wCanopyUv.y * 1.2);
          diffuseColor.rgb *= wFalloff * (.68 + .15 * wCanopyLt + .22 * smoothstep(.50, .84, wCanopy));
          diffuseColor.rgb += vec3(.026, .036, .044) * smoothstep(.42, .76, wCanopyLt) * wFalloff;
          diffuseColor.rgb += wFalloff * (.28 + .72*wGap) *
            (biome.x*vec3(.022,.042,.061) + biome.y*vec3(.017,.043,.041) + biome.z*vec3(.064,.045,.023));
          ${roadMode===2?`
            float wRut = abs(abs(wRoadP.x + .14 * sin(wRoadP.y * .31) + .05 * sin(wRoadP.y * .73)) - 1.13);
            float wRutMask = 1.0 - smoothstep(.11, .30, wRut);
            float wTread = smoothstep(.10, .75, sin(31.0 * wRoadP.y + wRut * 18.0));
            float wWet = smoothstep(.18, .78, sin(wRoadP.y * .72 + vWildPos.z * .07) + .35 * cos(wRoadP.x * 5.2) + wMacB * .55);
            diffuseColor.rgb *= 1.0 - wRutMask * (.16 + .20 * wTread + .24 * wWet);
            diffuseColor.rgb += vec3(.048, .060, .068) * wWet * wRutMask;
            // Rural dirt tracks often keep a broken strip of crushed dead grass along the center crown between ruts.
            float wCenterNoise = smoothstep(-.18, .48, wMacB * .65 + (wFineEdge - .42) * 1.15);
            float wCenterCrown = biome.z * (1.0 - smoothstep(.16, .70 + .18 * sin(vWildPos.z * .43), wLat)) * wCenterNoise;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .30, .18) * (.80 + .30 * wFineEdge), wCenterCrown * .68);
          `:''}
          // Dead-grass / dry-thatch / forest-litter transition fringe before the path dissolves into the verge.
          float wDeadMask = smoothstep(wTrailEdge - .62, wTrailEdge + .22, wLat);
          vec3 wEdgeTint = biome.z * vec3(.38, .33, .19) + biome.x * vec3(.23, .20, .13) + biome.y * vec3(.18, .22, .16);
          float wTuftBreak = smoothstep(.28, .78, wFineEdge * .7 + wMacB * .35 + .22);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .62, wEdgeTint, .72), wDeadMask * (.55 + .40 * wTuftBreak));
          // Organic feathered alpha fade well inside the widened strip boundary so no straight geometric edge is ever visible.
          float wEdgeAlpha = 1.0 - smoothstep(wTrailEdge - .06, wTrailEdge + .72, wLat);
          wEdgeAlpha *= 1.0 - smoothstep(3.20, 3.65, wLat);
          diffuseColor.a *= wEdgeAlpha;
        `:''}`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float wRghMac = sin(vWildPos.x * .23 + vWildPos.z * .19) * cos(vWildPos.z * .14 - vWildPos.x * .11);
        roughnessFactor = clamp(roughnessFactor + wRghMac * .09 ${groundDamp?'- smoothstep(.75, -.05, vWildPos.y) * .10':''}, .24, .98);
        ${roadMode===2?`
          vec2 wRP2 = vUv * 4.0;
          float wRut2 = abs(abs(wRP2.x + .14 * sin(wRP2.y * .31) + .05 * sin(wRP2.y * .73)) - 1.13);
          float wPuddle = (1.0 - smoothstep(.08, .32, wRut2)) * smoothstep(.24, .78, sin(wRP2.y * .72 + vWildPos.z * .07) + .35 * cos(wRP2.x * 5.2));
          roughnessFactor = mix(roughnessFactor, .34, wPuddle * (.75 - biome.z * .38));
          // Matte dry roughness along dead-grass edges and rural center crown.
          roughnessFactor = mix(roughnessFactor, .97, smoothstep(1.65, 2.55, abs(wRP2.x)) * .88);
          roughnessFactor = mix(roughnessFactor, .97, biome.z * (1.0 - smoothstep(.18, .72, abs(wRP2.x))) * .85);
        `:''}`)
      .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
        vec3 wN = normalize(vWildNorm);
        float wUp = max(0.0, wN.y);
        float wDn = max(0.0, -wN.y);
        float wSide = 1.0 - abs(wN.y);
        vec3 wSkyFill = vec3(.16, .23, .25) * wUp;
        vec3 wGroundBounce = vec3(.15, .16, .11) * (wDn * .85 + wSide * .48);
        outgoingLight += diffuseColor.rgb * (wSkyFill + wGroundBounce) * lightLevel * ${bounceAmt.toFixed(3)};
        gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
  };
  return mat;
}

// Eight tiles with padding for mipmaps. Draw once, share across all biomes.
function wildAtlas(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d'),r=environmentRandom(19375);
  function line(x,y,X,Y,w,shade,tint=0){
    const cr=Math.min(255,Math.max(0,shade+tint)),cg=Math.min(255,Math.max(0,shade)),cb=Math.min(255,Math.max(0,shade-tint));
    c.strokeStyle='rgb('+Math.round(cr)+','+Math.round(cg)+','+Math.round(cb)+')';
    c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function leaf(x,y,a,l,w,v,warm=0){
    const cr=Math.min(255,Math.max(0,v+warm)),cg=Math.min(255,Math.max(0,v+warm*.3)),cb=Math.min(255,Math.max(0,v-warm));
    c.fillStyle='rgb('+Math.round(cr)+','+Math.round(cg)+','+Math.round(cb)+')';
    c.beginPath();c.ellipse(x,y,w,l,a,0,Math.PI*2);c.fill();
  }
  for(let tile=0;tile<8;tile++){
    c.save();c.translate(tile%4*256,tile<4?0:256);
    c.beginPath();c.rect(4,4,248,248);c.clip();
    if(tile===0){ // broadleaf sprays with deeper inner crown self-shadow
      function fork(x,y,a,l,n){
        const X=x+Math.sin(a)*l,Y=y-Math.cos(a)*l;
        line(x,y,X,Y,n+1,86+n*8,6);
        if(n)for(const s of [-1,1])fork(X,Y,a+s*(.31+r()*.46),l*.76,n-1);
        if(n<3)for(let i=0;i<20;i++){
          const lx=X+r()*40-20,ly=Y+r()*40-20;
          const depth=Math.max(0,Math.min(1,1-(ly/250)));
          leaf(lx,ly,a+r()*2,6+r()*9,3+r()*3.2,86+depth*52+r()*112,(r()-.5)*18);
        }
      }
      for(let i=-1;i<=1;i++)fork(128,251,i*.52,66,4);
    }else if(tile===1){ // spruce with layered inner shade
      for(let i=0;i<26;i++){
        const f=i/26,s=i%2?1:-1,Y=228-f*206;
        line(128,Y,128,Y-18,6,118+f*40);
        const span=(1-f*.84)*(78+r()*56);
        for(let j=0;j<52;j++){
          const u=j/52,x=128+s*span*u,y=Y+u*32-u*u*18;
          line(x,y,x+s*(4+r()*12),y-16+r()*39,2+r()*4.5,68+u*44+f*32+r()*118,(r()-.5)*12);
        }
      }
    }else if(tile===2){ // fern with shadowed base
      for(let k=-4;k<=4;k++){
        const h=207-Math.abs(k)*29;
        for(let i=0;i<22;i++){
          const u=i/22,x=128+k*28*u,y=248-h*(1.45*u-.45*u*u);
          line(x,y,x+k*1.35,y-h*(1.45-.9*u)/22,2,110+u*70);
          for(const s of [-1,1])leaf(x+s*8,y-3,s*.99,4+12*Math.sin(u*3.14),2.5,95+u*55+r()*95,(r()-.5)*14);
        }
      }
    }else if(tile===3 || tile===4){ // meadow thatch & swamp sedge
      for(let i=0;i<92;i++){
        const x=26+r()*204,h=46+r()*174,lean=(x-128)*.28+r()*35-16;
        const baseTone=58+r()*95,tipTone=108+r()*142;
        line(x,252,x+lean*.32,252-h*.64,4,baseTone,tile===3?8:0);
        line(x+lean*.32,252-h*.64,x+lean,252-h,2,tipTone,tile===3?12:0);
        if(i%5===0)leaf(x+lean,252-h,-lean/h,16,tile===3?3:5,tile===3?232:82,tile===3?14:-6);
      }
    }else if(tile===5){ // hanging moss
      for(let i=0;i<48;i++){
        const x=r()*241,h=45+r()*198;
        line(x,5,x+7,h,2,96);
        for(let y=8;y<h;y+=8)leaf(x+7*y/h+r()*7,y,r()*1.3,9,3,74+r()*138,(r()-.5)*12);
      }
    }else if(tile===6){ // dry fallen leaf litter
      for(let i=0;i<78;i++)leaf(r()*256,r()*256,r()*3.14,4.5+r()*9.5,3.5+r()*1.5,78+r()*162,(r()-.35)*28);
    }else{ // floating lily pads with radial veins
      for(let i=0;i<18;i++){
        const x=r()*204+26,y=r()*204+26,rad=11+r()*19,rot=.5+r()*5;
        c.fillStyle=i%3?'#88947d':'#b7c29e';c.beginPath();c.moveTo(x,y);
        c.arc(x,y,rad,rot,rot+5.85);c.closePath();c.fill();
        c.strokeStyle='rgba(55,68,50,.45)';c.lineWidth=1;c.stroke();
      }
    }
    c.restore();
  }
  const tx=new THREE.CanvasTexture(canvas);
  tx.anisotropy=4;
  return tx;
}

let wildPalette;
function wildMaterials(){
  if(wildPalette)return wildPalette;
  const shared={biome:{value:new THREE.Vector3()},wind:{value:0},fineWater:{value:0},
    wetWoodland:{value:0},seconds:{value:0},pressure:{value:0},lightLevel:{value:1},skyTint:{value:new THREE.Color(0x283e3b)}};
  const foliage=new THREE.MeshBasicMaterial({map:wildAtlas(),alphaTest:.37,side:THREE.DoubleSide});
  foliage.customProgramCacheKey=()=>'wild-foliage-v4';
  foliage.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader='attribute vec4 sprig; attribute vec3 basePt, tint; uniform float seconds, lightLevel, wind, wetWoodland; uniform vec3 biome; varying vec3 pigment;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`#include <uv_vertex>
        vUv=(uv+vec2(mod(sprig.w,4.),1.-floor(sprig.w/4.)))*vec2(.25,.5);`)
      .replace('#include <begin_vertex>',`
        float a=sprig.z;
        float u=(uv.x-.5)*sprig.x;
        float h=uv.y*sprig.y;
        vec3 across=vec3(cos(a),0.,-sin(a));
        vec3 transformed=basePt+across*u;
        float wBreak=.86+.26*sin(basePt.x*.27+basePt.z*.19+sprig.z*1.7);
        if(sprig.w>=6.) transformed+=vec3(sin(a),0.,cos(a))*(h-sprig.y*.5);
        else {
          transformed.y+=h;
          float wt=sprig.w==5.?1.-uv.y:uv.y;
          float breeze=sin(seconds*1.6+basePt.x*.62+basePt.z*.45);
          float front=sin(basePt.x*.22+basePt.z*.14-seconds*1.24);
          float mask=biome.x+biome.y+biome.z;
          float sway=breeze*(1.-mask)+wind*(front+.39*breeze);
          transformed.xz+=min(sprig.y,2.)*.067*wt*vec2(sway,wind*front*.48);
        }
        float vShade=sprig.w>=6.?.92:.42+.74*pow(uv.y,.85);
        vec3 bounceFill=sprig.w>=6.?vec3(.025,.030,.020):vec3(.03,.045,.035)*(1.-uv.y);
        float tip=sprig.w>=6. ? .18 : (sprig.w==5.?1.-uv.y:uv.y);
        vec3 rim=biome.x*vec3(.095,.18,.23)+biome.y*vec3(.13,.22,.10)+biome.z*vec3(.34,.19,.06);
        pigment=(tint*wBreak*vShade+bounceFill+rim*tip*tip)*lightLevel;
        // Depth grading in the existing instanced pass; no added foliage cards.
        float damp=wetWoodland*clamp(biome.x*.65+biome.y+biome.z*.22,0.,1.);
        float depth=smoothstep(8.,38.,length(cameraPosition-basePt));
        float isLeaf=1.-step(5.5,sprig.w);
        float gloss=isLeaf*tip*tip*(1.-depth)*(.5+.5*wBreak);
        pigment=mix(pigment,pigment*mix(vec3(.85,.91,.84),vec3(.67,.81,.83),depth),damp);
        pigment+=damp*gloss*vec3(.055,.085,.073)*lightLevel;`);
    shader.fragmentShader='varying vec3 pigment;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb*=pigment;');
  };

  // Multi-channel PBR materials with normal + roughness maps and anti-repetition.
  const mkPBR=(kind,opts={})=>{
    const maps=wildPBRMaps(kind,opts.normalStrength??1.6);
    const ns=opts.normalScale??.82;
    const mat=new THREE.MeshStandardMaterial({
      color:opts.color??0xffffff,
      vertexColors:opts.vertexColors!==false,
      map:maps.map,
      normalMap:maps.normalMap,
      normalScale:new THREE.Vector2(ns,ns),
      roughnessMap:maps.roughnessMap,
      roughness:opts.roughness??1.0,
      metalness:opts.metalness??0.0
    });
    return wildEnhancePBR(mat,shared,opts.cacheKey||kind,opts);
  };

  const bark=mkPBR('forestBark',{normalStrength:2.0,normalScale:.92,roughness:.96,groundDamp:true,bounceAmt:.28,macroAmt:.17});
  const plank=mkPBR('plank',{normalStrength:1.25,normalScale:.65,roughness:.94,groundDamp:true,bounceAmt:.28,macroAmt:.17});
  const stoneRough=mkPBR('stoneRough',{normalStrength:1.45,normalScale:.74,roughness:.94,groundDamp:true,bounceAmt:.25,macroAmt:.18});
  const rustedMetal=mkPBR('rustedMetal',{normalStrength:2.0,normalScale:.92,roughness:.94,metalness:.36,groundDamp:true,bounceAmt:.34,macroAmt:.18});
  const plaster=mkPBR('plaster',{normalStrength:1.5,normalScale:.75,roughness:.95,groundDamp:true,bounceAmt:.26,macroAmt:.17});
  const brick=mkPBR('brick',{normalStrength:1.8,normalScale:.85,roughness:.94,groundDamp:true,bounceAmt:.24,macroAmt:.16});
  const roof=mkPBR('roof',{normalStrength:1.8,normalScale:.85,roughness:.90,metalness:.14,groundDamp:false,bounceAmt:.24,macroAmt:.17});
  const soil=mkPBR('soil',{normalStrength:1.2,normalScale:.62,roughness:.96,groundDamp:false,bounceAmt:.15,macroAmt:.22});
  const field=mkPBR('field',{normalStrength:1.2,normalScale:.60,roughness:.96,groundDamp:false,bounceAmt:.15,macroAmt:.22});
  const wetMudBase=mkPBR('wetMud',{normalStrength:1.0,normalScale:.55,roughness:.94,groundDamp:false,bounceAmt:.16,macroAmt:.20});
  const verge=mkPBR('soil',{cacheKey:'verge',normalStrength:1.1,normalScale:.58,roughness:.95,vergeMode:true,bounceAmt:.14,macroAmt:.22});

  // Un-vertex-colored PBR material clones for CC0 Base Mesh GLBs (boat, barrow, pallet, fence, chimney, lamp).
  const woodProp=new THREE.MeshStandardMaterial({
    color:0xa88666,vertexColors:false,map:plank.map,normalMap:plank.normalMap,
    normalScale:new THREE.Vector2(.75,.75),roughnessMap:plank.roughnessMap,roughness:.92,metalness:.02
  });
  wildEnhancePBR(woodProp,shared,'wood-prop',{groundDamp:true,bounceAmt:.30,macroAmt:.16});
  const clayProp=new THREE.MeshStandardMaterial({
    color:0x946d58,vertexColors:false,map:brick.map,normalMap:brick.normalMap,
    normalScale:new THREE.Vector2(.8,.8),roughnessMap:brick.roughnessMap,roughness:.92,metalness:0
  });
  wildEnhancePBR(clayProp,shared,'clay-prop',{groundDamp:false,bounceAmt:.26,macroAmt:.14});
  const ironProp=new THREE.MeshStandardMaterial({
    color:0x887466,vertexColors:false,map:rustedMetal.map,normalMap:rustedMetal.normalMap,
    normalScale:new THREE.Vector2(.85,.85),roughnessMap:rustedMetal.roughnessMap,roughness:.88,metalness:.42
  });
  wildEnhancePBR(ironProp,shared,'iron-prop',{groundDamp:false,bounceAmt:.30,macroAmt:.14});

  const roads={};
  const dirtMaps=wildPBRMaps('trailDirt',.95);
  const mudMaps=wildPBRMaps('wetMud',.90);
  for(const key of ['trailDirt','wetMud','field']){
    const maps=key==='trailDirt'?dirtMaps:mudMaps;
    const road=new THREE.MeshStandardMaterial({
      color:0xffffff,vertexColors:true,map:maps.map,normalMap:maps.normalMap,
      normalScale:new THREE.Vector2(.58,.58),roughnessMap:maps.roughnessMap,
      roughness:key==='trailDirt'?.96:.92,metalness:key==='trailDirt'?0:.03,
      transparent:true,depthWrite:false
    });
    roads[key]=wildEnhancePBR(road,shared,'road-'+key,{roadMode:key==='trailDirt'?1:2,bounceAmt:.15,macroAmt:.14});
  }

  // Natural reflective & rippled water using world-space capillary waves,
  // Schlick Fresnel sky/canopy reflection, shoreline darkening & subtle rings.
  const water=getUrbanPalette().water.clone();
  water.roughness=.24;water.metalness=.14;water.bumpScale=.018;
  water.customProgramCacheKey=()=>'wild-water-v5';
  water.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader='attribute float bankDepth; varying float vBank; varying vec3 vWaterPos;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        vBank = bankDepth;
        vWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader=`uniform float seconds, pressure, lightLevel; uniform vec3 biome;
      uniform vec3 skyTint; uniform float fineWater, wind, wetWoodland; varying float vBank;
      varying vec3 vWaterPos;\n`+shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
      vec2 wP = vWaterPos.xz;
      vec3 wView = normalize(cameraPosition - vWaterPos);
      float wDist = length(cameraPosition - vWaterPos);
      float wAtten = 1.0 - smoothstep(14.0, 58.0, wDist);
      // Multi-directional wind swells & capillary ripples in world XZ space.
      float wA = sin(wP.x * 1.45 + wP.y * .62 + seconds * .95) * cos(wP.y * 1.18 - wP.x * .44 - seconds * .68);
      float wB = sin(wP.x * 3.30 - wP.y * 2.40 + seconds * 1.65) * .55;
      float wC = cos(wP.x * 5.80 + wP.y * 4.90 - seconds * 2.15) * .32 * wAtten;
      float wTex = texture2D(map, wP * .11 + vec2(seconds * .014, -seconds * .011)).r - .5;
      float wTex2 = texture2D(map, wP * .21 + vec2(-seconds * .018, seconds * .013)).r - .5;
      vec3 wN = vec3(
        (wB * .095 + wC * .060 + wTex * .18) * (0.45 + 0.55 * wAtten),
        1.0,
        (wA * .105 - wC * .060 + wTex2 * .18) * (0.45 + 0.55 * wAtten)
      );
      // Sheltered banks damp waves. Exposed channels catch the grass gusts.
      float wWet = biome.x + biome.y + biome.z;
      float wMargin = 1.0 - smoothstep(.08,1.45,vBank + wTex*.52);
      wN.xz *= mix(1.,(.72+.68*wind)*(1.-.58*wMargin),wWet);
      wN = normalize(wN);
      float wNdotV = clamp(dot(wN, wView), 0.0, 1.0);
      float wFres = 0.08 + 0.92 * pow(1.0 - wNdotV, 3.0);
      // Deep murky swamp absorption vs distorted moonlit sky & dark tree reflections.
      vec3 wDeep = outgoingLight * .38 + vec3(.024, .048, .046) * lightLevel;
      float wCanopyRefl = .5 + .5 * sin(wP.y * .42 + wN.x * 6.0 + sin(wP.x * .35 + wN.z * 4.5));
      vec3 wSkyRefl = mix(skyTint * (1.05 + .55 * lightLevel), vec3(.28, .44, .44) * lightLevel, .46);
      wSkyRefl = mix(wSkyRefl, vec3(.21, .15, .28) * lightLevel, pressure * .34);
      vec3 wRefl = mix(wSkyRefl * .32, wSkyRefl * 1.28, smoothstep(.20, .82, wCanopyRefl));
      // Moonlight grazing specular glints along perturbed wave crests.
      vec3 wMoonDir = normalize(vec3(.24, .42, -.87));
      vec3 wHalf = normalize(wMoonDir + wView);
      // Shelter and exposed water differ in roughness; reuse both noise samples.
      float wRough=mix(.22,.58,clamp(.36+.42*wind+.55*wTex-.24*wMargin,0.,1.));
      float wShine=mix(34.,mix(58.,18.,wRough),wetWoodland);
      float wSpec = pow(max(dot(wN, wHalf), 0.0), wShine) * (.55 + .45 * wAtten) * lightLevel;
      // Soft concentric disturbance rings (raindrops / submerged movement).
      vec2 wCell = floor(wP / 6.5);
      vec2 wLoc = fract(wP / 6.5) - .5;
      float wSeed = fract(sin(dot(wCell, vec2(127.1, 311.7))) * 43758.5453);
      float wPhase = fract(seconds * .26 + wSeed);
      float wRad = length(wLoc) * 2.1;
      float wRing = smoothstep(.86, 1.0, cos(30.0 * (wRad - wPhase * .95))) * max(0.0, 1.0 - abs(wRad - wPhase * .95) * 4.5) * (1.0 - wPhase) * wAtten;
      // Damp bank edge shading / subtle organic foam near the shoreline.
      float wShore = mix(1.-smoothstep(.01,.18,abs(vUv.x-.5)>.48 ? 1.-abs(vUv.x-.5)*2. : .5),wMargin,wWet);
      wRefl *= 1. + biome.y*vec3(-.18,.17,.12) + biome.z*vec3(.42,.13,-.24);
      wDeep += biome.y*vec3(.002,.028,.025) + biome.z*vec3(.039,.022,.004);
      vec3 wCol = mix(wDeep, wRefl, wFres * .84);
      wCol += vec3(.40, .54, .52) * wSpec * mix(.52,.70-.45*wRough,wetWoodland);
      wCol += vec3(.16, .26, .25) * wRing * (.26 + pressure * .26);
      wCol = mix(wCol, wCol * .62 + vec3(.03, .048, .034), wShore * .55);
      if(fineWater>.5) {
        float wLace = 1.0-smoothstep(.025,.14,abs(vBank-.34+wTex*.49+wTex2*.23));
        wCol += vec3(.105,.15,.094)*wLace*wAtten*(.5+.5*wCanopyRefl);
      }
      outgoingLight = wCol;
      gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
  };

  // Soft baked radial contact shadow texture (shared across all segments).
  const shCv=document.createElement('canvas');shCv.width=shCv.height=64;
  const shCtx=shCv.getContext('2d'),shGrad=shCtx.createRadialGradient(32,32,2,32,32,32);
  shGrad.addColorStop(0,'rgba(8,10,8,.74)');
  shGrad.addColorStop(.45,'rgba(10,12,10,.46)');
  shGrad.addColorStop(.78,'rgba(10,12,10,.14)');
  shGrad.addColorStop(1,'rgba(10,12,10,0)');
  shCtx.fillStyle=shGrad;shCtx.fillRect(0,0,64,64);
  const shadowMat=new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(shCv),transparent:true,opacity:.78,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
  });

  wildPalette={
    shared,foliage,water,bark,plank,stoneRough,rustedMetal,plaster,brick,roof,
    soil,field,wetMud:wetMudBase,verge,woodProp,clayProp,ironProp,roads,shadowMat
  };
  protectTrackResources([
    water,foliage,bark,plank,stoneRough,rustedMetal,plaster,brick,roof,
    soil,field,wetMudBase,verge,woodProp,clayProp,ironProp,shadowMat,...Object.values(roads)
  ]);
  return wildPalette;
}

// Batched baked contact shadows: one draw call per segment, zero extra lights.
function wildAddShadow(art,frame,x,y,z,rx,rz,yaw=0,alpha=.72){
  if(!art||!art.shadows)return;
  const p=urbanLocalPoint(frame,x,y,z);
  art.shadows.push({x:p.x,y:p.y,z:p.z,rx,rz,yaw:frame.yaw+yaw,alpha});
}
function wildBuildContactShadows(art){
  if(!art.shadows||!art.shadows.length)return;
  const pos=[],uv=[],idx=[];
  for(const s of art.shadows){
    const o=pos.length/3,cs=Math.cos(s.yaw),sn=Math.sin(s.yaw);
    for(const [lx,lz,u,v] of [[-1,-1,0,0],[-1,1,0,1],[1,-1,1,0],[1,1,1,1]]){
      const X=lx*s.rx,Z=lz*s.rz;
      pos.push(s.x+cs*X+sn*Z,s.y+.022,s.z-sn*X+cs*Z);
      uv.push(u,v);
    }
    idx.push(o,o+1,o+2,o+1,o+3,o+2);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,wildMaterials().shadowMat);
  mesh.name='wild-contact-shadows';mesh.renderOrder=1;
  art.shadowsMesh=mesh;art.group.add(mesh);
}

// One instanced draw, with an explicit bounding sphere for Three r128.
function wildSprigs(art,group){
  const n=art.tiles.length/4;
  if(!n)return;
  const geo=new THREE.InstancedBufferGeometry();
  const plane=new THREE.PlaneGeometry(1,1);
  geo.setIndex(plane.index);
  for(const key of ['position','uv'])geo.setAttribute(key,plane.attributes[key]);
  for(const [k,v,w] of [['basePt',art.points,3],['sprig',art.tiles,4],['tint',art.colors,3]])
    geo.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(v),w));
  geo.instanceCount=n;
  const bounds=new THREE.Box3().setFromBufferAttribute(geo.attributes.basePt).expandByScalar(10);
  geo.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
  const mesh=new THREE.Mesh(geo,wildMaterials().foliage);
  mesh.name='wild-understory';group.add(mesh);
}
function wildSpray(art,f,x,y,z,w,h,angle,tile,color){
  const p=urbanLocalPoint(f,x,y,z),c=new THREE.Color(color);
  art.points.push(p.x,p.y,p.z);
  art.tiles.push(w,h,f.yaw+angle,tile);
  art.colors.push(c.r,c.g,c.b);
}

// Joined, tapered rings follow the cambium with parallel-transported frames
// so curved trunks never twist or flip normals mid-bough.
function wildBough(batch,f,path,tint,sides=6){
  let out=batch.data.get('forestBark');
  if(!out){
    out={pos:[],indices:[],color:[],uv:[],normal:[]};
    batch.data.set('forestBark',out);
  }
  const shade=new THREE.Color(tint),cs=Math.cos(f.yaw),sn=Math.sin(f.yaw);
  const axis=new THREE.Vector3(),right=new THREE.Vector3(),forward=new THREE.Vector3(),prevRight=new THREE.Vector3();
  const unit=URBAN_SURFACES.forestBark.size;
  let length=0;
  for(let i=0;i<path.length;i++){
    const [x,y,z,rad]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    if(i===0){
      const ref=Math.abs(axis.z)<.88?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0);
      right.crossVectors(axis,ref).normalize();
    }else{
      right.copy(prevRight).addScaledVector(axis,-prevRight.dot(axis));
      if(right.lengthSq()<1e-5){
        const ref=Math.abs(axis.z)<.88?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0);
        right.crossVectors(axis,ref);
      }
      right.normalize();
    }
    prevRight.copy(right);
    forward.crossVectors(axis,right);
    length+=Math.hypot(x-a[0],y-a[1],z-a[2]);
    for(let j=0;j<=sides;j++){
      const theta=2*Math.PI*j/sides+i*.12,R=rad*(1+.10*Math.sin(theta*3+i*.5));
      const u=Math.cos(theta),v=Math.sin(theta);
      const nx=u*right.x+v*forward.x,ny=u*right.y+v*forward.y,nz=u*right.z+v*forward.z;
      const X=x+nx*R,Z=z+nz*R;
      const k=out.pos.length/3;
      out.pos.push(f.origin.x+cs*X+sn*Z,f.origin.y+y+ny*R,f.origin.z-sn*X+cs*Z);
      out.normal.push(cs*nx+sn*nz,ny,cs*nz-sn*nx);
      out.uv.push(j/sides*path[0][3]*5/unit,length/unit);
      // Darker root collar AO + subtle upward sky lift.
      const baseAo=.66+.20*Math.min(Math.max(y+.2,0),1);
      const occlusion=baseAo+.16*ny;
      out.color.push(shade.r*occlusion,shade.g*occlusion,shade.b*occlusion);
      if(i&&j<sides)out.indices.push(k-sides-1,k-sides,k,k,k-sides,k+1);
    }
  }
}
function wildSpine(points){
  for(let pass=0;pass<2;pass++){
    const smooth=[points[0]];
    for(let i=1;i<points.length;i++){
      for(const t of [.24,.76])smooth.push(points[i].map((v,k)=>points[i-1][k]*(1-t)+v*t));
    }
    smooth.push(points.at(-1));
    points=smooth;
  }
  return points;
}
// A tapered exposed lateral root, merged into the existing bark batch.
function wildMarginRoot(art,batch,f,slot,wet){
  if(!art.wetWoodland||slot.band!==0||slot.habitat==='rural'||art.marginRoots>=2)return;
  if(!wildSiteClear(art.seg,slot.s,slot.side,slot.lat,3.0))return;
  const bend=slot.side*.34;
  wildBough(batch,f,[[0,.38,0,.24],[bend,.17,.88,.18],[-bend*.5,.08,1.7,.11],
    [bend*.6,-.08,2.62,.025]],wet?0x665e4d:0x74604b,5);
  art.marginRoots++;
}
function wildOldTree(art,batch,f,r,slot,sector){
  const wet=slot.habitat==='swamp',near=slot.band===0;
  const gnarled=sector==='nightmare-grove'||sector==='ancient-mire';
  const pine=!wet&&r()<.34,dead=r()<(wet?.44:gnarled?.38:.17);
  const h=(wet?6:8)+r()*6+(pine?2:0),rad=.21+r()*.37+(wet?.10:0);
  const bark=[0x7d6552,0x5f4e42,0x85715c,0x564d44][Math.floor(r()*4)];
  const lean=(r()-.5)*(pine?.8:2.4),curl=(wet||gnarled?1.18:.82)*(r()-.5);
  const tip=near?(gnarled?3.2:1.45)+r()*1.54:r()-.5;
  const limb=(p,n)=>wildBough(batch,f,p,bark,n);
  const spine=[[0,-.56,0,rad*1.82],[0,.45,0,rad*1.16],[curl,h*.27,.16,rad],
    [lean*.55,h*.48,tip*.32,rad*.79],[lean+curl*.68,h*.73,tip*.57,rad*.44],[lean,h,tip,.028]];
  limb(near?wildSpine(spine):spine,near?9:6);
  // Grounded contact shadow & irregular organic curved buttress roots.
  if(!wet&&slot.band<2)wildAddShadow(art,f,0,0,0,rad*5.4+1.1,rad*4.8+1.0,r()*6.28,near?.78:.56);
  if(near){
    wildMarginRoot(art,batch,f,slot,wet);
    const rCount=wet?5:4+Math.floor(r()*2);
    for(let i=0;i<rCount;i++){
      const a=i*(Math.PI*2/rCount)+(r()-.5)*.62,x=Math.cos(a),z=Math.sin(a),l=.95+r()*1.35;
      const startY=wet?(1.15+r()*.58):(.55+r()*.42);
      const bendA=a+(r()-.5)*.42,bx=Math.cos(bendA),bz=Math.sin(bendA);
      limb([
        [curl*.22,startY,0,rad*.62],
        [x*l*.44,wet?(startY*.55):(.22+r()*.14),z*l*.44,rad*.42],
        [bx*l*.82,wet?-.12:-.05,bz*l*.82,rad*.20],
        [bx*l,wet?-.68:-.26,bz*l,.038]
      ],5);
    }
    // Root-collar undergrowth & fallen leaves integrating trunk with soil.
    if(!wet){
      for(let j=0;j<2;j++){
        const a=r()*6.28,d=rad*1.6+r()*.85;
        wildSpray(art,f,Math.cos(a)*d,-.06,Math.sin(a)*d,1.1+r()*.7,.65+r()*.45,r()*3.14,2,0x4d7142);
      }
      wildSpray(art,f,0,.04,0,rad*6.2+1.2,rad*5.6+1.0,r()*6.28,6,0x855933);
    }
  }
  const leaf=wet?0x466647:pine?0x2b4a3c:gnarled?0x384839:0x4b683e;
  if(pine&&!dead){
    for(let i=0;i<3;i++)wildSpray(art,f,lean*.7,h*.24,tip*.4,5.6,h*.86,i*1.047,1,leaf);
  }
  const count=near?7:4;
  for(let i=0;i<count;i++){
    const [x,y,z]=spine[i%2+3],a=i*2.4+r()*.67;
    const L=(pine?1.8:2.9)*(r()*.62+.6),dx=Math.cos(a)*L,dz=Math.sin(a)*L;
    const X=x+dx,Y=y+.8+r()*2,Z=z+dz;
    limb([[x,y,z,rad*.41],[x+dx*.58,y+.48,z+dz*.6,rad*.26],[X,Y,Z,.026]],5);
    if(near||dead)limb([[x+dx*.58,y+.48,z+dz*.6,.094],[X-.32,Y-.83,Z+.52,.034],[X-.67,Y-.62,Z+.69,.009]],4);
    if(dead||pine)continue;
    for(let k=0;k<(near?3:2);k++)wildSpray(art,f,X,Y-1,Z,3.6+r()*2,2+r()*2,a+k*1.27,0,leaf);
    if(wet||gnarled&&r()<.44)wildSpray(art,f,X,Y-3.3,Z,1.7,3.6,a,5,0x6a764d);
  }
}
function wildBank(art,batch,cfg,plan,side){
  const seg=art.seg,d=seg.trackStart,r=environmentRandom(environmentSeed('seed-bank',cfg.id,d,side));
  const span=seg.len-plan.from;
  for(let i=0;i<Math.ceil(span/2.7);i++){
    const s=plan.from+(i+.17+r()*.66)*span/Math.ceil(span/2.7);
    const mix=wildernessMix(cfg,d+s),wet=r()<mix.swamp,rural=!wet&&r()<mix.rural;
    const lat=5.05+r()*1.08;
    const pool=wet&&mix.swamp>.85&&Math.sin((d+s)*.31+side*1.92)>.03;
    if(!wildSiteClear(seg,s,side,lat,1.49))continue;
    const f=urbanFrame(seg,s,side,lat);
    for(let k=0;k<(pool?1:5);k++){
      const w=pool?.39:.62+r()*1.45;
      wildSpray(art,f,r()*2-1,-.16,r()-.5,w,w*(wet?1.08:.54),r()*3.14,wet?4:rural?3:2,wet?0x6f824c:rural?0xa8975c:0x5b7f48);
    }
    // Soft ground contact shadow under dense bank tufts to ground vegetation.
    if(!pool&&i%2===0)wildAddShadow(art,f,0,-.06,0,1.15,.95,r()*3.14,.42);
    if(wet && mix.swamp>.84){
      wildSpray(art,f,0,-.249,-3-r()*4,2.6,2.5,r()*6,7,0x47634c);
    }else if(rural){
      for(let j=0;j<8;j++){
        const high=1.25+r()*.86;
        wildSpray(art,f,r()*4-2,-.28,-1-j*1.7,4.8,high,r()*3.14,3,j%2?0x9e8552:0x847f49);
      }
      // Stepped intermediate thatch bridging tall meadow grass down into the trail verge.
      for(let j=0;j<2;j++){
        wildSpray(art,f,r()*2.2-1.1,-.14,.85+r()*.85,1.85+r()*.9,.58+r()*.46,r()*3.14,3,j?0x8a7945:0x9c8850);
      }
    }else{
      if(r()<.78)wildSpray(art,f,0,.037,1.25+r()*.98,1.2+r()*2.1,2.4,r()*6,6,0x8d5b31);
      if(r()<.65)wildSpray(art,f,0,-.12,1.17,2.7,1.02,r()*3,2,0x527846);
      if(r()<.25)for(let j=0;j<4;j++){
        const x=r()-.5,h=.13+r()*.3;
        batch.shape(f,'stoneRough',x,h*.34,.54,.056,h,.06,0xd7bf97,{cylinder:true});
        batch.shape(f,'stoneRough',x,h*.84,.54,h*.45,.062,h*.45,0xb5592e,{foliage:true});
      }
    }
  }
  // Organic trail-edge encroachment: irregular dead-grass tufts, dry thatch, and fallen
  // leaf litter weaving along the meandering shoulder (strictly outside playable lanes).
  const edgeSteps=Math.max(4,Math.ceil(span/1.65));
  for(let i=0;i<edgeSteps;i++){
    const s=plan.from+(i+.15+r()*.70)*span/edgeSteps;
    const mix=wildernessMix(cfg,d+s),wet=r()<mix.swamp,rural=!wet&&r()<mix.rural;
    const meander=Math.sin((d+s)*.21+side*1.73)*.36+Math.sin((d+s)*.63-side*2.41)*.20;
    const lat=Math.max(2.58,2.92+meander+(r()-.35)*.82);
    if(wet&&mix.swamp>.82&&Math.sin((d+s)*.31+side*1.92)>.03)continue;
    const f=urbanFrame(seg,s,side,lat);
    if(rural){
      // Low crushed/dead straw tufts invading the worn dirt shoulder.
      const w=.95+r()*1.15,h=.26+r()*.36;
      wildSpray(art,f,r()*1.1-.55,-.05,r()*.45-.22,w,h,r()*3.14,3,r()<.55?0x887645:0x73673c);
      if(r()<.68)wildSpray(art,f,r()*1.2-.6,.036,.35+r()*.55,1.25+r()*1.1,1.35+r()*1.1,r()*6.28,6,r()<.5?0x766439:0x625634);
      if(r()<.55)wildSpray(art,f,r()*1.4-.7,-.09,-.75-r()*.65,1.55+r()*.95,.46+r()*.42,r()*3.14,3,0x94834c);
    }else if(!wet){
      // Forest floor: fallen leaf carpets and low dead-grass/fern clusters creeping onto the trail margin.
      if(r()<.85)wildSpray(art,f,r()*1.2-.6,.036,.25+r()*.65,1.35+r()*1.25,1.45+r()*1.2,r()*6.28,6,r()<.5?0x754d2b:0x5d4528);
      if(r()<.78){
        const deadTuft=r()<.55;
        wildSpray(art,f,r()*1.1-.55,-.06,r()*.45-.25,.95+r()*1.15,.24+r()*.34,r()*3.14,deadTuft?3:2,deadTuft?0x6e623d:0x4b683e);
      }
      if(r()<.50)wildSpray(art,f,r()*1.3-.65,-.09,-.72-r()*.62,1.5+r()*1.0,.44+r()*.36,r()*3.14,2,0x49663d);
    }else if(r()<.60){
      wildSpray(art,f,r()*1.0-.5,-.07,r()*.4-.2,1.0+r()*.95,.30+r()*.36,r()*3.14,4,0x5f7044);
    }
  }
  const s=plan.from+span*(.18+.64*r());
  if(!wildSiteClear(seg,s,side,6.64,2.6))return;
  const f=urbanFrame(seg,s,side,6.64);
  if(plan.mix.swamp>.7){
    if(r()<.34)wildPlace(art,f,'wooden_boat_01',0,-.64,-1,.74,1.42+r()*.35,.31,1.65,1.05);
    else{
      wildPlace(art,f,'stump',0,-.41,0,1.45,r()*6,0,1.25,1.15);
      wildSpray(art,f,0,-.14,.45,1.5,.95,r()*3,4,0x677a48);
    }
  }else if(plan.mix.rural>.55){
    const pick=r();
    if(pick<.36){
      wildPlace(art,f,'wooden_wheelbarrow',0,-.15,0,1.2,r()*6,.23,1.05,.85);
      wildSpray(art,f,0,-.12,.3,1.6,.85,r()*3,3,0x998850);
    }else if(pick<.66){
      wildPlace(art,f,'walking_trail_fence',0,-.14,.65,.95,(r()-.5)*.22,(r()-.5)*.08,1.75,.55);
      wildSpray(art,f,-.9,-.12,.68,1.3,.78,r()*3,3,0x8d824b);
      wildSpray(art,f,.9,-.12,.62,1.2,.72,r()*3,3,0x9e8853);
    }else{
      wildPlace(art,f,'rock_set_3',0,-.19,0,.62,r()*6,0,1.25,1.1);
      wildSpray(art,f,0,-.12,.35,1.5,.75,r()*3,2,0x587646);
    }
  }else{
    const name=['dead_tree_a','branches','stump','rock_set_3'][Math.floor(r()*4)];
    const shR=name==='dead_tree_a'?2.1:name==='branches'?1.35:1.3;
    wildPlace(art,f,name,0,name==='branches'?-.10:-.18,0,name==='dead_tree_a'?1.12:1.37,r()*.9-.45,0,shR,shR*.85);
    wildSpray(art,f,0,-.08,.45,1.8,.85,r()*3,2,0x527545);
    wildSpray(art,f,0,.04,.15,2.4,2.1,r()*6,6,0x8a582f);
  }
}

function wildWreck(art,batch,f,r,truck){
  const add=(...args)=>batch.shape(f,...args);
  wildAddShadow(art,f,0,-.04,0,2.55,1.45,0,.78);
  for(const s of [-1,1])for(const end of [-1,1]){
    const R=truck?.43:end<0?.78:.42;
    add('metal',end*1.27,R-.14,s*.86,2*R,.39,2*R,0x2c2b28,{rx:Math.PI/2,cylinder:true});
    add('rustedMetal',end*1.27,R-.14,s*1.075,1.2*R,.08,1.2*R,0xb5784d,{rx:Math.PI/2,cylinder:true});
    if(!truck)for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      add('metal',end*1.27+R*Math.sin(a),R-.14+R*Math.cos(a),s*.86,R*.28,.073,.44,0x3a332d,{rz:-a});
    }
  }
  // Oxidized chassis, engine hood, fenders & radiator grille with readable patina.
  add('rustedMetal',0,.5,0,3.9,.42,1.38,0xaa6f48);
  add('rustedMetal',1.09,1.02,0,1.78,.64,1.48,0x995e3d,{rz:-.048});
  add('rustedMetal',1.95,.98,0,.14,.58,1.32,0x644332);
  for(let j=-4;j<5;j++)add('metal',2.01,.97,j*.108,.06,.43,.053,0x393c38);
  for(const s of [-1,1]){
    add('rustedMetal',1.15,.98,s*.78,1.52,.12,.22,0x8c563a,{rz:-.04});
    add('glass',2.02,1.13,s*.61,.25,.085,.25,0xcfae78,{cylinder:true,rz:1.57});
    add('rustedMetal',-1.26,truck?.97:1.48,s*.82,1.73,truck?.64:.12,.42,0x9a6343,{rz:s*.077});
    if(truck)add('plank',-1.26,1.34,s*.82,1.68,.11,.08,0x7d654d,{rz:s*.04});
    for(const end of [-1,1])add('metal',-.32+end*.58,1.64,s*.76,.08,1.5,.073,0x865638,{rz:end*.12});
  }
  add('rustedMetal',-.29,2.38,0,1.46,.12,1.84,0x9d6f4e,{rz:.058});
  add('plank',-.71,1.23,0,.18,.89,1.14,0x6c513e,{rz:.23});
  if(!truck){
    add('rustedMetal',1.11,1.75,.52,.15,1.58,.15,0x6b4b38,{cylinder:true,rz:.09});
    add('metal',1.17,2.52,.52,.19,.08,.19,0x54453a,{cylinder:true,rz:.28});
  }else{
    add('glass',-.29,1.62,.75,1.03,1.18,.04,0x2d4342);
    add('plank',-1.26,.74,0,1.70,.10,1.36,0x725943);
  }
  // Tall weeds & grass encroaching around the wheels and chassis.
  for(let i=0;i<5;i++)wildSpray(art,f,(r()-.5)*3.4,-.10,(r()-.5)*1.7,1.4+r()*.8,.85+r()*.65,r()*3.14,3,0x8e804b);
}

// Detailed abandoned rural buildings (barn, farmhouse/cottage, gatehouse, swamp hut)
// reusing batched PBR materials and CC0 Base Mesh props without extra draw calls.
function wildDetailedBuilding(art,batch,f,r,type){
  const add=(...args)=>batch.shape(f,...args);
  const barn=type==='barn',hut=type==='hut',gate=type==='gatehouse';
  const h=barn?4.9:hut?2.65:3.55,w=barn?6.4:hut?3.3:5.1,depth=hut?2.8:4.5;
  const wall=gate?'brick':barn||hut?'plank':'plaster';
  const tint=gate?0x8a7e74:barn?0x8e6b54:hut?0x726753:0xa89f8a;

  // Ground contact shadow & rough stone foundation plinth with damp base.
  if(!hut)wildAddShadow(art,f,0,-.05,-depth*.46,w*.64,depth*.64,0,.76);
  add('stoneRough',0,.28,-depth*.5,w+.24,.56,depth+.22,0x707268);
  add('stoneRough',0,.57,-depth*.5,w+.30,.08,depth+.28,0x828479);

  // Main wall mass + recessed gable infill + timber corner & belt trims.
  add(wall,0,h*.5+.32,-depth*.5,w,h,depth,tint);
  add(wall,0,h+.58,-depth*.5,w*.68,.54,depth-.08,tint);
  for(const s of [-1,1]){
    add('plank',s*w*.485,h*.5+.35,.06,.20,h+.16,.20,0x675645);
    add('plank',s*w*.485,h*.5+.35,-depth-.04,.20,h+.16,.20,0x5a4c3e);
  }
  add('plank',0,h+.24,.06,w+.28,.16,.16,0x5c4d3f);

  // Overhanging roof slopes with exposed ridge beam, rafter tails & oxidized panels.
  const roofMat=barn||hut?'rustedMetal':'roof',roofCol=barn?0x936244:hut?0x7c5a44:0x555c56;
  const slopeW=w*.63,pitch=.36;
  for(const s of [-1,1]){
    add(roofMat,s*w*.25,h+.66,-depth*.5,slopeW,.18,depth+.78,roofCol,{rz:-s*pitch});
    // Occasional lifted/loose rusted corrugated roof sheet on barn/hut.
    if((barn||hut)&&s>0)add('rustedMetal',s*w*.26,h+.74,-depth*.30,slopeW*.38,.06,1.35,0xb47348,{rz:-s*(pitch-.08),ry:.09});
    // Exposed rafter tails along the front & back eaves.
    for(let k=-2;k<=2;k++)add('plank',s*w*.52,h+.14,-depth*.5+k*(depth*.22),.34,.11,.10,0x58493b,{rz:-s*pitch});
  }
  add('plank',0,h+1.04,-depth*.5,.22,.22,depth+.94,0x514336);

  // Doorway with deep jambs, steps/porch & hardware.
  const doorW=barn?2.45:1.15,doorH=barn?2.85:2.25;
  add('plank',0,doorH*.5+.26,.06,doorW+.24,doorH+.22,.20,0x4c4136);
  if(barn){
    // Double barn doors — right leaf slightly ajar showing dark recess.
    add('plank',-doorW*.25,doorH*.5+.26,.16,doorW*.48,doorH,.09,0x765a44);
    add('plank',doorW*.26,doorH*.5+.26,.22,doorW*.46,doorH,.09,0x6c5340,{ry:.26});
    add('plank',-doorW*.25,doorH*.5+.26,.22,doorW*.52,.13,.08,0x4f3e31,{rz:.76});
    add('plank',-doorW*.25,doorH*.5+.26,.22,doorW*.52,.13,.08,0x4f3e31,{rz:-.76});
    // Oxidized iron strap hinges & rusted drainage downspout.
    for(const hy of [.85,2.25])add('rustedMetal',-doorW*.40,hy,.24,.46,.07,.05,0x996140);
    add('rustedMetal',w*.51,h*.5+.2,.12,.11,h+.15,.11,0x8b5b3e,{cylinder:true});
    // Upper hay-loft opening with protruding pulley beam & crooked shutter.
    add('plank',0,h-.45,.07,1.46,1.32,.18,0x453b31);
    add('glass',0,h-.45,.15,1.22,1.08,.05,0x161b1b);
    add('plank',.78,h-.48,.24,.64,1.18,.08,0x735943,{ry:-.38,rz:.10});
    add('plank',0,h+.72,.65,.18,.18,1.55,0x5a4a3b);
    add('rustedMetal',0,h+.52,1.24,.10,.36,.10,0x8d5c3e,{cylinder:true});
    // Vertical board-and-batten ribs across barn facade.
    for(let j=-3;j<=3;j++)if(Math.abs(j)>1)add('plank',j*.92,h*.5+.36,.07,.09,h-.15,.08,0x5b4636);
  }else{
    add('plank',0,doorH*.5+.26,.17,doorW,doorH,.10,0x675847);
    add('rustedMetal',doorW*.34,1.25,.24,.10,.08,.08,0x996644);
    add('stoneRough',0,.14,.42,doorW+.55,.28,.75,0x77786e);
    if(!hut&&!gate){
      // Abandoned farmhouse porch with leaning timber posts, steps & sagging roof.
      add('plank',0,.26,.92,w*.78,.14,1.72,0x6f5e4b);
      add('plank',0,.12,1.88,doorW+.65,.14,.44,0x685846);
      add(roofMat,0,2.92,.94,w*.84,.13,1.95,0x7d5841,{rx:.22});
      for(const px of [-w*.35,w*.35]){
        add('plank',px,1.58,1.62,.15,2.62,.15,0x665645,{rz:px<0?.05:-.08});
        add('plank',px*.62,1.02,1.62,w*.24,.09,.09,0x70604d,{rz:px<0?-.06:.11});
      }
      wildAddShadow(art,f,0,-.04,1.1,w*.48,1.2,0,.62);
    }
  }

  // Framed mullioned windows with sills, crooked shutters & boarded planks.
  for(const x of [-w*.31,w*.31]){
    const wy=barn?h*.42:h*.64;
    add('stoneRough',x,wy-.56,.14,1.12,.11,.26,0x85867a);
    add('plank',x,wy,.08,.98,1.12,.15,0x55493d);
    add('glass',x,wy,.17,.78,.90,.05,0x203130);
    add('plank',x,wy,.21,.06,.90,.05,0x5c5043);
    add('plank',x,wy+.06,.21,.78,.06,.05,0x5c5043);
    for(const s of [-1,1])add('plank',x+s*.54,wy,.22,.26,1.06,.07,0x5d4c3e,{rz:s*(.05+r()*.14)});
    if(r()<.65)add('plank',x,wy+(r()-.5)*.2,.26,1.04,.16,.08,0x756451,{rz:(r()-.5)*.45});
  }

  // Chimney + CC0 roll_top_chimney pot on farmhouse/gatehouse.
  if(!hut){
    add('brick',w*.34,h+1.26,-depth*.7,.62,1.68,.62,0x7b6a5e);
    add('stoneRough',w*.34,h+2.10,-depth*.7,.74,.14,.74,0x848278);
    if(!barn)wildPlace(art,f,'roll_top_chimney',w*.34,h+2.16,-depth*.7,.58,r()*6.28);
  }
  // Gatehouse stone quoins & CC0 outdoor wall lamp.
  if(gate){
    for(const s of [-1,1])for(let q=0;q<4;q++)add('stoneRough',s*w*.49,.75+q*.82,.06,.34,.42,.26,0x828378);
    add('lightPanel',-.82,2.55,.26,.24,.28,.09,0xe9c280);
    wildPlace(art,f,'outdoor_wall_lamp_01',-.82,2.62,.16,.95,0,0);
  }
}

function wildEstate(art,batch,f,r,plan){
  const add=(...args)=>batch.shape(f,...args);
  if(r()<.44){
    const verge={origin:urbanLocalPoint(f,0,0,3.2),yaw:f.yaw-.24};
    wildWreck(art,batch,verge,r,r()<.5);
    return;
  }
  const gate=plan.sector==='madhouse-approach',barn=!gate&&r()<.6;
  wildDetailedBuilding(art,batch,f,r,gate?'gatehouse':barn?'barn':'cottage');
  if(!gate){
    // Faint warm lantern sliver behind crooked shutters.
    const x=barn?-1.98:1.58,y=barn?4.9*.42:3.55*.64;
    add('lightPanel',x,y,.19,.48,.58,.02,0xb37f47);
  }
  if(barn){
    // Oxidized corrugated farm silo with tension bands, access chute & cupola.
    wildAddShadow(art,f,-4.75,-.05,-3,2.2,2.2,0,.74);
    add('stoneRough',-4.75,.28,-3,3.34,.56,3.34,0x6e7066,{cylinder:true});
    add('rustedMetal',-4.75,3.85,-3,3.16,7.4,3.16,0x9e7d62,{cylinder:true});
    for(let i=0;i<8;i++)add('metal',-4.75,.72+i*.88,-3,3.26,.07,3.26,0x4c443a,{cylinder:true});
    add('rustedMetal',-3.15,3.85,-3,.66,7.1,.68,0x855a3e);
    for(let i=0;i<10;i++)add('metal',-2.80,.85+i*.68,-3,.06,.05,.46,0x4a4239);
    add('rustedMetal',-4.75,8.25,-3,3.52,1.65,3.52,0x895b40,{cone:true});
    add('metal',-4.75,9.16,-3,.54,.44,.54,0x4e4840,{cylinder:true});
    // CC0 wooden pallet & wheelbarrow tucked beside the barn yard.
    wildPlace(art,f,'pallet_01',2.35,-.06,1.15,1.0,r()*.5-.25,.04,1.05,1.05);
    if(r()<.65)wildPlace(art,f,'wooden_wheelbarrow',-2.65,-.08,1.25,1.15,r()*6.28,.18,1.0,.8);
  }
  // Hanging ivy/moss & tall weeds integrating building foundation with field.
  for(let i=0;i<6;i++)wildSpray(art,f,r()*5.2-2.6,.34,.36,1.3,1+r()*2,.12,5,0x55643c);
  for(let i=0;i<6;i++)wildSpray(art,f,r()*6.2-3.1,-.14,.55+r()*1.1,1.6+r()*.8,.85+r()*.65,r()*3.14,3,0x8e804b);
  // Leaning yard gate posts & rails.
  for(const s of [-1,1]){
    add('plank',s*1.36,.64,2.13,.18,1.65,.17,0x675a47,{rz:s*.11});
    for(const h of [.38,.96])add('plank',s*.70,h,2.13,1.36,.16,.085,0x7d684f,{rz:s*.22});
  }
  wildAddShadow(art,f,0,-.04,2.13,2.2,.65,0,.50);
}
function wildShrine(art,batch,f,r){
  const add=(...args)=>batch.shape(f,...args);
  wildAddShadow(art,f,0,-.18,.08,3.6,1.9,0,.70);
  for(const s of [-1,1]){
    for(let j=0;j<6;j++)add('stoneRough',s*1.86,j*.51,.05,.92+r()*.13,.498,1.1,0x7c7b6f,{rz:r()*.057});
    for(let j=1;j<=4;j++){
      const n=Math.ceil(5-j+r()*2);
      for(let k=0;k<n;k++)add('stoneRough',s*(1.9+j*.83),k*.48,-.4,.81,.47,.8,0x6d6e64,{rz:r()*.08});
      wildSpray(art,f,s*(1.85+j*.83),n*.48-1.9,.052,1.18,1.7,.02,5,0x53633c);
    }
  }
  // Leave a broken voussoir suspended over the gap. Its transform follows Dread.
  for(let i=0;i<=10;i++){
    if(i===4||i===6)continue;
    const a=i*Math.PI/10;
    if(i===5){
      const key=new THREE.Mesh(new THREE.BoxGeometry(.68,.97,1.09),wildMaterials().stoneRough);
      const colors=new Float32Array(key.geometry.attributes.position.count*3).fill(.52);
      key.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
      key.position.copy(urbanLocalPoint(f,0,4.68,0));key.rotation.y=f.yaw;
      art.stone=key;art.rest=key.position.y;art.detail.add(key);
    }else add('stoneRough',1.86*Math.cos(a),2.92+1.86*Math.sin(a),0,.84,.56,1.03,0x847f74,{rz:a});
  }
  add('stoneRough',0,.26,.13,1.94,1.03,1.84,0x66645a);
  for(let i=0;i<5;i++){
    const x=r()*1.63-.8,h=.11+r()*.25;
    add('stoneRough',x,.77+h*.5,.98,.069,h,.069,0xdfc799,{cylinder:true});
    add('lightPanel',x,.804+h,.98,.022,.054,.022,0xffb158,{foliage:true});
  }
  wildPlace(art,f,'statue',0,.77,.1,1.39,.06,-.075);
  for(let i=0;i<9;i++)wildSpray(art,f,r()*5.4-2.7,-.16,.95,1.64,1.39,r()*3,2,0x50673e);
}
function wildJetty(art,batch,f,r){
  const add=(...args)=>batch.shape(f,...args);
  for(let i=0;i<18;i++){
    if(i===6||i===14)continue;
    add('plank',i*.4-3.4,.06-r()*.14,0,.375,.14,1.7+r()*.32,0x82694d,{rx:r()*.13,rz:r()*.15});
  }
  for(const s of [-1,1])for(let i=0;i<4;i++)
    add('forestBark',-3+i*2,.12,s*.82,.16,1.3+r(),.17,0x5c4d40,{cylinder:true,rz:r()*.28});
  if(r()<.58){
    const hut={origin:urbanLocalPoint(f,-1.5,.14,-.96),yaw:f.yaw};
    wildDetailedBuilding(art,batch,hut,r,'hut');
    for(let i=0;i<3;i++)add('forestBark',-2.85+i*1.31,-.23,-1.1,.21,1.5,.21,0x5f543d);
    wildSpray(art,f,-1.5,1.55,-.42,3.3,1.7,0,5,0x64643b);
  }
}
function wildLines(art,batch,plan){
  const seg=art.seg;
  if(plan.mix.rural<.54||plan.from||seg.type!=='straight'||seg.len<14)return;
  const f=urbanFrame(seg,0,-1,7.5);
  if(!wildSiteClear(seg,0,-1,7.5,1.55))return;
  const add=(...args)=>batch.shape(f,...args);
  wildAddShadow(art,f,0,-.05,0,.85,.85,0,.55);
  add('forestBark',0,3.06,0,.22,6.61,.22,0x645340,{cylinder:true});
  add('plank',0,6.03,0,.18,.16,2.32,0x6d5a45);
  // Diagonal rusted cross-arm braces.
  for(const s of [-1,1])add('rustedMetal',0,5.68,s*.46,.05,.72,.05,0x855a3e,{rx:-s*.72});
  for(const z of [-.88,.88]){
    add('glass',0,6.23,z,.17,.39,.17,0x617772,{cylinder:true});
    for(let i=0;i<6;i++){
      const point=u=>[seg.len*u,6.37-3.4*u*(1-u),z];
      wildLimb(add,'metal',point(i/6),point((i+1)/6),.025,0x252321);
    }
  }
}

// Soft shafts and pools of mist use one transparent batch, no shadow passes.
function wildVeil(art,plan,r){
  const seg=art.seg,wet=plan.mix.swamp;
  const pos=[],params=[],idx=[];
  function veil(f,x,y,w,h,lean,kind,alpha){
    const i=pos.length/3;
    for(const u of [-1,1])for(const v of [0,1]){
      const p=urbanLocalPoint(f,x+w*u*(kind===1?1-v*.79:1)+lean*v,y+h*v,0);
      pos.push(p.x,p.y,p.z);params.push(u,v,kind,alpha);
    }
    idx.push(i,i+1,i+2,i+1,i+2,i+3);
  }
  for(const side of [-1,1]){
    const s=plan.from+(seg.len-plan.from)*(.27+.51*r());
    const sm=seg.sample(s),f=urbanFrameAt(sm);
    veil(f,side*(7+r()*6),-.33,8+r()*7,1.65+wet*1.4,.18,0,.15+wet*.21);
    if(r()<.76-plan.mix.rural*.53){
      const x=side*(3+r()*6);
      veil(f,x,-.32,2.6,12,4.3,1,.21);
      veil(f,x+.97,-.32,.57,12,4.3,1,.14);
    }
    if(wet>.6)for(let i=0;i<13;i++){
      const p=urbanFrameAt(seg.sample(r()*seg.len));
      veil(p,side*(6+r()*8),r()*.64,.044,.085,0,2,.58);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('veil',new THREE.Float32BufferAttribute(params,4));geo.setIndex(idx);
  const palette=wildMaterials();
  if(!palette.mist){
    palette.mist=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:palette.shared,
      vertexShader:`
        attribute vec4 veil;
        varying vec4 uvw;
        varying float depth;
        uniform float seconds;
        void main(){
          uvw=veil;
          vec3 p=position;
          if(veil.z>1.5) p.y+=.11*sin(seconds+p.x*2.);
          vec4 view=modelViewMatrix*vec4(p,1.);
          depth=-view.z;
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:`
        varying vec4 uvw;
        varying float depth;
        uniform float seconds,pressure;
        void main(){
          float u=uvw.x, v=uvw.y;
          float edge=max(0.,1.-u*u);
          float fade=smoothstep(1.,6.,depth)*(1.-smoothstep(18.,54.,depth));
          float w=edge*edge*4.*v*(1.-v);
          vec3 color=vec3(.44,.68,.73);
          if(uvw.z<.5){
            w*=.63+.21*sin(13.*u+seconds*.31+sin(v*7.))+.12*cos(25.*u-v*12.);
            color=mix(color,vec3(.51,.29,.58),pressure);
          }else if(uvw.z<1.5)w*=.74+.24*cos(u*15.);
          else color=vec3(.78,.91,.54);
          gl_FragColor=vec4(color,w*fade*uvw.w);
        }`
    });
    protectTrackResources(palette.mist);
  }
  art.veil=new THREE.Mesh(geo,palette.mist);art.veil.name='wild-veil';
  art.group.add(art.veil);
}
// A distant tree line behind the fields. The hills fade into the existing fog,
// so the empty area above the short mobile draw distance never needs extra trees.
function wildRidge(){
  if(wildPalette.ridge)return wildPalette.ridge.clone();
  const c=document.createElement('canvas');c.width=1024;c.height=256;
  const ctx=c.getContext('2d'),r=environmentRandom(4265);
  const glow=ctx.createRadialGradient(490,210,8,490,210,347);
  glow.addColorStop(0,'#947b58');glow.addColorStop(.4,'#475357');glow.addColorStop(1,'rgba(43,55,56,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,1024,256);
  for(let layer=0;layer<3;layer++){
    ctx.fillStyle=['#384546','#263536','#112121'][layer];
    for(let x=0;x<1024;x+=2){
      const y=143+layer*24+15*Math.sin(x*.013+layer*2)+7*Math.cos(x*.029);
      ctx.fillRect(x,y,2,256-y);
      const h=(4+r()*r()*24)*(1+layer*.2);
      ctx.beginPath();ctx.moveTo(x-5,y+4);ctx.lineTo(x,y-h);ctx.lineTo(x+6,y+4);ctx.fill();
    }
  }
  // Broken fan and lattice of an old wind pump.
  ctx.strokeStyle='#142124';ctx.lineWidth=2;
  ctx.beginPath();
  ctx.moveTo(578,216);ctx.lineTo(589,115);ctx.lineTo(603,216);
  for(let i=0;i<7;i++){
    const w=2+1.38*i,y=128+i*12;
    ctx.moveTo(589-w,y);ctx.lineTo(589+w,y);ctx.lineTo(588-w,y+12);
  }
  ctx.moveTo(614,115);ctx.arc(589,115,25,0,2*Math.PI);ctx.stroke();
  for(let i=0;i<12;i++){
    if(i===4||i===10)continue;
    ctx.save();ctx.translate(589,115);ctx.rotate(i*Math.PI/6);
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-27);ctx.lineTo(7,-25);ctx.fill();ctx.restore();
  }
  ctx.globalCompositeOperation='destination-in';
  const fade=ctx.createLinearGradient(0,0,0,256);
  fade.addColorStop(0,'transparent');fade.addColorStop(.38,'black');fade.addColorStop(.72,'black');fade.addColorStop(.92,'transparent');
  ctx.fillStyle=fade;ctx.fillRect(0,0,1024,256);
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(190,48),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,fog:false
  }));
  mesh.name='wild-ridge';mesh.visible=false;mesh.renderOrder=-4;
  protectTrackResources(mesh);wildPalette.ridge=mesh;
  return mesh.clone();
}
function wildHorizon(){
  if(wildPalette.skyline)return wildPalette.skyline.clone();
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d'),r=environmentRandom(7804);
  const fog=c.createLinearGradient(0,25,0,512);
  fog.addColorStop(0,'#03070a');fog.addColorStop(.62,'#081016');fog.addColorStop(1,'rgba(9,17,20,0)');
  for(let i=-3;i<=3;i++){
    const x=512+i*138,y=i===0?126:Math.abs(i)===2?185:245;
    c.fillStyle=fog;c.fillRect(x-69,y,138,512-y);
    c.beginPath();c.moveTo(x-78,y);c.lineTo(x-46,y-44);c.lineTo(x+46,y-44);c.lineTo(x+78,y);c.fill();
    for(const side of [-1,1]){
      c.fillRect(x+side*48-6,y-74,12,52);
      c.fillRect(x+side*48-1,y-93,2,22);
    }
    for(let j=0;j<5;j++)for(let k=0;k<6;k++){
      c.fillStyle=r()<.046?'#9b774b':'#111d20';
      c.fillRect(x-56+k*21,y+j*28+10,7,16);
    }
  }
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(75,36),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide
  }));
  mesh.name='wild-asylum';mesh.visible=false;mesh.renderOrder=-3;
  protectTrackResources(mesh);wildPalette.skyline=mesh;
  return mesh.clone();
}
// Strip UVs tile across both banks. Measure from the inner vertex of
// each pair so the shoreline follows the bend even as a channel narrows.
function wildBankDepth(uv,position){
  const depth=new Float32Array(position.count);
  for(let i=0;i<depth.length;i+=2){
    const outer=Math.abs(uv.getX(i))>Math.abs(uv.getX(i+1))?i:i+1;
    depth[outer]=Math.hypot(position.getX(i+1)-position.getX(i),position.getZ(i+1)-position.getZ(i));
  }
  return depth;
}
// Widen non-boardwalk dirt trail strips symmetrically while preserving world-scale
// UVs (abs(uv.x)*4 == meters) so the shader can alpha-feather organically well inside the mesh.
function wildWidenPathStrip(mesh, factor = 1.44){
  const pos = mesh.geometry.attributes.position, uv = mesh.geometry.attributes.uv;
  if(!pos || !uv || pos.count < 2) return;
  for(let i = 0; i < pos.count; i += 2){
    const mx = (pos.getX(i) + pos.getX(i + 1)) * .5;
    const my = (pos.getY(i) + pos.getY(i + 1)) * .5;
    const mz = (pos.getZ(i) + pos.getZ(i + 1)) * .5;
    const mu = (uv.getX(i) + uv.getX(i + 1)) * .5;
    for(let k = 0; k < 2; k++){
      const idx = i + k;
      pos.setXYZ(idx, mx + (pos.getX(idx) - mx) * factor, my + (pos.getY(idx) - my) * factor, mz + (pos.getZ(idx) - mz) * factor);
      uv.setX(idx, mu + (uv.getX(idx) - mu) * factor);
    }
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  mesh.geometry.computeBoundingSphere();
}
function wildArtStart(seg,g,plan,boardwalk,cfg){
  const palette=wildMaterials();
  const terrainMat=plan.mix.rural>.58?palette.field:plan.mix.swamp>.58?palette.wetMud:palette.soil;
  for(const obj of g.children){
    if(obj.name==='wilderness-water'){
      obj.material=palette.water;
      const geo=obj.geometry, {uv,position}=geo.attributes;
      geo.setAttribute('bankDepth',new THREE.BufferAttribute(wildBankDepth(uv,position),1));
    }
    // Wet tracks and straight curb shoulders are replaced by the organic feathered edge shader.
    if(obj.name==='wilderness-rut')obj.visible=false;
    if(obj.name==='wilderness-shoulder'){
      if(!boardwalk)obj.visible=false;
      else obj.material=palette.verge;
    }
    if(obj.name==='wilderness-path'){
      obj.material=boardwalk?palette.plank:palette.roads[plan.mix.rural>.32?'field':plan.mix.swamp>.62?'wetMud':'trailDirt'];
      if(!boardwalk)wildWidenPathStrip(obj,1.44);
    }
    if(obj.name==='wilderness-verge')
      obj.material=palette.verge;
    if(obj.name==='wilderness-terrain'||obj.name==='wilderness-ground-base')
      obj.material=terrainMat;
  }
  const group=new THREE.Group(),detail=new THREE.Group();
  group.name='wild-canopy';group.add(detail);g.add(group);
  const art={seg,group,detail,tiles:[],colors:[],points:[],shadows:[],wetWoodland:useWetWoodland(cfg),marginRoots:0};
  seg.wildArt=art;
  return art;
}
function wildArtBindMaterials(art,root){
  if(!art||!root)return;
  const pal=wildMaterials();
  const map={
    'urban-surface-forestBark':pal.bark,
    'urban-surface-plank':pal.plank,
    'urban-surface-stoneRough':pal.stoneRough,
    'urban-surface-rustedMetal':pal.rustedMetal,
    'urban-surface-plaster':pal.plaster,
    'urban-surface-brick':pal.brick,
    'urban-surface-roof':pal.roof
  };
  for(const obj of root.children){
    if(map[obj.name])obj.material=map[obj.name];
  }
}
function wildArtFinish(art,batch,cfg,plan){
  const seg=art.seg,d=seg.trackStart,r=environmentRandom(environmentSeed('moors',cfg.id,d));
  if(!wildIsJunction(seg)&&seg.special!=='clearing'&&seg.len-plan.from>5){
    for(const side of [-1,1])wildBank(art,batch,cfg,plan,side);
    wildLines(art,batch,plan);
    wildVeil(art,plan,r);
    wildSprigs(art,art.group);
    wildBuildContactShadows(art);
    if(plan.mix.rural>.14){
      art.ridge=wildRidge();art.group.add(art.ridge);
    }
    if(plan.mix.rural>.8 && d>=cfg.goal-710 && d<cfg.goal-75){
      art.horizon=wildHorizon();art.group.add(art.horizon);
    }
  }
  // Release construction arrays. Keep only the live nodes used by the LOD pass.
  delete art.points;delete art.tiles;delete art.colors;delete art.shadows;
}
function wildSetResponse(u,response){
  if(response)u.biome.value.set(response.woods,response.swamp,response.rural);
  else {u.biome.value.set(0,0,0);u.wetWoodland.value=0;}
  u.wind.value=response?.wind ?? 0;
  u.fineWater.value=response && adaptiveGraphics.effective!=='low'?1:0;
}
function wildArtFrame(cfg,d,response){
  if(!wildPalette)return;
  const low=adaptiveGraphics.effective==='low',u=wildPalette.shared;
  wildSetResponse(u,response);
  u.wetWoodland.value=useWetWoodland(cfg)?1:0;
  u.seconds.value=reduceMotion || (response && reduceFlashes) ? 0 : t;
  u.pressure.value=wildSmooth(.27,.96,dread);
  u.lightLevel.value=Math.min(1.15,.38+hemi.intensity*.50);
  if(scene.background&&scene.background.isColor)u.skyTint.value.copy(scene.background);
  let nearest=Infinity,host=null,ridge=null;
  const range=Math.max(low?48:72,(low?1.68:2.15)/Math.max(.012,scene.fog.density));
  for(const seg of segs){
    const art=seg.wildArt;
    if(!art)continue;
    const ahead=seg.trackStart-d;
    // Do not draw distant batches once the fog is effectively opaque.
    art.scenery.visible=ahead> -seg.len-12&&ahead<range;
    art.group.visible=art.scenery.visible&&ahead<(low?48:76);
    art.detail.visible=ahead<(low?27:48);
    if(art.shadowsMesh)art.shadowsMesh.visible=ahead<(low?32:56);
    if(art.veil)art.veil.visible=ahead<(low?22:44);
    if(art.stone){
      art.stone.position.y=art.rest+u.pressure.value*(.91+.16*Math.sin(u.seconds.value));
      art.stone.rotation.z=u.pressure.value*.87;
    }
    if(art.horizon)art.horizon.visible=false;
    if(art.ridge){
      art.ridge.visible=false;
      if(art.group.visible&&Math.abs(ahead)<nearest){
        nearest=Math.abs(ahead);host=art.horizon;ridge=art.ridge;
      }
    }
  }
  if(!ridge)return;
  const approach=wildSmooth(cfg.goal-660,cfg.goal-145,d);
  const yaw=Math.atan2(cam.matrixWorld.elements[8],cam.matrixWorld.elements[10]);
  ridge.visible=true;ridge.position.copy(cam.position);ridge.position.y+=14;
  ridge.rotation.y=yaw;ridge.translateZ(-78);ridge.translateX(6*Math.sin(d*.006));
  ridge.material.opacity=.72*wildernessMix(cfg,d).rural*(1-approach);
  if(host){
    host.visible=approach>0;
    host.position.copy(cam.position);
    host.position.y+=5+approach*3;
    host.rotation.y=yaw;
    host.translateZ(-73+approach*21);
    host.material.opacity=approach*.76*(1-wildSmooth(cfg.goal-160,cfg.goal-70,d));
  }
}
