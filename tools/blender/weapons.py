# Waffen im Stil klassischer Anime-MMOs: übergroß, facettiert (Mittelgrat, gefaste Kanten), gestaffelte
# Klingensegmente, leuchtende Runen und Edelsteine, verzierte Parierstangen. Eigene Entwürfe, keine Kopien.
# Aufruf: blender -b --python tools/blender/weapons.py  -> assets/models/spieler/waffen.glb
# Danach: npx gltf-transform weld waffen.glb w.glb && npx gltf-transform quantize w.glb waffen.glb --quantize-position 14 --quantize-normal 8
#
# Achsen (Blender): Klinge/Schaft entlang +Z, Griff im Nullpunkt, flache Seiten zeigen nach ±Y, Schneiden nach ±X.
# Im Spiel (Y oben): Klinge +Y, flache Seiten ±Z – wie die bisherigen Code-Waffen.
# Je Waffe: <stil> (Vertexfarben) und <stil>_g (leuchtende Teile: Runen, Steine; Farbe kommt im Spiel vom Gegenstand).
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets/models/spieler/waffen.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)

def hexc(h):
    h = h.lstrip('#'); c = tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)

PARTS = {}   # stil -> [objekte]
def reg(st, ob, glow=False):
    ob['glow'] = glow
    PARTS.setdefault(st, []).append(ob)
    return ob

def new_obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    return ob

def paint(ob, col):
    me = ob.data
    if not me.color_attributes: me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    ca = me.color_attributes[0]; c = hexc(col)
    for i in range(len(ca.data)): ca.data[i].color = c
    return ob

def flat_shade(ob, smooth_ang=None):
    for p in ob.data.polygons: p.use_smooth = smooth_ang is not None
    if smooth_ang is not None and hasattr(ob.data, 'use_auto_smooth'):
        ob.data.use_auto_smooth = True; ob.data.auto_smooth_angle = math.radians(smooth_ang)
    return ob

def blade(name, prof, ridge=0.35, edge=0.004, col='#dfe6ee', z0=0.0, x_off=0.0):
    """Klinge mit Mittelgrat. prof: [(z, links, rechts, dicke)] von unten nach oben; letzter Eintrag = Spitze."""
    bm = bmesh.new()
    rows = []
    for (z, l, r, t) in prof:
        L = bm.verts.new((x_off - l, 0, z0 + z)); R = bm.verts.new((x_off + r, 0, z0 + z))
        T = bm.verts.new((x_off + (r - l) * 0.5 * ridge, t, z0 + z)); B = bm.verts.new((x_off + (r - l) * 0.5 * ridge, -t, z0 + z))
        rows.append((L, T, R, B))
    for a, b in zip(rows, rows[1:]):
        L0, T0, R0, B0 = a; L1, T1, R1, B1 = b
        for q in ((L0, T0, T1, L1), (T0, R0, R1, T1), (R0, B0, B1, R1), (B0, L0, L1, B1)):
            try: bm.faces.new(q)
            except ValueError: pass
    try: bm.faces.new((rows[0][0], rows[0][3], rows[0][2], rows[0][1]))
    except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_obj(name, bm); flat_shade(ob); return paint(ob, col)

