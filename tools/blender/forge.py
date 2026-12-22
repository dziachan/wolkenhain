"""Gemeinsame Werkzeuge für die Werkstatt. Maße in Metern, Z oben, -Y vorn.
Je Teil ein Netz mit gebackenen Farben pro Fläche und Eckpunkt, ohne Texturen.
"""
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

DEST = Path(__file__).resolve().parents[2] / 'assets/models/spieler'


def rgb(h):
    if not isinstance(h, str):
        return h
    return tuple(((int(h[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4))


def shade(c, k):
    return tuple(min(1, x*k) for x in rgb(c))


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def save(name):
    path = str(DEST / (name + '.glb'))
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_normals=True,
                              export_texcoords=False, export_materials='NONE',
                              **({'export_vertex_color': 'ACTIVE'} if bpy.app.version >= (4, 2, 0) else {'export_colors': True}), export_yup=True)


class Mesh:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.colors = []

    def loop(self, pts):
        start = len(self.vertices)
        self.vertices.extend(pts)
        return list(range(start, len(self.vertices)))

    def face(self, ids, c):
        self.faces.append(ids)
        self.colors.extend(c if isinstance(c, list) else [rgb(c)] * len(ids))

    def bridge(self, a, b, color):
        for i in range(len(a)):
            j = (i+1) % len(a)
            col = color(i) if callable(color) else color
            self.face([a[i], a[j], b[j], b[i]], col)

    def lathe(self, profile, n=10, start=0, flat=False):
        # Zeilen: Mittelpunkt X/Y, Höhe, beide Radien, Farbe bis zur nächsten Zeile.
        angles = [start + math.tau*i/n for i in range(n)]
        prev = None
        for x,y,z,rx,ry,c in profile:
            ring = self.loop([(x + rx*math.cos(a), y + ry*math.sin(a), z) for a in angles])
            if prev is None:
                self.face(ring[::-1], c)
            else:
                self.bridge(prev, ring, lambda i: shade(last, 1 if flat else .84+.16*math.cos(angles[i]*2+.7)))
            prev, last = ring, c
        self.face(prev, last)

    def rod(self, a, b, r, s, c, n=8):
        a,b = Vector(a),Vector(b)
        w = (b-a).normalized()
        u = w.orthogonal().normalized()
        v = w.cross(u)
        circle = [u*math.cos(i*math.tau/n) + v*math.sin(i*math.tau/n) for i in range(n)]
        lo = self.loop([a + q*r for q in circle])
        hi = self.loop([b + q*s for q in circle])
        self.face(lo[::-1], c)
        self.bridge(lo, hi, c)
        self.face(hi, c)

    def plate(self, pts, depth, c, y=0, bevel=.0, edge=None):
        # Flache Intarsie mit einer Fase auf jeder Seite.
        cx,cz = (sum(t)/len(pts) for t in zip(*pts))
        def loop(offset,k):
            return self.loop([(x+(cx-x)*k, offset+y, z+(cz-z)*k) for x,z in pts])
        a,b = loop(-depth/2,0),loop(depth/2,0)
        self.bridge(a,b,shade(c,.55))
        for sign,ring in [(-1,a),(1,b)]:
            if bevel:
                rim = loop(sign*(depth/2+min(.009,depth*.3)),bevel)
                self.bridge(ring,rim,edge or shade(c,1.5))
                ring = rim
            self.face(ring,c)

    def jewel(self, pos, r, col, n=8, stretch=1):
        x,y,z = pos
        def ring(t,s):
            return self.loop([(x+math.sin(i*math.tau/n)*r*s, y+t*r, z+math.cos(i*math.tau/n)*r*s*stretch) for i in range(n)])
        mid = ring(0,1)
        for side in (-1,1):
            inner = ring(.68*side,.51)
            self.bridge(mid,inner,lambda i: shade(col, (.92,.72,.44,.28,.36,.78,1.1,1.55)[i%8]))
            self.face(inner,col)
            self.face(self.loop([(x-r*.36,y+side*r*.7,z+r*.16),(x-r*.16,y+side*r*.7,z+r*.39),
                                 (x+.08*r,y+side*r*.7,z+r*.23),(x-r*.16,y+side*r*.7,z+r*.10)]),'fffbdc')

    def emit(self, name, transform=None):
        if not self.faces:
            return
        me = bpy.data.meshes.new(name)
        me.from_pydata([transform(*p) for p in self.vertices] if transform else self.vertices, [], self.faces)
        colors = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        colors.data.foreach_set('color', [v for c in self.colors for v in (*rgb(c),1.)])
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(me)
        bm.free()
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(ob)
        return ob
