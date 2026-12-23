"""Wolkenhain – Waffenschmiede. Aufruf: blender -b -P tools/blender/weapons.py
Griff im Ursprung, Klinge entlang Z. _g enthält die selbstleuchtenden Intarsien.
"""
import math
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from forge import Mesh, clear, save, shade

# Danach: gltf-transform quantize waffen.glb waffen.glb --quantize-position 14 --quantize-normal 8 --quantize-color 8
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
    elif key in ('knight','broad','flame','caravan'):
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
sword('caravan',.68,.074,'2e6fa8','b9d6ee',ICE,GOLD,'9fd8ff')   # Karawanenklinge aus dem Prolog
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
    y=1.02
    foot=-.64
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
        m.jewel((0,0,y),.113,stone,8,1.27)
        for s in SIDES:
            glow.jewel((0,.062*s,y),.043,ICE,4,1.55)
    finish(key)


staff('apprentice','5b2b39',GOLD,'ff7e22')
staff('moon',SILVER,ICE,'528afa')
staff('star',INK,GOLD,'9242ff')
staff('wisp','124754',ICE,'18eecd')


# Priesterstäbe. Beide Enden tragen eigene geschliffene Aufsätze, der Griff
# bleibt zentriert im Ursprung des Handknochens.
def ferrule(s,z,r,length,metal,rim):
    m.lathe([(0,0,s*(z+t*length),r*k,r*k,c) for t,k,c in
             ((-.5,.76,metal),(-.32,1,rim),(-.18,1,metal),(.34,1,rim),(.5,.8,metal))],10)


def vesper():
    # Gebetszepter – zwei nach innen gebogene Sicheln und kleine Fledermausflügel.
    begin()
    shaft(-.165,.165,.025,'512535',BRASS,True)
    copper=('301827','6b3128','b86d43')
    for s in SIDES:
        m.rod((0,0,s*.118),(0,0,s*.433),.026,.061,SILVER,10)
        ferrule(s,.142,.037,.048,BRASS,GOLD)
        ferrule(s,.302,.052,.025,BRASS,GOLD)
        ferrule(s,.39,.066,.049,EBONY,BRASS)
        ferrule(s,.474,.086,.129,EBONY,GOLD)
        m.jewel((0,0,s*.503),.084,WINE,8,1.14)
        for d in SIDES:
            m.jewel((0,d*.064,s*.502),.058,GOLD,6)
            m.jewel((0,d*.088,s*.502),.046,FIRE,6,1.17)
            glow.jewel((0,d*.116,s*.502),.022,ICE,4,1.29)
        def horn(rows,colors=copper,t=.044):
            limb(s,rows,colors,t)
        horn([(0,.492,.043),(-.046,.598,.049),(-.141,.665,.082),
              (-.244,.614,.062),(-.32,.497,.033),(-.357,.339,.002)])
        horn([(-.028,.667,.003),(-.115,.715,.041),(-.199,.70,.065),
              (-.291,.617,.041),(-.346,.492,.003)],('412127','82442d','e49256'))
        horn([(-.104,.646,.028),(-.13,.554,.044),(-.191,.493,.001)])
        horn([(-.225,.598,.038),(-.224,.524,.028),(-.199,.432,.002)])
        horn([(-.066,.58,.023),(.056,.667,.024),(.084,.736,.004)])
        # Durchbrochene rote Pfeilspitze.
        m.plate([(x,s*z) for x,z in [(-.039,.665),(.026,.697),(.071,.821),
                 (.115,.712),(.182,.681),(.124,.659),(.071,.589),(.03,.649)]],
                 .054,WINE,0,.2,'651328')
        for d in SIDES:
            m.jewel((.071,d*.032,s*.691),.028,RED,4,1.64)
        horn([(-.159,.692,.018),(-.056,.752,.011),(.061,.711,.002)],(EBONY,BRASS,GOLD),.014)
    finish('prayer')


def prism():
    # Lichtzepter – offene Runengabel um ein schwebendes rosafarbenes Prisma.
    begin()
    shaft(-.393,.393,.026,INK,'df4993')
    shaft(-.111,.111,.03,EBONY,'ac6998',True)
    violet=('28182e','503652','bd91b6')
    for s in SIDES:
        ferrule(s,.31,.043,.039,'6b3652','fa76be')
        ferrule(s,.414,.079,.139,'342136','bb4591')
        for x in SIDES:
            limb(s,[(0,.445,.048),(x*.099,.519,.03),(x*.152,.626,.041),
                    (x*.156,.728,.023),(x*.122,.805,.002)],violet,.029)
            # Facettierte Außenklinge mit einem ins Metall eingelassenen Schriftband.
            limb(s,[(x*.228,.387,.001),(x*.177,.5,.049),(x*.169,.624,.057),
                    (x*.196,.738,.036),(x*.264,.856,.002)],violet,.045)
            limb(s,[(x*.176,.543,.025),(x*.102,.542,.021),(x*.062,.497,.002)],
                 (INK,'8d537e','db9bbe'),.019)
            glyphs(x*.17,s*.517,0,s*.051,.015,4,.044)
        # Kantiger Zweifarbkristall mit langem Abschluss und leuchtender Mittelachse.
        limb(s,[(0,.506,.002),(0,.605,.085),(0,.715,.071),(0,.842,.002)],
             ('b52b79','f683c2','ffd0d0'),.059)
        for d in SIDES:
            limb(s,[(0,.512,.001),(-.017,.605,.012),(-.013,.716,.008),(0,.824,.001)],
                 violet,.007,.057*d,glow)
            m.jewel((0,d*.071,s*.443),.036,'ff65c5',4,1.31)
    finish('light')


