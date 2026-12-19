# Frisuren für die Spielfigur (Flyff-artig: geschlossene, stumpf geschnittene Haarmassen mit dicker Kante).
# Aufruf: blender -b --python tools/blender/hair.py
# Liest assets/models/spieler/basis.glb (Kopfform), schreibt assets/models/spieler/hair.glb.
# Danach verkleinern: npx gltf-transform weld hair.glb w.glb && npx gltf-transform quantize w.glb hair.glb
#   --quantize-position 14 --quantize-normal 8 --quantize-texcoord 10
#
# Jede Frisur besteht aus Spalten rund um den Kopf: eine Spalte folgt der Kopfform (per Strahl gegen das
# Kopfnetz gemessen) und hängt unterhalb des Kopfes senkrecht weiter, bis zur Schnittkante h(phi).
# Die Kante ist gerade (stumpf), mit kleinen Kerben zwischen den Strähnen-Bündeln.
# Pro Frisur: <n>_full (ganze Haarmasse ohne Naht), <n>_low (nur Pony, Seiten, Rücken: unter Hüten), <n>_acc (Zöpfe usw.).
import bpy, bmesh, math, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'assets/models/spieler/basis.glb')
OUT = os.path.join(ROOT, 'assets/models/spieler/hair.glb')

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
model = bpy.data.objects['model']
vg = model.vertex_groups['mixamorig:Head'].index
W = {}
for v in model.data.vertices:
    for g in v.groups:
        if g.group == vg: W[v.index] = g.weight
mw = model.matrix_world
VERTS = [mw @ v.co for v in model.data.vertices]
FACES = [list(p.vertices) for p in model.data.polygons if all(W.get(i, 0) > 0.5 for i in p.vertices)]
BVH = BVHTree.FromPolygons(VERTS, FACES)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)

C = Vector((0.0, 0.012, 1.70))           # Kopfmitte (Blender: -Y vorne, Z oben)
def d(th, ph): return Vector((math.sin(th) * math.sin(ph), -math.sin(th) * math.cos(ph), math.cos(th)))
def rhead(th, ph):
    hit = BVH.ray_cast(C, d(th, ph))
    return (hit[0] - C).length if hit[0] else 0.2

def smooth(a, b, t):   # weicher Übergang a->b für t in 0..1
    t = max(0.0, min(1.0, t)); t = t * t * (3 - 2 * t); return a + (b - a) * t
def band(phi, pts):    # Stützstellen [(|phi|, wert)], dazwischen weich
    x = abs(((phi + math.pi) % (2 * math.pi)) - math.pi)
    for i in range(len(pts) - 1):
        (a, va), (b, vb) = pts[i], pts[i + 1]
        if a <= x <= b: return smooth(va, vb, (x - a) / (b - a))
    return pts[-1][1]
def notch(phi, n, depth, width=0.14, off=0.0):
    f = ((phi / (2 * math.pi)) * n + off) % 1.0
    b = min(f, 1 - f)
    return depth * max(0.0, 1 - b / width) ** 1.5

COLS, ROWS_TOP, ROWS_LOW = 80, 7, 22
TH_SPLIT, TH_HANG = 0.85, 1.9

def column(phi, cut, off, flare, th0, th1, rows, hang=True):
    """Punkte einer Spalte von th0 bis zur Schnitthöhe cut (Blender-Z)."""
    pts = []
    th = th0
    step = 0.02
    while th <= th1:
        r = rhead(th, phi) + off(th, phi)
        p = C + d(th, phi) * r
        if p.z <= cut: break
        pts.append(p); th += step
    if th > th1 and hang and pts:
        p = pts[-1]
        out = Vector((p.x - C.x, p.y - C.y, 0.0))
        z = p.z
        while z > cut:
            z -= 0.02
            drop = p.z - z
            q = Vector((C.x, C.y, 0)) + out * (1 + flare * min(drop, 0.25) - 0.25 * max(0.0, drop - 0.25) * flare)
            pts.append(Vector((q.x, q.y, max(z, cut))))
    if len(pts) < 2:
        r = rhead(th0, phi) + off(th0, phi); p = C + d(th0, phi) * r
        pts = [p, p + Vector((0, 0, -0.005))]
    # gleichmäßig nach Bogenlänge verteilen
    L = [0.0]
    for i in range(1, len(pts)): L.append(L[-1] + (pts[i] - pts[i - 1]).length)
    res = []
    for k in range(rows + 1):
        s = L[-1] * k / rows
        j = max(1, min(len(pts) - 1, next((i for i in range(1, len(pts)) if L[i] >= s), len(pts) - 1)))
        t = (s - L[j - 1]) / max(1e-6, L[j] - L[j - 1])
        res.append(pts[j - 1].lerp(pts[j], t))
    return res

