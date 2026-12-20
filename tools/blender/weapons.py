"""Wolkenhain – Waffenschmiede. Aufruf: blender -b -P tools/blender/weapons.py
Griff im Ursprung, Klinge entlang Z. _g enthält die selbstleuchtenden Intarsien.
"""
import math
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from forge import Mesh, clear, save, shade

clear()
GOLD, LIGHT, BRASS = 'e99b38', 'ffe394', '915029'
SILVER, ICE, BLUE = 'afc7df', 'f5fcff', '526483'
INK, EBONY, WINE = '1c172a', '392936', '8d1735'
RED, FIRE, AQUA = 'dd233a', 'ff7532', '4cf8fb'
SIDES = (-1, 1)


def begin():
    global m, glow
    m, glow = Mesh(), Mesh()


def finish(key, transform=None):
    m.emit(key, transform)
    glow.emit(key+'_g', transform)


def mirror(half):
    return half+[(-x,z) for x,z in reversed(half) if x]


def shaft(z0,z1,r,c,trim,wrap=False):
    m.rod((0,0,z0),(0,0,z1),r,r*.94,c)
    for z in (z0+.018,z1-.018):
        m.rod((0,0,z-.019),(0,0,z+.019),r*1.45,r*1.4,trim)
    if wrap:
        for i in range(1, int((z1-z0)/.042)):
            z=z0+.042*i
            m.rod((0,0,z),(0,0,z+.012),r*1.1,r*1.1,shade(c,2.1))


def wing(path, metal, light, edge, depth, y=0, target=None):
    """Geschliffenes Band mit Mittelgrat und schmalen Schneiden. Die Breite folgt der Kurve."""
    obj=target or m
    rows=[]
    for i,(x,z,w) in enumerate(path):
        a,b=path[max(i-1,0)],path[min(i+1,len(path)-1)]
        angle=math.atan2(b[0]-a[0], b[1]-a[1])
        dx,dz=math.cos(angle)*w,-math.sin(angle)*w
        t=min(depth,w*1.4)
        section=[(-1,0),(-.74,-.64),(-.18,-1),(.72,-.65),(1,0),(.72,.65),(-.18,1),(-.74,.64)]
        rows.append(obj.loop([(x+dx*u,y+t*v,z+dz*u) for u,v in section]))
    obj.face(rows[0],metal)
    for a,b in zip(rows,rows[1:]):
        obj.bridge(a,b,lambda j: [edge,light,metal,edge,edge,metal,light,edge][j])
    obj.face(rows[-1],metal)


def crest(z,r,trim,stone,depth=.04,x=0):
    m.plate([(x,z+r*1.55),(x+r*1.18,z),(x,z-r*1.55),(x-r*1.18,z)],depth*2,BRASS,bevel=.22,edge=trim)
    for s in SIDES:
        m.jewel((x,s*(depth+.008),z),r*.92,stone,stretch=1.23)


def glyphs(x,z,dx,dz,size,n,y):
    # Alphabet aus Gabeln, Schwingen und Rauten
    shapes=[[(0,-1),(0,1),(-.8,.4),(0,0),(.8,.45)],
            [(-.7,-.7),(.7,0),(-.7,.73)],[(0,-1),(-.7,0),(0,1),(.7,0),(0,-1)],
            [(-.7,.8),(-.7,-.7),(.7,.5),(.7,-.9)]]
    for i in range(n):
        points=shapes[i%len(shapes)]
        for s in SIDES:
            for a,b in zip(points,points[1:]):
                def p(q):
                    return (x+dx*i+q[0]*size,y*s,z+dz*i+q[1]*size)
                glow.rod(p(a),p(b),size*.17,size*.17,ICE,4)


