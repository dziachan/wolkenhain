"""Wolkenhain – Schnittmuster in der A-Pose von basis.glb.
blender -b -P tools/blender/armor.py
Reines Rot/Grün sind Stoff-/Besatzmasken für die Gegenstandsfarben.
Die übrigen Farben sind fest (Leder, Edelsteine und poliertes Metall).
"""
import math
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from forge import Mesh, save, clear, shade
from masquerade import costumes as masquerade

clear()
MAIN, TRIM = (1,0,0), (0,1,0)
GOLD, LIGHT, BRONZE = 'dfa241','ffe6a1','854520'
STEEL, SILVER, INK, SOFT = '81869c','d8e6ff','201c33','343249'
LEATHER, RED, CYAN, IVORY = '63332a','b12637','22dffe','fff2cd'
SIDES=(-1,1)


def rings(m,rows,n=12):
    m.lathe([(0,y,z,w,d,col) for z,w,d,y,col in rows],n,math.pi/n)


def badge(m,x,y,z,r,col,trim=GOLD):
    m.plate([(x,z+r*1.5),(x+r,z),(x,z-r*1.5),(x-r,z)],.016,INK,y,.28,trim)
    m.jewel((x,y+math.copysign(.012,y),z),r*.63,col,4,1.48)


def feather(m,x,y,z,s,w,h,c,edge):
    m.plate([(x,z),(x+s*w*.56,z+h*.22),(x+s*w,z+h),
             (x+s*w*.24,z+h*.56+.029),(x,z+.045)],.027,c,y,.17,edge)


def seam(m, profile, rows, fabric, piping, gap=.006, side=-1):
    """Eingefasste Stoffbahn. Zeilen von unten nach oben: Höhe, linker und rechter Rand."""
    previous=None
    for z,left,right in rows:
        # Gleicher elliptischer Querschnitt wie der Wams, auch an den Schultern.
        for a,b in zip(profile,profile[1:]):
            if a[0]<=z<=b[0]:
                t=(z-a[0])/(b[0]-a[0])
                rx,ry,cy=(p+t*(q-p) for p,q in zip(a[1:4],b[1:4]))
                break
        def point(u):
            x=left+(right-left)*u
            return (x,cy+side*(ry*math.sqrt(1-(x/rx)**2)+gap),z)
        edge=min(.2,.006/(right-left))
        line=m.loop([point(u) for u in (0,edge,.5,1-edge,1)])
        if previous:
            for i,c in enumerate((piping,fabric,shade(fabric,.83),piping)):
                face=[previous[i],previous[i+1],line[i+1],line[i]]
                m.face(face if side<0 else face[::-1],c)
        previous=line


def torso(style):
    heavy=style=='plate'
    monk=style=='gi'
    sailor=style=='mariner'
    coat=style in ('robe','vestment','jacket')
    plain=style in ('shirt','vest')
    vestment=style=='vestment'
    m=Mesh()
    accent=BRONZE if plain else GOLD
    # Taillierter Wams. Die weiche Mitte übernimmt die Wirbelsäulengewichte.
    profile=[(.897,.189,.154,.009,accent),(.92,.186,.153,.009,shade(MAIN,.71)),
             (1.01,.167,.144,.01,MAIN),(1.119,.158,.136,.013,MAIN),
             (1.235,.187,.15,.018,MAIN),(1.316,.206,.15,.023,MAIN),
             (1.384,.176,.125,.032,MAIN),(1.42,.099,.098,.039,INK)]
    rings(m,profile,16)
    if heavy:
        for i in range(3):
            z=1.008+i*.06
            rings(m,[(z,.17+i*.009,.143+i*.005,.008,STEEL),
                     (z+.019,.179+i*.009,.15+i*.005,.008,MAIN),
                     (z+.078,.161+i*.009,.14+i*.005,.008,MAIN)])
    archer=style in ('leather','vest')
    if monk:
        # Nur eine Bahn läuft bis zum Gürtel. Die kurze Seite endet im Überschlag.
        seam(m,profile,[(1.202,-.01,.028),(1.235,-.008,.053),(1.278,.018,.082),
             (1.316,.047,.109),(1.35,.067,.132),(1.384,.081,.144),(1.402,.071,.118)],TRIM,LIGHT)
        seam(m,profile,[(.991,.07,.124),(1.01,.067,.124),(1.066,.045,.104),(1.119,.022,.083),
             (1.178,-.008,.056),(1.235,-.041,.024),(1.278,-.078,-.01),(1.316,-.109,-.041),
             (1.35,-.132,-.068),(1.384,-.144,-.081),(1.402,-.118,-.071)],TRIM,LIGHT,.012)
        badge(m,-.009,-.15,1.235,.023,MAIN)
    else:
        # Revers bis unter den Kragen, nicht bis über die Schulterpanzer.
        for sign in SIDES:
            if plain and sign>0: continue
            for d in SIDES:
                def lapel(rows,col,border,gap=.006):
                    seam(m,profile,[(z,d*l,d*r) if d>0 else (z,d*r,d*l) for z,l,r in rows],
                         col,border,gap,sign)
                if plain or archer:
                    lapel([(1.229,0,.012),(1.265,0,.056),(1.316,.036,.101),
                           (1.364,.062,.133),(1.394,.074,.11)],TRIM,accent)
                else:
                    lapel([(1.186 if heavy else 1.203,0,.015),(1.24,0,.057),
                           (1.287,0,.12),(1.316,.018,.146),(1.363,.062,.152),(1.396,.077,.134)],
                          MAIN if sailor else TRIM,LIGHT if sailor else accent)
                    if sailor or heavy or coat:
                        lapel([(1.248,0,.018),(1.283,.009,.056),(1.316,.047,.099),
                               (1.363,.09,.134),(1.384,.101,.132)],
                              IVORY if sailor else MAIN,LIGHT,.011)
            if not plain and not archer:
                badge(m,0,.018+sign*.168,1.258,.046 if heavy else .034,CYAN if vestment or sailor else TRIM)
    if plain and not archer:
        for z in (1.18,1.11,1.04):
            m.jewel((0,-.13,z),.012,BRONZE,6)
    if archer:
        seam(m,profile,[(.997,.059,.119),(1.01,.054,.114),(1.069,.018,.08),(1.119,-.015,.049),
             (1.169,-.047,.015),(1.235,-.088,-.024),(1.277,-.112,-.05),(1.316,-.134,-.076),
             (1.355,-.151,-.099),(1.385,-.143,-.105)],LEATHER,accent,.014)
        badge(m,-.056,-.145,1.235,.026,LIGHT,accent)
        for i in range(4):
            x=-.126+i*.04
            m.rod((x+.08,.156,1.027),(x,.185,1.445),.008,.008,LEATHER)
            m.rod((x+.01,.185,1.387),(x-.014,.194,1.481),.022,.008,RED)
        m.rod((.052,.168,1.017),(-.051,.193,1.37),.061,.086,LEATHER)
        m.rod((-.048,.193,1.339),(-.052,.193,1.371),.092,.092,accent)
    if sailor:
        for d in SIDES:
            for i in range(3):
                m.jewel((d*.056,-.119,1.065+i*.048),.013,LIGHT)
    collar=RED if style=='shirt' else TRIM
    rings(m,[(1.335,.123,.123,.032,shade(collar,.54)),(1.38,.152,.142,.03,collar),
             (1.425,.145,.131,.03,collar),(1.448,.153,.138,.027,accent if not plain else collar),
             (1.457,.141,.13,.027,collar)])
    m.emit(style+'__Spine1')
    # Koppel mit Rautenverschluss
    m=Mesh()
    rings(m,[(.918,.188,.159,.007,accent),(.935,.195,.162,.007,TRIM if monk else INK),
             (.994,.185,.161,.006,accent),(1.009,.177,.155,.006,accent)])
    for s in SIDES:
        badge(m,0,.008+s*.167,.964,.042,TRIM,accent)
        for x in (-.097,.097):
            m.jewel((x,.008+s*.133,.966),.012,LIGHT,6)
    if monk:
        for i in (0,1):
            x=.064+.045*i
            m.plate([(x,.988),(x+.041,.966),(x+.086,.69+i*.09),(x+.017,.729+i*.09)],.02,TRIM,-.168,.08,GOLD)
    m.emit(style+'__Hips')
    # Pro Bein ein geteilter Schoß, damit die Knie auch beim Sprint frei bleiben.
    m=Mesh()
    wide=monk or style=='shirt' or sailor
    m.lathe([(.147,.006,.492,.087,.09,INK),(.143,.006,.581,.088,.088,SOFT),
             (.13,.004,.694,.102,.107,INK),(.115,.006,.817,.121,.126,INK),
             (.09,.006,.951,.103,.119,INK)],12)
    if wide:
        m.lathe([(.141,.012,.574,.094,.094,IVORY),(.14,.012,.614,.098,.10,INK),
                 (.13,.012,.632,.121,.112,SOFT),(.118,.008,.776,.135,.133,SOFT),
                 (.092,.006,.91,.118,.139,INK)],12)
    if sailor:
        m.lathe([(.141,.012,.563,.095,.103,IVORY),(.141,.012,.611,.126,.118,GOLD),
                 (.137,.012,.63,.143,.138,MAIN),(.129,.012,.763,.149,.153,MAIN),
                 (.101,.01,.937,.109,.138,INK)],10)
        m.plate([(.151,.928),(.241,.904),(.266,.711),(.165,.789)],.203,TRIM,.008,.098,LIGHT)
    if not monk and not sailor:
        length=.36 if vestment else .498 if style=='robe' else .42 if coat else .244 if not plain else .176
        if style=='robe' or vestment:
            # Faltenbahnen in der Seitenansicht, mit einer eingesetzten hellen Borte.
            hem=.949-length
            m.lathe([(.155,.012,hem,.135,.155,accent),(.154,.012,hem+.024,.138,.157,TRIM),
                     (.151,.012,hem+.048,.138,.157,MAIN),(.138,.012,.762,.127,.148,MAIN),
                     (.098,.012,.926,.103,.137,MAIN)],10)
        for sign in SIDES:
            y=.012+sign*.15
            pts=[(.012,.934),(.177,.937),(.227,.955-length),(.142,.858-length),(.043,.914-length)]
            m.plate(pts,.021,MAIN,y,.077,accent)
            if not plain:
                m.plate([(.112,.919),(.169,.915),(.172,.972-length),(.14,.926-length),(.099,.97-length)],
                        .012,TRIM,y+sign*.017,.1,accent)
                badge(m,.137,y+sign*.027,.983-length,.024,TRIM)
        m.plate([(.173,.927),(.23,.897),(.248,.98-length),(.17,.921-length)],.244,shade(MAIN,.76),.008,.085,accent)
    m.emit(style+'__UpLeg')


