"""Drei Kostümschnitte für die Garderobe. Aufruf über armor.py.
In der A-Pose zeigt -Y nach vorn. Ärmel und Hosenbeine werden im Spiel gespiegelt.
"""
import math
from mathutils import Vector
from forge import Mesh, shade

PI = math.pi
SIDES = (-1, 1)
MAIN, TRIM = (1, 0, 0), (0, 1, 0)
INK, EBONY, SLATE = '171321', '26202e', '43394b'
ROSE, RUBY, WINE, PLUM = 'd84055', 'ad1731', '78172f', '460e25'
GOLD, CREAM, PEARL, SILVER = 'efbf68', 'fff2ce', 'f6eff2', 'bdbccf'
VIOLET, LILAC, NAVY, SMOKE = '87598e', 'ba83b6', '363356', '73697e'
SKIN = (0, 1, 0)  # Sekundärfarbe der Sandalen und des Stehkragens


def upper(x, y, z):
    return (.168 + .79*x - .614*z, .04+y, 1.304 + .614*x + .79*z)


def lower(x, y, z):
    return (.375 + .747*x - .665*z, .022+y+.16*z, 1.049+.665*x+.747*z)


def foot(x, y, z):
    return (.204 + x - y*.129, y, z)


def tube(m, path, r, color, braid=False, n=8):
    """Durchgehende Kordel mit mitlaufendem Querschnitt und drei gedrehten Litzen."""
    pts = list(map(Vector, path))
    length = 0
    normal = Vector((0, -1, 0))
    for j, p in enumerate(pts):
        tangent = (pts[min(j+1,len(pts)-1)] - pts[max(0,j-1)]).normalized()
        cross = tangent.cross(normal)
        if cross.length < .01:
            cross = tangent.orthogonal()
        cross.normalize()
        normal = cross.cross(tangent).normalized()
        if j:
            length += (p-pts[j-1]).length
        vertices, light = [], []
        for i in range(n):
            angle = i*math.tau/n
            k = math.cos(3*angle + length*114) if braid else 0
            vertices.append(p + (normal*math.cos(angle)+cross*math.sin(angle))*r*(1+.11*k))
            light.append(.89+.25*k)
        ring = m.loop(vertices)
        if j:
            m.bridge(prev, ring, lambda i: shade(color, light[i]))
        else:
            m.face(ring[::-1], color)
        prev = ring
    m.face(prev, color)


def panel(m, rows, color, lining, trim, n=12, fold=0):
    """Gebogene Stoffbahn mit Futter. Winkel 0 ist die vordere Mitte.
    Pro Reihe Anfang, Ende, Breite, Tiefe und Höhen der beiden Ränder.
    """
    for j, (a, b, rx, ry, z0, z1) in enumerate(rows):
        front, back = [], []
        for i in range(n+1):
            t = i/n
            phi = a+(b-a)*t
            z = z0+(z1-z0)*t
            f = fold*math.sin(t*PI*4)
            for layer, d in ((front, f), (back, f-.012)):
                layer.append(((rx+d)*math.sin(phi), .01-(ry+d)*math.cos(phi), z))
        row, inner = m.loop(front), m.loop(back)
        if j:
            for i in range(n):
                broad = .89+.11*math.cos((i+.5)*4*PI/n)
                m.face([last[i],last[i+1],row[i+1],row[i]],shade(color,broad))
                m.face([under[i],inner[i],inner[i+1],under[i+1]],lining)
            for i in (0,-1):
                m.face([last[i],row[i],inner[i],under[i]],trim)
        if j in (0,len(rows)-1):
            for i in range(n):
                m.face([row[i],row[i+1],inner[i+1],inner[i]],trim)
        last, under = row, inner


def collar(m, color, lining, trim):
    panel(m,[(.03,6.253,.134,.143,1.30,1.30),
             (.35,5.933,.182,.176,1.416,1.416),
             (.57,5.713,.214,.208,1.515,1.515)],color,lining,trim,22)
    for s in SIDES:
        tube(m,[(0,-.134,1.30),(s*.064,-.157,1.416),(s*.116,-.166,1.515)],.005,trim,False,5)