def sword(key, length, width, core, light, edge, trim, stone):
    begin()
    big=key in ('great','slayer','flame')
    plain=key in ('short','broad')
    pom=-.333 if big else -.145
    shaft(pom,.119,.026 if big else .022,EBONY if plain else INK,trim,True)
    crest(pom-.026,.033 if big else .025,trim,stone,.022)
    def spine(*rows):
        return [(x*width,.12+z*length,w*width) for z,x,w in rows]
    path=spine((0,0,.65),(.13,0,1),(.68,0,.94),(.82,0,.82),(1,0,.012))
    if key=='fang':
        path=spine((0,0,.7),(.22,-.1,1.05),(.58,-.55,.9),(.82,-.5,.57),(1,.5,.01))
    elif key=='dragon':
        path=spine((0,0,.65),(.21,-.12,.86),(.59,-.3,.8),(.84,-.38,.68),(1,-.04,.01))
    elif key=='soul':
        path=spine((0,0,.7),(.17,0,.95),(.36,0,.53),(.67,0,.65),(.79,0,1.1),(1,0,.008))
    elif key=='slayer':
        path=spine((0,0,.56),(.15,0,.97),(.53,-.05,.87),(.77,0,1),(.91,.03,.69),(1,0,.01))
    thick=.033 if big else .022
    wing(path,core,light,edge,thick)
    if key in ('great','flame','thorn','dragon'):
        for i in range(5):
            z=.23+length*i*.132
            w=width*(1.0-i*.04)
            for s in ((1,) if key=='dragon' else SIDES):
                if key=='great':
                    # Gegeneinander geschobene Schuppen und helle Schneidkanten
                    pts=[(0,z+.20),(s*w*1.17,z+.32),(s*w*1.10,z+.13),(0,z+.015)]
                    m.plate(pts,.075,INK if i%2 else '363348',bevel=.12,edge=GOLD)
                    wing([(0,z+.02,.014),(s*w*.96,z+.13,.018),(s*w*1.16,z+.19,.002)],BRASS,LIGHT,GOLD,.045)
                else:
                    wing([(s*w*.48,z+.24*length,w*.07),(s*w*.93,z+.138*length,w*.47),
                          (s*w*1.51,z+.017*length,w*.013)],light,trim,edge,thick*.88)
            if key=='great':
                crest(z+.121,.032,GOLD,LIGHT,.046)
    if key in ('rune','slayer','soul','dragon','thorn'):
        rune=key=='rune'
        col=INK if rune else WINE if key in ('slayer','dragon') else '381950'
        m.plate(mirror([(0,.13),(width*.48,.26),(width*.37,length*.82),(0,length+.062)]),
                thick*2+.002,col,bevel=.09,edge=trim)
        glyphs(0,.32,0,(length-.38)/6,width*.31,6,thick+.013)
        if rune:
            for s in SIDES:
                wing([(s*.057,.79,.011),(s*.16,.91,.032),(s*.012,1.115,.009)],BRASS,GOLD,LIGHT,.036)
        if key in ('slayer','soul'):
            for s in SIDES:
                wing([(s*.03,.14,.01),(s*width*1.02,.37,.036),(s*width*1.36,.63,.005)],INK,EBONY,trim,.05)
                wing([(s*.02,.27,.005),(s*width*.56,.53,.013),(s*.03,length*.85,.001)],RED,FIRE,RED,.041,target=glow)
    elif key in ('knight','broad','flame'):
        m.plate(mirror([(0,.15),(.021,.235),(.009,length*.8),(0,length*.94)]),.053,trim,bevel=.15,edge=LIGHT)
    for s in SIDES:
        if plain:
            wing([(0,.11,.032),(s*.12,.12,.026),(s*.155,.09,.007)],trim,SILVER,ICE,.034)
        else:
            d=1.24 if big else 1
            horn=key in ('soul','slayer','dragon','fang')
            for i in range(3 if big or horn else 2):
                k=1-i*.20
                end=.28-i*.15 if horn else .31-i*.135
                wing([(0,.135,.034),(s*.092*d,.156-i*.029,.042),
                      (s*.17*d*k,.16-i*.04,.036),(s*(.232 if horn else .205)*k*d,end,.002)],
                     INK if horn else BRASS,trim,edge if horn else LIGHT,.052,.0)
            for side in SIDES:
                wing([(s*.016,.15,.035),(s*.08*d,.226,.025),(s*.081*d,.33,.001)],trim,light,edge,.021,side*.039)
    crest(.126,.03 if plain else .067 if big else .051,trim,stone,.054)
    finish(key)


