# Rüstungs-Oberteile, die exakt am Körper sitzen: aus der Körperform des Spielmodells abgeleitet
# (Rumpf-Flächen kopiert, nach außen geschoben, verdickt), dazu Kragen, Säume, Platten und Nieten.
# Aufruf: blender -b --python tools/blender/armor.py  -> assets/models/spieler/ruestung.glb
# Danach: npx gltf-transform weld ruestung.glb w.glb && npx gltf-transform quantize w.glb ruestung.glb --quantize-position 14 --quantize-normal 8
#
# Netze heißen <stil>__<rolle>: rolle main (Stofffarbe c), trim (Saum/Besatz c2), metal (Beschläge), dark (Leder/Gurte).
import bpy, bmesh, math, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'assets/models/spieler/basis.glb')
OUT = os.path.join(ROOT, 'assets/models/spieler/ruestung.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
body = bpy.data.objects['model']
mw = body.matrix_world
G = {g.index: g.name.replace('mixamorig:', '') for g in body.vertex_groups}
VW = []
for v in body.data.vertices:
    w = {}
    for g in v.groups: w[G[g.group]] = g.weight
    VW.append(w)
VCO = [mw @ v.co for v in body.data.vertices]
VN = [(mw.to_3x3() @ v.normal).normalized() for v in body.data.vertices]
TORSO = ('Hips', 'Spine', 'Spine1', 'Spine2', 'LeftShoulder', 'RightShoulder', 'Neck')
def torso_w(i): return sum(VW[i].get(k, 0) for k in TORSO)
def arm_w(i): return sum(VW[i].get(k, 0) for k in ('LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand'))
def leg_w(i): return sum(VW[i].get(k, 0) for k in ('LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'))
POLYS = [list(p.vertices) for p in body.data.polygons]
BVH = BVHTree.FromPolygons(VCO, POLYS)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)

def lin(h):
    h = h.lstrip('#'); c = tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)

OUTS = {}
def add(style, role, ob):
    OUTS.setdefault((style, role), []).append(ob); return ob

def shell(name, keep, off=0.016, thick=0.012, arm_cut=0.35):
    """Rumpfflächen, für die keep(p) gilt, nach außen versetzen und verdicken."""
    bm = bmesh.new(); vm = {}
    for ids in POLYS:
        if any(arm_w(i) > arm_cut for i in ids): continue
        c = sum((VCO[i] for i in ids), Vector()) / len(ids)
        if not keep(c, ids): continue
        vs = []
        for i in ids:
            if i not in vm: vm[i] = bm.verts.new(VCO[i] + VN[i] * off)
            vs.append(vm[i])
        try: bm.faces.new(vs)
        except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    # ein paar Mal glätten, damit Kanten nicht zackig sind
    sm = ob.modifiers.new('glatt', 'SMOOTH'); sm.factor = 0.5; sm.iterations = 3
    so = ob.modifiers.new('dick', 'SOLIDIFY'); so.thickness = thick; so.offset = 1
    for p in me.polygons: p.use_smooth = True
    return ob

def edge_trim(src, name, width=0.022, z_min=-9, z_max=9, out=0.004):
    """Saum: Rand des Kleidungsstücks als Rohr (Besatz) nachziehen."""
    bm = bmesh.new(); bm.from_mesh(src.data)
    loops = [e for e in bm.edges if e.is_boundary]
    me = bpy.data.meshes.new(name + '_e'); eb = bmesh.new(); vm = {}
    for e in loops:
        a, b = e.verts
        if not (z_min <= (a.co.z + b.co.z) / 2 <= z_max): continue
        for v in (a, b):
            if v.index not in vm: vm[v.index] = eb.verts.new(v.co + v.normal * out)
        try: eb.edges.new((vm[a.index], vm[b.index]))
        except ValueError: pass
    eb.to_mesh(me); eb.free(); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.convert(target='CURVE'); ob.data.bevel_depth = width / 2; ob.data.bevel_resolution = 2; ob.data.use_fill_caps = True
    bpy.ops.object.convert(target='MESH'); ob.select_set(False)
    for p in ob.data.polygons: p.use_smooth = True
    return ob