def headpieces(rings):
    # Gefütterte Kapuze mit offener Gesichtsseite und gerillten Hornspitzen
    m=Mesh()
    panel(m,[(1.03,5.253,.166,.182,1.444,1.444),(.85,5.433,.236,.239,1.56,1.56),
             (.77,5.513,.255,.263,1.69,1.69),(.46,5.823,.242,.26,1.79,1.79),
             (.01,6.273,.202,.225,1.864,1.864),(0,math.tau,.132,.155,1.929,1.929),
             (0,math.tau,.009,.009,1.97,1.97)],MAIN,PLUM,WINE,24)
    for s in SIDES:
        tube(m,[(s*.144,-.088,1.448),(s*.177,-.15,1.56),(s*.176,-.181,1.69),
                (s*.108,-.224,1.79),(0,-.218,1.862)],.012,PLUM)
        tube(m,[(s*.163,-.09,1.504),(s*.221,-.08,1.67),(s*.194,-.082,1.831),
                (s*.112,-.071,1.923),(0,0,1.966)],.005,ROSE)
        m.lathe([(s*x,-.072,z,r,r,c) for x,z,r,c in [
            (.153,1.821,.059,PLUM),(.168,1.856,.063,GOLD),(.18,1.88,.053,'c49065'),
            (.192,1.902,.05,CREAM),(.21,1.965,.035,'f9d7a1'),
            (.209,2.025,.018,CREAM),(.19,2.084,.001,CREAM)]],9)
        m.jewel((s*.19,-.133,1.837),.022,RUBY,6)
    m.emit('countess__Head')

    # Seidenzylinder mit abgesetzter Krempe, rotem Band und kleiner Schließe
    m=Mesh()
    rings(m,[(1.753,.318,.316,.012,INK),(1.769,.324,.324,.012,SLATE),
             (1.782,.316,.318,.012,INK),(1.786,.22,.222,.012,WINE),
             (1.798,.222,.224,.012,TRIM),(1.846,.224,.226,.012,ROSE),
             (1.856,.221,.224,.012,MAIN),(2.065,.247,.251,.012,SLATE),
             (2.083,.252,.254,.012,INK),(2.096,.239,.242,.012,MAIN)],24)
    m.plate([(.073,1.792),(.136,1.792),(.136,1.85),(.073,1.85)],.014,GOLD,-.193,.18,CREAM)
    m.jewel((.105,-.206,1.821),.022,WINE,4)
    m.emit('count__Head')

    # Schmale Bindung im Nacken. Stirn und Originalfrisur bleiben frei.
    m=Mesh()
    tube(m,[(.194*math.sin(a),.018+.182*math.cos(a),1.566-.027*math.cos(a))
            for a in [i*.105 for i in range(-13,14)]],.018,NAVY)
    m.jewel((.066,.218,1.546),.039,LILAC,7)
    for s in SIDES:
        tube(m,[(.065,.221,1.545),(.08+s*.059,.255,1.488),
                (.085+s*.078,.278,1.427),(.123+s*.102,.309,1.374)],.019,NAVY)
        m.rod((.123+s*.102,.309,1.374),(.143+s*.112,.322,1.352),.02,.017,LILAC)
    m.emit('shinobi__Head')