sword('short',.56,.066,'778baa',SILVER,ICE,BRASS,'63cbd7')
sword('broad',.75,.081,BLUE,SILVER,ICE,'436498','48caff')
sword('thorn',.8,.076,'348352','83ce43','eeff9b','b273d7','aeff39')
sword('knight',.86,.086,'7d94c3','d3e2ef',ICE,GOLD,RED)
sword('rune',.99,.11,'243061','39618a','a5f4ff',GOLD,AQUA)
sword('dragon',.88,.085,WINE,FIRE,'ffda66',RED,'ff9732')
sword('fang',.87,.092,BLUE,SILVER,ICE,'58607a','68cfff')
sword('soul',1.09,.115,'562092','9942da','dbcaff','9777ff','ef85ff')
sword('great',1.46,.175,BLUE,'77758b',ICE,GOLD,'ef512a')
sword('flame',1.44,.144,BLUE,SILVER,'fff6aa',GOLD,'ff501b')
sword('slayer',1.43,.167,'731631',RED,'ffc1ac','cf213e','ff8c35')


# Der Griff liegt im Ursprung. Negative X zeigt zum Ziel, positive X zur Sehne.
# Die beiden Sehnenkerben stimmen mit den Endpunkten in client/render/weapons.js überein.
def nock(sign,z,metal,cap):
    p=(.165,0,z*sign)
    m.jewel(p,.026,metal,6)
    for d in SIDES:
        m.jewel((p[0],.017*d,p[2]),.014,cap,6)


def limb(s,rows,colors,depth=.03,y=0,target=None):
    wing([(x,s*z,r) for x,z,r in rows],*colors,depth,y,target)


def hunting_bow():
    # Kurzer Reiterbogen aus geflammtem Holz. Die Hornspitzen bilden ein Geweih.
    begin()
    shaft(-.127,.127,.027,'57242a',BRASS,True)
    wood=('582430','b54225','ffb240')
    horn=('a9663c','ffcb7c','fff1c6')
    for s in SIDES:
        limb(s,[(0,.095,.028),(-.036,.176,.047),(-.152,.265,.061),
                (-.173,.377,.058),(-.106,.478,.045),(.032,.545,.033),(.165,.632,.016)],wood,.041)
        # Dreieckige Aussparung, mit Sehnenwicklung am Horn.
        limb(s,[(0,.126,.024),(.011,.231,.019),(-.043,.346,.019),(-.127,.413,.023)],
             ('733427',BRASS,GOLD),.021)
        limb(s,[(-.162,.289,.033),(-.238,.338,.043),(-.264,.447,.027),
                (-.254,.568,.002)],horn)
        limb(s,[(-.24,.381,.021),(-.317,.426,.022),(-.362,.497,.002)],horn,.019)
        limb(s,[(-.123,.443,.022),(-.17,.54,.017),(-.152,.602,.002)],horn,.018)
        limb(s,[(.014,.534,.03),(.116,.578,.045),(.167,.636,.022),(.143,.702,.002)],horn)
        for k in range(3):
            x=.004+.023*k
            z=.531+.012*k
            m.rod((x,0,s*z),(x+.012,0,s*(z+.006)),.043,.042,BRASS if k==1 else GOLD,8)
        m.jewel((-.176,0,.353*s),.073,BRASS,8)
        for d in SIDES:
            m.jewel((-.176,d*.046,.353*s),.051,GOLD,8)
            m.jewel((-.176,d*.071,.353*s),.037,'23cac0',6)
        glyphs(-.04,s*.18,-.045,.033*s,.019,3,.042)
        nock(s,.632,BRASS,LIGHT)
    # Zwei gefärbte Federn am unteren Wurfarm.
    m.rod((-.18,0,-.343),(-.364,0,-.256),.009,.008,EBONY)
    m.jewel((-.343,0,-.267),.029,'21bfb6')
    for k in (0,1):
        limb(-1,[(-.35,.26,.009),(-.411,.24+.054*k,.036),
                 (-.469,.214+.095*k,.024),(-.536+.044*k,.167+.17*k,.001)],
             ('83302a',RED,'ffba46') if not k else ('126a75','27c4c0',LIGHT),.015)
    finish('hunt')