def surf(x, z, front=True):
    """Punkt auf der Körperoberfläche bei (x, z), vorne (−Y) oder hinten."""
    o = Vector((x, -1 if front else 1, z)); d = Vector((0, 1 if front else -1, 0))
    hit = BVH.ray_cast(o, d)
    return (hit[0], hit[1]) if hit[0] else (Vector((x, 0, z)), Vector((0, -1 if front else 1, 0)))

def stud(name, p, n, r=0.012):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=r)
    for v in bm.verts: v.co = Vector((v.co.x, v.co.y, v.co.z * 0.6))
    q = n.to_track_quat('Z', 'Y')
    for v in bm.verts: v.co = q @ v.co + p + n * 0.024
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    for pl in me.polygons: pl.use_smooth = True
    return ob

def panel(name, outline, front=True, off=0.03, thick=0.012):
    """Aufgesetzte Platte: Kontur (x, z) wird auf den Körper projiziert."""
    bm = bmesh.new()
    # Raster in der Kontur, damit die Platte der Wölbung folgt
    xs = [p[0] for p in outline]; zs = [p[1] for p in outline]
    from mathutils.geometry import intersect_point_tri_2d
    N = 14
    grid = {}
    for i in range(N + 1):
        for j in range(N + 1):
            x = min(xs) + (max(xs) - min(xs)) * i / N; z = min(zs) + (max(zs) - min(zs)) * j / N
            inside = False
            # Punkt-in-Polygon
            k = len(outline) - 1
            for m in range(len(outline)):
                (xi, zi), (xk, zk) = outline[m], outline[k]
                if ((zi > z) != (zk > z)) and (x < (xk - xi) * (z - zi) / (zk - zi + 1e-9) + xi): inside = not inside
                k = m
            if inside:
                p, n = surf(x, z, front)
                grid[(i, j)] = bm.verts.new(p + n * off)
    for i in range(N):
        for j in range(N):
            q = [grid.get(k) for k in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]
            if all(q):
                try: bm.faces.new(q)
                except ValueError: pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    so = ob.modifiers.new('dick', 'SOLIDIFY'); so.thickness = thick; so.offset = 1
    bv = ob.modifiers.new('fase', 'BEVEL'); bv.width = 0.004; bv.segments = 1
    for p in me.polygons: p.use_smooth = True
    return ob

# --------------------------------------------------------------------------------- Stile
Z_NECK = 1.43
def is_front(c): return c.y < 0.0

# Weste (Flyff-artig): ärmellos, vorne offen bis zum Gurt, hoher Kragen
def vest_keep(c, ids):
    if c.z < 0.98 or c.z > Z_NECK: return False
    if torso_w(ids[0]) < 0.4: return False
    if is_front(c) and abs(c.x) < 0.035 + (c.z - 0.98) * 0.12 and c.z > 1.05: return False
    return True
v = add('vest', 'main', shell('vest_main', vest_keep, 0.016, 0.014))
# Saum als Rohr folgt dem gezackten Netzrand und wirkt unsauber, daher aus:
# add('vest', 'trim', edge_trim(v, 'vest_trim', 0.026, 0.99, 1.45))

# Jacke / Mantel-Oberteil: geschlossen, Knopfleiste
def jacket_keep(c, ids):
    return 0.95 < c.z < Z_NECK + 0.01 and torso_w(ids[0]) > 0.4
j = add('jacket', 'main', shell('jacket_main', jacket_keep, 0.017, 0.012))
# Saum als Rohr folgt dem gezackten Netzrand und wirkt unsauber, daher aus:
# add('jacket', 'trim', edge_trim(j, 'jacket_trim', 0.022, 1.3, 1.5))
for k, z in enumerate((1.08, 1.17, 1.26, 1.34)):
    p, n = surf(0.03, z); add('jacket', 'metal', stud(f'jacket_btn{k}', p, n, 0.014))

# Ritterplatte: Brustpanzer mit Mittelgrat-Platte, Nieten, Rückenplatte
def plate_keep(c, ids):
    return 0.98 < c.z < Z_NECK + 0.01 and torso_w(ids[0]) > 0.4