def lotus():
    # Sonnenzepter – silberne Lotusblätter, irisierender Ring und drei Jadefächer.
    begin()
    jade=('136670','2ec6b5','bfffd4')
    petal=('879ab9','e9f4ff',ICE)
    pink=('922575','dc3d97','ff9cce')
    shaft(-.421,.421,.032,'2b968e','bdffdd')
    shaft(-.103,.103,.033,'145566','90e6c6',True)
    for s in SIDES:
        ferrule(s,.36,.065,.09,'bc2b80','fe68bf')
        ferrule(s,.42,.075,.082,'45abac',ICE)
        for x in SIDES:
            limb(s,[(0,.401,.036),(x*.092,.467,.046),(x*.14,.545,.044),
                    (x*.202,.623,.036),(x*.26,.652,.002)],petal,.043)
            limb(s,[(0,.373,.016),(x*.108,.403,.025),(x*.153,.503,.004)],pink,.016)
            limb(s,[(x*.108,.511,.022),(x*.229,.508,.038),(x*.271,.457,.002)],petal,.023)
            limb(s,[(x*.068,.433,.009),(x*.18,.491,.024),(x*.232,.509,.001)],jade,.016,-.029)
        # Ein geschlossener, facettierter Reif mit rosafarbenem Lichtsaum.
        rings=[]
        for k in range(16):
            a=math.tau*k/16
            rings.append(m.loop([((.125+r)*math.cos(a),y,s*(.587+(.104+r)*math.sin(a)))
                                 for r,y in [(.038,0),(.026,.031),(-.012,.037),(-.033,.02),
                                             (-.033,-.02),(-.012,-.037),(.026,-.031)]]))
        for i,ring in enumerate(rings):
            m.bridge(rings[i-1],ring,lambda j: [pink[2],pink[1],pink[0],'621050',pink[0],pink[1],pink[2]][j])
        for d in SIDES:
            limb(s,[(-.123,.628,.004),(-.063,.59,.023),(.006,.582,.029),
                    (.089,.602,.025),(.146,.676,.002)],('223179','4966ae','a3d8ff'),.016,d*.046)
            glow.jewel((0,d*.061,s*.59),.022,ICE,4,1.32)
        # Drei Fächer mit klar getrennten Spitzen.
        for j in (-1,0,1):
            limb(s,[(j*.039,.656,.009),(j*.105,.721,.054),(j*.148,.787,.058),
                    (j*.196,.829 if j else .922,.003)],jade,.025,.013*abs(j))
            for d in SIDES:
                limb(s,[(j*.055,.692,.002),(j*.115,.743,.032),
                        (j*.174,.798 if j else .863,.001)],petal,.009,.013*abs(j)+.025*d)
        m.jewel((0,0,.686*s),.052,'114788',7)
    finish('sun')


def phoenix():
    # Morgenröte – vergoldete Doppellanze, Rubinherzen und gestaffelte Schwingen.
    begin()
    gold=('874021','e39836','ffe296')
    flame=('692038','c12343','f87946')
    shaft(-.451,.451,.026,INK,GOLD)
    shaft(-.115,.115,.03,'54222b',BRASS,True)
    for s in SIDES:
        ferrule(s,.297,.046,.048,BRASS,LIGHT)
        ferrule(s,.387,.063,.145,'732f2c',GOLD)
        ferrule(s,.579,.085,.251,WINE,BRASS)
        for x in SIDES:
            # S-förmige goldene Ranken verbinden Griff und Federn.
            limb(s,[(0,.273,.015),(x*.061,.358,.023),(x*.058,.443,.026),
                    (x*.11,.532,.023),(x*.105,.609,.026),(x*.032,.71,.021)],gold,.023)
            limb(s,[(x*.04,.477,.03),(x*.135,.461,.032),(x*.187,.387,.002)],gold,.026)
            for i in range(4):
                z=.525+.021*i
                t=.23+.042*i
                limb(s,[(x*.085,z,.012),(x*(t-.11),z-.028,.043),
                        (x*(t-.044),z+.001*i,.029),(x*(t-.016),z+.053+i*.011,.015),
                        (x*t,z+.085+i*.024,.001)],
                     flame if i%2 else ('5c1935','991431','ee5266'),.024,(i-1)*.008)
            limb(s,[(x*.073,.501,.023),(x*.142,.532,.04),
                    (x*.179,.601,.023),(x*.214,.657,.001)],gold,.038)
            for d in SIDES:
                m.jewel((x*.128,.036*d,.533*s),.029,LIGHT,4,1.47)
        m.jewel((0,0,s*.556),.107,BRASS,4,1.33)
        for d in SIDES:
            m.jewel((0,d*.041,s*.556),.096,GOLD,4,1.28)
            m.jewel((0,d*.083,s*.556),.067,'aa0c32',5,1.21)
            glow.jewel((0,d*.125,s*.56),.028,RED,4,1.45)
        ferrule(s,.712,.049,.067,BRASS,LIGHT)
        limb(s,[(0,.715,.028),(0,.788,.058),(0,.961,.001)],('780f2e','f5253b','ff795a'),.043)
        for x in SIDES:
            limb(s,[(0,.74,.018),(x*.078,.769,.029),(x*.109,.742,.002)],gold,.025)
            limb(s,[(0,.72,.014),(x*.049,.797,.017),(x*.032,.871,.002)],gold,.024)
    finish('dawn')