def pinion(s,x,z,length,sweep,y):
    # Blattfeder mit hellem Kiel und Verlauf von Honiggold bis Gletscherblau.
    palette=[('bd681e','ffca38'),('ffbd2d','fff7b2'),('ffefaa','fffdf3'),
             ('badaff','faffff'),('6189d0','bbdfff')]
    last=None
    for i,(t,r) in enumerate(((0,.023),(.22,.047),(.47,.042),(.75,.031),(1,.001))):
        u=x-t*length
        v=s*(z+t*sweep+t*t*.061)
        row=m.loop([(u,y+a*r*.44,v+b*r*s) for a,b in
                    [(0,-1),(-.8,-.12),(-1,.03),(0,1),(.8,.12),(1,-.03)]])
        if last:
            for j in range(6):
                k=(j+1)%6
                def color(n):
                    return ICE if j in (1,4) else palette[n][int(j in (2,3))]
                m.face([last[j],last[k],row[k],row[j]],[color(i-1)]*2+[color(i)]*2)
        else:
            m.face(row,GOLD)
        last=row
    m.face(last,ICE)


def elven_bow():
    # Goldene Lyra mit sechs Schwungfedern, filigranen Voluten und Smaragden.
    begin()
    shaft(-.138,.138,.024,'542437',GOLD,True)
    gold=('a44f12','f6b936','fff1a1')
    jade=('124644','32ad78',GOLD)
    for s in SIDES:
        limb(s,[(0,.111,.025),(.045,.222,.026),(.03,.366,.022),
                (.001,.502,.029),(.043,.645,.036),(.165,.772,.023)],gold)
        limb(s,[(-.151,.103,.02),(-.089,.217,.045),(-.119,.336,.049),
                (-.12,.467,.053),(-.067,.597,.049),(.036,.693,.04),(.16,.771,.021)],jade,.032)
        limb(s,[(0,.127,.025),(-.076,.152,.025),(-.16,.101,.02),
                (-.189,.048,.014),(-.187,0,.017)],gold,.021)
        for i,(x,z,length,tilt) in enumerate([(-.085,.211,.184,-.031),(-.099,.28,.249,-.023),
                (-.108,.353,.294,-.001),(-.11,.432,.33,.027),(-.093,.509,.342,.071),(-.049,.589,.33,.127)]):
            pinion(s,x,z,length,tilt,.007*(i-3))
            for d in SIDES:
                m.jewel((x-.016,.028*d,z*s),.039,BRASS,8)
                m.jewel((x-.016,.05*d,z*s),.026,GOLD,8)
                m.jewel((x-.016,.068*d,z*s),.012,LIGHT,6)
        # Durchbrochene Goldspitze mit langer, nach außen gerichteter Feder.
        limb(s,[(.065,.679,.02),(.004,.768,.058),(-.084,.815,.027),(-.184,.865,.001)],gold,.037)
        limb(s,[(.165,.772,.014),(.047,.826,.027),(-.08,.814,.008)],gold,.017)
        limb(s,[(.129,.74,.03),(.211,.78,.024),(.248,.851,.002)],gold)
        for d in SIDES:
            limb(s,[(-.009,.72,.005),(-.01,.77,.024),(-.08,.815,.002)],jade,.011,.036*d,glow)
        nock(s,.772,GOLD,ICE)
    m.jewel((-.184,0,0),.067,GOLD,8,1.22)
    for d in SIDES:
        m.jewel((-.184,.046*d,0),.046,'26e89f',8,1.26)
    finish('elf')