def pauldron(style):
    m=Mesh()
    plate=style=='plate'
    light=style in ('shirt','vest','gi')
    holy=style=='vestment'
    wizard=style=='robe'
    scale=1.09 if plate or holy else .77 if light else .93
    metal=BRONZE if light else GOLD
    # Gewölbte Schulterkappe mit farbiger Einfassung
    rings(m,[(-.089,.116,.107,0,metal),(-.062,.146,.138,0,TRIM),(-.028,.138,.135,0,MAIN),
             (.036,.137,.129,0,MAIN),(.095,.091,.092,0,metal),(.11,.052,.061,0,MAIN)],10)
    if not light:
        for sign in SIDES:
            m.plate([(-.088,.065),(.043,.087),(.129,.038),(.091,-.083),(.017,-.12),(-.089,-.052)],
                    .032,TRIM,sign*.109,.135,metal)
            badge(m,.021,sign*.135,0,.037,MAIN)
        count=3 if holy or plate else 2
        for i in range(count):
            if holy:
                # Auffächernde Flügel mit dreifach gestaffelter Goldkante.
                feather(m,.056,.003-i*.017,.026-i*.026,1,.247-i*.016,.32-i*.093,IVORY,GOLD)
            elif not wizard:
                feather(m,.055,-.032+i*.038,.026-i*.041,1,.158-i*.012,.129-i*.048,MAIN,GOLD)
        if plate:
            m.plate([(-.085,.06),(.02,.155),(.13,.159),(.161,.041),(.069,-.024)],.17,MAIN,.01,.16,LIGHT)
        if wizard:
            # Nach außen schwebendes Kristallmotiv mit gegenläufigen Zacken.
            for i in (-1,1):
                feather(m,.062,0,.026,1,.147,.13*i+.093,MAIN,GOLD)
            m.jewel((.173,-.023,.074),.049,'9f52ee',4,1.78)
            m.jewel((.17,-.057,.091),.016,LIGHT,4,1.41)
    def shoulder(x,y,z):
        return (.193+x*scale,.039+y*scale,1.307+z*scale-x*.43*scale)
    # Ärmel entlang des Oberarmknochens der Ruhepose, unabhängig von der Kappengröße.
    # Der Saum reicht über den Ellbogen in die separat bewegliche Manschette.
    m.vertices=[shoulder(*p) for p in m.vertices]
    prev=None
    for t,r,color in [(.047,.075,MAIN),(.121,.079,MAIN),(.164,.072,TRIM),
                      (.178,.071,shade(MAIN,.7)),(.227,.068,shade(MAIN,.56)),(.279,.055,INK)]:
        row=[]
        for i in range(10):
            a=math.tau*i/10
            u=r*math.cos(a)
            row.append((.134+.614*t+.79*u,.044+r*math.sin(a),1.336-.79*t+.614*u))
        line=m.loop(row)
        if prev:
            m.bridge(prev,line,last)
        else:
            m.face(line,MAIN)
        prev,last=line,color
    m.face(prev[::-1],INK)
    m.emit(style+'__Arm')

    # Zusätzliche Silhouette der höchsten Prunkstufe, falls kein Setwappen getragen wird.
    m=Mesh()
    if plate:
        for i in range(3):
            feather(m,.036,.014-i*.035,.064-i*.025,1,.179-i*.014,.179-i*.044,TRIM,GOLD)
        badge(m,.067,-.136,.056,.046,CYAN)
    elif style=='leather' or style=='vest':
        for i in range(3):
            x=.093+i*.047
            m.plate([(x-.04,.031),(x+.012,.112),(x+.063,.196-.048*i),(x+.042,.068)],
                    .035,MAIN,-.059-i*.021,.134,TRIM)
        badge(m,.074,-.134,.032,.039,'38d9a1')
    elif style=='gi':
        # Sonnenwappen am Gi des Meisters
        for i in range(3):
            m.rod((-.025,.01,.071),(.084+i*.047,-.045,.187-i*.072),.044,.002,TRIM,5)
        badge(m,.014,-.106,.013,.064,RED)
    elif holy:
        badge(m,.053,-.145,.044,.05,CYAN,LIGHT)
    elif wizard:
        for i in range(3):
            m.jewel((.08+.063*i,-.102,.138-.041*i),.038-.006*i,'b978ff',4,1.95)
        badge(m,.057,-.144,.035,.038,'8d53da')
    m.emit(style+'__Finery',shoulder)
    m=Mesh()
    r=.09 if plate else .08
    if wizard or holy:
        rings(m,[(-.115,.137,.137,0,GOLD),(-.094,.139,.139,0,TRIM),(-.066,.118,.118,0,MAIN),
                 (.066,.076,.076,0,MAIN),(.109,.079,.079,0,GOLD)])
    else:
        rings(m,[(-.129,.065,.065,0,INK),(-.097,.071,.071,0,metal),(-.077,.072,.072,0,MAIN),
                 (.058,r,r,0,TRIM),(.086,r+.005,r+.005,0,metal),(.098,r,r,0,shade(MAIN,.6)),(.122,.07,.07,0,INK)])
    if not light:
        badge(m,0,-.081,.016,.028,TRIM)
    m.emit(style+'__ForeArm',lambda x,y,z:(.375+x*.747-z*.665,.022+y+.16*z,1.049+x*.665+z*.747))


def boots(high):
    style='sabatons' if high else 'boots'
    metal=GOLD if high else BRONZE
    m=Mesh()
    # Überlappende Manschette an beiden Seiten des Fußgelenks.
    rings(m,[(.086,.073,.076,.04,MAIN),(.134,.082,.084,.045,MAIN),(.215,.082,.086,.049,MAIN),
             (.33,.091,.089,.047,MAIN),(.432,.102,.101,.027,TRIM),(.452,.107,.107,.023,metal),
             (.469,.115,.115,.017,shade(MAIN,.7)),(.491,.116,.115,.011,MAIN),
             (.527,.11,.109,.008,metal),(.54,.107,.106,.007,INK)])
    if high:
        m.plate([(0,.188),(.071,.369),(.088,.507),(0,.569),(-.088,.507),(-.071,.369)],
                .029,MAIN,-.059,.12,metal)
        m.plate([(0,.293),(.046,.45),(0,.528),(-.046,.45)],.018,TRIM,-.084,.12,metal)
        badge(m,0,-.102,.473,.036,TRIM)
        feather(m,.055,0,.396,1,.109,.164,MAIN,metal)
    else:
        for z in (.207,.386):
            m.rod((0,.042,z),(0,.042,z+.034),.101,.103,LEATHER,12)
            badge(m,.02,-.059,z+.017,.02,TRIM,metal)
    m.emit(style+'__Leg',lambda x,y,z:(x+.212-.119*z,y,z))
    m=Mesh()
    # Abgerollte Kappe mit abgesetzter Sohle, in Richtung der Zehen gedreht
    rings(m,[(.008,.096,.183,-.052,INK),(.022,.114,.20,-.052,INK),
             (.047,.115,.202,-.052,metal),(.056,.116,.201,-.052,STEEL if high else MAIN),
             (.104,.111,.184,-.052,MAIN),(.137,.092,.147,-.028,MAIN),
             (.16,.08,.102,.018,INK),(.197,.075,.081,.037,MAIN)])
    if high:
        rings(m,[(.051,.117,.10,-.158,STEEL),(.081,.116,.10,-.158,'acbacf'),
                 (.118,.098,.091,-.15,metal),(.13,.083,.073,-.131,STEEL)],10)
    m.rod((-.081,-.084,.134),(.081,-.084,.134),.018,.018,metal,6)
    m.emit(style+'__Foot',lambda x,y,z:(x+.204-y*.129,y,z))


