"""Rig the supplied Meshy remesh after lossless geometry decode (see docs).
No mesh reconstruction, decimation or UV editing; 4 normalized influences.
Coordinates below are measured in the supplied model's Blender front/side view.
glTF joints intentionally have aligned local axes for the existing procedural
ArmUL/UR/LL/LR, Spine, Portal and Finale RootN contracts.
"""
import argparse, json, math, struct
from pathlib import Path
import numpy as np

p = argparse.ArgumentParser()
p.add_argument('decoded', type=Path)
p.add_argument('output', type=Path)
args = p.parse_args()
raw = args.decoded.read_bytes()
n = struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:20+n])
blob = bytearray(raw[28+n:])
assert len(doc['meshes']) == 1 and not doc.get('skins')
prim = doc['meshes'][0]['primitives'][0]
node = doc['nodes'][0]
pos_acc = doc['accessors'][prim['attributes']['POSITION']]
view = doc['bufferViews'][pos_acc['bufferView']]
assert pos_acc['componentType'] == 5126
pos = np.ndarray((pos_acc['count'], 3), dtype='<f4', buffer=blob,
                 offset=view.get('byteOffset',0)+pos_acc.get('byteOffset',0),
                 strides=(view.get('byteStride',12),4)).copy().astype(float)
pos = pos*np.array(node.get('scale',[1,1,1]))+np.array(node.get('translation',[0,0,0]))
# Original coordinates in Blender convention; preserve its scale/shape.
xyz = np.column_stack((pos[:,0],-pos[:,2],pos[:,1]))
center = (pos.max(axis=0)+pos.min(axis=0))/2
shift = np.array([center[0],pos[:,1].min(),center[2]])
new_pos = (pos-shift).astype('<f4')

bones, points, parent, segments, tags = [], [], [], [], []
def add(name, point, par=None, tip=None, tag='body'):
    idx=len(bones); bones.append(name); points.append(np.asarray(point,float))
    parent.append(None if par is None else bones.index(par))
    segments.append((np.asarray(point,float),np.asarray(tip if tip is not None else point,float)))
    tags.append(tag); return name

add('Root',(0,0,-.94),tag='anchor')
add('Base',(0,-.005,-.67),'Root',(0,0,-.38))
add('Pelvis',(0,-.01,-.32),'Base',(0,-.03,.05))
add('Spine1',(0,-.02,.05),'Pelvis',(0,-.02,.23))
add('Spine2',(0,-.02,.23),'Spine1',(0,-.01,.40))
add('Chest',(0,-.01,.40),'Spine2',(0,-.025,.57))
add('Neck',(0,-.025,.57),'Chest',(0,-.025,.70))
# Empty joint only: shrinking this anchor never shrinks skin or the neck rim.
add('Portal',(0,-.075,.675),'Neck',tag='anchor')

# From the two orthographic views: upper branches curl up and inward, lower
# branches hang toward the ground. Individual jaw points sit at each face.
for side,letter in [(-1,'L'),(1,'R')]:
    for tier,path in [
        ('U',[(.165,-.015,.54),(.255,-.10,.49),(.39,-.22,.42),
              (.51,-.25,.44),(.535,-.20,.58),(.43,-.15,.75),(.47,-.29,.87)]),
        ('L',[(.14,-.015,.40),(.20,-.06,.29),(.30,-.14,.22),
              (.41,-.24,.15),(.51,-.32,.035),(.50,-.35,-.075),(.49,-.36,-.145)])]:
        prefix='Arm'+tier+letter
        pts=[(side*x,y,z) for x,y,z in path]
        par='Chest' if tier=='U' else 'Spine2'
        for k in range(6):
            par=add(prefix+'_'+str(k),pts[k],par,pts[k+1],prefix)
        h=pts[-1]
        # The mouth is modelled in the low poly surface; restrict jaw weights
        # to the lower face, rather than treating the whole head as a hinge.
        jaw=(h[0],h[1]-.027,h[2]-.073)
        par=add(prefix+'_head',h,par,(h[0],h[1]-.04,h[2]+.065),prefix)
        add(prefix+'_jaw',jaw,par,(jaw[0],jaw[1]-.035,jaw[2]-.045),prefix)