def storm_bow():
    # Zwei offene Fledermausschwingen mit Rubinaugen und gespaltenen Sichelspitzen.
    begin()
    shaft(-.13,.13,.027,INK,SILVER,True)
    obsidian=('1a1428','4e395e','be9fbb')
    garnet=('7f0d39','ea1646','ff8590')
    for s in SIDES:
        limb(s,[(0,.095,.028),(-.039,.182,.039),(-.112,.31,.05),
                (-.107,.436,.059),(-.044,.56,.045),(.073,.611,.031),(.165,.772,.023)],obsidian,.041)
        # Gezackte Außenhaut, gegenläufiger Innenhaken und zwei lange Krallen.
        limb(s,[(-.095,.359,.04),(-.215,.408,.061),(-.299,.51,.052),
                (-.32,.633,.032),(-.298,.768,.001)],garnet,.038)
        limb(s,[(-.157,.421,.036),(-.188,.538,.051),(-.162,.668,.026),(-.101,.758,.002)],garnet)
        limb(s,[(-.128,.261,.038),(-.248,.242,.043),(-.346,.156,.016),(-.369,.086,.001)],
             ('4c0c30','9e1841',RED))
        limb(s,[(-.07,.545,.032),(.043,.506,.053),(.098,.409,.001)],garnet)
        limb(s,[(.085,.634,.022),(.008,.696,.033),(.008,.803,.022),(.07,.88,.001)],garnet)
        limb(s,[(.015,.78,.014),(.17,.771,.026),(.229,.744,.009),(.25,.696,.001)],obsidian)
        # Facettierter Schild mit silbernem Netz und einem schmalen Lichtspalt.
        outline=[(-.236,.419),(-.13,.202),(-.004,.146),(.066,.341),(.038,.502),
                 (-.088,.458),(-.214,.534)]
        m.plate([(x,s*z) for x,z in outline],.099,INK,0,.135,'705975')
        for d in SIDES:
            for path in [[(-.206,.416),(-.09,.36),(.04,.344)],
                         [(-.174,.479),(-.078,.4),(.017,.448)],
                         [(-.116,.236),(-.08,.355),(-.06,.448)],
                         [(-.006,.17),(-.08,.355),(-.186,.487)]]:
                for p,q in zip(path,path[1:]):
                    m.rod((p[0],.061*d,s*p[1]),(q[0],.061*d,s*q[1]),.006,.005,SILVER,5)
            for x,r,col,y in [(-.08,.072,BLUE,.065),(-.08,.056,WINE,.075),(-.08,.041,RED,.091)]:
                m.jewel((x,d*y,s*.335),r,col,4,1.8)
            glow.jewel((-.08,d*.113,s*.335),.013,RED,4,3.8)
            limb(s,[(-.213,.412,.007),(-.296,.516,.014),(-.319,.626,.005),
                    (-.309,.7,.001)],garnet,.005,.033*d,glow)
        nock(s,.772,INK,RED)
    finish('storm')


