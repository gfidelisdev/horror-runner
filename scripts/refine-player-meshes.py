"""One-pass, material-aware subdivision of the original player's skinned GLBs.

Requires numpy and Pillow. The binary animation data, skeleton, node transforms and texture
images are kept verbatim. New indexed triangles interpolate the original skinning,
and UVs are interpolated per face so texture seams are preserved.
Usage: python scripts/refine-player-meshes.py SOURCE.glb DEST.glb
"""
import collections
import json
import io
import math
import struct
import sys
from pathlib import Path
import numpy as np
from PIL import Image

DTYPES = {5121:np.dtype('u1'),5123:np.dtype('<u2'),5125:np.dtype('<u4'),5126:np.dtype('<f4')}
WIDTH = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
SOFT = {'skin','shirt','tee','jeans','jacket','hood','canvas','strap','leather','beard','shoe'}
TEXTILE={'shirt','tee','jeans','jacket','hood','canvas'}

def read_glb(path):
    raw = Path(path).read_bytes()
    magic, version, size, n, typ = struct.unpack_from('<4sIIII',raw)
    assert (magic,version,size,typ)==(b'glTF',2,len(raw),0x4e4f534a)
    j=json.loads(raw[20:20+n]); length,typ=struct.unpack_from('<II',raw,20+n)
    assert typ==0x004e4942 and len(j['buffers'])==1
    return j,bytearray(raw[28+n:28+n+length])

def accessor(j, data, idx):
    a=j['accessors'][idx]; v=j['bufferViews'][a['bufferView']]
    dt=DTYPES[a['componentType']]; width=WIDTH[a['type']]
    assert not a.get('sparse')
    return np.ndarray((a['count'],width),dtype=dt,buffer=data,
        offset=v.get('byteOffset',0)+a.get('byteOffset',0),
        strides=(v.get('byteStride',dt.itemsize*width),dt.itemsize)).copy()

def write_accessor(j,data,arr,type_,component,target):
    while len(data)%4: data.append(0)
    arr=np.ascontiguousarray(arr,dtype=DTYPES[component])
    off=len(data); data.extend(arr.tobytes())
    v=len(j['bufferViews']); j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':arr.nbytes,'target':target})
    a={'bufferView':v,'componentType':component,'count':len(arr),'type':type_}
    if type_=='VEC3' and target==34962 and component==5126:
        a.update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
    j['accessors'].append(a); return len(j['accessors'])-1

def unit(v):
    n=np.linalg.norm(v)
    return v/n if n>1e-10 else np.array([0,1.,0])

def weights_mix(joints, weights, ids, coeff):
    accum=collections.defaultdict(float)
    for idx,c in zip(ids,coeff):
        for b,w in zip(joints[idx],weights[idx]):
            if w>0: accum[int(b)]+=float(w)*c
    top=sorted(accum.items(),key=lambda x:(-x[1],x[0]))[:4]
    if not top: top=[(0,1.)]
    total=sum(w for _,w in top)
    return ([b for b,_ in top]+[0]*(4-len(top)),
            [w/total for _,w in top]+[0.]*(4-len(top)))