# Eight broad, independent locomotion chains, preserving the irregular
# branches of the original base. Extra tips remain bound to their nearest
# chain rather than generating new visible geometry.
ends=[(.61,.11),(.43,.40),(.21,.48),(-.21,.48),(-.45,.35),(-.62,.02),(-.31,-.47),(.31,-.47)]
for i,(x,y) in enumerate(ends):
    prefix=f'Root{i}'
    pts=[(x*.23,y*.23,-.65),(x*.58,y*.58,-.82),(x*.92,y*.92,-.875),(x,y,-.91)]
    par='Base'
    for k in range(3):
        par=add(f'{prefix}_{k}',pts[k],par,pts[k+1],prefix)

# Distance to measured bone segments. Upper/lower chains are separated by
# their actual trajectory; central verts and base are softly blended at roots.
dists=[]
for j,(a,b) in enumerate(segments):
    ab=b-a; t=np.clip(((xyz-a)*ab).sum(1)/max(1e-9,(ab*ab).sum()),0,1)
    dist=np.linalg.norm(xyz-a-t[:,None]*ab,axis=1)
    tag=tags[j]
    if tag=='anchor':dist+=1e3
    if tag.startswith('Arm'):
        sign=-1 if tag.endswith('L') else 1
        # Side constraint does not affect vertices around the shoulder seam.
        dist+=np.maximum(0,-sign*xyz[:,0])*.9
        if bones[j].endswith('_jaw'):
            # jaw weights confined to front/lower head surface
            h=points[bones.index(tag+'_head')]
            dist+=np.maximum(0,xyz[:,2]-h[2]+.025)*3
            dist+=np.maximum(0,xyz[:,1]-h[1]+.005)*2
    if tag.startswith('Root'):dist+=np.maximum(0,xyz[:,2]+.48)*2.2
    dists.append(dist)
d=np.stack(dists,axis=1)
joints=np.argsort(d,axis=1)[:,:4]
ds=np.take_along_axis(d,joints,axis=1)
# Smooth localization: exact duplicated UV seam verts receive the same weights.
weights=np.exp(-((ds-ds[:,0:1])/.047)**2)/(ds+.028)**2
weights/=weights.sum(axis=1,keepdims=True)
# Keep tiny weights out of the shader and renormalize.
weights[weights<.015]=0
weights/=weights.sum(axis=1,keepdims=True)

# Append fresh accessor payloads without changing textures, normals, tangents
# or UVs. Remove unused original position only by leaving it unreachable; it
# is interleaved with normal/tangent/UV and thus not safe to strip bytewise.
def accessor(arr,typ,component,target=None,limits=False):
    arr=np.ascontiguousarray(arr)
    while len(blob)%4:blob.append(0)
    bv={'buffer':0,'byteOffset':len(blob),'byteLength':arr.nbytes}
    if target:bv['target']=target
    doc['bufferViews'].append(bv);blob.extend(arr.tobytes())
    a={'bufferView':len(doc['bufferViews'])-1,'componentType':component,'count':len(arr),'type':typ}
    if limits:a.update(min=arr.min(0).reshape(-1).tolist(),max=arr.max(0).reshape(-1).tolist())
    doc['accessors'].append(a);return len(doc['accessors'])-1

prim['attributes']['POSITION']=accessor(new_pos,'VEC3',5126,34962,True)
prim['attributes']['JOINTS_0']=accessor(joints.astype('<u2'),'VEC4',5123,34962)
prim['attributes']['WEIGHTS_0']=accessor(weights.astype('<f4'),'VEC4',5126,34962)

world=[np.array([x,z,-y])-shift for x,y,z in points]
nodes=[]; inv=[]
for j,(name,pt,par) in enumerate(zip(bones,world,parent)):
    tr=pt-(world[par] if par is not None else 0)
    nd={'name':name,'translation':tr.tolist()}
    children=[i for i,k in enumerate(parent) if k==j]
    if children:nd['children']=children
    nodes.append(nd)
    m=np.eye(4,dtype='<f4');m[:3,3]=-pt;inv.append(m.T)