vesper()
prism()
lotus()
phoenix()


# Panzerfäuste. Z verläuft von den Knöcheln zum Ellenbogen, -Y zeigt
# nach außen. Im Spiel werden beide Exemplare am jeweiligen Unterarm ausgerichtet.
def fist_end(key):
    finish(key,lambda x,y,z:(-y,-z,-x))


def cuff(z,r,h,metal,edge,depth=.88):
    m.lathe([(0,0,z+h*t,r*k,r*k*depth,c) for t,k,c in
             [(-1,.89,edge),(-.58,1,metal),(.64,1,edge),(1,.92,metal)]],10,math.pi/10)


def glove(c,trim):
    # Geschlossene Faust mit eingerollten Fingern und separat angesetztem Daumen.
    m.lathe([(0,0,-.116,.091,.077,c),(0,0,-.084,.111,.092,c),
             (0,0,.022,.104,.09,c),(0,0,.076,.085,.081,trim)],10,math.pi/10)
    for i in range(4):
        x=(i-1.5)*.056
        z=-.158+(i-1.5)**2*.008
        m.lathe([(x,.008,z,.023,.052,shade(c,.62)),(x,0,z+.022,.029,.081,c),
                 (x,-.018,-.064,.029,.083,shade(c,.72)),(x,-.017,-.021,.025,.07,c)],6)
        m.rod((x,.081,z+.012),(x,.086,-.072),.026,.028,shade(c,.7),6)
    m.rod((-.088,0,.018),(-.109,.064,-.048),.039,.042,c)
    m.rod((-.109,.064,-.048),(-.051,.095,-.08),.042,.029,c)
    cuff(.029,.119,.018,trim,shade(trim,1.4))


def iron_fists():
    # Überlappende rote Lamellen, kräftige Messingwangen und ein dunkler Lederhandschuh.
    begin()
    glove('313335','53302a')
    bronze='d89b61'
    m.lathe([(0,0,.015,.101,.091,'362632'),(0,0,.064,.117,.102,BRASS),
             (0,0,.121,.133,.119,'7f1926'),(0,0,.356,.14,.121,'99232a')],8,math.pi/8)
    cuff(.089,.138,.027,bronze,'ffe7ae')
    cuff(.348,.148,.019,'851c30','f45132')
    for s in SIDES:
        m.plate([(s*x,z) for x,z in [(.092,.044),(.139,.102),(.144,.36),(.099,.352)]],
                .131,bronze,0,.12,LIGHT)
    for j in range(5):
        z=.111+.049*j
        w=.112+j*.004
        # Abgeschrägte Auflagekante, tiefe Schattenfuge und helle Lichtkante.
        y=-.119-j*.003
        slat=[]
        for x,t in [(-w,.46),(-w+.016,1),(w-.016,1),(w,.46)]:
            slat.append(m.loop([(x,y+t*d,z+q) for d,q in
                                [(.048,0),(-.011,0),(-.028,.01),(-.027,.034),(-.015,.045),(.048,.045)]]))
        m.face(slat[0],'98142a')
        m.face(slat[-1],'98142a')
        for k,r in enumerate(slat[1:]):
            m.bridge(slat[k],r,lambda i: ['6e1226','94112b','cf2335','ff6443','881429','702030'][i])
        for s in SIDES:
            x=(w-.019)*s
            m.rod((x,-.132-j*.003,z+.017),(x,-.155-j*.003,z+.017),.014,.011,'79202b',7)
            m.jewel((x,-.154-j*.003,z+.017),.009,bronze,6)
    fist_end('knuckle')


