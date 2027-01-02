const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');

test('wilderness kit is offline, attributed, portable to r128 and within budget',()=>{
  const dir=path.resolve(__dirname,'../assets/wilderness');
  const credits=fs.readFileSync(path.join(dir,'README.md'),'utf8');
  const files=fs.readdirSync(dir).filter(f=>f.endsWith('.glb'));
  assert.equal(files.length,7);
  let total=0;
  for(const file of files){
    const data=fs.readFileSync(path.join(dir,file));
    total+=data.length;
    assert.ok(credits.includes(createHash('sha256').update(data).digest('hex')+'  '+file));
    assert.ok(credits.split('\n').some(row=>row.includes('| '+file+' |')&&row.includes('CC0')&&row.includes('https://')));
    assert.equal(data.toString('ascii',0,4),'glTF');
    assert.equal(data.readUInt32LE(4),2);
    assert.equal(data.readUInt32LE(8),data.length);
    const end=data.readUInt32LE(12)+20;
    const model=JSON.parse(data.toString('utf8',20,end));
    assert.ok(!model.extensionsRequired?.length);
    assert.equal(model.buffers.length,1);
    assert.ok(!model.buffers[0].uri);
    assert.ok(end+8+model.buffers[0].byteLength<=data.length);
    for(const view of model.bufferViews){
      assert.equal(view.buffer,0);
      assert.ok((view.byteOffset||0)+view.byteLength<=model.buffers[0].byteLength);
    }
    const prim=model.meshes[0].primitives[0];
    assert.ok(model.accessors[prim.indices].count<=6000*3);
    assert.ok(model.accessors[prim.attributes.TEXCOORD_0]);
    if(!file.startsWith('wooden_')){
      assert.equal(model.images.length,3);
      assert.ok(model.images.every(i=>!i.uri&&model.bufferViews[i.bufferView]&&i.mimeType==='image/jpeg'));
      assert.ok(model.materials[0].normalTexture&&model.materials[0].pbrMetallicRoughness.metallicRoughnessTexture);
    }
  }
  assert.ok(total<1800000);
});

test('wilderness overlay is opt-in for Woods and excluded from Classic, Cracks and custom maps',()=>{
  let classic=true;
  const env={usesClassicArt:()=>classic};
  for(const file of ['wilderness-environment','wilderness-art'])
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../src/track/'+file+'.js'),'utf8'),env);
  for(const id of ['woods','act3_1_calling','ch3_police_escape','act3_2_swamp_escape','act4_finale']){
    classic=true;assert.equal(env.useWildArt({id}),false);
    classic=false;assert.equal(env.useWildArt({id}),true);
    assert.equal(env.useWildArt({id,editorLevel:true}),false);
    assert.equal(env.useWildArt({id,customMapUrl:'my-map'}),false);
  }
  assert.equal(env.useWildArt({id:'act2_4_cracks'}),false);
});

test('reused repository CC0 props referenced by WILD_KIT_URLS are valid glTF 2.0 and documented',()=>{
  const root=path.resolve(__dirname,'..');
  const credits=fs.readFileSync(path.join(root,'assets/wilderness/README.md'),'utf8');
  const ctx=vm.createContext({usesClassicArt:()=>false});
  for(const file of ['wilderness-environment','wilderness-art'])
    vm.runInContext(fs.readFileSync(path.join(root,'src/track',file+'.js'),'utf8'),ctx);
  const urls=Object.values(vm.runInContext('WILD_KIT_URLS',ctx));
  assert.ok(urls.length>=4);
  for(const rel of urls){
    const data=fs.readFileSync(path.join(root,rel));
    const hash=createHash('sha256').update(data).digest('hex');
    assert.ok(credits.includes(rel)&&credits.includes(hash),'Missing attribution/hash for '+rel);
    assert.equal(data.toString('ascii',0,4),'glTF');
    assert.equal(data.readUInt32LE(4),2);
  }
});

