"""Sechs Frisuren für den gemeinsamen Kopf. Aufruf: blender -b -P tools/blender/hair.py
Eine geschlossene Kappe mit gestuften, seitlich versetzten Strähnen.
Die zweite Variante ist unter dem Hut enger und hat keinen Wirbel.
"""
from pathlib import Path
import math
import sys
sys.path.insert(0, str(Path(__file__).parent))
from forge import Mesh, clear, save
from mathutils import Vector

clear()


def grey(k):
    return (k,k,k)


def strand(m, points, across=(1,0,0), ratio=.52, light=1):
    """Geschwungenes Bündel mit Lichtkante und keilförmiger Spitze."""
    rings=[]
    for i,(x,y,z,w) in enumerate(points):
        tangent=Vector(points[min(i+1,len(points)-1)][:3])-Vector(points[max(0,i-1)][:3])
        v=tangent.cross(Vector(across)).normalized()
        u=v.cross(tangent).normalized()
        rings.append(m.loop([Vector((x,y,z))+w*(u*a+v*b*ratio) for a,b in
                             [(-1,0),(-.38,1),(.34,.91),(1,0),(.46,-.79),(-.55,-.84)]]))
    m.face(rings[0],grey(.56))
    for k,(a,b) in enumerate(zip(rings,rings[1:])):
        def tint(i):
            c=[.78,.97,.85,.66,.82,.65][i]*light
            col=grey(c*(1 if k else .71))
            tip=grey(c*(.49 if k==len(rings)-2 else 1.08 if k==1 else 1))
            return [col,col,tip,tip]
        m.bridge(a,b,tint)
    m.face(rings[-1],grey(.44))


def cap(m,n,hat):
    count=32
    # Schläfen hinter den Ohren, Volumen am Hinterkopf. Keine Lücke am Scheitel.
    rows=[(1.972,.028,.034,.036),(1.946,.127,.143,.037),(1.89,.192,.204,.031),
          (1.807,.227,.232,.023),(1.738,.235,.243,.023),(1.68,.237,.241,.021),
          (1.612,.229,.229,.019),(1.514,.195,.184,.023)]
    rings=[]
    for k,(z,rx,ry,cy) in enumerate(rows):
        pts=[]
        for i in range(count):
            phi=math.tau*i/count
            u,v=math.sin(phi),math.cos(phi)
            cutoff=1.522+.258*max(0,min(1,(v-.34)/.42))
            if n==1:
                cutoff-=.037
            elif n==2:
                cutoff-=.048
            t=max(z,cutoff+(len(rows)-k-1)*.003)
            r=1+.014*math.sin(9*phi+k*.37)
            if hat:
                t=min(t,1.818-.005*k)
                r*=.886 if k<4 else .939
            pts.append((u*rx*r,cy-v*ry*r,t))
        rings.append(m.loop(pts))
    m.face(rings[0],grey(.92))
    for k,(a,b) in enumerate(zip(rings,rings[1:])):
        def tint(i):
            base=.93+.065*math.sin(i*3+.4)
            col=grey(base*[.96,1,.95,.88,.79,.69,.52][k])
            tip=grey(base*[.98,.96,1,.85,.77,.56,.4][k])
            return [col,col,tip,tip]
        m.bridge(a,b,tint)
    rim=m.loop([(x*.8,y*.79,z+.023) for x,y,z in pts])
    m.bridge(rings[-1],rim,grey(.33))
    m.face(rim,grey(.34))