for style in ('shirt','vest','jacket','mariner','gi','plate','robe','leather','vestment'):
    torso(style)
    pauldron(style)
boots(True)
boots(False)

# Besondere Schulterstücke der Beutesets
for style in ('nachtfels','sturm','wolf','sporen','kiesel','puschel','irrlicht'):
    m=Mesh()
    if style=='nachtfels':
        # Masken mit Schläfenhörnern
        rings(m,[(-.09,.052,.059,0,IVORY),(-.04,.081,.099,0,IVORY),(.03,.116,.108,0,IVORY),
                 (.091,.092,.084,0,IVORY),(.128,.041,.045,0,IVORY)],9)
        for s in SIDES:
            m.jewel((s*.044,-.094,.013),.034,INK,6)
            m.jewel((s*.044,-.119,.013),.014,'bf3cff',4)
        for i in (-1,0,1):
            m.rod((i*.027,-.062,-.037),(i*.028,-.062,-.093),.017,.01,IVORY,5)
        feather(m,.058,0,.045,1,.161,.163,INK,TRIM)
    elif style=='sturm':
        for k in range(3):
            feather(m,0,.026*k,.039-k*.043,1,.232-k*.026,.157-.029*k,INK,CYAN)
        badge(m,.027,-.032,.02,.055,CYAN,SILVER)
    elif style=='wolf':
        for i in range(5):
            x=.032*i
            m.rod((x,0,.08-i*.018),(x+.042,-.028,-.055-i*.017),.05,.003,IVORY,6)
        badge(m,.039,-.062,.055,.038,RED)
    elif style=='sporen':
        for i in range(2):
            x=.11*i
            m.rod((x,0,-.013),(x,0,.098-i*.044),.037,.028,IVORY)
            m.jewel((x,0,.104-i*.044),.084-i*.015,RED,9,.78)
            m.jewel((x,-.054+i*.008,.109-i*.044),.019,IVORY,6)
    elif style=='kiesel':
        for i in range(3):
            m.jewel((i*.052,0,.066-i*.051),.073,STEEL,5,1.1)
            m.jewel((i*.052,-.05,.066-i*.051),.022,'ff630f',4)
    elif style=='irrlicht':
        for i in range(3):
            m.jewel((i*.067,-.01,.102-i*.04),.054-i*.009,TRIM,5,1.95)
    else:
        for i in range(3):
            m.jewel((i*.052,-.02,.051-i*.038),.068,IVORY,9)
    m.emit(style+'__Crest',lambda x,y,z:(x+.218,y-.065,z+1.314))

# Der Rücken bleibt auch aus der Spielkamera erkennbar.
m=Mesh()
for s in SIDES:
    m.plate([(0,.407),(s*.127,.465),(s*.315,.307),(s*.176,1.364),(0,1.365)],.022,MAIN,0,.055,GOLD)
    feather(m,.012*s,-.022,.932,s,.159,.229,TRIM,LIGHT)
    feather(m,.016*s,-.022,.91,s,.146,.094,TRIM,LIGHT)
    m.plate([(s*.03,.51),(s*.133,.62),(s*.256,.454),(s*.117,.562)],.012,TRIM,-.022)
badge(m,0,-.041,.969,.061,TRIM)
# Auflage am Nacken, Seitenfalten und ausgeschlagener Saum
for s in SIDES:
    m.rod((s*.113,.022,1.358),(s*.115,.117,1.371),.038,.052,MAIN)
    m.jewel((s*.102,-.019,1.315),.032,GOLD)
    m.plate([(s*.107,1.345),(s*.187,1.301),(s*.341,.367),(s*.246,.434)],
            .024,shade(MAIN,.55),.012,.07,GOLD)
m.emit('cape__Back',lambda x,y,z:(x,.165+(1.37-z)*.212-y,z))

# Geschlossene Lederhandschuhe um den tatsächlichen Griffpunkt einer Waffe.
m=Mesh()
rings(m,[(-.069,.048,.045,0,INK),(-.046,.068,.061,0,LEATHER),
         (.03,.07,.066,0,LEATHER),(.062,.051,.056,0,INK)])
for i in range(4):
    z=-.043+.029*i
    m.rod((.004,-.05,z),(-.054,-.031,z),.018,.016,'ad6644',6)
m.rod((-.045,.029,.045),(-.061,-.032,.016),.025,.018,'874330')
m.emit('grip__Glove')

# Sturmhelm und die Hörnerkrone von Nachtfels
for key in ('helm','bonecrown'):
    m=Mesh()
    dark=key=='bonecrown'
    c=INK if dark else MAIN
    rings(m,[(1.756,.237,.245,.023,GOLD),(1.786,.246,.246,.023,c),
             (1.879,.20,.205,.023,c),(1.933,.145,.154,.023,c),
             (1.968,.039,.041,.023,c)],14)
    for s in SIDES:
        m.plate([(s*.018,1.729),(s*.156,1.764),(s*.191,1.865),(s*.049,1.809),(0,1.858)],.028,c,-.174,.134,GOLD)
        if dark:
            m.lathe([(s*.198,0,1.779,.063,.071,BRONZE),(s*.256,0,1.814,.071,.061,IVORY),
                     (s*.319,-.02,1.897,.047,.045,IVORY),(s*.327,-.049,1.966,.023,.023,IVORY),
                     (s*.299,-.095,2.053,.002,.002,IVORY)],8)
        else:
            for i in range(3):
                feather(m,s*.181,-.059+.052*i,1.78-i*.017,s,.122-i*.011,.158-i*.022,TRIM,SILVER)
    badge(m,0,-.227,1.795,.052,TRIM)
    m.emit(key+'__Head')

m=Mesh()
rings(m,[(1.737,.252,.252,.026,INK),(1.755,.259,.26,.026,TRIM),
         (1.778,.257,.259,.026,MAIN),(1.817,.268,.268,.026,GOLD),
         (1.836,.251,.251,.026,MAIN),(1.906,.19,.208,.023,MAIN),
         (1.951,.119,.145,.024,MAIN),(1.966,.04,.05,.024,INK)],16)
for s in SIDES:
    for i in range(3):
        m.plate([(s*(.04+i*.053),1.767),(s*(.077+i*.053),1.77),
                 (s*(.098+i*.051),1.824),(s*(.061+i*.051),1.824)],.018,TRIM,-.238+i*i*.01,.12,BRONZE)
badge(m,0,-.247,1.79,.047,CYAN)
m.emit('cap__Head')

# Beutesets und Kostüme. Der Rumpf folgt der Wirbelsäule, Schöße und Ärmel
# drehen einzeln mit den Gliedmaßen. Alle Schnitte schließen an denselben Bund an.
COSTUMES = ('street','panda','festival','elf')
SETS = ('sturm','nachtfels','wolf','sporen','kiesel','puschel','irrlicht')
SNOW, MINT, PURPLE = 'fffafa','65f7f1','af53e5'


def tufts(m,z,rx,ry,r,depth,count,col):
    for i in range(count):
        a=math.tau*i/count
        x,y=rx*math.sin(a),ry*math.cos(a)
        m.rod((x,y+.018,z),(x*1.17,y*1.19+.016,z-depth*(1+.18*(i%2))),r,.003,col,6)


