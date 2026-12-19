# Stadtbrunnen: achteckiges Becken mit Zierfeldern und Eckpfosten, kannelierte Säule, zwei Schalen mit
# Wellenrand, Wasserspeier, goldene Knospe oben. Farben als Vertexfarben (Spiel nutzt sie direkt).
# Das Wasser selbst (Fläche, Wasserfälle, Spritzer) ist im Spiel animiert (client/render/world.js).
# Aufruf: blender -b --python tools/blender/fountain.py  -> assets/models/welt/brunnen.glb
# Danach: npx gltf-transform quantize brunnen.glb brunnen.glb --quantize-position 14 --quantize-normal 8
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets/models/welt/brunnen.glb')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

STONE, STONE2, STONE3, DARK, MOSS, GOLD = (0.7, 0.64, 0.55), (0.56, 0.5, 0.42), (0.82, 0.77, 0.68), (0.42, 0.38, 0.32), (0.4, 0.52, 0.3), (0.95, 0.74, 0.25)
def lin(c): return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)

def paint(ob, col, low=None, low_h=0.0):
    """Vertexfarbe setzen; optional unten dunkler/moosig bis Höhe low_h."""
    me = ob.data
    if not me.color_attributes: me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    ca = me.color_attributes[0]
    for poly in me.polygons:
        for li in poly.loop_indices:
            z = (ob.matrix_world @ me.vertices[me.loops[li].vertex_index].co).z
            c = col
            if low and z < low_h:
                t = max(0.0, min(1.0, z / max(1e-4, low_h)))
                c = tuple(low[i] + (col[i] - low[i]) * t for i in range(3))
            ca.data[li].color = lin(c)

def bevel(ob, w=0.02, seg=2):
    m = ob.modifiers.new('fase', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(35)
def smooth(ob, ang=40):
    for p in ob.data.polygons: p.use_smooth = True
    if hasattr(ob.data, 'use_auto_smooth'): ob.data.use_auto_smooth = True; ob.data.auto_smooth_angle = math.radians(ang)

def prism(name, r_out, r_in, h, z0, sides=8, rot=math.pi / 8):
    """Achteckiger Ring (r_in=0: voll) von z0 bis z0+h."""
    bm = bmesh.new()
    def ring(r, z): return [bm.verts.new((math.cos(rot + 2 * math.pi * i / sides) * r, math.sin(rot + 2 * math.pi * i / sides) * r, z)) for i in range(sides)]
    ob_ = ring(r_out, z0); ot = ring(r_out, z0 + h)
    if r_in > 0:
        ib = ring(r_in, z0); it = ring(r_in, z0 + h)
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((ob_[i], ob_[j], ot[j], ot[i])); bm.faces.new((ib[j], ib[i], it[i], it[j]))
            bm.faces.new((ot[i], ot[j], it[j], it[i])); bm.faces.new((ob_[j], ob_[i], ib[i], ib[j]))
    else:
        for i in range(sides):
            j = (i + 1) % sides; bm.faces.new((ob_[i], ob_[j], ot[j], ot[i]))
        bm.faces.new(ot); bm.faces.new(list(reversed(ob_)))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return o

def lathe(name, prof, seg=48, lobes=0, lobe_amp=0.0):
    """Drehkörper aus Profil [(r, z)], optional mit Wellenrand (lobes)."""
    bm = bmesh.new()
    rings = []
    for (r, z) in prof:
        row = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            rr = r * (1 + (lobe_amp * (0.5 + 0.5 * math.cos(a * lobes)) if lobes and r > 0.2 else 0))
            row.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, z)))
        rings.append(row)
    for k in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return o

def box(name, sx, sy, sz, loc, rz=0.0):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=(0, 0, rz))
    o = bpy.context.active_object; o.name = name; o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return o