def runic_fists():
    # Flache Silberschiene mit spitzem Blatt, Rubin und goldenen Schriftbändern.
    begin()
    glove('572c28','9b562d')
    brown='512739'
    m.lathe([(0,0,.032,.102,.087,brown),(0,0,.197,.119,.103,'753b2b'),
             (0,0,.346,.131,.112,brown)],10)
    for z,r in [(.067,.126),(.214,.142),(.341,.146)]:
        cuff(z,r,.017,SILVER,ICE)
    leaf=mirror([(0,-.08),(.072,-.011),(.112,.107),(.116,.191),(.085,.232),(0,.247)])
    m.plate(leaf,.049,SILVER,-.105,.075,ICE)
    m.plate([(x*.89,(z-.095)*.9+.095) for x,z in leaf],.015,brown,-.139,.075,GOLD)
    m.plate([(-.124,.233),(-.127,.329),(.127,.329),(.124,.233)],.047,brown,-.107,.11,SILVER)
    for z in (.236,.324):
        m.rod((-.114,-.136,z),(.114,-.136,z),.005,.005,GOLD,5)
    signs=[[(-1,-1),(0,1),(1,-1),(0,-.46),(-1,-1)],[(.8,.85),(-.8,.16),(.8,-.25),(-.6,-.92)],
           [(0,1),(-1,.17),(0,-1),(1,.17),(0,1)],[(-1,.8),(0,0),(1,.8),(0,0),(0,-1)]]
    for i,sign in enumerate(signs):
        x=.056*(i-1.5)
        for a,b in zip(sign,sign[1:]):
            def mark(p): return (x+p[0]*.017,-.138,.281+p[1]*.03)
            glow.rod(mark(a),mark(b),.005,.005,ICE,4)
    for s in SIDES:
        wing([(0,-.044,.001),(s*.047,.016,.009),(s*.082,.116,.008),(s*.077,.191,.004)],
             BRASS,GOLD,LIGHT,.008,-.153)
        m.jewel((s*.083,-.153,.184),.011,GOLD,4,1.44)
        m.jewel((s*.055,-.151,.053),.009,GOLD,4,1.44)
    for r,y,col in [(.087,-.152,'d49932'),(.075,-.171,ICE),(.052,-.188,GOLD),(.045,-.202,RED)]:
        m.jewel((0,y,.108),r,col,4,1.32)
    fist_end('kclaw')


def dragon_fists():
    # Aufgeweiteter Prunkärmel, goldene Drachen und ein Türkiskern im offenen Stahlkäfig.
    begin()
    purple='821057'
    pale='f7e3ae'
    steel='484153'
    m.lathe([(0,0,-.153,.076,.067,'168394'),(0,0,-.113,.119,.101,'40dcd7'),
             (0,0,-.034,.112,.096,'10708a'),(0,0,.026,.097,.085,steel),
             (0,0,.138,.119,.106,purple),(0,0,.335,.167,.144,steel)],10,math.pi/10)
    for z,r,h in [(-.137,.115,.014),(.015,.132,.02),(.119,.149,.019),(.348,.177,.024)]:
        cuff(z,r,h,steel,SILVER)
    for i in range(10):
        a=math.tau*i/10
        x,y=math.sin(a),math.cos(a)*.89
        glow.rod((x*.116,y*.116,.034),(x*.122,y*.122,.098),.012,.013,ICE,5)
    for i in range(4):
        x=(i-1.5)*.064
        y=-.12+abs(x)*.25
        m.rod((x,-.069,.023),(x,y,-.089),.019,.016,steel,6)
        m.rod((x,y,-.089),(x,-.05,-.16),.016,.013,SILVER,6)
        m.jewel((x,y,-.085),.019,ICE,4,1.3)
    for s in SIDES:
        m.rod((s*.106,.032,.011),(s*.134,.03,-.092),.03,.026,ICE,6)
        m.rod((s*.134,.03,-.092),(s*.083,.018,-.155),.026,.018,steel,6)
        m.plate([(s*x,z) for x,z in [(.092,.116),(.15,.128),(.188,.324),(.137,.372),(.092,.327)]],
                .131,SILVER,0,.1,ICE)
    panel=mirror([(0,.101),(.109,.13),(.154,.338),(.136,.363),(0,.347)])
    m.plate(panel,.056,ICE,-.118,.085,SILVER)
    m.plate([(x*.89,(z-.23)*.84+.23) for x,z in panel],.014,purple,-.156,.07,GOLD)
    for s in SIDES:
        # Gezackte Flügel, Hals und Schnauze.
        m.plate([(s*x,z) for x,z in [(.01,.169),(.063,.22),(.077,.271),(.068,.291),(.04,.275),
                 (.029,.286),(.079,.319),(.105,.273),(.098,.234),(.114,.242),(.09,.197),
                 (.058,.211),(.056,.179)]],.008,pale,-.171)
        m.jewel((s*.072,-.176,.298),.008,RED,4)
        m.jewel((s*.126,-.152,.339),.012,'6b5b54',6)
    wing([(0,.129,.001),(0,.209,.015),(0,.296,.009),(0,.335,.002)],BRASS,pale,GOLD,.012,-.175)
    m.jewel((0,-.182,.232),.031,GOLD,4,1.64)
    glow.jewel((0,-.196,.232),.018,AQUA,4,1.65)
    m.lathe([(0,0,-.183,.027,.027,ICE),(0,0,-.168,.063,.063,'129790'),
             (0,0,-.164,.073,.073,GOLD),(0,0,-.148,.09,.09,steel)],8)
    glow.rod((0,0,-.184),(0,0,-.168),.024,.039,AQUA,6)
    fist_end('kdragon')