def coat(style):
    m=Mesh()
    roomy=style in ('street','panda','puschel')
    r=.034 if roomy else 0
    base=INK if style=='nachtfels' else MAIN
    edge=SILVER if style in ('sturm','nachtfels','wolf') else GOLD
    profile=[(.894,.19+r,.16+r,.009,base),(.968,.19+r,.16+r,.007,base),
             (1.092,.17+r,.143+r,.013,base),(1.239,.193+r,.154+r,.018,base),
             (1.319,.207+r,.157+r,.021,base),(1.388,.176,.134,.023,base),
             (1.423,.105,.106,.031,INK)]
    rings(m,profile,16)

    # Eingefasste Flügel auf dem Brustpanzer, bis zur Schulter abgerundet.
    def wing(direction,rows,c,border,gap):
        seam(m,profile,[(z,l,h) if direction>0 else (z,-h,-l) for z,l,h in rows],c,border,gap)

    def strap(direction,c,border):
        wing(direction,[(.991,-.138,-.079),(1.04,-.117,-.055),(1.092,-.088,-.023),
             (1.145,-.057,.011),(1.19,-.026,.041),(1.239,.009,.074),(1.28,.037,.103),
             (1.319,.067,.131),(1.358,.088,.15),(1.388,.101,.144)],c,border,.012+.004*direction)

    if style=='sturm':
        # Stromlinienförmiger Kürass mit doppelter Flügelkante und Blitz.
        for k in range(3):
            z=1.025+.078*k
            rings(m,[(z,.156+k*.012,.15,.014,STEEL),(z+.018,.173+k*.012,.157,.014,SNOW),
                     (z+.092,.182+k*.012,.158,.014,IVORY)])
        for s in SIDES:
            wing(s,[(1.121,0,.013),(1.19,0,.092),(1.239,0,.149),(1.279,0,.17),
                    (1.319,.052,.175),(1.362,.113,.166),(1.388,.144,.158)],SNOW,STEEL,.021)
            wing(s,[(1.174,0,.014),(1.211,0,.065),(1.239,0,.102),(1.279,.036,.145),
                    (1.319,.087,.16),(1.362,.143,.157)],TRIM,SILVER,.029)
            wing(s,[(1.202,0,.013),(1.239,.004,.064),(1.279,.059,.106),
                    (1.319,.114,.13)],MAIN,SILVER,.035)
            # Zwei schmale Windschnüre, die hinter dem Rücken auseinanderlaufen.
            m.lathe([(s*.37,.37,.57,.004,.006,SILVER),(s*.32,.32,.685,.057,.015,TRIM),
                     (s*.243,.303,.853,.065,.016,TRIM),(s*.159,.203,1.256,.058,.022,TRIM),
                     (s*.056,.158,1.41,.054,.03,SILVER)],6)
        badge(m,0,-.174,1.262,.055,CYAN,INK)
        rings(m,[(1.36,.134,.127,.017,TRIM),(1.413,.155,.156,.022,SNOW),(1.44,.151,.149,.023,TRIM)])
    elif style=='nachtfels':
        # Knochenbögen, violette Seele und hoher, gespaltener Kragen.
        for s in SIDES:
            for i in range(4):
                z=1.006+i*.076
                w=.135+i*.011
                wing(s,[(z,0,.024),(z+.026,0,w*.51),(z+.055,w*.22,w*.8),
                        (z+.079,w*.5,w),(z+.12,w-.016,w)],IVORY,STEEL,.012)
            m.plate([(0,1.255),(s*.273,1.543),(s*.252,1.306),(s*.135,1.177)],.057,MAIN,.134,.13,PURPLE)
        m.plate([(0,1.395),(.045,1.311),(0,.981),(-.045,1.311)],.033,STEEL,-.17,.23,SILVER)
        badge(m,0,-.196,1.281,.066,PURPLE,INK)
    elif style in ('wolf','kiesel'):
        for s in SIDES:
            strap(s,LEATHER,BRONZE)
            if style=='kiesel':
                for k in range(3):
                    m.jewel((s*(.071+.006*k),-.134,1.093+.11*k),.093,STEEL,5,.88)
        if style=='wolf':
            tufts(m,1.364,.165,.141,.069,.17,14,IVORY)
            tufts(m,1.41,.144,.139,.058,.095,14,'f7faf6')
        badge(m,0,-.181,1.243,.053,RED if style=='wolf' else 'ff8425',edge)
    elif style in ('sporen','elf','festival','irrlicht'):
        trim=RED if style=='elf' else TRIM
        for s in SIDES:
            if style=='festival':
                strap(s,IVORY,RED)
                m.plate([(0,.991),(s*.192,.887),(s*.209,1.155),(0,1.061)],.102,TRIM,.207,.15,RED)
            else:
                wing(s,[(1.145,0,.014),(1.19,0,.078),(1.239,0,.123),(1.279,.022,.143),
                        (1.319,.067,.155),(1.36,.121,.152),(1.388,.14,.151)],trim,IVORY,.008)
                wing(s,[(1.19,0,.014),(1.239,0,.061),(1.279,.038,.093),
                        (1.319,.087,.116),(1.348,.116,.127)],MAIN,edge,.015)
        if style=='festival':
            rings(m,[(.957,.188,.164,.012,TRIM),(1.045,.187,.18,.012,TRIM),(1.129,.176,.161,.018,GOLD)])
        else:
            badge(m,0,-.156,1.222,.047,trim)
            rings(m,[(1.364,.14,.132,.02,trim),(1.421,.164,.149,.017,TRIM),(1.437,.151,.147,.019,IVORY)])
    elif style=='street':
        # Kapuze mit Zugbändern, Bauchtasche und gesticktem Stern.
        rings(m,[(1.297,.14,.17,.082,INK),(1.369,.207,.199,.049,TRIM),
                 (1.428,.181,.172,.037,MAIN),(1.452,.155,.161,.022,MAIN)])
        m.plate([(-.133,1.019),(-.075,1.139),(.075,1.139),(.133,1.019)],.028,SOFT,-.162,.08,TRIM)
        for s in SIDES:
            m.rod((s*.069,-.143,1.397),(s*.047,-.188,1.203+s*.034),.007,.008,IVORY,6)
        badge(m,.105,-.162,1.274,.036,TRIM,SNOW)
        badge(m,0,.22,1.185,.104,TRIM,IVORY)
    else:
        for i in range(3):
            m.jewel((0,-.179,1.06+i*.098),.023,TRIM,7)
        if style=='panda':
            rings(m,[(1.31,.228,.191,.011,TRIM),(1.38,.202,.176,.017,TRIM),(1.413,.164,.164,.017,TRIM)])
            m.jewel((0,.229,.947),.083,TRIM,9)
        else:
            tufts(m,1.365,.17,.17,.081,.099,12,IVORY)
    m.emit(style+'__Spine1')

    m=Mesh()
    belt=RED if style in ('elf','wolf','sporen') else TRIM if style in COSTUMES else INK
    rings(m,[(.915,.201+r,.169+r,.008,edge if not roomy else belt),
             (.932,.203+r,.17+r,.008,belt),(.992,.193+r,.164+r,.008,belt),
             (1.013,.185+r,.16+r,.008,edge)])
    if not roomy:
        for s in SIDES:
            badge(m,0,.008+s*.176,.963,.047,PURPLE if style=='nachtfels' else TRIM,edge)
    if style=='nachtfels':
        for s in SIDES:
            for i in range(8):
                m.jewel((s*(.022+.026*i),-.17+.001*i*i,.916-.083*math.sin(math.pi*i/7)),.016,SILVER,6)
    if style in ('elf','sporen'):
        for i in range(12):
            a=math.tau*i/12
            x,y=.17*math.sin(a),.145*math.cos(a)
            m.rod((x,y,.923),(x*1.6,y*1.6,.762),.07,.008 if style=='elf' else .058,belt,6)
            if style=='elf': m.jewel((x*1.6,y*1.6,.759),.023,GOLD,7)
    m.emit(style+'__Hips')

    m=Mesh()
    # Basishose – die Beinringe reichen bis unter die Stiefelschäfte.
    r=.031 if roomy else 0
    c=MAIN if style=='panda' else INK
    m.lathe([(.148,.006,.48,.088,.092,c),(.143,.006,.56,.091+r,.095+r,c),
             (.13,.004,.681,.103+r,.113+r,c),(.113,.006,.822,.123+r,.137+r,c),
             (.09,.006,.96,.114+r,.138+r,c)],12)
    if style=='sturm':
        for i in range(2):
            z=.685+i*.105
            m.plate([(.092,z+.067),(.17,z),(.259,z+.088),(.218,z+.198),(.089,z+.149)],.045,SNOW,-.109,.145,STEEL)
            feather(m,.138,-.144,z+.03,1,.12,.132,TRIM,SILVER)
    elif style in ('nachtfels','irrlicht','festival','sporen'):
        long=style in ('nachtfels','irrlicht')
        hem=.459 if long else .677
        color=PURPLE if style=='nachtfels' else TRIM
        m.lathe([(.166,.024,hem,.146,.175,color),(.157,.017,hem+.042,.156,.185,MAIN),
                 (.136,.01,.79,.146,.176,MAIN),(.088,.007,.948,.12,.152,MAIN)],12)
        for side in SIDES:
            if style=='nachtfels':
                for i in range(3):
                    x=.039+.103*i
                    z=.455-.112*i
                    m.plate([(.027+.057*i,.921),(.124+.055*i,.916),(x+.069,z+.17),(x+.036,z),(x-.016,z+.13)],
                            .035,INK,side*(.157+.012*i),.084,STEEL)
                    badge(m,x+.024,side*(.186+.012*i),z+.156,.026,PURPLE,STEEL)
            elif style=='irrlicht':
                feather(m,.115,side*.174,hem-.095,1,.129,.421,TRIM,IVORY)
            elif style=='festival':
                # Die Blüten bleiben am Saum, auch wenn sich die Beine bewegen.
                for i in range(5):
                    a=i*math.tau/5
                    m.jewel((.15+.034*math.cos(a),.017+side*.176,.779+.034*math.sin(a)),.024,'ffddd7',6)
                m.jewel((.15,.017+side*.19,.779),.022,GOLD,7)
            else:
                for i in range(3):
                    m.jewel((.084+.071*i,side*.162,.733+i*.031),.041,IVORY,8)
    elif style=='wolf':
        m.lathe([(.148,.015,.69,.129,.152,LEATHER),(.115,.012,.856,.142,.159,LEATHER),(.09,.007,.95,.117,.127,LEATHER)])
        for i in range(5):
            m.rod((.035+i*.048,-.124,.797),(.046+i*.054,-.138,.614+.035*(i%2)),.051,.004,IVORY,6)
    elif style=='kiesel':
        for i in range(3):
            m.jewel((.132,-.099,.602+.097*i),.112,STEEL,6,.83)
    elif style=='street':
        m.rod((.232,-.077,.896),(.245,-.067,.554),.018,.017,TRIM)
        m.plate([(.102,.782),(.24,.795),(.24,.661),(.102,.642)],.051,SOFT,-.114,.105,STEEL)
    elif style=='elf':
        for i in range(3):
            m.rod((.14,0,.527+i*.098),(.14,0,.572+i*.098),.113,.113,RED,12)
    m.emit(style+'__UpLeg')