def fringe(m,n,hat):
    tips=[
        [(-.178,1.664),(-.127,1.737),(-.084,1.712),(-.017,1.672),(.058,1.703),(.152,1.728),(.18,1.639)],
        [(-.165,1.69),(-.115,1.715),(-.061,1.727),(.005,1.718),(.062,1.726),(.122,1.715),(.173,1.671)],
        [(-.177,1.578),(-.147,1.671),(-.109,1.725),(-.053,1.768),(.032,1.705),(.107,1.729),(.165,1.611)],
        [(-.173,1.65),(-.141,1.721),(-.091,1.752),(-.026,1.697),(.063,1.722),(.121,1.746),(.179,1.632)],
        [(-.166,1.659),(-.129,1.707),(-.079,1.731),(.006,1.764),(.079,1.757),(.135,1.71),(.175,1.63)],
        [(-.195,1.662),(-.146,1.705),(-.091,1.755),(-.01,1.682),(.046,1.72),(.108,1.743),(.172,1.635)],
    ][n]
    for i,(x,z) in enumerate(tips):
        bias=[.083,.002,-.038,.017,-.052,-.098][n]
        a=(i-3)*.054
        w=.058 if n in (0,5) and not hat else .05 if i in (0,6) else .047
        root=a*.36+bias*.61
        y=-.225+2.50*x*x
        if hat:
            pts=[(a,-.151+1.6*a*a,1.80,w*.87),(a,-.205+2.14*a*a,1.758,w*.82),
                 (x,y+.018,min(z,1.732),.003)]
        else:
            pts=[(root,-.065,1.932,w*.68),(a*.76+bias*.69,-.171+1.86*a*a,1.874,w*1.16),
                 (a*.91+bias*.46,-.214+2.14*a*a,1.819+.013*math.sin(1.5*i),w*1.04),
                 (a+bias*.24,-.222+2.28*a*a,1.778+.012*math.sin(1.5*i),w*.81),(x,y,z,.004 if n!=1 else .018)]
        strand(m,pts,ratio=.34,light=.89 if i%2 else 1)
    for s in (-1,1):
        end=[1.571,1.472,1.371,1.545,1.558,1.517][n]
        strand(m,[(s*.17,-.066,1.776 if hat else 1.852,.051),
                  (s*.198,-.094,1.684,.057),(s*.20,-.111,end+.045,.032),
                  (s*.181,-.122,end,.002)],(0,1,0),.55)
        if hat:
            continue
        if n in (0,5):
            # Die Spitzen wachsen in Wellen nach hinten statt als einzelne Stacheln nach oben.
            for k in range(3):
                z=1.811-k*.078
                strand(m,[(s*.166,-.016,z+.051,.062),(s*.211,.088,z,.071),
                          (s*.199,.166,z-.027,.051),(s*(.251-.016*k),.349-.029*k,z+.047-.047*k,.002)],(0,0,1))
        if n in (1,2):
            for i in range(2):
                strand(m,[(s*.2,-.024+i*.092,1.718,.096),
                          (s*.225,-.022+i*.112,1.568,.089),
                          (s*.213,-.026+i*.116,1.446-.098*(n-1),.012)],(0,1,0))


def back(m,n,hat):
    for i in range(-4,5):
        a=i*.285
        x,y=math.sin(a),math.cos(a)
        length=[.21,.259,.53,.20,.194,.217][n]
        tip=1.7-length+.033*(i%2)
        r=.233 if hat else .26
        strand(m,[(x*.185,y*.183,1.781 if hat else 1.868,.068),
                  (x*r,y*r+.026,1.712,.082),
                  (x*.247,y*.253+.023,1.607,.076),
                  (x*.239,y*.206+.051 if n!=2 else y*.148+.257,tip,.004 if n!=1 else .028)],
               (y,-x,0),.47)
    if n in (0,5) and not hat:
        for i in range(-3,4):
            x=i*.061
            strand(m,[(x*.53,.056,1.92,.053),(x*.91,.165,1.89-1.6*x*x,.068),
                      (x*1.13,.263-2*x*x,1.836-2*x*x,.054),
                      (x*1.41,.379-2*x*x,1.834-2*x*x+.067*(i%2),.002)])
        for i in range(-2,3):
            x=i*.078
            strand(m,[(x*.78,.198,1.833,.066),(x*.94,.276-2*x*x,1.737,.084),
                      (x*1.25,.354-2*x*x,1.706+.036*(i%2),.044),
                      (x*1.48,.412-2*x*x,1.743+.054*(i%2),.002)],ratio=.65)
    if n==5 and not hat:
        for i in (-1,0,1):
            strand(m,[(i*.052,-.069,1.886,.059),(i*.088,.041,1.977,.067),
                      (i*.128,.231,2.067-.046*abs(i),.002)],ratio=.73)


def fit_hat(x,y,z):
    # Oberhalb der Hutkante unter die Innenfläche der schmalsten Helmschale ziehen.
    r=math.hypot(x/.218,(y-.023)/.223)
    blend=min(1,max(0,(z-1.68)/.055))
    k=1-blend*(1-1/max(1,r))
    return (x*k,.023+(y-.023)*k,z)


for n in range(6):
    for hat in (True,False):
        m=Mesh()
        cap(m,n,hat)
        fringe(m,n,hat)
        back(m,n,hat)
        m.emit(f'{n}_low' if hat else f'{n}_full',fit_hat if hat else None)
    if n in (3,4):
        m,bands=Mesh(),Mesh()
        for s in (-1,1) if n==3 else (0,):
            y=.123 if s else .225
            root=(s*.194,y,1.771 if s else 1.808)
            bands.jewel(root,.076,'ff454f',8)
            for i in range(-1,2):
                strand(m,[(*root,.045),(s*.283+i*.05,y+.101,1.81+.04*(1-abs(i)),.056),
                          (s*.307+i*.05,y+.158,1.647,.063),(s*.325+i*.04,y+.176,1.461,.051),
                          (s*.274+i*.061,y+.24,1.207+.115*abs(i),.003)],ratio=.84)
        m.emit(f'{n}_acc')
        bands.emit(f'{n}_band')

save('hair')