def chain_link(x,y,z,turn,angle):
    # Schmiedeeiserne, abwechselnd verdrehte ovale Glieder entlang der Kette.
    u,v=math.cos(angle),math.sin(angle)
    c,d=math.cos(turn),math.sin(turn)
    rings=[]
    for i in range(8):
        a=math.tau*i/8
        pts=[]
        for j in range(4):
            t=math.tau*j/4
            r=.0043*math.cos(t)
            p=(.02+r)*math.cos(a)
            q=(.011+r)*math.sin(a)*c-.0043*math.sin(t)*d
            h=(.011+r)*math.sin(a)*d+.0043*math.sin(t)*c
            pts.append((x+p*u-q*v,y+h,z+p*v+q*u))
        rings.append(m.loop(pts))
    for i,ring in enumerate(rings):
        m.bridge(rings[i-1],ring,lambda j: [SILVER,BLUE,'465775',ICE][j])


def skull_fists():
    # Kettenschädel – kantige Knochenmaske, glühende Augen und Stahlstacheln.
    begin()
    glove('292636','595969')
    bone='ffeadc'
    silver='bbc6df'
    m.lathe([(0,0,.002,.112,.088,INK),(0,0,.082,.135,.117,'65445b'),
             (0,0,.21,.157,.128,'8c6474'),(0,0,.302,.13,.117,INK)],10,math.pi/10)
    cuff(.318,.157,.047,'332b42',silver)
    for s in SIDES:
        m.rod((s*.114,0,.323),(s*.186,0,.323),.039,.044,BLUE,5)
        m.rod((s*.186,0,.323),(s*.256,-.006,.323),.044,.001,silver,5)
        m.rod((s*.066,-.108,.322),(s*.089,-.175,.345),.032,.001,ICE,5)
        m.jewel((s*.131,-.073,.315),.022,SILVER,6)
        for i in range(8):
            t=i/7
            chain_link(s*(.154+.045*math.sin(math.pi*t)), -.066-.014*t, .309-.199*t,
                       .28 if i%2 else 1.39,math.atan2(-.199,s*.045*math.pi*math.cos(math.pi*t)))
    crown=mirror([(0,-.043),(.073,-.049),(.081,.016),(.134,.063),(.153,.164),
                  (.139,.246),(.083,.29),(0,.3)])
    m.plate(crown,.099,'c493a6',-.081,.13,'f5c2c3')
    m.plate([(x*.96,(z-.12)*.97+.12) for x,z in crown],.019,bone,-.137,.16,'e3b5bb')
    for s in SIDES:
        socket=[(.026,.093),(.04,.058),(.086,.048),(.114,.077),(.116,.127),
                (.094,.207),(.072,.234),(.049,.207),(.032,.15)]
        m.plate([(s*x,z) for x,z in socket],.009,'170e21',-.157,.16,'793750')
        wing([(s*.074,.078,.001),(s*.071,.112,.016),(s*.066,.164,.002)],
             WINE,RED,'ff623d',.01,-.166)
        glow.jewel((s*.071,-.176,.115),.007,FIRE,4,2.4)
        wing([(s*.016,.178,.002),(s*.032,.224,.014),(s*.088,.257,.012),(s*.14,.193,.001)],
             'c78b9e',bone,ICE,.017,-.15)
    for i in range(4):
        x=(i-1.5)*.042
        tip=-.115 if i in (0,3) else -.088
        m.lathe([(x,-.095,tip,.01,.015,'e9b5b1'),(x,-.11,-.073,.02,.026,bone),
                 (x,-.123,.013,.022,.028,bone)],6)
    m.plate([(0,.055),(-.022,.008),(0,.016),(.022,.008)],.008,'281727',-.159)
    for s in SIDES:
        m.rod((s*.106,-.014,-.028),(s*.112,-.128,-.023),.012,.011,BLUE,6)
        m.jewel((s*.11,-.129,-.023),.014,SILVER,6)
        m.rod((s*.13,-.04,.108),(s*.158,-.085,.108),.016,.01,BLUE,6)
        m.jewel((s*.155,-.084,.109),.012,SILVER,6)
    for i in range(9):
        x=(i-4)*.027
        chain_link(x,-.151+.027*(x/.11)**2,-.051+.028*(x/.11)**2,.18 if i%2 else 1.3,x*4.6)
    fist_end('kskull')


iron_fists()
runic_fists()
dragon_fists()
skull_fists()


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