def plate(name, pts, thick, col, bevel=0.35, y=0.0, rot=None, loc=(0, 0, 0)):
    """Flache Form (Punkte in XZ) mit Dicke entlang Y und gefasten Kanten."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for (x, z) in pts]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    ext = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
    for v in ext: v.co.y += thick
    for v in bm.verts: v.co.y -= thick / 2
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = new_obj(name, bm)
    if bevel:
        m = ob.modifiers.new('fase', 'BEVEL'); m.width = thick * bevel; m.segments = 1; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(30)
    ob.location = loc
    if rot: ob.rotation_euler = rot
    ob.location.y += y
    flat_shade(ob); return paint(ob, col)

def mirror_pts(half):
    """Halbe Kontur (x>=0, von unten nach oben) zu voller Kontur spiegeln."""
    return half + [(-x, z) for (x, z) in reversed(half) if x > 1e-6]

def cyl(name, r0, r1, z0, z1, col, seg=10, rot_seg=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r0, radius2=r1, depth=z1 - z0)
    for v in bm.verts: v.co.z += (z0 + z1) / 2
    ob = new_obj(name, bm); flat_shade(ob, 50); return paint(ob, col)

def sphere(name, r, loc, col, sub=1, scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts: v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) + Vector(loc)
    ob = new_obj(name, bm); flat_shade(ob); return paint(ob, col)

def box(name, sx, sy, sz, loc, col, rot=(0, 0, 0), bevel=0.3):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    ob = new_obj(name, bm); ob.location = loc; ob.rotation_euler = rot
    if bevel:
        m = ob.modifiers.new('fase', 'BEVEL'); m.width = min(sx, sy, sz) * bevel; m.segments = 1
    flat_shade(ob); return paint(ob, col)

def grip(st, z0, z1, r, col, wrap, pommel, gem=None):
    reg(st, cyl(st + '_grip', r, r * 0.95, z0, z1, col, 8))
    n = max(3, int((z1 - z0) / 0.045))
    for i in range(n):
        z = z0 + (i + 0.5) * (z1 - z0) / n
        reg(st, cyl(f'{st}_wr{i}', r * 1.18, r * 1.18, z - 0.008, z + 0.008, wrap, 8))
    reg(st, sphere(st + '_pom', r * 1.9, (0, 0, z0 - r * 1.4), pommel, 1, (1, 0.8, 1.2)))
    if gem: reg(st, sphere(st + '_pomg', r * 0.9, (0, 0, z0 - r * 1.4), '#ffffff', 1, (1, 1.4, 1)), True)

def runes(st, z0, z1, w, t, n=6, kind=0):
    """Leuchtende Runen auf beiden Klingenseiten (kleine geometrische Zeichen)."""
    for side in (1, -1):
        for i in range(n):
            z = z0 + (i + 0.5) * (z1 - z0) / n
            y = side * (t + 0.003)
            s = w
            k = (i + kind) % 4
            if k == 0: shapes = [((0, z), (s * 0.15, s * 0.9))]
            elif k == 1: shapes = [((0, z + s * 0.25), (s * 0.8, s * 0.15)), ((0, z - s * 0.2), (s * 0.15, s * 0.7))]
            elif k == 2: shapes = [((-s * 0.25, z), (s * 0.15, s * 0.8)), ((s * 0.25, z), (s * 0.15, s * 0.8)), ((0, z), (s * 0.6, s * 0.15))]
            else: shapes = [((0, z), (s * 0.55, s * 0.55))]
            for j, ((x, zz), (sx, sz)) in enumerate(shapes):
                b = box(f'{st}_ru{side}{i}{j}', sx, 0.004, sz, (x, y, zz), '#ffffff', (0, math.pi / 4 if k == 3 else 0, 0), bevel=0)
                reg(st, b, True)

def guard(st, half, thick, col, z, rim=None, gem_r=0.0, gem_y=0.0):
    pts = mirror_pts(half)
    reg(st, plate(st + '_guard', [(x, z + zz) for (x, zz) in pts], thick, col))
    if rim:
        inner = [(x * 0.78, z + zz * 0.78) for (x, zz) in pts]
        reg(st, plate(st + '_guardi', inner, thick * 1.35, rim, bevel=0.25))
    if gem_r:
        for side in (1, -1):
            reg(st, sphere(f'{st}_gem{side}', gem_r, (0, side * (thick * 0.65 + gem_y), z), '#ffffff', 1, (1, 0.5, 1.15)), True)

# --------------------------------------------------------------------------------- Schwerter
def taper(L, w0, w1, t0, t1, n=6, tip=0.12, z0=0.0):
    prof = []
    for i in range(n + 1):
        u = i / n
        prof.append((z0 + u * (L - tip), w0 + (w1 - w0) * u, w0 + (w1 - w0) * u, t0 + (t1 - t0) * u))
    prof.append((z0 + L, 0.0, 0.0, t1 * 0.4))
    return prof

def sword_short():
    st = 'short'
    reg(st, blade(st + '_b', taper(0.58, 0.05, 0.045, 0.014, 0.01, 4, 0.1, 0.08), col='#e2e9f0'))
    guard(st, [(0, 0.03), (0.11, 0.025), (0.12, -0.012), (0, -0.02)], 0.035, '#9a6a3a', 0.06)
    grip(st, -0.12, 0.04, 0.02, '#6b4226', '#3a2416', '#9a6a3a')

def sword_broad():
    st = 'broad'
    prof = [(0.0, 0.07, 0.07, 0.018), (0.18, 0.082, 0.082, 0.017), (0.55, 0.078, 0.078, 0.015), (0.74, 0.06, 0.06, 0.012), (0.86, 0.0, 0.0, 0.006)]
    reg(st, blade(st + '_b', prof, col='#eef3f8', z0=0.1))
    reg(st, plate(st + '_fuller', mirror_pts([(0.018, 0.16), (0.016, 0.7), (0.0, 0.76)]), 0.038, '#9fb0c4', bevel=0.4))
    guard(st, [(0, 0.05), (0.08, 0.04), ('W', 0)], 0.05, '#4a6fa5', 0.08) if False else None
    guard(st, [(0, 0.045), (0.07, 0.05), (0.17, 0.085), (0.19, 0.055), (0.12, 0.0), (0.06, -0.03), (0, -0.04)], 0.045, '#c8d2de', 0.08, rim='#4a6fa5', gem_r=0.024)
    grip(st, -0.14, 0.05, 0.021, '#2a3a5a', '#4a6fa5', '#c8d2de', gem=True)

def sword_thorn():
    st = 'thorn'
    half = [(0.06, 0.0)]
    for i in range(8):
        z = 0.08 + i * 0.1
        half += [(0.055 - i * 0.002, z), (0.105 - i * 0.004, z + 0.05)]
    half += [(0.0, 0.96)]
    pts = mirror_pts(half)
    reg(st, plate(st + '_b', [(x, z + 0.08) for (x, z) in pts], 0.028, '#8fd65a', bevel=0.45))
    reg(st, plate(st + '_core', mirror_pts([(0.02, 0.12), (0.018, 0.86), (0.0, 0.94)]), 0.04, '#4a7a2a', bevel=0.4))
    runes(st, 0.25, 0.85, 0.03, 0.02, 5, 1)
    guard(st, [(0, 0.06), (0.05, 0.03), (0.2, 0.1), (0.12, 0.0), (0.22, -0.06), (0.07, -0.03), (0, -0.06)], 0.05, '#5a3a80', 0.07, rim='#2a1a40', gem_r=0.026)
    grip(st, -0.15, 0.03, 0.021, '#2a1a40', '#5a3a80', '#5a3a80', gem=True)

def sword_knight():
    st = 'knight'
    prof = [(0.0, 0.07, 0.07, 0.016), (0.08, 0.072, 0.072, 0.016), (0.7, 0.068, 0.068, 0.013), (0.92, 0.04, 0.04, 0.009), (1.04, 0.0, 0.0, 0.004)]
    reg(st, blade(st + '_b', prof, col='#f4f7fb', z0=0.11))
    reg(st, plate(st + '_inlay', mirror_pts([(0.012, 0.18), (0.012, 0.86), (0.0, 0.92)]), 0.036, '#e8b830', bevel=0.3))
    guard(st, [(0, 0.06), (0.06, 0.045), (0.2, 0.06), (0.25, 0.02), (0.22, -0.05), (0.17, -0.02), (0.08, -0.02), (0, -0.05)], 0.05, '#f2c14c', 0.09, rim='#c0392b', gem_r=0.03)
    grip(st, -0.17, 0.05, 0.021, '#7a1a1a', '#f2c14c', '#f2c14c', gem=True)

def sword_rune():
    st = 'rune'
    prof = [(0.0, 0.09, 0.09, 0.02), (0.1, 0.1, 0.1, 0.02), (0.78, 0.1, 0.1, 0.018), (0.9, 0.075, 0.075, 0.014), (1.08, 0.0, 0.0, 0.006)]
    reg(st, blade(st + '_b', prof, col='#5a6a88', z0=0.12))
    reg(st, plate(st + '_edgeL', [(0.07, 0.14), (0.105, 0.14), (0.105, 0.9), (0.08, 1.02), (0.06, 0.9)], 0.03, '#cfe0f4', bevel=0.4))
    reg(st, plate(st + '_edgeR', [(-0.07, 0.14), (-0.06, 0.9), (-0.08, 1.02), (-0.105, 0.9), (-0.105, 0.14)], 0.03, '#cfe0f4', bevel=0.4))
    runes(st, 0.2, 0.95, 0.05, 0.022, 7, 0)
    guard(st, [(0, 0.07), (0.07, 0.07), (0.13, 0.12), (0.2, 0.14), (0.17, 0.06), (0.24, 0.04), (0.14, -0.02), (0.06, -0.04), (0, -0.07)], 0.055, '#1c2440', 0.1, rim='#3a5a9a', gem_r=0.032)
    grip(st, -0.2, 0.06, 0.022, '#121828', '#3a5a9a', '#1c2440', gem=True)

def sword_dragon():
    st = 'dragon'
    # gebogene Klinge mit gestaffelten Flossen am Rücken
    pts = [(-0.06, 0.12), (-0.075, 0.4), (-0.06, 0.75), (0.0, 1.15), (0.04, 1.0)]
    for i in range(6):
        z = 0.95 - i * 0.14
        pts += [(0.13 - i * 0.004, z - 0.02), (0.075, z - 0.08)]
    pts += [(0.07, 0.12)]
    reg(st, plate(st + '_b', pts, 0.03, '#ff9a4a', bevel=0.45))
    reg(st, plate(st + '_edge', [(-0.07, 0.14), (-0.085, 0.4), (-0.07, 0.75), (0.0, 1.13), (-0.03, 0.75), (-0.045, 0.4), (-0.04, 0.14)], 0.036, '#fff0d8', bevel=0.4))
    runes(st, 0.25, 0.85, 0.035, 0.018, 5, 2)
    guard(st, [(0, 0.09), (0.06, 0.05), (0.14, 0.1), (0.22, 0.05), (0.15, 0.0), (0.2, -0.06), (0.08, -0.04), (0, -0.08)], 0.06, '#f2c14c', 0.1, rim='#7a1f1f', gem_r=0.034)
    grip(st, -0.19, 0.04, 0.022, '#3a0e0e', '#f2c14c', '#f2c14c', gem=True)

def sword_fang():
    st = 'fang'
    pts = [(-0.06, 0.08), (-0.1, 0.45), (-0.06, 0.8), (0.03, 1.02), (0.0, 0.78), (0.05, 0.45), (0.065, 0.2), (0.06, 0.08)]
    reg(st, plate(st + '_b', pts, 0.036, '#eef2f6', bevel=0.5))
    reg(st, plate(st + '_base', [(-0.07, 0.07), (-0.08, 0.2), (0.07, 0.2), (0.07, 0.07)], 0.05, '#9aa2b0', bevel=0.4))
    guard(st, [(0, 0.05), (0.08, 0.06), (0.18, 0.02), (0.1, -0.03), (0, -0.04)], 0.05, '#4a4a5a', 0.06, rim='#2a2a34', gem_r=0.022)
    grip(st, -0.16, 0.03, 0.021, '#2a2a34', '#8a8a9a', '#4a4a5a')

def sword_soul():
    st = 'soul'
    prof = [(0.0, 0.06, 0.06, 0.018), (0.12, 0.11, 0.11, 0.018), (0.25, 0.07, 0.07, 0.016), (0.55, 0.08, 0.08, 0.015), (0.62, 0.115, 0.115, 0.014), (0.7, 0.075, 0.075, 0.012), (0.95, 0.05, 0.05, 0.008), (1.08, 0.0, 0.0, 0.004)]
    reg(st, blade(st + '_b', prof, col='#2a1240', z0=0.1))
    runes(st, 0.25, 0.95, 0.04, 0.019, 6, 3)
    guard(st, [(0, 0.07), (0.07, 0.04), (0.22, 0.13), (0.14, 0.0), (0.25, -0.07), (0.08, -0.04), (0, -0.07)], 0.055, '#2a2430', 0.08, rim='#5a2a8a', gem_r=0.03)
    grip(st, -0.18, 0.04, 0.021, '#1a0a2a', '#5a2a8a', '#2a2430', gem=True)

# --------------------------------------------------------------------------------- Großschwerter
def gs_great():
    st = 'great'
    prof = [(0.0, 0.12, 0.12, 0.024), (0.2, 0.15, 0.15, 0.024), (1.05, 0.14, 0.14, 0.021), (1.28, 0.1, 0.1, 0.016), (1.5, 0.0, 0.0, 0.006)]
    reg(st, blade(st + '_b', prof, col='#e6ecf2', z0=0.14))
    # gestaffelte Gold-Segmente in der Mitte (wie Schuppen)
    for i in range(6):
        z = 0.32 + i * 0.17
        reg(st, plate(f'{st}_seg{i}', mirror_pts([(0.0, z + 0.11), (0.05, z + 0.02), (0.045, z - 0.02), (0.0, z + 0.04)]), 0.056, '#d8a840', bevel=0.35))
    reg(st, plate(st + '_dark', mirror_pts([(0.07, 0.2), (0.075, 1.1), (0.04, 1.3), (0.0, 1.36)]), 0.05, '#3a3440', bevel=0.4))
    guard(st, [(0, 0.08), (0.09, 0.06), (0.18, 0.12), (0.27, 0.1), (0.22, 0.02), (0.14, -0.04), (0, -0.07)], 0.06, '#d8a840', 0.12, rim='#6a4a2a', gem_r=0.036)
    grip(st, -0.36, 0.06, 0.024, '#2a1a14', '#6a4a2a', '#d8a840', gem=True)

def gs_flame():
    st = 'flame'
    half = [(0.11, 0.0)]
    for i in range(7):
        z = 0.1 + i * 0.17
        half += [(0.17 - i * 0.008, z + 0.12), (0.1 - i * 0.006, z + 0.15)]
    half += [(0.0, 1.45)]
    reg(st, plate(st + '_b', [(x, z + 0.14) for (x, z) in mirror_pts(half)], 0.032, '#ffb040', bevel=0.45))
    reg(st, plate(st + '_core', mirror_pts([(0.03, 0.2), (0.03, 1.4), (0.0, 1.5)]), 0.046, '#d8d8e0', bevel=0.35))
    runes(st, 0.3, 1.3, 0.04, 0.024, 7, 1)
    guard(st, [(0, 0.1), (0.08, 0.07), (0.16, 0.14), (0.25, 0.06), (0.18, -0.02), (0.22, -0.08), (0.08, -0.05), (0, -0.08)], 0.065, '#f2c14c', 0.12, rim='#7a1f1f', gem_r=0.038)
    grip(st, -0.36, 0.06, 0.024, '#3a0e0e', '#f2c14c', '#f2c14c', gem=True)

def gs_slayer():
    st = 'slayer'
    prof = [(0.0, 0.11, 0.11, 0.026), (0.15, 0.16, 0.13, 0.026), (0.9, 0.17, 0.12, 0.022), (1.15, 0.15, 0.1, 0.018), (1.45, 0.02, 0.0, 0.006)]
    reg(st, blade(st + '_b', prof, col='#2a1a1e', z0=0.14, ridge=0.2))
    reg(st, plate(st + '_edge', [(0.13, 0.2), (0.175, 0.2), (0.185, 1.05), (0.16, 1.3), (0.04, 1.57), (0.12, 1.25), (0.145, 1.0)], 0.03, '#e8e0e4', bevel=0.4))
    runes(st, 0.3, 1.25, 0.045, 0.026, 6, 2)
    guard(st, [(0, 0.1), (0.07, 0.05), (0.2, 0.18), (0.16, 0.04), (0.28, 0.0), (0.12, -0.05), (0, -0.09)], 0.065, '#1a1014', 0.12, rim='#c0303a', gem_r=0.04)
    grip(st, -0.36, 0.06, 0.024, '#140a0c', '#c0303a', '#1a1014', gem=True)

# --------------------------------------------------------------------------------- Äxte, Sense, Keulen
def shaft(st, z0, z1, r, col, band, bands=(0.1, 0.5, 0.9)):
    reg(st, cyl(st + '_shaft', r, r * 0.9, z0, z1, col, 8))
    for i, b in enumerate(bands):
        z = z0 + (z1 - z0) * b
        reg(st, cyl(f'{st}_band{i}', r * 1.4, r * 1.4, z - 0.025, z + 0.025, band, 8))

def axe_war():
    st = 'waraxe'
    shaft(st, -0.35, 1.0, 0.026, '#3a2a20', '#8a96a4')
    for side in (1, -1):
        pts = [(0.03, 0.72), (0.12, 0.66), (0.3, 0.55), (0.36, 0.78), (0.3, 1.0), (0.12, 0.9), (0.03, 0.86)]
        reg(st, plate(f'{st}_h{side}', [(side * x, z) for (x, z) in (pts if side > 0 else list(reversed(pts)))], 0.04, '#9aa6b4', bevel=0.4))
        reg(st, plate(f'{st}_e{side}', [(side * x, z) for (x, z) in ([(0.3, 0.55), (0.365, 0.78), (0.3, 1.0), (0.33, 0.78)] if side > 0 else [(0.33, 0.78), (0.3, 1.0), (0.365, 0.78), (0.3, 0.55)])], 0.046, '#eef3f8', bevel=0.3))
    reg(st, plate(st + '_core', mirror_pts([(0.05, 0.68), (0.06, 0.92), (0.0, 1.05)]), 0.07, '#c0392b', bevel=0.3))
    reg(st, sphere(st + '_gem', 0.03, (0, 0.04, 0.8), '#ffffff', 1, (1, 0.5, 1)), True)

def axe_root():
    st = 'axe'
    shaft(st, -0.35, 1.05, 0.028, '#2a1418', '#ffd26b')
    pts = [(0.03, 0.62), (0.18, 0.6), (0.42, 0.42), (0.5, 0.75), (0.44, 1.08), (0.2, 0.95), (0.03, 0.93)]
    reg(st, plate(st + '_h', pts, 0.046, '#8a1a1a', bevel=0.4))
    reg(st, plate(st + '_e', [(0.42, 0.42), (0.505, 0.75), (0.44, 1.08), (0.46, 0.75)], 0.05, '#ffd26b', bevel=0.3))
    reg(st, plate(st + '_back', [(-0.03, 0.66), (-0.03, 0.9), (-0.18, 0.86), (-0.12, 0.78), (-0.2, 0.7)], 0.04, '#2a1418', bevel=0.4))
    runes(st, 0.68, 0.9, 0.035, 0.025, 2, 0)
    reg(st, plate(st + '_spike', mirror_pts([(0.035, 1.0), (0.0, 1.22)]), 0.05, '#ffd26b', bevel=0.3))

def scythe():
    st = 'scythe'
    shaft(st, -0.55, 1.25, 0.024, '#1a0e14', '#ff3a4a', (0.05, 0.5, 0.95))
    pts = [(0.0, 1.18), (0.25, 1.24), (0.55, 1.18), (0.85, 0.98), (0.95, 0.8), (0.75, 0.95), (0.45, 1.06), (0.2, 1.08), (0.0, 1.1)]
    reg(st, plate(st + '_b', pts, 0.03, '#7a0e1a', bevel=0.45))
    reg(st, plate(st + '_edge', [(0.95, 0.8), (0.75, 0.95), (0.45, 1.06), (0.2, 1.08), (0.22, 1.05), (0.46, 1.02), (0.74, 0.9)], 0.034, '#ffd0d4', bevel=0.3))
    reg(st, plate(st + '_hook', [(0.0, 1.12), (-0.18, 1.2), (-0.12, 1.13), (-0.22, 1.08), (0.0, 1.06)], 0.035, '#1a0e14', bevel=0.4))
    for i in range(4):
        x = 0.2 + i * 0.17
        reg(st, box(f'{st}_ru{i}', 0.05, 0.036, 0.02, (x, 0, 1.12 - i * 0.04), '#ffffff', (0, 0.4, 0), bevel=0), True)
    reg(st, sphere(st + '_gem', 0.035, (0, 0, 1.15), '#ffffff', 1, (1, 0.6, 1)), True)

def club():
    st = 'club'
    reg(st, cyl(st + '_body', 0.03, 0.085, -0.1, 0.55, '#a8733f', 9))
    reg(st, sphere(st + '_top', 0.09, (0, 0, 0.55), '#a8733f', 1, (1, 1, 0.8)))
    for i, (z, a) in enumerate([(0.25, 0.3), (0.38, 2.4), (0.47, 4.4), (0.32, 5.5)]):
        reg(st, sphere(f'{st}_knot{i}', 0.03, (math.cos(a) * 0.065, math.sin(a) * 0.065, z), '#7a4a26', 1))
    reg(st, cyl(st + '_wrap', 0.036, 0.036, -0.12, 0.04, '#6e4422', 8))

def golem():
    st = 'golem'
    reg(st, cyl(st + '_body', 0.034, 0.05, -0.15, 0.4, '#6d6a62', 8))
    reg(st, sphere(st + '_head', 0.17, (0, 0, 0.55), '#8d8a80', 1, (1, 0.9, 1)))
    for i in range(6):
        a = i * 1.05
        reg(st, sphere(f'{st}_rock{i}', 0.07, (math.cos(a) * 0.15, math.sin(a) * 0.15, 0.55 + (i % 2) * 0.06), '#7a776e', 1, (1, 1, 0.8)))
    for i in range(5):
        a = i * 1.26 + 0.3
        reg(st, box(f'{st}_crack{i}', 0.012, 0.012, 0.14, (math.cos(a) * 0.17, math.sin(a) * 0.17, 0.55), '#ffffff', (0.3, 0, a), bevel=0), True)

# --------------------------------------------------------------------------------- Stäbe (Griff in der Mitte)
def staff_shaft(st, col, band, length=1.5):
    shaft(st, -0.62, length - 0.62, 0.024, col, band, (0.04, 0.45, 0.93))

def staff_apprentice():   # Zaubererhut-Stab (Spitzhut als Kopf, Krempe, Band)
    st = 'apprentice'
    staff_shaft(st, '#5a2a1a', '#d8a840', 1.25)
    reg(st, cyl(st + '_brim', 0.26, 0.24, 0.62, 0.66, '#b82a2a', 16))
    reg(st, cyl(st + '_cone', 0.17, 0.02, 0.66, 1.05, '#c8302e', 12))
    reg(st, cyl(st + '_band', 0.175, 0.165, 0.68, 0.73, '#2a1a14', 12))
    reg(st, box(st + '_buckle', 0.07, 0.04, 0.05, (0, 0.17, 0.705), '#f2c14c'))
    reg(st, sphere(st + '_tipb', 0.05, (0.06, 0.0, 1.06), '#c8302e', 1))
    reg(st, sphere(st + '_orb', 0.06, (0, 0, 0.58), '#ffffff', 1), True)

def staff_moon():
    st = 'moon'
    staff_shaft(st, '#e8e8f5', '#9ad1ff')
    pts = []
    for i in range(13):
        a = -0.4 + i * (math.pi + 0.8) / 12; pts.append((math.cos(a) * 0.24, 1.08 + math.sin(a) * 0.24))
    for i in range(12, -1, -1):
        a = -0.4 + i * (math.pi + 0.8) / 12; r = 0.24 - 0.09 * math.sin(i / 12 * math.pi); pts.append((math.cos(a) * r, 1.08 + math.sin(a) * r * 0.9))
    reg(st, plate(st + '_moon', pts, 0.04, '#f2f4fc', bevel=0.4))
    reg(st, plate(st + '_rim', [(x * 1.06, 1.08 + (z - 1.08) * 1.06) for (x, z) in pts[:13]] + [(x, z) for (x, z) in reversed(pts[:13])], 0.03, '#9ad1ff', bevel=0.3))
    reg(st, sphere(st + '_orb', 0.075, (0, 0, 1.06), '#ffffff', 2), True)
    reg(st, plate(st + '_collar', mirror_pts([(0.04, 0.86), (0.08, 0.92), (0.05, 0.98), (0.0, 0.96)]), 0.06, '#9ad1ff', bevel=0.3))

def staff_star():
    st = 'star'
    staff_shaft(st, '#2a1a4a', '#f2c14c')
    pts = [(math.cos(i / 10 * math.tau + math.pi / 2) * (0.07 if i % 2 else 0.18), 1.12 + math.sin(i / 10 * math.tau + math.pi / 2) * (0.07 if i % 2 else 0.18)) for i in range(10)]
    reg(st, plate(st + '_star', pts, 0.05, '#ffe066', bevel=0.45))
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.mesh.primitive_torus_add(major_radius=0.22, minor_radius=0.02, major_segments=32, minor_segments=6, location=(0, 0, 1.12), rotation=(math.pi / 2, 0, 0))
    ring = bpy.context.active_object; ring.name = st + '_ring'; ring.select_set(False); flat_shade(ring, 50); reg(st, paint(ring, '#f2c14c'))
    reg(st, sphere(st + '_core', 0.05, (0, 0, 1.12), '#ffffff', 2, (1, 1.3, 1)), True)
    for side in (1, -1):
        reg(st, plate(f'{st}_wing{side}', [(side * x, z) for (x, z) in [(0.04, 0.9), (0.2, 0.98), (0.16, 0.92), (0.26, 0.9), (0.14, 0.86), (0.05, 0.86)]], 0.03, '#f2c14c', bevel=0.3))

def staff_wisp():
    st = 'wisp'
    staff_shaft(st, '#2a5a5a', '#e9fffb')
    for i in range(3):
        a = i * 2.09
        pts = [(math.cos(a + t * 2.4) * (0.05 + t * 0.12), 0.9 + t * 0.3) for t in [k / 6 for k in range(7)]]
        for j in range(len(pts) - 1):
            p0, p1 = pts[j], pts[j + 1]
            reg(st, cyl(f'{st}_v{i}{j}', 0.018, 0.016, 0, 0.06, '#3f8a86', 6))
            o = PARTS[st][-1]; d = Vector((p1[0] - p0[0], math.sin(a + j) * 0.03, p1[1] - p0[1]))
            o.location = (p0[0], math.sin(a + j) * 0.03, p0[1]); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.scale = (1, 1, d.length / 0.06)
    reg(st, sphere(st + '_orb', 0.08, (0, 0, 1.08), '#ffffff', 2), True)
    for i in range(3):
        a = i * 2.09 + 0.5
        reg(st, sphere(f'{st}_w{i}', 0.03, (math.cos(a) * 0.2, math.sin(a) * 0.1, 1.0 + i * 0.07), '#ffffff', 1), True)

# --------------------------------------------------------------------------------- Bögen (Griff im Nullpunkt, Arme entlang ±Z, Sehne bei +X)
def bow(st, col, trim, n_runes, spiky=False, angular=True):
    H = 0.62
    for side in (1, -1):
        if angular:
            pts = [(0.0, 0.07), (-0.05, 0.2), (-0.03, 0.42), (0.1, H), (0.13, H - 0.02), (0.02, 0.42), (0.0, 0.22), (0.03, 0.08)]
        else:
            pts = [(0.0, 0.07), (-0.04, 0.3), (0.06, 0.52), (0.12, H), (0.09, 0.5), (0.0, 0.3), (0.03, 0.08)]
        if spiky:
            extra = [(-0.12, 0.25), (-0.04, 0.3), (-0.11, 0.38), (-0.02, 0.42)]
            pts = pts[:2] + extra + pts[2:]
        pts = [(x, side * z) for (x, z) in pts]
        if side < 0: pts = list(reversed(pts))
        reg(st, plate(f'{st}_limb{side}', pts, 0.045, col, bevel=0.4))
        reg(st, plate(f'{st}_tip{side}', [(x, side * z) for (x, z) in ([(0.1, H), (0.17, H + 0.04), (0.13, H - 0.02)] if side > 0 else [(0.13, H - 0.02), (0.17, H + 0.04), (0.1, H)])], 0.05, trim, bevel=0.3))
        for i in range(n_runes):
            z = side * (0.24 + i * 0.07)
            reg(st, box(f'{st}_ru{side}{i}', 0.025, 0.05, 0.03, (-0.02 + i * 0.012, 0, z), '#ffffff', (0, 0.5 * side, 0), bevel=0), True)
    # Griffstück mit Ring und Stein
    reg(st, cyl(st + '_grip', 0.03, 0.03, -0.08, 0.08, '#3a2a20', 8))
    ring = [(math.cos(i / 16 * math.tau) * 0.075, math.sin(i / 16 * math.tau) * 0.09) for i in range(16)]
    reg(st, plate(st + '_ring', ring, 0.03, trim, bevel=0.3, loc=(-0.07, 0, 0)))
    reg(st, sphere(st + '_gem', 0.045, (-0.07, 0, 0), '#ffffff', 2, (1, 0.6, 1)), True)
    reg(st, cyl(st + '_string', 0.004, 0.004, -H - 0.02, H + 0.02, '#f6f0e0', 4))
    PARTS[st][-1].location.x = 0.13

def bow_cloud():   # kristallin, spitze Dornen
    st = 'cloud'
    bow(st, '#e8f4ff', '#bfe8ff', 0, spiky=True)

# --------------------------------------------------------------------------------- Zepter
def scepter(st, col, head, wing_col, sun=False, rays=0):
    reg(st, cyl(st + '_shaft', 0.022, 0.02, -0.18, 0.46, col, 8))
    for i, z in enumerate((-0.17, 0.12, 0.44)):
        reg(st, cyl(f'{st}_b{i}', 0.03, 0.03, z - 0.02, z + 0.02, '#f2c14c', 8))
    if sun or rays:
        n = rays or 12
        pts = [(math.cos(i / (2 * n) * math.tau) * (0.2 if i % 2 == 0 else 0.11), 0.62 + math.sin(i / (2 * n) * math.tau) * (0.2 if i % 2 == 0 else 0.11)) for i in range(2 * n)]
        reg(st, plate(st + '_sun', pts, 0.035, head, bevel=0.4))
    for side in (1, -1):
        w = [(0.03, 0.55), (0.12, 0.6), (0.24, 0.72), (0.18, 0.62), (0.22, 0.6), (0.14, 0.56), (0.17, 0.52), (0.07, 0.5)]
        reg(st, plate(f'{st}_w{side}', [(side * x, z) for (x, z) in (w if side > 0 else list(reversed(w)))], 0.03, wing_col, bevel=0.35))
    reg(st, plate(st + '_ring', [(math.cos(i / 20 * math.tau) * 0.1, 0.62 + math.sin(i / 20 * math.tau) * 0.1) for i in range(20)], 0.025, '#f2c14c', bevel=0.3, y=0.02))
    reg(st, sphere(st + '_orb', 0.07, (0, 0, 0.62), '#ffffff', 2), True)
    reg(st, plate(st + '_crown', mirror_pts([(0.04, 0.72), (0.07, 0.8), (0.03, 0.77), (0.0, 0.86)]), 0.04, '#f2c14c', bevel=0.3))

# --------------------------------------------------------------------------------- bauen
sword_short(); sword_broad(); sword_thorn(); sword_knight(); sword_rune(); sword_dragon(); sword_fang(); sword_soul()
gs_great(); gs_flame(); gs_slayer()
axe_war(); axe_root(); scythe(); club(); golem()
staff_apprentice(); staff_moon(); staff_star(); staff_wisp()
bow('hunt', '#9b6b3d', '#e8d7b0', 0, angular=False); bow('elf', '#f2f6ea', '#5fbf5a', 3); bow('storm', '#2d3f6b', '#c8d4e6', 3); bow_cloud()
scepter('prayer', '#f5e6b0', '#ffffff', '#ffffff'); scepter('light', '#fff6d6', '#ffe8a0', '#ffffff', sun=True, rays=8); scepter('sun', '#ffd45a', '#ffd45a', '#fff0c0', sun=True, rays=12); scepter('dawn', '#ffb36b', '#ff8a6a', '#ffe0c8', rays=10)

# je Stil zu zwei Netzen zusammenfügen: Körper und Leuchtteile
for o in list(bpy.data.objects): o.select_set(False)
for st, obs in PARTS.items():
    groups = {g: [o for o in obs if bool(o.get('glow')) == g] for g in (False, True)}
    for glow in (False, True):
        sel = groups[glow]
        if not sel: continue
        for o in sel:
            bpy.context.view_layer.objects.active = o; o.select_set(True)
            bpy.ops.object.convert(target='MESH'); o.select_set(False)
        for o in sel: o.select_set(True)
        bpy.context.view_layer.objects.active = sel[0]
        if len(sel) > 1: bpy.ops.object.join()
        j = bpy.context.view_layer.objects.active
        j.name = st + ('_g' if glow else '')
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        j.select_set(False)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_normals=True, export_texcoords=False, export_materials='NONE', export_colors=True, export_yup=True)
print('geschrieben', OUT, os.path.getsize(OUT) // 1024, 'KB', ', '.join(sorted(PARTS)))