def sleeves(style):
    m=Mesh()
    col=TRIM if style=='panda' else MAIN
    # Bouffante Ärmel, Flügel bzw. gezackte Schulterflügel.
    rings(m,[(-.195,.092,.097,0,col),(-.132,.107,.112,0,col),(-.065,.123,.123,0,col),(.025,.128,.129,0,col),
             (.098,.08,.096,0,col),(.114,.042,.054,0,col)])
    if style=='nachtfels':
        for i in range(3):
            x=.097+i*.066
            m.plate([(.016,.039),(x,.192-i*.023),(x+.096,.254-i*.116),
                     (x+.058,.045-i*.079),(.102,-.067)],.066,INK,.048+i*.017,.113,STEEL)
        m.rod((.156,-.032,.105),(.242,-.065,.323),.05,.002,IVORY)
    if style=='sturm':
        for i in range(3):
            feather(m,.02,.03+i*.029,.087-i*.065,1,.294-i*.037,.261-i*.043,SNOW,SILVER)
    if style=='street':
        rings(m,[(-.162,.118,.115,0,TRIM),(-.131,.116,.118,0,TRIM),(-.123,.111,.111,0,MAIN)])
    if style=='festival':
        for i in range(5):
            a=i*math.tau/5
            m.jewel((.05+.037*math.cos(a),-.122,.036*math.sin(a)),.03,IVORY,6)
    m.emit(style+'__Arm',lambda x,y,z:(.193+x*.93,.039+y*.93,1.307+z*.93-x*.43*.93))
    m=Mesh()
    cuff=.139 if style in ('festival','irrlicht') else .09
    edge=IVORY if style in ('elf','wolf','panda','puschel') else TRIM
    rings(m,[(-.148,cuff,cuff,0,edge),(-.102,cuff+.006,cuff+.005,0,col),
             (-.068,cuff,cuff,0,col),(.057,.104,.106,0,col),(.156,.097,.097,0,col)])
    if style in ('sturm','nachtfels','kiesel'):
        m.plate([(-.069,.055),(0,.179),(.069,.055),(.048,-.108),(-.048,-.108)],.04,
                INK if style=='nachtfels' else SILVER,-.09,.135,STEEL)
        badge(m,0,-.119,.043,.039,TRIM,SILVER)
    m.emit(style+'__ForeArm',lambda x,y,z:(.375+x*.747-z*.665,.022+y+.16*z,1.049+x*.665+z*.747))


for style in SETS+COSTUMES:
    coat(style)
    sleeves(style)


def footwear(style):
    m=Mesh()
    accent=IVORY if style in COSTUMES else SILVER
    shaft=INK if style=='street' else TRIM if style=='elf' else MAIN
    rings(m,[(.079,.075,.078,.042,MAIN),(.134,.087,.089,.045,MAIN),
             (.219,.094,.095,.049,accent),(.248,.097,.097,.049,shaft),
             (.339,.094,.096,.043,shaft),(.428,.107,.108,.027,shaft),
             (.479,.111,.111,.011,TRIM),(.519,.112,.111,.009,shaft),(.538,.109,.106,.007,INK)])
    if style=='nachtfels':
        m.plate([(0,.145),(.082,.356),(.103,.497),(0,.617),(-.103,.497),(-.082,.356)],.038,INK,-.067,.13,STEEL)
        for i in range(3):
            z=.292+i*.079
            m.plate([(0,z-.045),(.073,z+.053),(0,z+.025),(-.073,z+.053)],.017,IVORY,-.092,.1,STEEL)
        m.rod((.077,.02,.432),(.167,0,.616),.046,.003,IVORY)
    elif style=='sturm':
        for k in range(3):
            feather(m,.059,-.023+.026*k,.286+.053*k,1,.129+.023*k,.163,SNOW,STEEL)
        m.plate([(.004,.179),(.08,.422),(0,.572),(-.08,.422)],.028,SNOW,-.077,.18,STEEL)
        badge(m,0,-.099,.423,.047,CYAN,SILVER)
    elif style=='elf':
        for k in range(3):
            z=.264+.084*k
            m.rod((0,.042,z),(0,.035,z+.042),.112,.111,RED,12)
    elif style=='street':
        for z in (.154,.195):
            m.rod((-.069,-.049,z),(.069,-.049,z),.014,.014,TRIM,7)
    elif style in ('wolf','panda'):
        tufts(m,.503,.098,.103,.038,.103,11,IVORY if style=='wolf' else TRIM)
    m.emit(style+'__Leg',lambda x,y,z:(x+.212-.119*z,y,z))
    m=Mesh()
    rings(m,[(.008,.098,.186,-.052,INK),(.021,.116,.201,-.052,accent),
             (.056,.116,.204,-.052,MAIN),(.101,.119,.191,-.052,MAIN),
             (.143,.096,.164,-.026,MAIN),(.171,.085,.116,.018,MAIN),(.196,.081,.084,.037,MAIN)])
    if style=='elf':
        m.rod((0,-.187,.088),(0,-.288,.191),.071,.009,MAIN,8)
        m.jewel((0,-.288,.191),.033,GOLD,8)
    elif style in ('nachtfels','wolf','panda'):
        for x in (-.06,0,.06):
            m.rod((x,-.183,.094),(x,-.292+abs(x),.029),.043,.005,IVORY,6)
    else:
        for i in range(3):
            m.rod((-.078,-.162+.036*i,.124+.013*i),(.078,-.162+.036*i,.124+.013*i),.015,.015,TRIM)
    m.emit(style+'__Foot',lambda x,y,z:(x+.204-y*.129,y,z))


for style in ('sturm','nachtfels','wolf')+COSTUMES:
    footwear(style)

# Sportkleidung – beide Schnitte enden an denselben Übergängen wie die übrigen Kostüme.
COAL, SLATE, RUBBER, AMBER = '171c26','445065','262c37','ff961b'
CARGO, PATCH, SCARLET = '3b4134','686449','ed3341'