def wings():
    # Starres Brustwirbelsäulen-Teil. So ziehen die Arme die Flügel nicht beim Laufen mit.
    m=Mesh()
    for s in SIDES:
        def point(x,z):
            return (s*x,.139+x*.32,z)
        tip=(.564,1.606)
        edge=[(.118,1.272),(.225,1.313),(.256,1.278),(.297,1.356),
              (.381,1.35),(.395,1.425),(.473,1.442),(.49,1.548),tip]
        joint=(.363,1.582)
        for j in range(len(edge)-1):
            tri=[point(*p) for p in (joint,edge[j],edge[j+1])]
            a=m.loop(tri)
            b=m.loop([(x,y+.016,z) for x,y,z in tri])
            m.face(a,WINE if j%2 else '92223c')
            m.face(b,'67162f' if j%2 else WINE)
            m.bridge(a,b,PLUM)
        for j in (0,2,4,6,8):
            m.rod(point(*joint),point(*edge[j]),.016,.005,PLUM,6)
        tube(m,[point(*p) for p in [(.063,1.259),(.164,1.348),(.258,1.486),joint,
             (.462,1.622),tip]],.021,PLUM,False,7)
        m.jewel(point(*joint),.023,RUBY,6)
    m.emit('countess__Wings')


def vampire_torso(lady, rings, seam, badge):
    style='countess' if lady else 'count'
    m=Mesh()
    profile=[(.921,.185,.15,.009,MAIN),(1.044,.162,.135,.009,MAIN),
             (1.126,.156 if lady else .17,.135,.01,MAIN),
             (1.247,.19,.157,.016,MAIN),(1.312,.201,.154,.018,MAIN),
             (1.37,.184,.131,.026,PLUM if lady else MAIN),(1.41,.107,.099,.031,INK)]
    rings(m,profile,18)
    if lady:
        # Samtmieder über einer blickdichten, hellen Spitzenpasse
        seam(m,profile,[(1.205,-.004,.004),(1.312,-.109,.109),
                        (1.37,-.061,.061),(1.409,-.034,.034)],'f3d9c8',GOLD)
        rings(m,[(1.377,.094,.1,.028,PLUM),(1.409,.093,.094,.028,GOLD),
                 (1.422,.089,.092,.028,PLUM)])
        for s in SIDES:
            tube(m,[(s*.149,-.077,1.325),(s*.09,-.116,1.362),
                    (s*.032,-.112,1.4),(0,-.102,1.402)],.016,EBONY)
            tube(m,[(s*.133,-.085,1.33),(s*.082,-.132,1.29),
                    (0,-.151,1.208)],.01,ROSE)
            for i in range(3):
                z=1.054+i*.043
                m.rod((s*.036,-.139,z),(-s*.036,-.143,z+.041),.004,.004,GOLD,5)
                m.jewel((s*.036,-.14,z),.009,GOLD,5)
            tube(m,[(s*.095,.135,1.34),(0,.169,1.202),(-s*.077,.14,1.068)],.009,INK)
        badge(m,0,-.123,1.372,.031,RUBY,GOLD)
    else:
        seam(m,profile,[(.94,-.061,.061),(1.12,-.078,.078),(1.3,-.137,.137),
                        (1.402,-.067,.067)],TRIM,WINE,.009)
        for s in SIDES:
            def strip(z,a,b):return (z,a,b) if s>0 else (z,-b,-a)
            seam(m,profile,[strip(.992,.042,.065),strip(1.184,.062,.105),
                 strip(1.265,.091,.164),strip(1.306,.115,.149),strip(1.381,.063,.133)],EBONY,SLATE,.018)
            for z in (1.058,1.116,1.174):
                m.jewel((s*.043,-.144,z),.012,GOLD,7)
    m.emit(style+'__Spine1')
    if not lady:
        m=Mesh()
        collar(m,TRIM,WINE,ROSE)
        # Dreistufiger Rüschenbesatz und Brosche
        for i in range(3):
            z=1.184+.063*i
            w=.061+.011*i
            m.plate([(-w,z+.076),(w,z+.076),(.7*w,z+.015),(0,z-.019),
                     (-.7*w,z+.015)],.029,PEARL,-.164-.012*i,.17,SILVER)
        rings(m,[(1.359,.098,.116,.01,PEARL),(1.405,.112,.13,.017,SILVER),
                 (1.431,.115,.118,.023,CREAM)])
        badge(m,0,-.218,1.326,.039,RUBY,GOLD)
        m.emit(style+'__Collar')
    m=Mesh()
    rings(m,[(.821,.217,.171,.002,MAIN),(.953,.191,.162,.005,INK),
             (.975,.198,.164,.006,SLATE),(1.017,.19,.16,.006,INK),(1.032,.18,.15,.01,MAIN)],16)
    for z in (.967,1.012):
        tube(m,[(.196*math.sin(i*PI/16),.006-.164*math.cos(i*PI/16),z)
                for i in range(33)],.007,SILVER if not lady else SLATE)
    badge(m,0,-.182,.983,.049 if not lady else .034,RUBY,GOLD)
    if lady:
        for i in range(7):
            a=math.tau*i/7
            length=.51 if i in (1,6,3,4) else .345
            panel(m,[(a-.53,a+.53,.192,.168,.952,.952),
                     (a-.42,a+.42,.252,.203,.824,.824),
                     (a-.02,a+.02,.32,.256,.95-length,.95-length)],MAIN,PLUM,ROSE,6,.007)
    m.emit(style+'__Hips')
    m=Mesh()
    m.lathe([(.148,.008,.481,.084,.093,INK),(.141,.009,.615,.096,.099,EBONY),
             (.124,.008,.734,.103,.119,EBONY),(.108,.009,.88,.111,.126,INK),
             (.097,.01,.943,.1,.105,INK)],12)
    if not lady:
        # Geteilter Frack. Beide Schöße folgen dem jeweiligen Oberschenkel.
        panel(m,[(.21,3.24,.19,.167,.965,.969),(.36,3.24,.252,.201,.83,.83),
                 (.48,3.17,.302,.227,.645,.588),(.58,3.13,.37,.274,.51,.404)],MAIN,TRIM,RUBY,15,.01)
        tube(m,[(.04,-.156,.96),(.089,-.18,.83),(.14,-.194,.645),(.205,-.226,.509)],.009,WINE)
    m.emit(style+'__UpLeg')