def refine(j,data,mesh):
    # Weld coincident triangle corners across material boundaries only if skin
    # assignments match. This avoids cracks and respects disconnected skin islands.
    pos=[]; joints=[]; weights=[]; ids={}; faces=[]
    for pi,p in enumerate(mesh['primitives']):
        a=p['attributes']; assert p.get('mode',4)==4 and not p.get('targets')
        assert set(a)<= {'POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0'}
        xyz=accessor(j,data,a['POSITION']); jo=accessor(j,data,a['JOINTS_0']); we=accessor(j,data,a['WEIGHTS_0'])
        uv=accessor(j,data,a['TEXCOORD_0']) if 'TEXCOORD_0' in a else None
        remap=[]
        for v,b,w in zip(xyz,jo,we):
            skin=tuple(sorted((int(bi),round(float(wi),5)) for bi,wi in zip(b,w) if wi>1e-6))
            key=tuple(np.round(v.astype(float),6))+skin
            if key not in ids:
                ids[key]=len(pos); pos.append(v.astype(float));joints.append(b.tolist());weights.append(w.tolist())
            remap.append(ids[key])
        ix=accessor(j,data,p['indices']).reshape(-1,3) if 'indices' in p else np.arange(len(xyz)).reshape(-1,3)
        mat=j['materials'][p['material']].get('name','')
        for tri in ix:
            vs=tuple(remap[int(i)] for i in tri)
            if len(set(vs))<3: continue
            ps=[pos[i] for i in vs]
            n=unit(np.cross(ps[1]-ps[0],ps[2]-ps[0]))
            faces.append((pi,vs,None if uv is None else uv[tri].astype(float),mat,n))
    pos=np.array(pos); size=max(np.ptp(pos,axis=0)); old_count=len(pos)
    edge_faces=collections.defaultdict(list); neighbors=collections.defaultdict(set); incident=collections.defaultdict(list)
    for fi,(_,vs,_,_,_) in enumerate(faces):
        for a,b,c in [(vs[0],vs[1],vs[2]),(vs[1],vs[2],vs[0]),(vs[2],vs[0],vs[1])]:
            edge_faces[tuple(sorted((a,b)))].append((fi,c));neighbors[a].add(b);neighbors[b].add(a)
            incident[a].append(fi)
    # Real curvature: Loop edge stencil on smooth surfaces, linear crease/seam
    # midpoint on deliberate silhouette edges; keep eyes, seams and hair tips.
    sharp=collections.defaultdict(set); edge_soft={}
    for (a,b),f in edge_faces.items():
        smooth=False
        if len(f)==2:
            f1,f2=(faces[x[0]] for x in f)
            limit=-.30 if f1[3] in SOFT else .62
            smooth=f1[3]==f2[3] and float(np.dot(f1[4],f2[4]))>limit
        edge_soft[(a,b)]=smooth
        if not smooth: sharp[a].add(b);sharp[b].add(a)
    refined=list(pos.copy()); mixj=list(joints);mixw=list(weights)
    for v in range(len(pos)):
        ns=sorted(neighbors[v]); cs=sorted(sharp[v]); mats={faces[f][3] for f in incident[v]}
        softness=.86 if mats<=SOFT else .50
        if not ns or len(mats)>1 or len(cs)>2: continue
        if len(cs)==2:
            # Keep the edge on open material boundaries and on facial features.
            if any(len(edge_faces[tuple(sorted((v,n)))])!=2 for n in cs): continue
            coeff=[1-.25*softness,.125*softness,.125*softness]; used=[v]+cs
        elif len(cs)==0:
            k=len(ns); beta=(3/(8*k) if k>3 else 3/16)*softness
            coeff=[1-k*beta]+[beta]*k;used=[v]+ns
        else: continue
        refined[v]=sum(pos[n]*c for n,c in zip(used,coeff))
        mixj[v],mixw[v]=weights_mix(joints,weights,used,coeff)
    edge_mid={}
    for (a,b),f in edge_faces.items():
        if edge_soft[(a,b)]:
            c,d=f[0][1],f[1][1]; softness=.90 if faces[f[0][0]][3] in SOFT else .55
            used=[a,b,c,d]; coeff=[.5-.125*softness,.5-.125*softness,.125*softness,.125*softness]
        else: used=[a,b];coeff=[.5,.5]
        edge_mid[(a,b)]=len(refined);refined.append(sum(pos[n]*w for n,w in zip(used,coeff)))
        bjs,bws=weights_mix(joints,weights,used,coeff);mixj.append(bjs);mixw.append(bws)
    refined=np.array(refined)
    sub=[]
    for pi,(p,(a,b,c),uv,mat,n) in enumerate(faces):
        ab=edge_mid[tuple(sorted((a,b)))];bc=edge_mid[tuple(sorted((b,c)))];ca=edge_mid[tuple(sorted((c,a)))]
        u=None if uv is None else [*uv,(uv[0]+uv[1])*.5,(uv[1]+uv[2])*.5,(uv[2]+uv[0])*.5]
        for corners,ui in [((a,ab,ca),(0,3,5)),((ab,b,bc),(3,1,4)),((ca,bc,c),(5,4,2)),((ab,bc,ca),(3,4,5))]:
            A,B,C=refined[list(corners)]; cross=np.cross(B-A,C-A)
            sub.append((p,corners,None if u is None else [u[i] for i in ui],mat,unit(cross),cross))
    adjacent=collections.defaultdict(list)
    for p,vs,uv,mat,n,cross in sub:
        for v in vs: adjacent[(v,mat)].append((n,cross))
    outputs=collections.defaultdict(list)
    for p,vs,uv,mat,n,cross in sub: outputs[p].append((vs,uv,mat,n))
    for pi,p in enumerate(mesh['primitives']):
        if not outputs[pi]: continue
        vertices=[]; normals=[]; uvs=[]; js=[]; ws=[]; colors=[]; index=[]; cache={}
        mat=outputs[pi][0][2]; soft=mat in SOFT
        has_original_uv=outputs[pi][0][1] is not None
        for vs,uv,mat,n in outputs[pi]:
            for k,v in enumerate(vs):
                xyz=refined[v]
                candidates=adjacent[(v,mat)]
                smooth=unit(sum((cross for normal,cross in candidates if np.dot(normal,n)>(-.25 if soft else .65)),np.zeros(3)))
                if uv is not None: coord=tuple(uv[k])
                elif mat in TEXTILE:
                    # Tile-based object-space projection, independent of pose.
                    axes=[i for i in range(3) if i!=int(np.argmax(np.abs(n)))]
                    coord=tuple((xyz[axes]/max(size,1e-6)*9).tolist())
                else: coord=()
                key=(v,tuple(np.round(smooth,5)),coord)
                if key not in cache:
                    cache[key]=len(vertices);vertices.append(xyz);normals.append(smooth);js.append(mixj[v]);ws.append(mixw[v])
                    if coord: uvs.append(coord)
                    # Subtle spatial colour variation in untextured cloth/skin.
                    # Never replace the original texture or palette.
                    x,y,z=xyz/max(size,1e-6)
                    grain=(math.sin(97*x+41*y+23*z)*math.sin(53*y-31*z+17*x)+1)*.5
                    broad=(math.sin(26*x+14*y-11*z)*math.cos(18*y+8*z)+1)*.5
                    amp=.10 if mat in SOFT and mat!='skin' else .055
                    factor=1-amp*(.65*broad+.35*grain)
                    colors.append([factor,factor,factor])
                index.append(cache[key])
        attrs={}
        for name,arr,t,ctype in [('POSITION',vertices,'VEC3',5126),('NORMAL',normals,'VEC3',5126),
            ('JOINTS_0',js,'VEC4',5123),('WEIGHTS_0',ws,'VEC4',5126),('TEXCOORD_0',uvs,'VEC2',5126),
            ('COLOR_0',colors if not has_original_uv else [],'VEC3',5126)]:
            if len(arr): attrs[name]=write_accessor(j,data,arr,t,ctype,34962)
        p['attributes']=attrs
        p['indices']=write_accessor(j,data,index,'SCALAR',5123 if len(vertices)<=65535 else 5125,34963)
    return len(faces),len(sub),old_count,len(refined)