def sky_bow():
    # Wolkenreißer: blitzförmiger Kern, um den sich zwei getrennte Silberklingen winden.
    begin()
    shaft(-.142,.142,.025,BLUE,ICE,True)
    silver=('7597bc','d6ecff',ICE)
    azur=('12376d','148cca','57efff')
    for s in SIDES:
        limb(s,[(0,.114,.028),(.053,.21,.045),(-.009,.36,.069),(-.161,.532,.053),
                (-.149,.692,.038),(-.244,.883,.002)],azur,.044)
        # Die Rückseite der Zange fasst die Sehnenkerbe.
        limb(s,[(-.058,.389,.036),(.058,.476,.045),(.087,.616,.057),
                (.165,.772,.022),(.224,.835,.002)],silver,.032)
        limb(s,[(.11,.657,.027),(.047,.734,.022),(-.031,.752,.002)],azur,.019)
        # Ein langer, in der Mitte offener Eissplitter ragt über die Sehne hinaus.
        limb(s,[(-.125,.456,.013),(-.02,.57,.047),(.003,.71,.036),(-.036,.849,.023),
                (-.14,.993,.001)],silver,.039,-.005)
        limb(s,[(-.091,.512,.019),(-.077,.672,.032),(-.107,.81,.012),
                (-.19,.942,.002)],silver,.023,.016)
        limb(s,[(.055,.292,.002),(-.067,.227,.03),(-.196,.248,.041),
                (-.31,.348,.03),(-.388,.552,.001)],silver,.031)
        limb(s,[(-.029,.36,.045),(-.154,.373,.057),(-.267,.484,.038),(-.299,.659,.001)],silver,.04)
        limb(s,[(-.125,.444,.012),(-.216,.508,.024),(-.261,.603,.001)],azur,.026)
        # Ein Paar umgekehrter Widerhaken zum Griff.
        limb(s,[(-.045,.356,.025),(-.147,.273,.034),(-.178,.177,.019),
                (-.155,.07,.001)],azur,.028)
        for d in SIDES:
            limb(s,[(.04,.207,.004),(-.008,.36,.023),(-.16,.532,.017),
                    (-.148,.702,.002)],azur,.01,d*.043,glow)
            m.jewel((-.008,d*.042,s*.348),.049,ICE,4,1.42)
            m.jewel((-.008,d*.076,s*.348),.035,'2094e7',4,1.52)
            glow.jewel((-.008,d*.096,s*.348),.014,AQUA,4,1.8)
        nock(s,.772,SILVER,AQUA)
    finish('cloud')


hunting_bow()
elven_bow()
storm_bow()
sky_bow()


def arc(x,z,r,a,b,w,col,rim,n=14):
    wing([(x+r*math.cos(t),z+r*math.sin(t),w*(.18+.82*math.sin(i*math.pi/n)**.56))
          for i in range(n+1) for t in [a+(b-a)*i/n]],col,rim,LIGHT if rim==GOLD else ICE,.032)


def staff(key,shaft_color,trim,stone):
    begin()
    short=key in ('prayer','light','sun','dawn')
    y=.58 if short else 1.02
    foot=-.17 if short else -.64
    shaft(foot,y-.13,.024,shaft_color,trim)
    shaft(-.096,.10,.026,INK,trim,True)
    crest(foot-.015,.035,trim,stone,.022)
    for z in [y-.27,y-.18]:
        m.rod((0,0,z),(0,0,z+.061),.034,.052,trim,8)
    crest(y-.159,.054,trim,stone)
    if key=='apprentice':
        # Schief geknickter Hexenhut, Falten und Schnalle
        m.lathe([(0,0,.795,.055,.055,WINE),(0,0,.88,.12,.12,BRASS),
                 (0,0,.902,.27,.25,RED),(0,0,.934,.26,.23,WINE),
                 (0,0,.951,.155,.145,INK),(0,0,1.016,.134,.125,GOLD),
                 (0,0,1.031,.13,.12,RED),(-.032,0,1.17,.102,.091,WINE),
                 (-.118,0,1.225,.057,.063,RED),(-.23,0,1.19,.004,.004,WINE)],12)
        for side in SIDES:
            m.jewel((0,side*.146,.983),.05,LIGHT,4)
        glow.jewel((-.224,0,1.158),.029,ICE,4,1.36)
    else:
        if key=='moon':
            arc(0,y,.19,1.11,5.75,.066,SILVER,'c4faff')
            arc(0,y,.25,1.73,4.54,.012,BLUE,ICE)
            wing([(0,y-.18,.04),(.154,y-.1,.024),(.264,y+.07,.002)],BLUE,SILVER,ICE,.03)
        if key=='star':
            # Nachtsonne mit offenen Strahlen und schwebendem Prisma
            for i in range(8):
                a=i*math.pi/4
                def ray(r,da=0):
                    return (r*math.cos(a+da), y+r*math.sin(a+da))
                m.plate([ray(.09),ray(.19,-.22),ray(.355 if i%2==0 else .282),ray(.19,.22)],
                        .05,INK,bevel=.22,edge=GOLD)
                wing([(*ray(.162),.023),(*ray(.30 if not i%2 else .235),.002)],BRASS,GOLD,LIGHT,.046)
            arc(0,y,.163,0,math.tau,.022,BRASS,GOLD,24)
        if key=='wisp':
            for i in range(3):
                a=i*math.tau/3
                arc(0,y,.215,a,a+1.88,.052,'177e80','9bffe4')
                m.jewel((.226*math.cos(a),0,y+.226*math.sin(a)),.044,AQUA)
                wing([(.21*math.cos(a),y+.21*math.sin(a),.018),(.37*math.cos(a+.46),y+.37*math.sin(a+.46),.001)],BLUE,SILVER,ICE,.026)
        if short:
            if key!='prayer':
                arc(0,y,.145,.05,math.tau,.018,BRASS,GOLD)
                for i in range(3 if key=='light' else 7):
                    a=math.pi/2+(i-(1 if key=='light' else 3))*.45
                    wing([(.132*math.cos(a),y+.132*math.sin(a),.025),(.23*math.cos(a),y+.23*math.sin(a),.002)],BRASS,trim,LIGHT,.022)
            for s in SIDES:
                for i in range(2 if key=='prayer' else 3):
                    wing([(0,y-.109,.021),(s*.127,y-.083+i*.022,.045),
                          (s*.22,y-.10+i*.068,.037),(s*(.24+i*.04),y-.07+i*.123,.001)],
                         SILVER if key!='dawn' else RED,ICE if key!='dawn' else 'ffb585',LIGHT,.021,-.014*i)
        m.jewel((0,0,y),.086 if short else .113,stone,8,1.27)
        for s in SIDES:
            glow.jewel((0,.062*s,y),.043,ICE,4,1.55)
    finish(key)