parts = []
# Stufe und Becken
p = prism('stufe', 3.75, 0, 0.16, 0.0); bevel(p, 0.03); paint(p, STONE2, DARK, 0.1); parts.append(p)
p = prism('stufe2', 3.5, 0, 0.1, 0.16); bevel(p, 0.025); paint(p, STONE); parts.append(p)
p = prism('wand', 3.3, 2.95, 0.62, 0.2); bevel(p, 0.025); paint(p, STONE, MOSS, 0.42); parts.append(p)
p = prism('rand', 3.45, 2.85, 0.13, 0.82); bevel(p, 0.035, 3); paint(p, STONE3); parts.append(p)
p = prism('boden', 2.96, 0, 0.05, 0.2); paint(p, (0.35, 0.55, 0.6)); parts.append(p)
# Zierfelder auf jeder Beckenseite (vertieft wirkende Rahmen) und Eckpfosten mit Kugeln
for i in range(8):
    a = math.pi / 8 + 2 * math.pi * i / 8
    mid = a + math.pi / 8
    edge = 3.3 * math.cos(math.pi / 8)
    c = Vector((math.cos(mid) * (edge + 0.012), math.sin(mid) * (edge + 0.012), 0.5))
    frame = box(f'feld{i}', 0.04, 1.6, 0.36, c, mid); bevel(frame, 0.012); paint(frame, STONE2); parts.append(frame)
    inner = box(f'feldi{i}', 0.05, 1.36, 0.22, c + Vector((math.cos(mid) * 0.006, math.sin(mid) * 0.006, 0)), mid); bevel(inner, 0.02); paint(inner, STONE3); parts.append(inner)
    # Raute in der Mitte des Feldes
    dia = box(f'raute{i}', 0.06, 0.16, 0.16, c + Vector((math.cos(mid) * 0.02, math.sin(mid) * 0.02, 0)), mid)
    dia.rotation_euler = (math.pi / 4, 0, mid); paint(dia, (0.36, 0.62, 0.72)); parts.append(dia)
    pc = Vector((math.cos(a) * 3.36, math.sin(a) * 3.36, 0))
    post = prism(f'pfosten{i}', 0.2, 0, 0.32, 0.92, 8); post.location = pc; bevel(post, 0.02); paint(post, STONE2); parts.append(post)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.15, segments=16, ring_count=10, location=pc + Vector((0, 0, 1.38))); ball = bpy.context.active_object; ball.name = f'kugel{i}'; smooth(ball); paint(ball, STONE3); parts.append(ball)
# Säule: Fuß, kanneliert, Kapitell
col = lathe('saeule', [(0.0, 0.25), (0.75, 0.25), (0.78, 0.4), (0.62, 0.48), (0.5, 0.56), (0.42, 0.62), (0.42, 1.25), (0.5, 1.32), (0.62, 1.4), (0.0, 1.4)], seg=32, lobes=16, lobe_amp=0.06)
smooth(col, 30); paint(col, STONE, MOSS, 0.55); parts.append(col)
# Untere Schale mit Wellenrand
bowl = lathe('schale1', [(0.2, 1.36), (0.75, 1.42), (1.35, 1.58), (1.6, 1.72), (1.62, 1.8), (1.5, 1.82), (1.35, 1.66), (0.7, 1.55), (0.0, 1.53)], seg=64, lobes=12, lobe_amp=0.06)
smooth(bowl, 50); paint(bowl, STONE3); parts.append(bowl)
# Obere Säule und Schale
col2 = lathe('saeule2', [(0.0, 1.5), (0.36, 1.5), (0.26, 1.62), (0.2, 1.75), (0.2, 2.3), (0.3, 2.38), (0.0, 2.38)], seg=24, lobes=8, lobe_amp=0.08)
smooth(col2, 30); paint(col2, STONE); parts.append(col2)
bowl2 = lathe('schale2', [(0.15, 2.34), (0.5, 2.4), (0.82, 2.52), (0.95, 2.62), (0.96, 2.68), (0.88, 2.7), (0.78, 2.58), (0.4, 2.5), (0.0, 2.49)], seg=48, lobes=10, lobe_amp=0.07)
smooth(bowl2, 50); paint(bowl2, STONE3); parts.append(bowl2)
# Goldene Knospe oben
bud = lathe('knospe', [(0.0, 2.5), (0.12, 2.52), (0.1, 2.62), (0.17, 2.75), (0.18, 2.86), (0.12, 2.98), (0.05, 3.06), (0.0, 3.1)], seg=24, lobes=6, lobe_amp=0.12)
smooth(bud, 60); paint(bud, GOLD); parts.append(bud)
# vier Wasserspeier (Fischköpfe) an der Säule
for i in range(4):
    a = 2 * math.pi * i / 4 + math.pi / 4
    d = Vector((math.cos(a), math.sin(a), 0))
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.16, segments=14, ring_count=8, location=d * 0.48 + Vector((0, 0, 0.95)))
    h = bpy.context.active_object; h.name = f'speier{i}'; h.scale = (1, 1, 1); h.rotation_euler = (0, 0, a)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    for v in h.data.vertices:
        if v.co.dot(d) > 0: v.co += d * v.co.dot(d) * 0.9   # nach vorn gezogen: Maul
    smooth(h); paint(h, (0.55, 0.68, 0.6)); parts.append(h)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.05, depth=0.12, location=d * 0.74 + Vector((0, 0, 0.94)), rotation=(0, math.pi / 2, a))
    sp = bpy.context.active_object; sp.name = f'maul{i}'; paint(sp, DARK); parts.append(sp)

# alles anwenden, zusammenfügen, exportieren
for o in bpy.data.objects: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.context.active_object.name = 'brunnen'
try:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_normals=True, export_texcoords=False, export_materials='NONE', export_colors=True, export_yup=True)
except TypeError:
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_normals=True, export_texcoords=False, export_materials='NONE', export_yup=True)
print('geschrieben', OUT, os.path.getsize(OUT) // 1024, 'KB', len(bpy.context.active_object.data.polygons), 'Flächen')
