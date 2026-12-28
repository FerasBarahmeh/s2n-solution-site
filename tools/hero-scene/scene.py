"""Render one hero scene (the building with a P2G product as its facade, transparent sky).

    pip install bpy pillow        (Blender as a Python module; needs the Python version bpy supports)
    python tools/hero-scene/scene.py <variant> <wide|tall> <samples> <scale%> <out.png>
    e.g. python tools/hero-scene/scene.py hesbatuk wide 72 100 out.png

variant: hesbatuk | assetflow-en | assetflow-ar | idea. Its screens are screens/<variant>-main.png
(2.165:1) and screens/<variant>-phone.png (0.37:1). Save the result as WebP (quality 93) in
src/assets/images/hero-<variant>-<format>.webp, then run npm run assets:build.
Do not move the camera or the roof without re-checking the --hero-mark-* tokens (semantic.css).
"""
import bpy, sys, math, os
from mathutils import Vector
variant, fmt, samples, pct, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
S=os.path.join(os.path.dirname(os.path.abspath(__file__)),'screens','')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1]
def mat(name, base='#12294a', rough=.55, metal=0, emit=None, strength=1):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(base); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if emit: b.inputs['Emission Color'].default_value=lin(emit); b.inputs['Emission Strength'].default_value=strength
    return m
def emis(name,col,st):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    e=nt.nodes.new('ShaderNodeEmission'); o=nt.nodes.new('ShaderNodeOutputMaterial'); e.inputs[0].default_value=lin(col); e.inputs[1].default_value=st
    nt.links.new(e.outputs[0],o.inputs[0]); return m
def screen(name,file,st):
    m=emis(name,'#ffffff',st); nt=m.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(S+file); t.interpolation='Cubic'
    nt.links.new(t.outputs[0],nt.nodes['Emission'].inputs[0]); return m
root=bpy.data.objects.new('root',None); sc.collection.objects.link(root)
def box(x0,x1,y0,y1,z0,z1,m,bevel=.012,parent=root):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)); o=bpy.context.object
    o.scale=(x1-x0,y1-y0,z1-z0); bpy.ops.object.transform_apply(location=False,scale=True,rotation=False)
    if bevel:
        b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=3
    o.data.materials.append(m); o.parent=parent; return o
def quad(x0,x1,z0,z1,y,m,parent=root):
    me=bpy.data.meshes.new('q'); me.from_pydata([(x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1)],[],[(0,1,2,3)])
    uv=me.uv_layers.new(); 
    for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): uv.data[i].uv=c
    o=bpy.data.objects.new('q',me); sc.collection.objects.link(o); me.materials.append(m); o.parent=parent; return o
def line(a,b,m,r=.011,parent=root):
    a,b=Vector(a),Vector(b); d=b-a
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d.length,vertices=10,location=(a+b)/2); o=bpy.context.object
    o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); o.data.materials.append(m); o.parent=parent
def wire(x0,x1,y0,y1,z0,z1,m,r=.011,parent=root):
    P=[(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)]
    for i,p in enumerate(P):
        for q in P[i+1:]:
            if sum(abs(p[k]-q[k])>1e-6 for k in range(3))==1: line(p,q,m,r,parent)

stone=mat('stone','#27466f',.5); dark=mat('dark','#0b1f3a',.35); 
# concrete-like variation
nt=stone.node_tree; n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=9; n.inputs['Detail'].default_value=9
bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.02
nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal'])
strip=emis('strip','#d9f6ff',5); teal=emis('teal','#1cc8db',4)
W=2.62; Z0,Z1=.44,2.86
box(-4.3,4.5,-3.1,1.6,.03,.12,stone)               # deck
PH=(3.0,4.22,-2.55,.12,3.47)                        # phone x0,x1,y,z0,z1
if variant!='idea':
    box(-3.35,3.15,-2.05,1.3,.26,.40,stone)         # floor slab
    box(-3.0,2.85,-1.5,1.1,.12,.26,dark,0)          # recessed plinth
    box(-3.25,2.95,-1.98,-1.94,.225,.25,strip,0)    # light under floor
    box(-3.55,3.4,-2.2,1.4,Z1+.06,Z1+.23,stone)     # roof
    box(-W-.06,W+.06,-1.2,1.0,.40,Z1+.06,dark,0)    # volume
    box(-3.12,-2.98,-1.75,1.2,.40,Z1+.06,stone)     # fin
    box(-3.0,3.0,-1.62,-1.58,Z1+.025,Z1+.05,strip,0) # light under roof
    quad(-W,W,Z0,Z1,-1.215,screen('main',variant+'-main.png',1.0))
    x0,x1,y,z0,z1=PH
    box(x0-.05,x1+.05,y,y+.12,z0,z1+.05,dark,.05)
    quad(x0,x1,z0+.05,z1,y-.004,screen('phone',variant+'-phone.png',1.0))