staff('apprentice','5b2b39',GOLD,'ff7e22')
staff('moon',SILVER,ICE,'528afa')
staff('star',INK,GOLD,'9242ff')
staff('wisp','124754',ICE,'18eecd')
staff('prayer','935936',GOLD,'eb4185')
staff('light',SILVER,GOLD,'42c7e9')
staff('sun',WINE,GOLD,'ff612b')
staff('dawn','9e3253',LIGHT,'ff316c')


def gauntlet(key,base,trim,inset,stone):
    begin()
    tiger,dragon=key=='kclaw',key=='kdragon'
    # Z misst hier vom Faustballen in Richtung Ellenbogen.
    def cuff(z,r,h,c):
        m.lathe([(0,0,z-h,r*.93,r*.93,c),(0,0,z,r,r,shade(c,.77)),
                 (0,0,z+h,r,r,shade(c,.44)),(0,0,z+h*1.35,r*.95,r*.95,c)],10,math.pi/10)
    m.lathe([(0,0,-.116,.085,.064,INK),(0,0,-.074,.12,.094,EBONY),
             (0,0,.065,.114,.10,INK),(0,0,.109,.106,.091,base),
             (0,0,.30,.126,.118,base),(0,0,.348,.12,.113,INK),
             (0,0,.366,.083,.082,INK)],10,math.pi/10)
    cuff(.045,.128,.021,trim)
    cuff(.098,.121,.013,INK)
    cuff(.319,.14,.018,trim)
    cuff(.355,.135,.009,INK)
    for i in range(4):
        x=(i-1.5)*.056
        z=-.134+(i-1.5)**2*.008
        m.lathe([(x,.008,z,.023,.047,trim),(x,0,z+.026,.028,.074,base),
                 (x,-.018,-.028,.028,.077,shade(base,.54)),(x,-.015,.009,.024,.066,base)],6)
        if tiger or dragon:
            m.rod((x,-.049,z+.032),(x*1.15,-.052,z-.064),.021,.014,SILVER,5)
            m.rod((x*1.15,-.052,z-.064),(x*1.17,-.004,z-(.15 if tiger else .104)),.014,.001,LIGHT,5)
    m.rod((-.088,0,.024),(-.102,.062,-.074),.042,.035,shade(base,.66))
    if not tiger and not dragon:
        for i in range(4):
            cuff(.132+.046*i,.128+.004*i,.014,RED)
        for x in (-.084,.084):
            for i in range(4):
                m.jewel((x,-.10,.145+.046*i),.012,trim,6)
    else:
        outline=mirror([(0,.066),(.091,.124),(.106,.298),(.079,.337),(0,.317)])
        m.plate(outline,.037,inset,-.109,.115,trim)
        for s in SIDES:
            wing([(0,.175,.012),(.053*s,.206,.014),(.073*s,.281,.001)],BRASS,GOLD,LIGHT,.014,-.138)
            if dragon:
                wing([(.079*s,.226,.029),(.139*s,.322,.036),(.153*s,.421,.016),(.127*s,.495,.002)],
                     BRASS,GOLD,LIGHT,.026,-.058)
        crest(.0,.038,trim,stone,.105)
        m.jewel((0,-.144,.205),.04,stone,4,1.85)
        glow.jewel((0,-.171,.205),.015,ICE,4,1.91)
        if tiger:
            for z in (.136,.298):
                for x in (-.069,.069):
                    m.jewel((x,-.138,z),.014,LIGHT,6)
    # Der Handrücken zeigt im lokalen Waffenraum nach X, der Schaft zum Handgelenk.
    finish(key,lambda x,y,z:(-y,-z,-x))