pl = add('plate', 'main', shell('plate_main', plate_keep, 0.022, 0.018))
# Saum als Rohr folgt dem gezackten Netzrand und wirkt unsauber, daher aus:
# add('plate', 'trim', edge_trim(pl, 'plate_trim', 0.028, 0.95, 1.5))
add('plate', 'trim', panel('plate_breast', [(-0.15, 1.15), (-0.16, 1.3), (-0.08, 1.38), (0.0, 1.36), (0.08, 1.38), (0.16, 1.3), (0.15, 1.15), (0.06, 1.08), (0.0, 1.05), (-0.06, 1.08)], True, 0.038, 0.014))
add('plate', 'main', panel('plate_breast2', [(-0.11, 1.17), (-0.12, 1.28), (-0.05, 1.33), (0.0, 1.31), (0.05, 1.33), (0.12, 1.28), (0.11, 1.17), (0.04, 1.11), (0.0, 1.09), (-0.04, 1.11)], True, 0.054, 0.012))
add('plate', 'trim', panel('plate_back', [(-0.15, 1.12), (-0.16, 1.34), (0.16, 1.34), (0.15, 1.12)], False, 0.036, 0.014))
for k in range(7):
    a = -0.6 + k * 0.2
    p, n = surf(math.sin(a) * 0.16, 1.13 + 0.17 * math.cos(a * 1.4)); add('plate', 'metal', stud(f'plate_r{k}', p, n, 0.011))

# Kampfanzug (Faust): eng, ärmellos, tiefer Ausschnitt, Bauchbinde
def gi_keep(c, ids):
    if c.z < 0.97 or c.z > Z_NECK - 0.01 or torso_w(ids[0]) < 0.4: return False
    return True
g = add('gi', 'main', shell('gi_main', gi_keep, 0.014, 0.012))
# Saum als Rohr folgt dem gezackten Netzrand und wirkt unsauber, daher aus:
# add('gi', 'trim', edge_trim(g, 'gi_trim', 0.03, 1.1, 1.45))

# Lederharnisch (Waldläufer): Brustteil mit Riemen
def leather_keep(c, ids):
    return 0.97 < c.z < Z_NECK - 0.02 and torso_w(ids[0]) > 0.4
l = add('leather', 'main', shell('leather_main', leather_keep, 0.016, 0.014))
# Saum als Rohr folgt dem gezackten Netzrand und wirkt unsauber, daher aus:
# add('leather', 'trim', edge_trim(l, 'leather_trim', 0.02, 0.9, 1.5))
add('leather', 'trim', panel('leather_chest', [(-0.15, 1.18), (-0.14, 1.34), (0.0, 1.31), (0.14, 1.34), (0.15, 1.18), (0.0, 1.14)], True, 0.034, 0.012))

# Robe und Ornat (Oberteil; der lange Rock kommt im Spiel dazu)
def robe_keep(c, ids):
    return 0.96 < c.z < Z_NECK + 0.01 and torso_w(ids[0]) > 0.4
r = add('robe', 'main', shell('robe_main', robe_keep, 0.018, 0.012))
# Saum als Rohr folgt dem gezackten Netzrand und wirkt unsauber, daher aus:
# add('robe', 'trim', edge_trim(r, 'robe_trim', 0.024, 1.3, 1.5))
vt = add('vestment', 'main', shell('vestment_main', robe_keep, 0.018, 0.012))
# Saum als Rohr folgt dem gezackten Netzrand und wirkt unsauber, daher aus:
# add('vestment', 'trim', edge_trim(vt, 'vestment_trim', 0.026, 1.3, 1.5))

# Hemd (Vagabund): einfache Tunika
def shirt_keep(c, ids):
    return 0.92 < c.z < Z_NECK - 0.015 and torso_w(ids[0]) > 0.35
sh = add('shirt', 'main', shell('shirt_main', shirt_keep, 0.013, 0.01))

# --------------------------------------------------------------------------------- Ausgabe
for o in list(bpy.data.objects): o.select_set(False)
for (st, role), obs in OUTS.items():
    for o in obs:
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    bpy.context.view_layer.objects.active.name = f'{st}__{role}'
    for o in bpy.context.selected_objects: o.select_set(False)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_normals=True, export_texcoords=False, export_materials='NONE', export_yup=True)
print('geschrieben', OUT, os.path.getsize(OUT) // 1024, 'KB', sorted(f'{a}__{b}' for (a, b) in OUTS))