# ---- Waffen der Elite-Gegner (Stufe 30): je Klasse eine eigene Silhouette ----
def oath():
    # Grabesschwur – Klinge aus Drachenbein, Rippenparier und eine offene Seele im Kern.
    begin()
    bone=('b9a27a','efe2c0','fffbe6')
    teal=('124a45','2a8f7a','9dffe2')
    shaft(-.15,.12,.023,INK,'d8c9a0',True)
    for i in range(5):
        a=math.tau*i/5
        m.jewel((.03*math.cos(a),.03*math.sin(a),-.172),.019,'efe2c0',5,1.6)
    glow.jewel((0,0,-.19),.018,AQUA,4,1.5)
    # Zwei Klingenschalen lassen in der Mitte einen Spalt frei.
    for s in SIDES:
        wing([(s*.034,.13,.026),(s*.05,.32,.036),(s*.043,.56,.031),(s*.062,.78,.036),(s*.03,.97,.02),(s*-.002,1.13,.001)],*bone,.024)
        for i in range(5):
            z=.27+i*.145
            wing([(s*.062,z-.05,.022),(s*(.108-.006*i),z+.012,.018),(s*(.142-.012*i),z+.082,.001)],*bone,.019)
        for i in range(3):
            wing([(s*.012,.142-.02*i,.022),(s*(.092+.02*i),.148-.05*i,.026),(s*(.16-.012*i),.21-.078*i,.018),(s*(.148-.02*i),.30-.09*i,.001)],*(bone if i%2==0 else teal),.034)
    m.plate(mirror([(0,.15),(.02,.24),(.013,.62),(.02,.8),(0,.98)]),.026,'124a45',bevel=.1,edge='2a8f7a')
    glow.plate(mirror([(0,.24),(.009,.36),(.006,.64),(.009,.8),(0,.95)]),.056,AQUA)
    # Drachenschädel als Herz der Parierstange
    m.plate(mirror([(0,.065),(.03,.085),(.055,.14),(.06,.19),(.035,.215),(0,.2)]),.074,'efe2c0',bevel=.16,edge='fffbe6')
    for d in SIDES:
        for s in SIDES:
            m.plate([(s*.014,.13),(s*.036,.148),(s*.032,.172),(s*.014,.16)],.008,INK,d*.047)
            glow.jewel((s*.025,d*.052,.151),.006,AQUA,4)
    finish('oath')


def titan():
    # Titanenspalter – wuchtige Nachtstahlplatte mit versetzten Goldzähnen und glühenden Nieten.
    begin()
    night=('1d2036','3b4160','8f9ac8')
    gold=('8a531c','e8b04a','fff0b0')
    shaft(-.36,.12,.028,INK,'e8b04a',True)
    crest(-.392,.044,GOLD,'ffb648',.03)
    for s in SIDES:
        wing([(0,-.40,.012),(s*.05,-.45,.02),(s*.012,-.51,.001)],*gold,.03)
    path=[(0,.13,.1),(0,.3,.17),(0,.62,.15),(0,.98,.165),(0,1.32,.2),(.02,1.52,.13),(.09,1.7,.002)]
    wing(path,*night,.04)
    m.plate([(-.09,.32),(.09,.32),(.075,.66),(.095,1.02),(.11,1.3),(.0,1.46),(-.11,1.3),(-.095,1.02),(-.075,.66)],.09,'2c2f45',bevel=.1,edge='e8b04a')
    # Versetzte Schneidzähne: links drei, rechts vier
    for s,zs in ((-1,(.44,.82,1.18)),(1,(.3,.62,.98,1.3))):
        for z in zs:
            wing([(s*.12,z-.06,.05),(s*.2,z+.05,.052),(s*.262,z+.2,.001)],*gold,.05)
            wing([(s*.1,z-.03,.03),(s*.165,z+.055,.026),(s*.205,z+.15,.001)],*night,.062)
    for i in range(4):
        z=.42+i*.27
        for d in SIDES:
            m.jewel((0,d*.05,z),.046,GOLD,6)
            glow.jewel((0,d*.072,z),.026,'ffb648',6)
    glow.plate(mirror([(0,.36),(.012,.46),(.008,.9),(.012,1.28),(0,1.4)]),.122,'ffb648')
    for s in SIDES:
        for i in range(3):
            wing([(0,.15,.04),(s*(.12+.02*i),.16-.03*i,.05),(s*(.25-.03*i),.2-.09*i,.034),(s*(.33-.05*i),.33-.17*i,.002)],*(gold if i%2==0 else night),.066)
    crest(.14,.078,GOLD,'ffb648',.07)
    finish('titan')


