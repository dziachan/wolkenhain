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


def bow(key, main, light, trim, stone):
    begin()
    shaft(-.133,.133,.026,EBONY,trim,True)
    ice,storm,elf=key=='cloud',key=='storm',key=='elf'
    h=.65 if key=='hunt' else .79
    for s in SIDES:
        def curve(points, dark, lit, edge, t=.033, y=0):
            wing([(x,s*z,w) for x,z,w in points],dark,lit,edge,t,y)
        curve([(0,.10,.03),(-.085,.211,.052),(-.108,.35,.064),
               (-.065,.51,.063),(.067,h-.082,.04),(.188,h,.005)],main,light,trim)
        curve([(.016,.09,.012),(-.033,.195,.026),(-.064,.34,.02),
               (-.003,.51,.007)],BRASS if not ice else BLUE,trim,LIGHT if not ice else ICE,.021)
        if ice:
            curve([(-.147,.16,.004),(-.035,.304,.034),(-.137,.50,.037),(-.10,.66,.014),(.06,.815,.001)],'628bba',SILVER,ICE)
            curve([(-.083,.27,.01),(-.2,.43,.042),(-.24,.61,.001)],'92b3db',ICE,'ceedff')
            curve([(-.086,.40,.03),(.028,.46,.017),(.11,.59,.001)],BLUE,SILVER,ICE)
        elif storm:
            curve([(-.07,.14,.008),(-.16,.27,.059),(-.198,.43,.038),(-.18,.59,.001)],INK,'483957',RED)
            curve([(-.14,.36,.025),(-.084,.51,.064),(.033,.69,.041),(.245,.838,.001)],'911135',RED,'ff9a68')
            curve([(-.15,.307,.022),(-.20,.365,.035),(-.32,.41,.002)],EBONY,INK,RED)
            for side in SIDES:
                wing([(-.113,s*.273,.004),(-.097,s*.454,.016),(.049,s*.694,.001)],RED,FIRE,RED,.007,side*.037,glow)
        elif elf:
            for k in range(3):
                z=.145+.075*k
                curve([(-.05,z,.02),(-.17,z+.129,.04),(-.20+.052*k,z+.34,.002)],'34826d',light,trim,.02,-.023+k*.02)
        else:
            curve([(-.07,.165,.016),(-.116,.36,.073),(-.054,.536,.059),(.093,h-.023,.004)],BRASS,'b64d24',SILVER,.044)
            glyphs(-.112,s*.264,.004,.067*s,.023,4,.047)
        crest(.207*s,.035,trim,stone,.035,-.086)
        curve([(.061,h-.085,.027),(.163,h-.025,.022),(.223,h+.012,.001)],main,trim,ICE,.021)
    # Die Sehne wird am Spielerrig gespannt (client/render/weapons.js).
    for s in SIDES:
        wing([(-.018,s*.112,.019),(-.137,s*.119,.033),(-.218,s*.027,.003)],main,trim,LIGHT if not ice else ICE,.027)
    crest(0,.072,trim,stone,.039,-.126)
    finish(key)


bow('hunt','592838','bf542b',GOLD,'ff8c22')
bow('elf','285247','c2ffdb',LIGHT,'42ffa3')
bow('storm',INK,WINE,RED,'ff5829')
bow('cloud','497bba','bbe6fc',ICE,AQUA)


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