def sports_tops(ski):
    style='snowboard' if ski else 'hiphop'
    m=Mesh()
    if ski:
        # Gesteppte Kammern, roter Reißverschluss und aufgestellter Kragen.
        profile=[(.906,.222,.184,.008,RED),(.946,.235,.19,.01,MAIN),
                 (.973,.238,.188,.009,TRIM),(1.035,.243,.197,.009,SNOW),
                 (1.084,.228,.186,.012,MAIN),(1.102,.218,.173,.013,MAIN),
                 (1.126,.225,.182,.014,TRIM),(1.205,.242,.199,.018,SNOW),
                 (1.269,.248,.199,.019,MAIN),(1.29,.243,.194,.019,SCARLET),
                 (1.342,.244,.191,.02,MAIN),(1.401,.182,.145,.028,MAIN),
                 (1.431,.109,.106,.03,RED)]
        rings(m,profile,16)
        seam(m,profile,[(p[0],-.032,.032) for p in profile],MAIN,RED,.009)
        seam(m,profile,[(p[0],-.007,.007) for p in profile],COAL,COAL,.012)
        for s in SIDES:
            # Taschen mit Paspeln und Seitenstreifen vorn und hinten.
            for d in SIDES:
                seam(m,profile,[(p[0],min(s*.77*p[1],s*.93*p[1]),max(s*.77*p[1],s*.93*p[1]))
                                for p in profile[1:-2]],MAIN,RED,.008,d)
            m.rod((s*.092,-.184,1.091),(s*.176,-.134,.979),.015,.016,RED,6)
            m.rod((s*.092,-.198,1.091),(s*.176,-.147,.979),.005,.005,STEEL,6)
        rings(m,[(1.321,.187,.178,.044,RED),(1.39,.215,.21,.07,MAIN),
                 (1.439,.211,.207,.064,TRIM),(1.451,.193,.19,.06,TRIM)],14)
        m.rod((0,-.197,1.263),(0,-.191,1.307),.012,.013,SILVER,6)
        # Dreigipfel-Abzeichen auf der Brust
        for i in range(3):
            x=.083+.031*i
            m.plate([(x-.021,1.306),(x,1.342+.017*(i%2)),(x+.016,1.306)],.01,SNOW,-.169+.017*i)
    else:
        # Langes Shirt mit weißem Unterhemd und locker fallender Silberkette.
        rings(m,[(.853,.249,.197,.012,SNOW),(.888,.249,.197,.012,SLATE),
                 (.904,.249,.193,.012,MAIN),(.966,.238,.19,.012,MAIN),
                 (1.102,.206,.167,.015,MAIN),(1.239,.215,.17,.018,MAIN),
                 (1.316,.223,.171,.023,MAIN),(1.384,.181,.14,.026,MAIN),
                 (1.415,.101,.101,.034,COAL)],16)
        rings(m,[(1.381,.139,.129,.03,SLATE),(1.406,.133,.125,.032,COAL),(1.42,.118,.114,.035,COAL)])
        for s in SIDES:
            chain=[(.097,-.061,1.401),(.084,-.127,1.336),(.053,-.156,1.25),(0,-.17,1.146)]
            for a,b in zip(chain,chain[1:]):
                m.rod((s*a[0],*a[1:]),(s*b[0],*b[1:]),.006,.006,SILVER,6)
        m.rod((0,-.159,1.124),(0,-.186,1.124),.051,.051,SILVER,12)
        m.rod((0,-.185,1.124),(0,-.192,1.124),.041,.041,COAL,12)
        m.jewel((0,-.194,1.124),.024,SILVER,4,1.37)
        m.plate([(.098,.901),(.154,.901),(.154,.932),(.098,.932)],.017,AMBER,-.153)
    m.emit(style+'__Spine1')

    m=Mesh()
    belt=COAL if ski else CARGO
    rings(m,[(.837,.218,.17,.006,belt),(.92,.211,.163,.006,belt),(.97,.195,.16,.006,COAL)])
    if not ski:
        chain=[(-.11,-.158,.862),(-.147,-.163,.818),(-.21,-.117,.791),(-.259,-.057,.812),(-.255,.02,.875)]
        for a,b in zip(chain,chain[1:]):
            m.rod(a,b,.009,.009,GOLD,6)
    m.emit(style+'__Hips')

    m=Mesh()
    m.lathe([(.148,.006,.463,.106,.111,COAL if ski else CARGO),
             (.144,.005,.511,.12,.128,belt),(.139,.007,.557,.131,.135,shade(belt,.68)),
             (.138,.004,.604,.125,.134,belt),(.124,.005,.691,.143,.143,belt),
             (.111,.004,.806,.133,.15,belt),(.096,.007,.924,.106,.114,belt)],12)
    if ski:
        m.rod((.234,-.057,.881),(.246,-.035,.554),.012,.013,SLATE)
        m.plate([(.088,.612),(.199,.626),(.213,.51),(.164,.486),(.085,.511)],.041,RUBBER,-.108,.12,COAL)
    else:
        m.plate([(.108,.699),(.22,.706),(.22,.602),(.113,.576)],.047,'50503b',-.12,.086,PATCH)
        m.plate([(.11,.715),(.223,.725),(.222,.69),(.166,.649),(.11,.665)],.021,PATCH,-.146,.11,'ad9052')
        m.jewel((.166,-.163,.674),.014,GOLD,6)
    m.emit(style+'__UpLeg')


def sports_sleeves(ski):
    style='snowboard' if ski else 'hiphop'
    m=Mesh()
    if ski:
        rows=[(-.275,.092,.093,0,RED),(-.24,.103,.106,0,MAIN),(-.204,.108,.11,0,TRIM),
              (-.105,.111,.117,0,TRIM),(-.082,.119,.122,0,MAIN),(.012,.124,.129,0,MAIN),
              (.075,.091,.099,0,SCARLET),(.099,.04,.05,0,MAIN)]
        m.rod((0,-.109,-.21),(0,-.123,-.058),.014,.016,MAIN)
        m.rod((.103,0,-.219),(.117,0,-.067),.018,.017,SCARLET)
    else:
        rows=[(-.21,.102,.107,0,SNOW),(-.195,.106,.11,0,SLATE),(-.176,.108,.112,0,MAIN),
              (-.09,.11,.113,0,MAIN),(.013,.113,.118,0,MAIN),(.077,.071,.089,0,MAIN),
              (.09,.035,.038,0,MAIN)]
    rings(m,rows)
    m.emit(style+'__Arm',lambda x,y,z:(.168+.79*x-.614*z,.04+y,1.304+.614*x+.79*z))
    m=Mesh()
    if ski:
        rings(m,[(-.143,.073,.075,0,COAL),(-.111,.09,.094,0,RED),(-.078,.101,.101,0,MAIN),
                 (-.056,.105,.104,0,TRIM),(.056,.102,.105,0,MAIN),(.089,.108,.107,0,SCARLET),
                 (.147,.097,.098,0,MAIN)])
        m.rod((0,-.097,-.085),(0,-.099,.098),.016,.016,MAIN)
        m.rod((.097,0,-.085),(.099,0,.098),.016,.016,SCARLET)
    else:
        rings(m,[(-.104,.057,.061,0,GOLD),(-.093,.059,.063,0,COAL),(-.062,.061,.064,0,GOLD),
                 (-.052,.059,.061,0,COAL)])
    m.emit(style+'__ForeArm',lambda x,y,z:(.375+x*.747-z*.665,.022+y+.16*z,1.049+x*.665+z*.747))


def shin(x,y,z):
    return (x+.212-.119*z,y,z)


# Bei niedrigen Schuhen bleibt das Hosenbein Teil des Oberteils.
m=Mesh()
rings(m,[(.19,.075,.08,.04,INK),(.329,.093,.101,.046,INK),
         (.396,.096,.107,.04,INK),(.446,.096,.108,.026,INK),(.543,.092,.102,.01,INK)])
m.emit('sock__Cuff',shin)


def sports_boots(ski):
    style='snowboard' if ski else 'hiphop'
    m=Mesh()
    if ski:
        rings(m,[(.082,.076,.086,.04,MAIN),(.149,.095,.098,.039,MAIN),
                 (.19,.1,.104,.04,RED),(.217,.109,.112,.04,COAL),(.24,.106,.11,.04,COAL)])
    else:
        rings(m,[(.073,.074,.079,.04,MAIN),(.148,.088,.091,.043,MAIN),
                 (.196,.091,.093,.041,TRIM),(.217,.093,.096,.043,COAL),(.241,.081,.087,.043,COAL)])
    m.emit(style+'__Leg',shin)
    m=Mesh()
    if ski:
        rings(m,[(.206,.102,.104,.04,COAL),(.264,.122,.125,.039,RUBBER),
                 (.299,.117,.123,.039,COAL),(.33,.111,.114,.037,COAL),(.413,.105,.116,.021,RUBBER),
                 (.474,.121,.121,.014,COAL),(.552,.109,.109,.009,COAL)])
        m.rod((.101,.031,.249),(.098,.01,.518),.014,.012,SLATE)
    else:
        # Schmale Socken und der geraffte Saum der Dreiviertelhose.
        rings(m,[(.196,.074,.081,.043,'f8f2e3'),(.365,.091,.105,.044,CARGO),
                 (.388,.105,.109,.031,'262b26'),(.418,.107,.116,.031,CARGO),
                 (.442,.118,.122,.024,CARGO),(.52,.111,.119,.011,CARGO),
                 (.55,.102,.11,.011,CARGO)])
    m.emit(style+'__Cuff',shin)
    m=Mesh()
    if ski:
        # Hohe Boots mit Profilsohle, zwei breiten Schnallen und verstärkter Kappe.
        rings(m,[(.007,.115,.201,-.057,COAL),(.032,.128,.213,-.057,SCARLET),
                 (.054,.128,.214,-.057,RUBBER),(.097,.126,.21,-.055,COAL),
                 (.142,.111,.168,-.038,MAIN),(.186,.106,.12,.021,MAIN),
                 (.235,.096,.102,.034,MAIN)],12)
        for i in range(2):
            z=.129+.047*i
            y=-.177+.068*i
            m.rod((-.087,y,z),(.087,y,z),.023,.023,RED,6)
            m.rod((.023,y-.009,z),(.069,y-.009,z),.026,.026,STEEL,6)
        for s in SIDES:
            m.rod((s*.106,-.07,.079),(s*.092,.039,.2),.026,.023,SLATE,6)
        m.emit(style+'__Foot',lambda x,y,z:(x+.204-y*.129,y,z))
        return
    edge=AMBER
    rings(m,[(.007,.102,.198,-.056,COAL),(.024,.121,.21,-.053,SNOW),
             (.052,.122,.211,-.053,RUBBER),(.079,.12,.21,-.051,MAIN),
             (.112,.117,.189,-.045,MAIN),(.148,.103,.151,-.015,MAIN),
             (.19,.092,.104,.03,MAIN),(.211,.089,.092,.039,COAL)],12)
    for i in range(3):
        y=-.181+.051*i
        z=.121+.022*i
        m.rod((-.076,y,z),(.076,y,z),.014,.014,edge if i!=1 else SILVER,6)
    for s in SIDES:
        m.rod((s*.105,-.095,.071),(s*.093,.039,.159),.017,.017,edge,5)
    m.emit(style+'__Foot',lambda x,y,z:(x+.204-y*.129,y,z))


