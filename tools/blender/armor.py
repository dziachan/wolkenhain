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
    rings(m,[(.897,.189,.154,.009,accent),(.92,.186,.153,.009,shade(MAIN,.71)),
             (1.01,.167,.144,.01,MAIN),(1.119,.158,.136,.013,MAIN),
             (1.235,.187,.15,.018,MAIN),(1.316,.206,.15,.023,MAIN),
             (1.384,.176,.125,.032,MAIN),(1.42,.099,.098,.039,INK)],16)
    if heavy:
        for i in range(3):
            z=1.008+i*.06
            rings(m,[(z,.17+i*.009,.143+i*.005,.008,STEEL),
                     (z+.019,.179+i*.009,.15+i*.005,.008,MAIN),
                     (z+.078,.161+i*.009,.14+i*.005,.008,MAIN)])
    if not plain:
        for s in SIDES:
            # Gestaffelte Revers und Wappen auf Vorder- und Rückseite
            for sign in SIDES:
                y=.016+sign*.151
                tip=1.09 if monk else 1.14 if heavy else 1.18
                pts=[(0,tip),(s*.147,1.295),(s*.143,1.394),(0,1.292)]
                m.plate(pts,.019,TRIM,y,.095,accent)
                if heavy or coat:
                    m.plate([(0,tip+.034),(s*.159,1.326),(s*.14,1.362),
                             (s*.038,1.28),(0,1.31)],.012,MAIN,y+.016*sign,.14,LIGHT)
            if monk:
                m.plate([(s*.14,1.39),(s*.096,1.39),(-s*.083,1.01),(-s*.136,1.01)],
                        .02,TRIM,-.144,.08,GOLD)
        if not monk:
            badge(m,0,-.165,1.259,.061 if heavy else .046,CYAN if vestment else TRIM)
            badge(m,0,.191,1.281,.056,TRIM)
    else:
        for s in SIDES:
            m.plate([(s*.1,1.395),(s*.04,1.393),(0,1.258),(s*.084,1.304)],.02,TRIM,-.121,.08,BRONZE)
        for z in (1.18,1.11,1.04):
            m.jewel((0,-.126,z),.012,BRONZE,6)
    if style in ('leather','vest'):
        m.plate([(-.151,1.35),(-.108,1.39),(.132,1.04),(.082,1.019)],.026,LEATHER,-.159,.053,accent)
        m.jewel((-.041,-.183,1.232),.031,LIGHT,4)
        for i in range(4):
            x=-.126+i*.04
            m.rod((x+.08,.156,1.027),(x,.185,1.445),.008,.008,LEATHER)
            m.rod((x+.01,.185,1.387),(x-.014,.194,1.481),.022,.008,RED)
        m.rod((.052,.168,1.017),(-.051,.193,1.37),.061,.086,LEATHER)
        m.rod((-.048,.193,1.339),(-.052,.193,1.371),.092,.092,accent)
    if sailor:
        for s in SIDES:
            m.plate([(0,1.29),(s*.14,1.404),(s*.198,1.38),(s*.11,1.244),(0,1.15)],.02,MAIN,-.17,.08,LIGHT)
            m.plate([(0,1.266),(s*.146,1.386),(s*.16,1.356),(0,1.215)],.012,IVORY,-.188)
            m.plate([(0,1.28),(s*.092,1.21),(s*.053,1.167),(0,1.224)],.009,TRIM,-.204)
            for i in range(3):
                m.jewel((s*.056,-.12,1.065+i*.048),.013,LIGHT)
        badge(m,0,-.209,1.258,.033,CYAN)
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
    m.emit(style+'__Arm',shoulder)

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
                 (.058,r,r,0,TRIM),(.086,r+.005,r+.005,0,metal),(.098,r,r,0,MAIN)])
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
save('ruestung')