def shinobi_torso(rings, seam):
    m=Mesh()
    profile=[(.959,.168,.135,.009,MAIN),(1.059,.166,.137,.01,MAIN),
             (1.238,.189,.151,.02,MAIN),(1.327,.2,.145,.024,MAIN),
             (1.38,.175,.125,.027,MAIN),(1.419,.099,.098,.032,MAIN)]
    rings(m,profile,16)
    seam(m,profile,[(p[0],-.009,.009) for p in profile[:3]+[(1.295,)]],SILVER,SMOKE)
    seam(m,profile,[(1.295,-.004,.004),(1.38,-.068,.068),(1.419,-.082,.082)],SKIN,SMOKE,.024)
    m.plate([(-.012,1.301),(.012,1.301),(.014,1.251),(-.014,1.251)],.01,SILVER,-.151,.25,PEARL)
    m.emit('shinobi__Spine1')
    m=Mesh()
    collar(m,MAIN,SMOKE,SILVER)
    m.emit('shinobi__Collar')
    m=Mesh()
    rings(m,[(.795,.202,.171,.005,NAVY),(.9,.197,.159,.008,NAVY),
             (.994,.19,.158,.008,NAVY),(1.047,.212,.176,.009,'504c75')],16)
    # Doppelte Überlappung am Bund und schräge Wickelbahnen
    for s in SIDES:
        m.plate([(0,1.001),(s*.058,1.102),(s*.193,1.055),(s*.166,.973)],.038,NAVY,-.144,.13,'4d486c')
    # Knoten, Schlaufe und über die Jacke fallende Enden.
    for z in (.967,1.025):
        tube(m,[(.209*math.sin(i*PI/45),.006-.196*math.cos(i*PI/45),z+.009*math.sin(i*PI/45))
                for i in range(91)],.03,VIOLET,True,9)
    for k in (0,1):
        tube(m,[(-.095+.059*k-.067*t+.019*math.sin(5*t),-.245-.076*t,
                 .983-(.448+.072*k)*t) for t in (i/32 for i in range(33))],.031,VIOLET,True,9)
    tube(m,[(-.038+.048*math.sin(a)+.045*(1-math.cos(a)),-.288-.02*math.sin(a),
             .857+.124*math.cos(a)) for a in (i*PI/19 for i in range(39))],.028,VIOLET,True,9)
    for k in (-1,1):
        tube(m,[(-.081+.021*k+.017*math.sin(a),-.244+.056*math.cos(a),
                 .983+.066*math.sin(a)) for a in (i*PI/14 for i in range(29))],.029,'a66da2',True,9)
    m.emit('shinobi__Belt')
    m=Mesh()
    m.lathe([(.148,.008,.454,.089,.092,INK),(.145,.009,.489,.096,.105,EBONY),
             (.143,.012,.533,.121,.133,'393347'),(.137,.01,.59,.133,.137,EBONY),
             (.118,.006,.787,.116,.127,EBONY),(.092,.008,.926,.106,.114,INK)],12)
    # Jede Seite der Wickeljacke bewegt sich mit dem zugehörigen Bein.
    for i in range(2):
        row=[(-.165,3.21,.169,.164,.911,.911),
             (-.059,3.185,.202,.201,.817,.817),
             (.031,3.18,.26,.25,.747,.512)]
        if i:
            row=[(-.152,3.21,.18,.17,.935,.935),
                 (-.059,3.185,.202,.2,.871,.871),
                 (.025,3.18,.231,.243,.815,.671)]
        panel(m,row,NAVY if not i else '48446b',INK,SLATE,16,.006)
    m.emit('shinobi__UpLeg')