else:
    a=emis('a','#8fb0ff',5); c=emis('c','#5fe6f5',5); w=emis('w','#ffffff',5)
    wire(-3.35,3.15,-2.05,1.3,.26,.40,a); wire(-3.55,3.4,-2.2,1.4,Z1+.06,Z1+.23,w,.013)
    wire(-3.12,-2.98,-1.75,1.2,.40,Z1+.06,a,.008); wire(-W-.06,W+.06,-1.2,1.0,.40,Z1+.06,a)
    y=-1.21; q=lambda x0,x1,z0,z1,m,r=.008:[line((x0,y,z0),(x1,y,z0),m,r),line((x1,y,z0),(x1,y,z1),m,r),line((x1,y,z1),(x0,y,z1),m,r),line((x0,y,z1),(x0,y,z0),m,r)]
    line((-W,y,2.55),(W,y,2.55),c,.009); line((-1.75,y,.44),(-1.75,y,2.55),c,.009)
    for i in range(5): line((-2.4,y,2.25-i*.3),(-1.98,y,2.25-i*.3),a,.012)
    for i in range(3): q(-1.5+i*1.35,-.35+i*1.35,1.75,2.3,c)
    q(-1.5,1.2,.62,1.5,c); q(1.4,2.38,.62,1.5,c)
    pts=[(-1.3,.8),(-.85,1.0),(-.4,.92),(.1,1.18),(.55,1.1),(1.0,1.36)]
    for p,s in zip(pts,pts[1:]): line((p[0],y,p[1]),(s[0],y,s[1]),w,.014)
    x0,x1,y,z0,z1=PH; wire(x0-.05,x1+.05,y,y+.12,z0,z1+.05,w,.012)
    q(x0+.12,x1-.12,2.5,3.2,c); 
    for i in range(5): q(x0+.12,x1-.12,1.98-i*.42,2.3-i*.42,a)
# stepping slabs towards the viewer (the route)
for i,(x,yy) in enumerate([(-.55,-3.7),(-.75,-4.5),(-1.0,-5.35)]): box(x-.75,x+.75,yy-.28,yy+.28,.0,.07,stone)
root.rotation_euler=(0,0,math.radians(7))
# water
bpy.ops.mesh.primitive_plane_add(size=4000,location=(0,1500,0)); wa=bpy.context.object
wm=mat('water','#050f22',.045); b=wm.node_tree.nodes['Principled BSDF']; b.inputs['IOR'].default_value=1.7
nt=wm.node_tree; tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.55,1.9,1)
n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.3; n.inputs['Detail'].default_value=3
bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.13; bp.inputs['Distance'].default_value=.08
nt.links.new(tc.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],n.inputs['Vector']); nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
wa.data.materials.append(wm)
# sky
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree
tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); r=nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(tc.outputs['Generated'],sx.inputs[0]); nt.links.new(sx.outputs[2],r.inputs[0]); nt.links.new(r.outputs[0],nt.nodes['Background'].inputs[0])
cr=r.color_ramp; cr.elements[0].position=0; cr.elements[0].color=lin('#bfe6ea'); cr.elements[1].position=1; cr.elements[1].color=lin('#0b1f3a')
for p,c in [(.05,'#7fb6dc'),(.13,'#3f74c9'),(.26,'#1d428f'),(.5,'#12294a')]: cr.elements.new(p).color=lin(c)
nt.nodes['Background'].inputs[1].default_value=1.0
# key light: low, cool, from the viewer's left
sd=bpy.data.lights.new('sun','SUN'); sd.energy=1.6; sd.angle=.35; sd.color=(.78,.9,1); so=bpy.data.objects.new('sun',sd); sc.collection.objects.link(so); so.rotation_euler=(math.radians(58),0,math.radians(-38))
# hills on the far shore, hazed towards the horizon
import random
from mathutils import noise
for k,(y,h,col,seed) in enumerate([(420,24,'#6f9fca',3),(300,13,'#416fa6',11),(230,6.5,'#25497c',23)]):
    N=500; xs=[-420+840*i/N for i in range(N+1)]
    f=lambda x:max(.15,h*(.45+.9*noise.fractal(Vector((x*.012+seed,seed,0)),1.0,2.1,6)))*(1-.35*math.exp(-(x/60)**2))
    v=[(x,y,-1) for x in xs]+[(x,y,f(x)) for x in xs]; me=bpy.data.meshes.new('h'); me.from_pydata(v,[],[(i,i+1,N+2+i,N+1+i) for i in range(N)])
    o=bpy.data.objects.new('h',me); sc.collection.objects.link(o); me.materials.append(emis('h%d'%k,col,1))
# camera
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
co.rotation_euler=(math.radians(90),0,0); cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36
if fmt=='wide':
    sc.render.resolution_x,sc.render.resolution_y=2600,1125; co.location=(.25,-17,1.25); cam.sensor_width=46.8; cam.lens=34; cam.shift_y=.0731
else:
    sc.render.resolution_x,sc.render.resolution_y=1200,1600; co.location=(.42,-19,1.5); cam.lens=66; cam.shift_y=-.06
sc.render.resolution_percentage=pct
sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=samples; c.use_adaptive_sampling=True; c.adaptive_threshold=.03
c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=5; c.sample_clamp_indirect=4
sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=os.path.abspath(out)
bpy.ops.render.render(write_still=True)