for snow in (False,True):
    sports_tops(snow)
    sports_sleeves(snow)
    sports_boots(snow)

# Seitlich getragene Schirmmütze mit gesticktem W und zweifarbiger Kante.
m=Mesh()
rings(m,[(1.754,.255,.261,.025,TRIM),(1.777,.263,.268,.025,MAIN),
         (1.907,.253,.251,.023,MAIN),(1.969,.205,.211,.022,MAIN),
         (2.003,.113,.124,.019,MAIN),(2.012,.037,.04,.019,COAL)],16)
m.jewel((0,.019,2.01),.026,TRIM,8,.64)
m.lathe([(0,-.224,1.752,.241,.164,COAL),(0,-.224,1.763,.247,.17,TRIM),
         (0,-.224,1.78,.243,.169,TRIM)],16)
for s in SIDES:
    m.rod((.066*s,-.223,1.923),(.035*s,-.245,1.813),.014,.016,SNOW,5)
    m.rod((.035*s,-.245,1.813),(0,-.25,1.877),.015,.014,SNOW,5)
    m.jewel((s*.221,-.067,1.932),.017,SLATE,6)
a=.46
m.emit('hiphop__Head',lambda x,y,z:(x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a),z-.054*x))

# Rot gestrickte Mütze mit gepolstertem Band und verspiegelter Skibrille.
m=Mesh()
rings(m,[(1.735,.254,.26,.026,RED),(1.753,.269,.269,.026,MAIN),
         (1.78,.273,.275,.023,SCARLET),(1.809,.269,.274,.023,COAL),
         (1.877,.269,.272,.023,MAIN),(1.954,.239,.246,.024,MAIN),
         (2.023,.166,.169,.026,MAIN),(2.052,.082,.093,.027,RED)],16)
for s in SIDES:
    lens=[(.009,1.843),(.023,1.912),(.077,1.936),(.213,1.91),(.232,1.856),(.193,1.778),(.072,1.788)]
    def glass(pts,thickness,color,depth,edge):
        m.plate([(s*x,z) for x,z in pts],thickness,color,depth,.132,edge)
    glass(lens,.068,COAL,-.247,SILVER)
    glass([(.124+(x-.124)*.83,1.857+(z-1.857)*.79) for x,z in lens],.024,'341a3b',-.295,'7d314f')
    glass([(.065,1.893),(.093,1.908),(.139,1.813),(.117,1.81)],.005,'ffaf84',-.317,IVORY)
    glass([(.11,1.902),(.124,1.9),(.16,1.822),(.148,1.816)],.004,'f46653',-.317,'f46653')
    m.rod((s*.19,-.18,1.839),(s*.261,-.064,1.847),.04,.037,COAL)
    m.jewel((s*.244,-.129,1.85),.033,STEEL,6)
m.rod((-.042,-.277,1.874),(.042,-.277,1.874),.027,.027,COAL,8)
# Die Brillenaußenseiten legen sich um die Schläfen.
m.emit('snowboard__Head',lambda x,y,z:(x,y+.089*(x/.232)**2 if y<-.203 else y,z))

m=Mesh()
rings(m,[(-.086,.034,.04,0,COAL),(-.064,.063,.068,0,RUBBER),
         (-.019,.069,.074,0,COAL),(.044,.067,.068,0,COAL),(.08,.048,.052,0,RUBBER)],10)
m.rod((-.041,-.028,.051),(-.072,-.055,-.019),.034,.028,COAL)
m.emit('snowboard__Glove')

# Kopfbedeckungen
m=Mesh()
rings(m,[(1.749,.251,.259,.023,TRIM),(1.777,.263,.268,.023,MAIN),
         (1.884,.254,.26,.023,MAIN),(1.969,.173,.187,.035,MAIN),(2.005,.047,.048,.036,MAIN)],14)
m.lathe([(0,-.214,1.746,.229,.149,TRIM),(0,-.214,1.771,.227,.15,MAIN)],14)
badge(m,0,-.245,1.857,.062,TRIM,IVORY)
m.emit('street__Head')
m=Mesh()
m.lathe([(0,.023,1.75,.243,.254,MAIN),(0,.022,1.882,.257,.268,MAIN),
         (.016,.017,1.975,.218,.221,MAIN),(.078,.02,2.075,.152,.147,MAIN),
         (.22,.028,2.109,.078,.088,MAIN),(.269,.012,2.128,.034,.045,MAIN)],14)
m.rod((.224,.035,2.092),(.34,-.065,1.926),.091,.021,MAIN,9)
m.jewel((.34,-.065,1.925),.071,SNOW,10)
rings(m,[(1.742,.253,.262,.025,SNOW),(1.771,.272,.272,.025,IVORY),(1.825,.271,.274,.025,SNOW),
         (1.839,.247,.251,.023,SNOW)],16)
for s in SIDES:
    feather(m,.117,-.219,1.808,s,.115,.082,'277a48','388b52')
m.jewel((.117,-.231,1.806),.03,RED,7)
m.emit('elf__Head')
m=Mesh()
rings(m,[(1.742,.26,.263,.023,TRIM),(1.763,.267,.272,.029,MAIN),
         (1.897,.282,.276,.022,MAIN),(2.011,.209,.204,.023,MAIN),(2.046,.111,.104,.018,MAIN)],16)
for s in SIDES:
    m.jewel((s*.217,.023,1.987),.108,TRIM,10)
    m.jewel((s*.104,-.219,1.895),.062,TRIM,9,1.18)
    m.jewel((s*.088,-.279,1.91),.015,SNOW,7)
    m.jewel((s*.126,-.239,1.817),.026,'ff8c9c',7,.64)
m.jewel((0,-.256,1.845),.031,INK,7,.71)
m.emit('panda__Head')
m=Mesh()
# Blütenkamm statt Helm. Die Frisur bleibt sichtbar.
for x,y,z,r in ((.215,-.112,1.839,.058),(.127,-.196,1.887,.038),(.241,-.082,1.756,.035)):
    for i in range(5):
        a=i*math.tau/5
        m.jewel((x+r*math.sin(a),y-.027,z+r*math.cos(a)),.73*r,MAIN,7)
    m.jewel((x,y-.054,z),r*.44,TRIM,8)
for i in range(2):
    x=.227+.046*i
    m.rod((x,-.132,1.795),(x,-.145,1.554+.064*i),.009,.007,GOLD)
    m.jewel((x,-.145,1.554+.064*i),.019,MAIN,6,2)
m.emit('festival__Head')
# Der Schild liegt mit der Griffmitte auf dem Ursprung der linken Hand.
for style in ('sturm','nachtfels'):
    m=Mesh()
    storm=style=='sturm'
    m.rod((0,0,-.116),(0,0,.116),.023,.023,LEATHER)
    for s in SIDES:
        m.rod((0,0,s*.105),(0,-.146,s*.105),.024,.036,STEEL)
        m.jewel((0,0,s*.113),.031,GOLD,7)
    if storm:
        m.plate([(0,.312),(.228,.181),(.174,-.11),(0,-.369),(-.174,-.11),(-.228,.181)],
                .046,MAIN,-.146,.117,SILVER)
        for s in SIDES:
            for j in range(3):
                feather(m,s*.039,-.188-j*.009,.019-j*.071,s,.254-j*.035,.269-.037*j,IVORY,STEEL)
        m.plate([(0,.234),(.094,.026),(0,-.307),(-.094,.026)],.024,TRIM,-.222,.206,SILVER)
        badge(m,0,-.252,.015,.066,CYAN,MAIN)
    else:
        m.plate([(0,.253),(.209,.24),(.238,.009),(0,-.367),(-.238,.009),(-.209,.24)],
                .052,INK,-.146,.118,STEEL)
        for s in SIDES:
            m.lathe([(s*.153,-.199,.132,.054,.04,STEEL),(s*.232,-.2,.191,.054,.048,IVORY),
                     (s*.265,-.199,.284,.032,.029,IVORY),(s*.258,-.19,.368,.001,.001,IVORY)],7)
            for i in range(3):
                z=.104-i*.072
                m.plate([(0,z-.134),(s*(.239-.043*i),z+.025),(s*(.21-.043*i),z-.05),(0,z-.182)],
                        .027,IVORY,-.194,.127,STEEL)
        m.plate([(0,.29),(.121,.126),(0,-.266),(-.121,.126)],.032,MAIN,-.212,.139,TRIM)
        badge(m,0,-.25,.069,.076,PURPLE,STEEL)
    m.emit(style+'__Shield')

# Gezeitenwacht und Ewiger Frost – korallenbesetzte Muscheln und geschliffenes Polareis.
def branch(m, x, y, z, s, size):
    def point(dx,dz):
        return (x+s*size*dx,y+size*dx*.12,z+size*dz)
    for a,b,r,t in [((0,0),(.38,.47),.151,.116),((.38,.47),(.31,.98),.119,.067),
                    ((.36,.38),(.74,.59),.109,.083),((.74,.59),(.84,.9),.088,.055),
                    ((.35,.64),(.07,.82),.083,.048)]:
        m.rod(point(*a),point(*b),r*size,t*size,'ff725d',7)
        m.jewel(point(*b),t*size*1.14,'ffaf97',7)