def sleeves(style,rings):
    lady = style=='countess'
    m=Mesh()
    if style=='shinobi':
        rings(m,[(-.137,.098,.102,0,SMOKE),(-.121,.103,.106,0,MAIN),
                 (.009,.104,.111,0,MAIN),(.067,.079,.087,0,MAIN),(.082,.036,.042,0,MAIN)])
    elif lady:
        rings(m,[(-.245,.062,.063,0,EBONY),(-.218,.069,.07,0,MAIN),
                 (-.1,.074,.078,0,WINE),(-.076,.08,.08,0,GOLD),(-.063,.078,.079,0,PLUM)])
        m.jewel((0,-.08,-.09),.018,RUBY,5)
    else:
        rings(m,[(-.257,.065,.067,0,INK),(-.212,.071,.074,0,MAIN),(-.06,.08,.084,0,MAIN),
                 (.045,.087,.088,0,MAIN)])
        rings(m,[(-.12,.119,.122,0,SLATE),(-.103,.122,.125,0,MAIN),
                 (-.036,.114,.117,0,SLATE),(-.024,.119,.121,0,EBONY),
                 (.045,.105,.116,0,MAIN),(.092,.042,.044,0,INK)])
        m.jewel((.035,-.106,-.025),.018,GOLD)
    m.emit(style+'__Arm',upper)
    m=Mesh()
    if style=='shinobi':
        rings(m,[(-.117,.06,.062,0,INK),(-.102,.062,.064,0,EBONY),
                 (.065,.07,.07,0,SLATE),(.078,.069,.07,0,INK)])
    elif lady:
        rings(m,[(-.132,.067,.068,0,PLUM),(-.106,.084,.085,0,EBONY),
                 (-.073,.067,.068,0,MAIN),(.082,.069,.069,0,WINE),(.147,.067,.065,0,PLUM)])
    else:
        rings(m,[(-.139,.072,.077,0,SILVER),(-.1,.078,.079,0,PEARL),
                 (-.078,.088,.089,0,INK),(-.07,.091,.092,0,TRIM),
                 (-.021,.096,.097,0,SILVER),(-.008,.089,.091,0,MAIN),
                 (.102,.073,.078,0,MAIN),(.15,.071,.071,0,INK)])
        for x in (-.035,0,.035):
            m.jewel((x,-.087,-.049),.013,PEARL,6)
    m.emit(style+'__ForeArm',lower)
    if style=='shinobi':
        return
    m=Mesh()
    base,tip=(PLUM,EBONY) if lady else (PEARL,'fffaf0')
    rings(m,[(-.078,.048,.045,0,base),(-.045,.065,.063,0,base),
             (.03,.068,.066,0,base),(.068,.048,.052,0,tip)])
    for i in range(4):
        z=-.044+.029*i
        m.rod((.004,-.05,z),(-.054,-.031,z),.018,.016,tip,6)
    m.rod((-.045,.029,.045),(-.061,-.032,.016),.025,.018,tip)
    m.emit(style+'__Glove')