def azure():
    # Azuras Sternenherz – offene Himmelskugel, in der ein Stern zwischen zwei Mondsicheln schwebt.
    begin()
    y=1.04
    deep=('141a48','2f3f9a','9fc4ff')
    silver=('8ea6cf','e6f1ff',ICE)
    shaft(-.66,y-.24,.023,'26306e','cfe2ff')
    shaft(-.1,.1,.027,INK,'7fc8ff',True)
    for z in (-.5,-.34,.3,.5,.66): crest(z,.026,'cfe2ff','7fc8ff',.016)
    for s in SIDES:
        wing([(0,-.62,.02),(s*.05,-.7,.022),(s*.02,-.82,.001)],*silver,.028)
        # Kelch aus vier Federn
        wing([(0,y-.33,.024),(s*.09,y-.26,.034),(s*.17,y-.13,.022),(s*.16,y-.02,.001)],*deep,.036)
        wing([(0,y-.3,.014),(s*.055,y-.2,.022),(s*.075,y-.12,.001)],*silver,.03)
        # äußere Sicheln
        wing([(s*.10,y-.19,.004),(s*.235,y-.1,.034),(s*.285,y+.06,.044),(s*.235,y+.22,.034),(s*.1,y+.33,.001)],*deep,.034)
        wing([(s*.13,y-.12,.002),(s*.222,y-.03,.016),(s*.238,y+.08,.02),(s*.2,y+.2,.014),(s*.12,y+.27,.001)],*silver,.044)
        m.jewel((s*.285,0,y+.06),.04,'cfe2ff',6)
        m.jewel((s*.285,0,y+.06),.027,'3fa0ff',6,1.5)
        wing([(s*.3,y+.08,.016),(s*.37,y+.17,.02),(s*.39,y+.3,.001)],*silver,.02)
    # Ringe der Himmelskugel (quer zur Sichel)
    for tilt,r in ((.5,.19),(-.62,.215)):
        pts=[(r*math.cos(t),r*math.sin(t)*math.cos(tilt),y+.07+r*math.sin(t)*math.sin(tilt)) for t in [math.tau*i/22 for i in range(23)]]
        for a,b in zip(pts,pts[1:]): m.rod(a,b,.008,.008,'cfe2ff',5)
        m.jewel(pts[5],.022,'ffd98a',5)
    # Der Stern
    for i in range(8):
        a=i*math.pi/4
        r=.15 if i%2==0 else .085
        glow.plate([(.03*math.cos(a+.5),y+.07+.03*math.sin(a+.5)),(r*math.cos(a),y+.07+r*math.sin(a)),(.03*math.cos(a-.5),y+.07+.03*math.sin(a-.5))],.03,ICE)
    glow.jewel((0,0,y+.07),.052,ICE,8,1.2)
    m.jewel((0,0,y-.2),.05,'3fa0ff',6,1.3)
    wing([(0,y+.3,.004),(0,y+.36,.02),(0,y+.47,.001)],*silver,.03)
    finish('azure')


def moonweb():
    # Silkaras Mondsehne – acht gelenkige Spinnenbeine tragen ein leuchtendes Netz.
    begin()
    shaft(-.135,.135,.025,INK,'d8c8ff',True)
    chitin=('1e1634','4a3570','b79cf0')
    silk=('8f86c0','e6dcff','ffffff')
    for s in SIDES:
        # Haupt-Wurfarm: ein großes Bein mit sichtbaren Gelenken
        limb(s,[(0,.1,.03),(-.07,.2,.048),(-.15,.34,.052),(-.13,.47,.036)],chitin,.042)
        limb(s,[(-.14,.44,.034),(-.05,.56,.046),(.07,.67,.036),(.165,.772,.02)],chitin,.036)
        limb(s,[(.13,.74,.018),(.12,.84,.026),(.05,.93,.018),(-.03,.97,.001)],chitin,.03)
        for x,z in ((-.14,.45),(0,.106)):
            m.jewel((x,0,s*z),.05,'d8c8ff',6)
        # drei kürzere Beine, nach vorn abgespreizt
        for i in range(3):
            z=.17+i*.12
            limb(s,[(-.08-.03*i,z,.026),(-.2-.025*i,z+.07-.05*i,.032),(-.26-.02*i,z+.0+.02*i,.022)],chitin,.028)
            limb(s,[(-.25-.02*i,z+.01+.02*i,.022),(-.33-.012*i,z+.05+.05*i,.02),(-.36+.01*i,z+.15+.08*i,.001)],silk,.02)
            m.jewel((-.255-.02*i,0,s*(z+.01+.02*i)),.026,'d8c8ff',5)
        # Netz zwischen Arm und Beinen
        hub=(-.15,.33)
        rays=[(-.02,.2),(-.27,.16),(-.31,.33),(-.27,.52),(-.12,.53),(.0,.44)]
        for q in rays: glow.rod((hub[0],0,s*hub[1]),(q[0],0,s*q[1]),.004,.003,ICE,4)
        for k in (.45,.8):
            ring=[(hub[0]+(x-hub[0])*k,hub[1]+(z-hub[1])*k) for x,z in rays]
            for a,b in zip(ring,ring[1:]+ring[:1]): glow.rod((a[0],0,s*a[1]),(b[0],0,s*b[1]),.003,.003,ICE,4)
        # Mondsichel auf dem Rücken
        limb(s,[(-.06,.56,.002),(-.15,.6,.028),(-.2,.7,.034),(-.17,.81,.024),(-.08,.87,.001)],silk,.03)
        for d in SIDES:
            m.jewel((-.15,d*.042,s*.33),.044,'4a3570',6,1.3)
            glow.jewel((-.15,d*.07,s*.33),.024,ICE,6,1.4)
        nock(s,.772,SILVER,'d8c8ff')
    finish('moonweb')