gauntlet('knuckle','aa2031','8a92a2',INK,RED)
gauntlet('kclaw','e6e5ec',GOLD,'8b1552','ffcd55')
gauntlet('kdragon','a12024',GOLD,'372139','ff5d21')

for key in ('club','golem','waraxe','axe','scythe'):
    begin()
    if key=='club':
        m.lathe([(0,0,-.123,.042,.042,BRASS),(0,0,.08,.033,.033,'965321'),
                 (0,0,.48,.087,.087,'b2733c'),(0,0,.55,.084,.084,'cf9852'),
                 (0,0,.574,.062,.062,'dbac6f')],9)
        shaft(-.111,.09,.036,'673522',BRASS,True)
        shaft(.37,.414,.082,EBONY,EBONY)
    elif key=='golem':
        shaft(-.18,.54,.037,INK,BRASS,True)
        for i in range(6):
            a=math.pi*i/3
            m.jewel((.162*math.cos(a),.162*math.sin(a),.523),.096,'80788a',5,1.42)
        m.jewel((0,0,.53),.206,BLUE,7,1.07)
        glow.jewel((0,0,.715),.065,ICE)
        crest(.517,.07,BRASS,AQUA,.216)
    elif key=='scythe':
        shaft(-.48,1.08,.025,INK,RED,True)
        wing([(-.18,1.18,.001),(0,1.02,.101),(.33,1.03,.102),(.604,.966,.083),
              (.812,.817,.063),(.958,.566,.001)],WINE,INK,'ff99a0',.035)
        wing([(0,1.077,.012),(.34,1.074,.021),(.659,.98,.014),(.831,.826,.001)],WINE,RED,FIRE,.011,-.038,glow)
        crest(1.02,.093,GOLD,RED,.055)
        glyphs(0,.29,0,.113,.028,6,.03)
    else:
        shaft(-.282,.99,.028,EBONY,BRASS,True)
        for s in SIDES if key=='waraxe' else (1,):
            color='607597' if key=='waraxe' else WINE
            m.plate([(0,.66),(.17*s,.632),(.35*s,.494),(.407*s,.799),(.315*s,1.047),(.16*s,.889),(0,.9)],
                    .061,color,bevel=.15,edge=GOLD)
            wing([(.313*s,1.058,.002),(.423*s,.827,.076),(.413*s,.648,.061),(.332*s,.431,.001)],
                 SILVER,BLUE,ICE,.044)
            wing([(0,.793,.02),(.19*s,.791,.043),(.32*s,.85,.002)],BRASS,GOLD,LIGHT,.057)
        if key=='axe':
            wing([(0,.78,.067),(-.12,.84,.042),(-.27,.789,.001)],INK,WINE,GOLD,.04)
        crest(.782,.088,GOLD,RED,.061)
    finish(key)

save('waffen')