def add_texture(j,data,image,name):
    b=io.BytesIO(); Image.fromarray(image).save(b,format='PNG',optimize=True)
    while len(data)%4: data.append(0)
    v=len(j['bufferViews']); raw=b.getvalue();j['bufferViews'].append({'buffer':0,'byteOffset':len(data),'byteLength':len(raw)})
    data.extend(raw)
    images=j.setdefault('images',[]); im=len(images); images.append({'bufferView':v,'mimeType':'image/png','name':name})
    samplers=j.setdefault('samplers',[]); si=len(samplers)
    samplers.append({'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497})
    textures=j.setdefault('textures',[]); ti=len(textures);textures.append({'sampler':si,'source':im,'name':name})
    return ti

def textile_materials(j,data):
    # A small repeatable woven pattern adds surface detail rather than
    # pretending that a higher triangle count alone makes a detailed asset.
    y,x=np.mgrid[:128,:128]
    grain=np.random.default_rng(304).random((128,128))
    warp=np.sin(x*2*np.pi/4); weft=np.sin(y*2*np.pi/4)
    h=.25*(warp+weft)+.11*np.sin((x+y)*2*np.pi/8)+.12*(grain-.5)
    lum=np.clip(244+7*(warp*weft)+5*(grain-.5),223,255).astype('uint8')
    albedo=np.repeat(lum[:,:,None],3,axis=2)
    gx=(np.roll(h,-1,axis=1)-np.roll(h,1,axis=1))*.65
    gy=(np.roll(h,-1,axis=0)-np.roll(h,1,axis=0))*.65
    normal=np.stack((-gx,-gy,np.ones_like(gx)),axis=-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    normal=((normal*.5+.5)*255).round().astype('uint8')
    color_id=add_texture(j,data,albedo,'original-procedural-fabric-albedo')
    normal_id=add_texture(j,data,normal,'original-procedural-fabric-normal')
    for m in j['materials']:
        if m.get('name') in TEXTILE:
            p=m.get('pbrMetallicRoughness',{})
            if 'baseColorTexture' not in p:p['baseColorTexture']={'index':color_id}
            m['normalTexture']={'index':normal_id,'scale':.30}

def compact_buffers(j,data):
    # Remove unreferenced original geometry from the derivative; all retained
    # animation, inverse bind matrices and images keep their exact bytes.
    accessors=j['accessors']; views=j['bufferViews']; new_a=[]; new_v=[]; new_data=bytearray()
    amap={}; vmap={}
    def view(idx):
        if idx not in vmap:
            old=views[idx]; off=old.get('byteOffset',0)
            while len(new_data)%4:new_data.append(0)
            vmap[idx]=len(new_v);new_v.append(dict(old,byteOffset=len(new_data)))
            new_data.extend(data[off:off+old['byteLength']])
        return vmap[idx]
    def acc(idx):
        if idx not in amap:
            old=accessors[idx].copy();assert not old.get('sparse')
            if 'bufferView' in old:old['bufferView']=view(old['bufferView'])
            amap[idx]=len(new_a);new_a.append(old)
        return amap[idx]
    for mesh in j['meshes']:
        for p in mesh['primitives']:
            p['attributes']={k:acc(v) for k,v in p['attributes'].items()}
            if 'indices' in p:p['indices']=acc(p['indices'])
            for target in p.get('targets',[]):
                for k,v in target.items():target[k]=acc(v)
    for anim in j.get('animations',[]):
        for sample in anim['samplers']:
            sample['input']=acc(sample['input']);sample['output']=acc(sample['output'])
    for skin in j.get('skins',[]):
        if 'inverseBindMatrices' in skin:skin['inverseBindMatrices']=acc(skin['inverseBindMatrices'])
    for im in j.get('images',[]):
        if 'bufferView' in im:im['bufferView']=view(im['bufferView'])
    j['accessors']=new_a;j['bufferViews']=new_v
    return new_data

def write_glb(j,data,dest):
    while len(data)%4:data.append(0)
    j['buffers'][0]['byteLength']=len(data)
    js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode()
    js+=b' '*((-len(js))%4)
    out=struct.pack('<4sII',b'glTF',2,28+len(js)+len(data))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(data),0x004e4942)+data
    Path(dest).parent.mkdir(parents=True,exist_ok=True);Path(dest).write_bytes(out)
    return len(out)

def main(src,dest):
    j,data=read_glb(src); counts=[]
    old_bytes=bytes(data)
    for mesh in j['meshes']: counts.append(refine(j,data,mesh))
    # Keep embedded textures, rig, original animation accessors, and original data.
    assert bytes(data[:len(old_bytes)])==old_bytes
    textile_materials(j,data)
    for m in j['materials']:
        name=m.get('name','');p=m.get('pbrMetallicRoughness',{})
        if name=='skin':p['roughnessFactor']=.73
        elif name in {'hair','beard'}:p['roughnessFactor']=.81
        elif name in {'shoe','leather','strap'}:p['roughnessFactor']=.77
        elif name=='metal':p['roughnessFactor']=.56;p['metallicFactor']=.35
    data=compact_buffers(j,data)
    size=write_glb(j,data,dest)
    print(f'{Path(src).name}: {counts}, {size:,} bytes')

if __name__=='__main__':main(*sys.argv[1:])