def shard(m,x,y,z,dx,dz,r):
    m.lathe([(x,y,z,r*.51,r*.51,'2947a0'),(x+dx*.27,y,z+dz*.27,r,r*.75,'54bbff'),
             (x+dx*.67,y,z+dz*.67,r*.66,r*.54,'c0faff'),(x+dx,y,z+dz,.001,.001,IVORY)],6)
    m.rod((x+dx*.24,y-r*.68,z+dz*.23),(x+dx,y,z+dz),.005,.001,SNOW,5)


def shell(m,x,y,z,r):
    for i in range(-3,4):
        a=i*.36
        tip=(x+math.sin(a)*r,y,z+math.cos(a)*r)
        m.rod((x,y,z),tip,r*.058,r*.207,'ffac8c' if i%2 else IVORY,7)
        m.jewel(tip,r*.184,'ffdfbb',7)
    m.jewel((x,y-r*.14,z+r*.168),r*.32,'fff6ec',10)


def regalia(ice):
    name='frost' if ice else 'koralle'
    edge=SILVER if ice else GOLD
    stone='178aff' if ice else '60fff1'
    lining='1a305b' if ice else '123d57'
    m=Mesh()
    profile=[(.893,.19,.16,.009,lining),(1.05,.179,.147,.011,lining),(1.126,.177,.146,.014,MAIN),
             (1.24,.199,.161,.018,MAIN),(1.32,.212,.158,.021,MAIN),(1.397,.161,.139,.025,edge),(1.423,.109,.108,.031,lining)]
    rings(m,profile,16)
    for face in SIDES:
        for i in range(3):
            z=1.023+i*.087
            span=.14+i*.018
            seam(m,profile,[(z,-.012,.012),(z+.05,-span*.66,span*.66),(z+.099,-span,span),(z+.122,-span,span)],
                 (TRIM if ice else '2bafaf') if i%2==0 else MAIN,edge,.01+i*.007,face)
        if ice:
            for s in SIDES:
                feather(m,s*.018,face*.156,1.175,s,.165,.177,MAIN,edge)
        else:
            shell(m,0,face*.181,1.194,.118)
        badge(m,0,face*.211,1.204,.047,stone,edge)
    if ice:
        tufts(m,1.39,.177,.14,.054,.113,16,SNOW)
        for s in SIDES:
            for i in range(3):
                shard(m,s*.106,.171+i*.025,1.207-i*.061,s*(.325-.035*i),.33-.081*i,.069)
    else:
        for s in SIDES:
            for i in range(6):
                m.jewel((s*(.026+i*.023),-.161+i*i*.0019,1.303+i*.012),.017,IVORY,7)
            branch(m,.131*s,.126,1.239,s,.213)
    m.emit(name+'__Spine1')
    m=Mesh()
    rings(m,[(.903,.204,.174,.008,edge),(.924,.205,.174,.008,lining),(.981,.20,.17,.008,edge),(1.002,.196,.165,.008,edge)])
    badge(m,0,-.179,.953,.044,stone,edge)
    m.emit(name+'__Hips')
    m=Mesh()
    m.lathe([(.148,.006,.48,.088,.092,lining),(.13,.006,.679,.11,.119,lining),
             (.115,.006,.824,.126,.14,lining),(.086,.006,.953,.118,.145,lining)],12)
    for face in SIDES:
        if ice:
            for j in range(3):
                x=.087+j*.051
                m.plate([(x-.064,.909),(x+.063,.921),(x+.15,.612-j*.046),(x+.119,.487-j*.046),(x+.04,.599-j*.046)],
                        .027,MAIN if j!=1 else TRIM,face*(.141+.011*j),.126,edge)
        else:
            for j in range(3):
                z=.628+j*.095
                m.plate([(.038,z+.102),(.221,z+.162),(.267,z+.08),(.226,z),(.124,z-.03),(.052,z+.026)],
                        .031,MAIN if j%2==0 else '34bcb2',face*(.144+.014*j),.094,edge)
            shell(m,.142,face*.198,.776,.091)
    m.emit(name+'__UpLeg')
    m=Mesh()
    rings(m,[(-.2,.094,.1,0,lining),(-.088,.116,.129,0,edge),(-.05,.148,.154,0,MAIN),
             (.053,.145,.151,0,MAIN),(.114,.077,.081,0,edge)])
    if ice:
        for j in range(3):
            shard(m,.05+j*.035,.015+j*.022,.006-j*.039,.109+.06*j,.318-.062*j,.072)
        badge(m,.067,-.147,.01,.067,stone,TRIM)
    else:
        shell(m,.067,-.132,-.09,.175)
        branch(m,.109,.025,.02,1,.214)
    m.emit(name+'__Arm',lambda x,y,z:(.193+x*.93,.039+y*.93,1.307+z*.93-x*.43*.93))
    m=Mesh()
    rings(m,[(-.159,.088,.092,0,edge),(-.139,.091,.092,0,MAIN),(.084,.111,.11,0,TRIM),(.121,.112,.112,0,edge),(.156,.1,.104,0,lining)])
    if ice:
        shard(m,.072,0,-.024,.092,.259,.051)
    else:
        shell(m,0,-.11,-.066,.105)
    badge(m,0,-.121,.058,.035,stone,edge)
    m.emit(name+'__ForeArm',lambda x,y,z:(.375+x*.747-z*.665,.022+y+.16*z,1.049+x*.665+z*.747))
    m=Mesh()
    rings(m,[(.07,.08,.08,.04,lining),(.178,.09,.092,.04,edge),(.214,.091,.093,.042,MAIN),
             (.437,.109,.108,.022,TRIM),(.482,.117,.119,.012,edge),(.518,.115,.116,.009,lining)])
    if ice:
        tufts(m,.499,.106,.1,.035,.086,12,SNOW)
        shard(m,.08,.034,.316,.095,.257,.057)
        badge(m,0,-.097,.345,.056,stone,edge)
    else:
        shell(m,0,-.102,.325,.123)
        branch(m,.084,.013,.33,1,.156)
    m.emit(name+'__Leg',lambda x,y,z:(x+.212-.119*z,y,z))
    m=Mesh()
    rings(m,[(.008,.105,.189,-.054,lining),(.038,.118,.206,-.052,edge),(.061,.119,.205,-.052,MAIN),
             (.109,.116,.19,-.052,MAIN),(.155,.096,.159,-.026,TRIM),(.196,.081,.084,.037,MAIN)])
    badge(m,0,-.235,.097,.04,stone,edge)
    m.emit(name+'__Foot',lambda x,y,z:(x+.204-y*.129,y,z))
    m=Mesh()
    rings(m,[(1.754,.255,.261,.018,edge),(1.774,.267,.273,.018,lining),
             (1.828,.269,.273,.018,edge),(1.852,.259,.267,.018,MAIN)],20)
    for s in SIDES:
        if ice:
            for i in range(3):
                shard(m,s*(.106+i*.069),-.221+.063*i,1.813,s*(.031+i*.041),.221+i*.029,.055)
        else:
            branch(m,s*.196,-.133,1.793,s,.246)
            for i in range(4):
                m.jewel((s*(.075+.041*i),-.253+.009*i*i,1.794),.022,IVORY,7)
    if ice:
        shard(m,0,-.256,1.806,0,.286,.07)
    else:
        shell(m,0,-.265,1.797,.141)
    badge(m,0,-.279,1.799,.052,stone,edge)
    m.emit(('icecrown' if ice else 'coral')+'__Head')
    m=Mesh()
    m.rod((0,0,-.117),(0,0,.117),.023,.023,LEATHER)
    for s in SIDES:
        m.rod((0,0,s*.105),(0,-.146,s*.105),.024,.036,STEEL)
    if ice:
        m.plate([(0,.362),(.218,.124),(.165,-.091),(0,-.386),(-.165,-.091),(-.218,.124)],.051,TRIM,-.146,.146,edge)
        for s in SIDES:
            for i in range(3):
                shard(m,s*(.035+i*.047),-.194,.081-.087*i,s*(.101+i*.03),.269-.045*i,.067)
        badge(m,0,-.249,-.015,.113,stone,edge)
    else:
        m.rod((0,-.124,0),(0,-.169,0),.26,.267,edge,16)
        m.rod((0,-.171,0),(0,-.19,0),.237,.237,MAIN,16)
        shell(m,0,-.217,-.107,.249)
        for s in SIDES:
            branch(m,s*.156,-.177,.092,s,.215)
            for i in range(4):
                a=.226+i*.281
                m.jewel((s*.193*math.sin(a),-.206,-.209*math.cos(a)),.026,IVORY,7)
    m.emit(name+'__Shield')


regalia(False)
regalia(True)

masquerade(rings, seam, badge, shin)

save('ruestung')