def grid(name, cols_pts, thick=0.016, subdiv=0, v0=0.0, v1=1.0):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rows = len(cols_pts[0])
    V = [[bm.verts.new(p) for p in col] for col in cols_pts]
    uv = bm.loops.layers.uv.new('UVMap')
    n = len(cols_pts)
    for i in range(n):
        a, b = V[i], V[(i + 1) % n]
        for k in range(rows - 1):
            f = bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
            for lp, (ci, rk) in zip(f.loops, ((i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k))):
                lp[uv].uv = (ci / n, 1 - (v0 + (v1 - v0) * rk / (rows - 1)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    # Normalen nach außen (vom Kopf weg)
    me.calc_normals_split() if hasattr(me, 'calc_normals_split') else None
    out = sum((ob.data.polygons[i].normal.dot(ob.data.polygons[i].center - C) for i in range(len(ob.data.polygons))))
    if out < 0:
        for p in me.polygons: p.flip()
    s = ob.modifiers.new('dick', 'SOLIDIFY'); s.thickness = thick; s.offset = -1; s.use_rim = True
    if subdiv: sd = ob.modifiers.new('glatt', 'SUBSURF'); sd.levels = subdiv; sd.render_levels = subdiv
    for p in me.polygons: p.use_smooth = True
    return ob

def tube(name, pts, radii, flat=1.0, res=10):
    """Zopf/Strähne als Rohr entlang Punkten, Radius je Punkt, flach gedrückt (flat < 1)."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p, r in zip(sp.bezier_points, pts, radii):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'; bp.radius = r
    cu.bevel_depth = 1.0; cu.bevel_resolution = 4; cu.resolution_u = res; cu.use_fill_caps = True
    ob = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(ob)
    ob.scale = (1, 1, 1)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.convert(target='MESH'); ob.select_set(False)
    if flat != 1.0:
        for v in ob.data.vertices: pass
    for p in ob.data.polygons: p.use_smooth = True
    return ob

def style(n, cut, off, flare=0.35, acc=None):
    # ganze Masse in einem Stück (keine Naht), dazu die untere Hälfte allein für Hüte
    full = [column(2 * math.pi * i / COLS, cut(2 * math.pi * i / COLS), off, flare, 0.0, TH_HANG, ROWS_LOW + ROWS_TOP) for i in range(COLS)]
    low = [column(2 * math.pi * i / COLS, cut(2 * math.pi * i / COLS), off, flare, TH_SPLIT, TH_HANG, ROWS_LOW) for i in range(COLS)]
    parts = [grid(f'{n}_full', full), grid(f'{n}_low', low, v0=0.22, v1=1.0)]
    if acc: parts += acc(n)
    return parts

# Volumen: oben und hinten etwas mehr, über der Stirn abstehend (Pony liegt nicht auf der Haut)
def OFF(top=0.03, back=0.035, front=0.03):
    return lambda th, ph: band(ph, [(0, front), (1.2, 0.024), (math.pi, back)]) + max(0, 0.25 - th) * 0.04 * 0 + (top - 0.025) * max(0, math.cos(th))

PONY = 1.742
styles = {}
# 0 Rebell: kurz, Pony in fünf groben Bündeln, Seiten über den Ohren, oben viel Volumen
styles[0] = dict(cut=lambda ph: band(ph, [(0, PONY + 0.01), (0.7, PONY - 0.02), (1.2, 1.62), (2.2, 1.57), (math.pi, 1.54)]) + notch(ph, 13, 0.035, 0.2), off=OFF(0.045, 0.04, 0.035))
# 1 Bob: gerader Pony, kinnlang
styles[1] = dict(cut=lambda ph: band(ph, [(0, PONY), (0.62, PONY - 0.01), (1.05, 1.57), (math.pi, 1.55)]) + notch(ph, 22, 0.012, 0.1), off=OFF(0.032, 0.04, 0.032))
# 2 Lang: gerader Pony, Seitensträhnen bis zur Brust, hinten über den Rücken
styles[2] = dict(cut=lambda ph: band(ph, [(0, PONY), (0.58, PONY - 0.01), (0.95, 1.34), (1.6, 1.24), (math.pi, 1.12)]) + notch(ph, 26, 0.02, 0.12), off=OFF(0.03, 0.035, 0.03), flare=0.45)
# 3 Zöpfe: kurzer Bob + zwei Zöpfe hinter den Ohren
styles[3] = dict(cut=lambda ph: band(ph, [(0, PONY), (0.62, PONY - 0.01), (1.05, 1.6), (math.pi, 1.58)]) + notch(ph, 22, 0.012, 0.1), off=OFF(0.03, 0.03, 0.032))
# 4 Zopf: kurz anliegend + hoher Pferdeschwanz
styles[4] = dict(cut=lambda ph: band(ph, [(0, PONY), (0.62, PONY - 0.01), (1.05, 1.62), (2.4, 1.6), (math.pi, 1.6)]) + notch(ph, 22, 0.012, 0.1), off=OFF(0.028, 0.025, 0.03))
# 5 Wild: halblang, gestuft, deutlich gezackte Bündel
styles[5] = dict(cut=lambda ph: band(ph, [(0, PONY - 0.005), (0.6, PONY - 0.03), (1.0, 1.46), (math.pi, 1.36)]) + notch(ph, 15, 0.06, 0.28), off=OFF(0.045, 0.05, 0.035), flare=0.5)

def tails(n):
    out = []
    for s in (1, -1):
        root = Vector((s * 0.2, 0.06, 1.74))
        pts = [root, root + Vector((s * 0.07, 0.04, -0.08)), root + Vector((s * 0.1, 0.05, -0.28)), root + Vector((s * 0.08, 0.04, -0.5)), root + Vector((s * 0.06, 0.03, -0.62))]
        out.append(tube(f'{n}_acc{"L" if s > 0 else "R"}', pts, [0.055, 0.075, 0.07, 0.05, 0.02]))
        out.append(tube(f'{n}_band{"L" if s > 0 else "R"}', [root + Vector((s * 0.01, 0, 0.012)), root + Vector((s * 0.03, 0.01, -0.012))], [0.05, 0.05], res=4))
    return out
def pony(n):
    root = Vector((0, 0.2, 1.84))
    pts = [root, root + Vector((0, 0.1, 0.02)), root + Vector((0, 0.16, -0.12)), root + Vector((0, 0.14, -0.34)), root + Vector((0, 0.1, -0.56)), root + Vector((0, 0.08, -0.66))]
    return [tube(f'{n}_acc', pts, [0.06, 0.09, 0.095, 0.075, 0.045, 0.015]), tube(f'{n}_band', [root + Vector((0, 0.03, 0.01)), root + Vector((0, 0.07, 0.0))], [0.055, 0.055], res=4)]
def spikes(n):
    out = []
    for i, (ph, th, ln) in enumerate([(0.3, 0.35, 0.16), (-0.35, 0.4, 0.15), (1.1, 0.7, 0.14), (-1.1, 0.7, 0.14), (2.3, 0.75, 0.16), (-2.3, 0.75, 0.16), (math.pi, 0.6, 0.18), (2.8, 0.25, 0.15), (-2.8, 0.25, 0.15)]):
        r = rhead(th, ph) + 0.03
        a = C + d(th, ph) * r
        dirv = (d(th, ph) * 0.6 + Vector((0, 0.35 * abs(math.cos(ph)) + 0.25, 0.25))).normalized()
        out.append(tube(f'{n}_sp{i}', [a - dirv * 0.02, a + dirv * ln * 0.55, a + dirv * ln], [0.05, 0.035, 0.004], res=6))
    return out

ACC = {0: spikes, 3: tails, 4: pony}
for n, st in styles.items():
    style(n, st['cut'], st['off'], st.get('flare', 0.35), ACC.get(n))

# Modifikatoren anwenden und exportieren
for ob in bpy.data.objects:
    ob.select_set(True)
bpy.context.view_layer.objects.active = bpy.data.objects[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_apply=True, export_normals=True, export_texcoords=True, export_materials='NONE', export_yup=True)
print('geschrieben', OUT, os.path.getsize(OUT) // 1024, 'KB', len(bpy.data.objects), 'Teile')