def worldtree():
    # Licht des Weltenbaums – verflochtene Äste, frische Blätter und eine Knospe aus Licht.
    begin()
    bark=('4a2c18','8a5a32','d9a366')
    leaf=('2f7a3c','6fd06a','e2ffb0')
    shaft(-.36,.36,.024,'6b4226','d9a366')
    shaft(-.105,.105,.031,'4a2c18','9be08a',True)
    for s in SIDES:
        # zwei Äste winden sich um den Schaft
        for k in (0,math.pi):
            pts=[(.042*math.cos(t+k),.042*math.sin(t+k),s*(.13+.034*i)) for i,t in enumerate([i*.95 for i in range(9)])]
            for a,b in zip(pts,pts[1:]): m.rod(a,b,.014,.013,'8a5a32',5)
        ferrule(s,.4,.052,.05,'8a5a32','e8c060')
        for x in SIDES:
            limb(s,[(0,.4,.03),(x*.09,.47,.034),(x*.165,.57,.03),(x*.17,.68,.022),(x*.1,.77,.014),(x*.06,.8,.001)],bark,.036)
            limb(s,[(x*.12,.5,.022),(x*.22,.52,.024),(x*.29,.6,.014),(x*.3,.69,.001)],bark,.026)
            limb(s,[(x*.16,.64,.014),(x*.23,.72,.016),(x*.21,.83,.001)],bark,.02)
            # Blätter an den Astspitzen
            for px,pz,dx,dz,w in ((.3,.68,.06,.1,.03),(.27,.58,.1,.02,.028),(.21,.8,.05,.1,.03),(.1,.76,-.02,.11,.026),(.2,.52,.05,-.08,.024)):
                limb(s,[(x*px,pz,.003),(x*(px+dx*.5),pz+dz*.5,w),(x*(px+dx),pz+dz,.001)],leaf,.012)
            m.jewel((x*.165,.0,s*.585),.026,'ffd27a',5)
        # Knospe
        for j in (-1,0,1):
            limb(s,[(j*.03,.5,.012),(j*.07,.57,.03),(j*.055,.67,.02),(j*.02,.74,.001)],leaf,.03,.022*(1-abs(j)))
        glow.jewel((0,0,s*.6),.062,'b6ff9a',8,1.45)
        for d in SIDES: glow.jewel((0,d*.04,s*.6),.03,ICE,6,1.6)
        for i in range(3): glow.jewel(((i-1)*.12,0,s*(.86+.03*(1-abs(i-1)))),.012,ICE,4,1.4)
    finish('worldtree')


def quake_fists():
    # Grollfäuste – Bernsteinfels in Bronzebändern, mit glühenden Spalten und Kristallzacken.
    begin()
    glove('2f2430','8a4a22')
    rock='8d5a30'
    amber='ffa53a'
    m.lathe([(0,0,.0,.106,.092,'3a2a3a'),(0,0,.07,.136,.118,rock),(0,0,.2,.168,.146,'c9803a'),
             (0,0,.3,.158,.136,rock),(0,0,.36,.14,.12,'3a2a3a')],7,.3,True)
    for z,r in ((.045,.13),(.352,.158)): cuff(z,r,.022,'a5672c','ffd98a')
    # Felsplatten auf dem Handrücken, dazwischen Glut
    for i,(x,z,w,h) in enumerate(((-.064,.11,.056,.07),(.058,.13,.06,.082),(-.052,.24,.062,.066),(.07,.262,.05,.056),(0,.03,.07,.044))):
        k=.012*(i%2)
        m.plate([(x-w,z-h*.6),(x-w*.3,z-h),(x+w*.8,z-h*.75),(x+w,z+h*.4),(x+w*.2,z+h),(x-w*.8,z+h*.7)],.07,shade('c9803a',1-.12*(i%3)),-.142-k,.2,'ffd9a0')
    for a,b in (((-.005,.06),(.0,.33)),((-.12,.175),(.0,.18)),((.0,.2),(.13,.2)),((-.08,.06),(-.005,.08))):
        glow.rod((a[0],-.158,a[1]),(b[0],-.158,b[1]),.011,.008,LIGHT,5)
    # Knöchel aus Stein, Kristalle am Unterarm
    for i in range(4):
        x=(i-1.5)*.058
        m.jewel((x,-.075,-.115+abs(i-1.5)*.012),.044,rock,6,1.1)
        m.rod((x,-.09,-.13),(x*1.15,-.13,-.2),.026,.002,'ffd9a0',5)
        glow.jewel((x,-.118,-.112),.012,LIGHT,4)
    for s in SIDES:
        for j in range(3):
            m.rod((s*.13,-.03+.035*j,.13+.08*j),(s*(.235-.02*j),-.07+.04*j,.24+.1*j),.036,.002,amber if j%2 else 'ffcf7a',5)
        m.plate([(s*u,z) for u,z in [(.1,.06),(.166,.1),(.19,.25),(.16,.35),(.11,.33)]],.13,'a5672c',0,.12,'ffd98a')
    m.jewel((0,-.182,.185),.056,GOLD,6,1.1)
    glow.jewel((0,-.21,.185),.036,LIGHT,6,1.15)
    fist_end('kquake')


oath()
titan()
azure()
moonweb()
worldtree()
quake_fists()

save('waffen')