nodes.append({'name':'NhalVeyrMesh','mesh':0,'skin':0})
ibm=accessor(np.array(inv,dtype='<f4').reshape(-1,16),'MAT4',5126)
doc['nodes']=nodes;doc['skins']=[{'name':'NhalVeyrSkin','skeleton':0,'joints':list(range(len(bones))),'inverseBindMatrices':ibm}]
doc['scenes']=[{'name':'NhalVeyr','nodes':[0,len(bones)]}];doc['scene']=0

def quat(rx,ry,rz):
    # XYZ Euler convention matches Three's additive procedural pose.
    a,b,c=rx/2,ry/2,rz/2; sx,sy,sz=math.sin(a),math.sin(b),math.sin(c);cx,cy,cz=math.cos(a),math.cos(b),math.cos(c)
    return [sx*cy*cz+cx*sy*sz,cx*sy*cz-sx*cy*sz,cx*cy*sz+sx*sy*cz,cx*cy*cz-sx*sy*sz]

def clip(name,duration,loop,rate,amp):
    ts=np.linspace(0,duration,round(duration*rate)+1,dtype='<f4')
    time=accessor(ts,'SCALAR',5126,limits=True)
    samplers=[];channels=[]
    for idx,b in enumerate(bones):
        if b in ('Root','Portal'):continue
        frames=[]
        for t in ts:
            u=float(t)/duration
            phase=u*math.tau
            envelope=1 if loop else math.sin(math.pi*u)**2
            if b.startswith('Arm'):
                side=-1 if b[4]=='L' else 1
                upper=b[3]=='U'
                k=int(b.rsplit('_',1)[1]) if b.rsplit('_',1)[1].isdigit() else 6
                ph=phase+k*.65+(0 if upper else 1.2)+side*.85
                if b.endswith('_jaw'):r=(amp*.10*(.5+.5*math.sin(ph))*envelope,0,0)
                elif name in ('Capture','TentacleReach'):r=(amp*.17*envelope,side*amp*.18*envelope*math.exp(-k*.32),amp*.13*math.sin(ph)*envelope)
                else:r=(amp*.15*math.sin(ph)*envelope,amp*.12*math.cos(ph)*envelope,amp*.10*math.sin(ph+.7)*envelope)
            elif b.startswith('Root'):
                k=int(b.split('_')[0][4:]);j=int(b.split('_')[1]);ph=phase+k*1.7-j*.7
                r=(amp*.23*math.sin(ph)*envelope,amp*.12*math.cos(ph)*envelope,amp*.19*math.sin(ph+.8)*envelope)
            else:
                ph=phase+idx*.38
                r=(amp*.13*math.sin(ph)*envelope,amp*.07*math.cos(ph)*envelope,amp*.08*math.sin(ph+.4)*envelope)
            frames.append(quat(*r))
        if loop:frames[-1]=frames[0]
        out=accessor(np.array(frames,dtype='<f4'),'VEC4',5126)
        channels.append({'sampler':len(samplers),'target':{'node':idx,'path':'rotation'}})
        samplers.append({'input':time,'output':out,'interpolation':'LINEAR'})
    return {'name':name,'samplers':samplers,'channels':channels}

doc['animations']=[clip('Idle',5,True,12,.42),clip('Pursue',2.4,True,15,.85),
                   clip('Capture',3,False,15,.9),clip('Observe',4,True,12,.28),
                   clip('TentacleReach',2,False,15,.75),clip('Recoil',1.2,False,15,.60)]
doc['asset']['generator']='Meshy source + NhalVeyr authored rig v1'
doc['buffers']=[{'byteLength':len(blob)}]
j=json.dumps(doc,separators=(',',':')).encode()
j+=b' '*((-len(j))%4)
blob.extend(b'\0'*((-len(blob))%4))
args.output.write_bytes(struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(blob))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(blob),0x004e4942)+blob)
print(f'{len(bones)} joints, {len(new_pos)} vertices, {len(doc["animations"])} clips, {args.output.stat().st_size} bytes')
print('weight sum error',np.max(np.abs(weights.sum(1)-1)),'unweighted bones',[b for i,b in enumerate(bones) if not np.any((joints==i)&(weights>0))])