def shoes(style,rings,shin):
    m=Mesh()
    if style=='shinobi':
        rings(m,[(.067,.076,.083,.045,'453632'),(.128,.078,.087,.043,MAIN),
                 (.178,.085,.089,.042,'5c4a43'),(.194,.087,.094,.04,MAIN),
                 (.401,.093,.099,.023,MAIN),(.472,.101,.104,.009,INK),
                 (.492,.106,.11,.008,EBONY),(.549,.108,.11,.004,EBONY)])
        m.emit(style+'__Leg',shin)
        m=Mesh()
        rings(m,[(.007,.095,.173,-.045,INK),(.016,.107,.194,-.045,'453642'),
                 (.054,.105,.193,-.045,INK)])
        rings(m,[(.046,.094,.153,-.044,SKIN),(.09,.092,.146,-.045,SKIN),
                 (.117,.086,.117,-.026,SKIN),(.172,.072,.08,.033,SKIN)])
        for i in range(5):
            x=-.071+i*.035
            m.lathe([(x,-.19+.005*i,.049,.022,.041,SKIN),
                     (x,-.19+.005*i,.074,.022,.042,SKIN),
                     (x,-.19+.005*i,.089-.003*i,.015,.029,SKIN)],7)
        for y in (-.179,-.152,-.128):
            tube(m,[(.093*math.sin(i*PI/10),y,.048+.072*math.cos(i*PI/10))
                    for i in range(-5,6)],.016,EBONY)
        for s in SIDES:
            m.rod((s*.083,-.008,.049),(s*.068,.027,.169),.025,.019,'59443b')
    else:
        lady = style=='countess'
        accent=RUBY if lady else SILVER
        rings(m,[(.081,.075,.084,.038,MAIN),(.182,.078,.084,.044,MAIN),
                 (.28,.087,.092,.045,MAIN),(.438,.102,.107,.021,MAIN),
                 (.477,.111,.117,.012,accent),(.49,.114,.118,.01,MAIN),
                 (.528,.117,.119,.008,SLATE),(.542,.114,.118,.008,INK)])
        for s in SIDES:
            m.rod((s*.069,-.068,.504),(0,-.112,.456),.011,.012,accent,6)
        m.jewel((0,-.113,.455),.024,RUBY if lady else EBONY,4,1.3)
        m.emit(style+'__Leg',shin)
        m=Mesh()
        rings(m,[(.021,.097,.171,-.047,INK),(.048,.107,.183,-.05,EBONY),
                 (.065,.107,.183,-.05,MAIN),(.102,.104,.17,-.039,MAIN),
                 (.136,.091,.123,.002,MAIN),(.183,.08,.088,.036,MAIN)])
        m.lathe([(0,.076,.004,.065,.061,INK),(0,.076,.049,.081,.065,INK)],9)
        m.lathe([(0,-.134,.006,.087,.09,INK),(0,-.128,.036,.101,.105,EBONY)],10)
        if lady:
            m.rod((-.082,-.147,.111),(.082,-.147,.111),.014,.014,RUBY)
    m.emit(style+'__Foot',foot)


def costumes(rings, seam, badge, shin):
    headpieces(rings)
    wings()
    vampire_torso(True,rings,seam,badge)
    vampire_torso(False,rings,seam,badge)
    shinobi_torso(rings,seam)
    for name in ('countess','count','shinobi'):
        sleeves(name,rings)
        shoes(name,rings,shin)