test('organic trail edges widen dirt strips symmetrically and feather without hard shoulder seams',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','src/track/wilderness-art.js'),'utf8');
  const start=src.indexOf('function wildWidenPathStrip');
  const end=src.indexOf('\nfunction wildArtStart',start);
  assert.ok(start>=0&&end>start,'wildWidenPathStrip must be defined');
  const ctx=vm.createContext({});
  vm.runInContext(src.slice(start,end),ctx);
  const posArr=[-2.6,0.026,0, 2.6,0.026,0, -2.7,0.026,-10, 2.7,0.026,-10];
  const uvArr=[-0.65,0, 0.65,0, -0.675,2.5, 0.675,2.5];
  let sphereComputed=false;
  const mesh={
    geometry:{
      attributes:{
        position:{
          count:4,
          getX:i=>posArr[i*3], getY:i=>posArr[i*3+1], getZ:i=>posArr[i*3+2],
          setXYZ:(i,x,y,z)=>{posArr[i*3]=x;posArr[i*3+1]=y;posArr[i*3+2]=z;}
        },
        uv:{
          count:4,
          getX:i=>uvArr[i*2],
          setX:(i,x)=>{uvArr[i*2]=x;}
        }
      },
      computeBoundingSphere(){sphereComputed=true;}
    }
  };
  ctx.wildWidenPathStrip(mesh,1.44);
  assert.equal(sphereComputed,true);
  assert.ok(Math.abs(posArr[0]+2.6*1.44)<1e-6);
  assert.ok(Math.abs(posArr[3]-2.6*1.44)<1e-6);
  assert.ok(Math.abs(uvArr[0]*4-posArr[0])<1e-6,'uv.x*4 must remain exact lateral meters');
  assert.ok(Math.abs(uvArr[2]*4-posArr[3])<1e-6,'uv.x*4 must remain exact lateral meters');
  assert.match(src,/transparent:true,depthWrite:false/);
  assert.match(src,/if\(obj\.name==='wilderness-shoulder'\)\{\s*if\(!boardwalk\)obj\.visible=false;/);
  assert.match(src,/diffuseColor\.a \*= wEdgeAlpha;/);
});


test('G04 artwork is scoped, bounded, and reuses the existing bark batch',()=>{
  const ctx=vm.createContext({usesClassicArt:()=>false});
  for(const file of ['wilderness-environment','wilderness-art'])
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/track',file+'.js'),'utf8'),ctx);
  for(const id of ['woods','act3_1_calling','act3_2_swamp_escape','ch3_police_escape','act4_finale','act2_4_cracks']){
    assert.equal(ctx.useWetWoodland({id}),['woods','act3_1_calling','act3_2_swamp_escape'].includes(id));
    assert.equal(ctx.useWetWoodland({id,editorLevel:true}),false);
  }
  assert.equal(ctx.useWetWoodland(undefined),false);
  ctx.usesClassicArt=()=>true;
  assert.equal(ctx.useWetWoodland({id:'woods'}),false);
  const roots=[];
  ctx.wildBough=(batch,frame,points,color,sides)=>roots.push({batch,points,sides});
  const batch={},frame={},art={seg:{len:12,type:'straight'},wetWoodland:true,marginRoots:0};
  const slot={s:6,side:1,lat:7.5,band:0,habitat:'woods'};
  ctx.wildMarginRoot(art,batch,frame,{...slot,lat:5},false);
  ctx.wildMarginRoot(art,batch,frame,{...slot,habitat:'rural'},false);
  ctx.wildMarginRoot(art,batch,frame,{...slot,band:1},false);
  assert.equal(roots.length,0);
  for(let i=0;i<5;i++)ctx.wildMarginRoot(art,batch,frame,slot,false);
  assert.equal(roots.length,2);
  assert.equal(art.marginRoots,2);
  for(const root of roots){
    assert.equal(root.batch,batch);assert.equal(root.sides,5);
    assert.ok(root.points.every(p=>p[2]+p[3]<=3));
  }
});
