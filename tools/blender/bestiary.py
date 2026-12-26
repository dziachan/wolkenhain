"""Wolkenhain · Bestiarium. Aufruf im Projektstamm:

blender -b -t 4 --python-exit-code 1 -P tools/blender/bestiary.py -- roh.glb  # erzeugt auch roh.blend
gltf-transform quantize roh.glb assets/models/monster/bestiarium.glb --quantize-position 15 --quantize-normal 10 --quantize-color 8

Die Modellmaße sind Spielkoordinaten (Y oben, +Z vorn). Der Export
überträgt die Drehpunkte für die Animation als glTF-Extras.
"""
import bpy
import sys
import json
import subprocess
from pathlib import Path
from math import sin, cos, pi, tau
from mathutils import Vector, Euler
sys.path.insert(0,str(Path(__file__).parent))
from forge import Mesh, clear, rgb, shade

S=(-1,1)
INK='221a38'
NAVY='233159'
MILK='fff1cc'
SNOW='fffaf2'
ICE='82f7ff'
GOLD='f7ae3c'
BRASS='99492d'
BERRY='c83256'
PINK='ff8194'
LEAF='70ba4a'
PINE='207065'
LILAC='b98dff'
BONE='ffeac2'
BROWN='62333a'

class Part(Mesh):
    def __init__(self, pivot):
        super().__init__()
        self.pivot=pivot
        self.smooth=set()
        self.tint=[]
        self.tone={}

    def ball(self,c,x,y,z,w,h=None,d=None,rz=0,rx=0,ry=0,n=10):
        h=h or w
        d=d or w
        rot=Euler((rx,ry,rz)).to_matrix()
        rings=max(4,n//2)
        start=len(self.faces)
        prev=None
        for i in range(rings+1):
            t=pi*(i/rings-.5)
            r=max(.012,cos(t))
            row=self.loop([Vector((x,y,z))+rot@Vector((w*r*sin(j*tau/n),h*sin(t),d*r*cos(j*tau/n))) for j in range(n)])
            if prev is None: self.face(row,c)
            else: self.bridge(prev,row,c)
            prev=row
        self.face(row,c)
        self.smooth.update(range(start,len(self.faces)))
        self.tint.append((start,len(self.faces),y,max(.001,h)))

    def form(self,c,rows,n=12,smooth=False,lobes=0):
        # Aufeinanderliegende Ringe aus Höhe, Radius, Tiefe, Versatz und Farbe.
        start=len(self.faces)
        for j,(y,w,d,*p) in enumerate(rows):
            x,z,col=(p+[0,0,c][len(p):])
            ring=[]
            for i in range(n):
                a=tau*i/n
                k=1+(.085*cos(a*lobes) if lobes else 0)
                ring.append((x+w*sin(a)*k,y,z+d*cos(a)*k))
            row=self.loop(ring)
            if j: self.bridge(prev,row,col)
            else: self.face(row,col)
            prev=row
        self.face(row,col)
        if smooth:self.smooth.update(range(start,len(self.faces)))

    def plume(self,c,points,n=7,thin=1,tip=None):
        # Gebogene, sich verjüngende Federn, Hörner und Haarsträhnen.
        pts=[Vector(p[:3]) for p in points]
        side=None
        for j,p in enumerate(pts):
            axis=(pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]).normalized()
            if side is None: side=Vector((0,0,1)) if abs(axis.z)<.88 else Vector((0,1,0))
            u=axis.cross(side).normalized()
            side=u.cross(axis).normalized()
            r=points[j][3]
            row=self.loop([p+max(.002,r)*(u*sin(i*tau/n)+thin*side*cos(i*tau/n)) for i in range(n)])
            if j: self.bridge(prev,row,tip if tip and j==len(pts)-1 else c)
            else:self.face(row,c)
            prev=row
        self.face(row,tip or c)

    def spike(self,c,x,y,z,dx,dy,dz,r,thin=.7,tip=None):
        self.plume(c,[(x,y,z,r*.58),(x+dx*.38,y+dy*.38,z+dz*.38,r),(x+dx,y+dy,z,0)],6,thin,tip)

    def band(self,c,x,y,z,w,d,t,rx=0):
        rot=Euler((rx,0,0)).to_matrix()
        rings=[]
        for i in range(20):
            a=i*tau/20
            rings.append(self.loop([Vector((x,y,z))+rot@Vector((sin(a)*(w+t*cos(j*pi/3)),t*sin(j*pi/3),cos(a)*(d+t*cos(j*pi/3)))) for j in range(6)]))
        for i,row in enumerate(rings): self.bridge(row,rings[i-1],c)

    def crest(self,c,x,y,z,r,stretch=1.36):
        contour=[(0,stretch),(.36,.31),(.84,0),(.36,-.31),(0,-stretch),(-.36,-.31),(-.84,0),(-.36,.31)]
        row=self.loop([(x+r*a,y+r*b,z) for a,b in contour])
        for s in S:
            p=self.loop([(x,y,z+s*r*.46)])[0]
            for i in range(8):self.face([row[i-1],row[i],p],shade(c,[1.45,.95,.75,.66,.82,1,1.15,1.4][i]))

    def finish(self,key,scale):
        # Weiche Farbübergänge direkt in Fell, Kappen und Stoff backen.
        for begin,end,mid,r in self.tint:
            for j in range(begin,end):
                for i in self.faces[j]:
                    y=self.vertices[i][1]
                    light=min(1,max(0,(y-mid)/r*.5+.5))
                    # An gemeinsamen Punkten sind die Farbwerte identisch.
                    self.tone[i]=.69+.38*light
        ob=self.emit(key,lambda x,y,z:((x-self.pivot[0])*scale,(self.pivot[2]-z)*scale,(y-self.pivot[1])*scale))
        x,y,z=[t*scale for t in self.pivot]
        ob.location=(x,-z,y)
        ob['anchor']=[x,y,z]
        me=ob.data
        for i in self.smooth: me.polygons[i].use_smooth=True
        # Warme Lichtkanten und kühle Schatten, auch auf der Rückseite.
        attr=me.color_attributes['Col']
        colors=[]
        for loop in me.loops:
            h=me.vertices[loop.vertex_index].co.z/scale+self.pivot[1]
            k=min(1,max(0,h/1.58))
            r,g,b,_=attr.data[loop.index].color
            f=self.tone.get(loop.vertex_index,1.)
            r,g,b=r*f,g*f,b*(.25+.75*f)
            colors.extend((min(1,r*(.66+.48*k)), min(1,g*(.63+.48*k)), min(1,b*(.79+.29*k)+.009),1))
        attr.data.foreach_set('color',colors)
        return ob

class Creature:
    def __init__(self,m):
        self.id=m['id']
        self.c=m['c'][1:]
        self.b=m['c2'][1:]
        self.kind=m['kind']
        self.royal=m.get('boss') or m.get('rare')
        self.parts={}
        self.body=self.joint('body',0,0,0)
        self.gait='walk'
        self.size=1

    def joint(self,name,x,y,z):
        assert name not in self.parts
        self.parts[name]=Part((x,y,z))
        return self.parts[name]

    def emit(self):
        top=max(p[1] for part in self.parts.values() for p in part.vertices)
        height=self.size*top+(.37 if self.gait=='float' else 0)
        for name,part in self.parts.items():
            ob=part.finish(self.id+'__'+name,self.size)
            ob['gait']=self.gait
            ob['height']=height
            yield ob

def face(m,x,y,z,r,iris='8e4928',fierce=False,blush=False):
    for s in S:
        a=s*.27 if fierce else 0
        m.ball(INK,s*x,y,z,r*1.04,r*1.24,r*.54,a,n=12)
        m.ball(iris,s*x,y-.13*r,z+.27*r,r*.82,r*.99,r*.45,a)
        m.ball('1d142a',s*x,y+.16*r,z+.53*r,r*.71,r*.82,r*.24,a)
        m.ball(SNOW,s*x-.32*r,y+.49*r,z+.75*r,.29*r,n=8)
        m.ball(MILK,s*x+.31*r,y-.5*r,z+.67*r,.13*r,n=6)
        if fierce:
            m.plume(INK,[(s*(x-r),y+.52*r,z+.45*r,r*.07),(s*x,y+1.06*r,z+.33*r,r*.26),(s*(x+1.55*r),y+1.63*r,z-.47*r,0)])
        if blush:m.ball(PINK,s*(x+r*1.19),y-r*.88,z-.59*r,.59*r,.28*r,.23*r,n=8)

def smile(m,y,z,w):
    m.plume(BROWN,[(-w,y+.03,z-.016,.008),(0,y,z,.015),(w,y+.03,z-.016,.008)],5)

def crown(m,y,z,r,c=GOLD,stone=BERRY,n=7):
    m.form(c,[(y,r*.86,r*.86,0,z),(y+.08,r,r,0,z),(y+.12,r,r,0,z,BRASS)],n*2)
    m.band(MILK,0,y+.082,z,r,r,.021)
    for i in range(n):
        a=tau*i/n
        x=sin(a)*r
        v=cos(a)*r
        m.spike(c,x*.88,y+.06,z+v*.88,x*.4,r*(1 if i==0 else .7),v*.4,r*.39,1,MILK)
        if i%2: m.ball(stone,x*1.065,y+.122,z+v*1.065,r*.113,n=6)
    m.crest(stone,0,y+.14,z+r+.065,r*.31)

def bloom(m,x,y,z,r,c=PINK):
    for i in range(5):
        a=tau*i/5
        m.ball(c,x+.59*r*sin(a),y+.59*r*cos(a),z,.43*r,.62*r,.33*r,-a,n=7)
    m.ball(GOLD,x,y,z+.23*r,.4*r,n=8)

def feet(m,c,d=.17):
    for s in S:m.ball(c,s*d,.098,.11,.14,.1,.2,ry=s*.15)

def puff(a):
    m,c,b,t=a.body,a.c,a.b,a.id
    a.gait='hop'
    feet(m,'b86d42' if t=='puschel' else b,.205)
    m.ball(c,0,.62,0,.56,.52,.51,n=16)
    for i in range(12):
        u=(i+.5)*tau/12
        m.ball(c,sin(u)*.462,.63+cos(u)*.43,-.035,.195,.184,.33,-u)
    for i in range(6):
        u=i*tau/6
        m.ball(c,.31*sin(u),.59+.29*cos(u),-.365,.238,n=8)
    m.ball(SNOW,0,.51,.357,.367,.28,.184,n=14)
    face(m,.197,.656,.468,.096,NAVY if t!='puschel' else '945434',blush=True)
    smile(m,.505,.547,.068)
    if t=='puschel':
        for s in S:m.spike(b,0,1.045,.04,s*.215,.24,-.11,.102,.58,MILK)
        m.plume(b,[(0,1.06,0,.12),(.025,1.27,0,.104),(-.13,1.435,-.055,0)])
        bloom(m,.28,1.03,.236,.123,SNOW)
    elif t=='wolkenkind':
        for s in S:
            for i in range(3):m.spike('99d4ff',s*.49,.51,-.08,s*(.33+.07*i),.04+i*.16,-.05,.121,.6,SNOW)
        m.band(GOLD,0,1.33,0,.32,.32,.029,.19)
        m.crest(GOLD,0,.942,.42,.104)
    elif t=='mondpuschel':
        for s in S:
            m.ball(c,s*.28,1.27,0,.145,.32,.134,-s*.28)
            m.ball('a093ec',s*.29,1.29,.063,.087,.265,.094,-s*.28)
        m.plume(GOLD,[(-.07,1.15,.326,0),(-.12,1,.4,.045),(0,.93,.441,.047),(.14,1.045,.365,0)])
        m.crest(MILK,.055,1.075,.394,.055)
    elif t=='flutling':
        for s in S:
            for j in range(3):m.spike('ff9790',s*.47,.55+j*.12,.07,s*.34,j*.11,.025,.113,.62,MILK)
        for i in range(3):m.ball(b,.142*i,1.19+i*.142,0,.121-i*.033)
    else:
        crown(m,1.12,-.05,.316)
        for s in S:
            m.plume(MILK,[(0,.512,.59,.041),(s*.194,.443,.57,.109),(s*.388,.505,.458,.052),(s*.42,.627,.39,0)])
            m.spike(MILK,s*.12,.47,.47,-s*.1,-.38,.05,.135)
        m.ball('de8147',0,.537,.598,.075,.05,.056)
        a.size=.91


def shroom(a):
    t,m,c,b=a.id,a.body,a.c,a.b
    king=t=='pilzkoenig'
    a.gait='hop'
    feet(m,BRASS)
    m.form(b,[(.115,.23,.19),(.24,.343,.285),(.45,.31,.272),(.776,.22,.21)],16,True)
    h=a.joint('head',0,.67,0)
    w=.79 if king else .665
    h.form(c,[(.683,.23,.22),(.737,w*.92,w*.92,0,0,'ffbc82'),(.8,w,w,0,0,b),
              (.948,w*.94,w*.94), (1.19,w*.62,w*.62,.057,0),(1.275,w*.33,w*.35,.09,0),(1.32,.022,.03,.095,0)],24,True,6)
    for i in range(10):
        u=i*tau/10
        h.ball(b,.042+w*.786*sin(u),1.066,w*.798*cos(u),.111 if i%2 else .075,.035,.092,rx=.67,ry=u,n=8)
        h.rod((.22*sin(u),.681,.22*cos(u)),(w*.82*sin(u),.735,w*.82*cos(u)),.038,.017,MILK)
    face(m,.133,.479,.253,.084,'943e30',king,not king)
    smile(m,.348,.291,.049)
    if king:
        crown(h,1.28,0,.33)
        m.form('973642',[(.155,.504,.304,0,-.214),(.217,.475,.3,0,-.21,GOLD),(.61,.323,.196,0,-.124)],16)
        m.band(GOLD,0,.246,.01,.355,.287,.05)
        for s in S:
            h.plume(MILK,[(s*.028,.34,.326,.032),(s*.181,.302,.35,.075),(s*.351,.402,.266,0)])
            arm=a.joint('arm'+str(s),s*.32,.496,0)
            arm.ball('c93944',s*.428,.444,0,.179,.187,.178)
            arm.ball(b,s*.567,.369,.167,.119)
            arm.band(GOLD,s*.52,.419,.103,.119,.122,.028)
        arm.rod((.54,.06,.25),(.866,1.142,.3),.038,.036,BRASS)
        arm.crest(GOLD,.886,1.19,.3,.202)
        arm.ball('ff575d',.886,1.19,.351,.087)
    elif t=='sporenknolle':
        for s in S:
            for j in range(3): h.spike('8ee570',s*.18,.94,j*.17-.16,s*(.63-j*.1),.385+j*.101,.023,.14,.72)
            m.plume(BRASS,[(s*.144,.215,0,.12),(s*.362,.207,.04,.074),(s*.489,.022,.218,.019)])
    elif t=='sporling':
        h.ball('965ee2',-.39,1.228,0,.216,.145,.181,rz=.56)
        h.spike(LEAF,.127,1.26,0,.285,.23,0,.122)
    elif t=='leuchtpilz':
        for s in S:
            h.plume(ICE,[(s*.394,.76,-.207,.034),(s*.512,.434,-.178,.018),(s*.444,.335,-.106,.013)])
            h.ball(ICE,s*.444,.32,-.105,.056,.092,.057)
        for i in range(7):
            u=i*tau/7
            h.spike(ICE,.146*sin(u),1.21,.146*cos(u),.14*sin(u),.212+.078*cos(u*3),.136*cos(u),.09)
        h.band(ICE,0,.799,0,.678,.678,.028)
    else:
        h.ball(b,.075,1.299,0,.164,.033,.183)
        for s in S:m.ball(b,.341*s,.276,.035,.091,.146,.11,-s*.44)

def sprout(a):
    m,c,t=a.body,a.c,a.id
    queen=t=='dornenmutter'
    a.gait='hop'
    feet(m,PINE)
    m.ball(PINE,0,.349,0,.255,.287,.22)
    for i in range(7):
        u=i*tau/7
        m.spike(c,.125*sin(u),.53,.125*cos(u),.337*sin(u),-.365,.337*cos(u),.15,.82)
    h=a.joint('head',0,.586,0)
    h.ball(c,0,.848,0,.464,.415,.41,n=16)
    h.ball(MILK,0,.826,.229,.387,.301,.252,n=14)
    face(h,.158,.843,.432,.091,PINE,queen,True)
    smile(h,.702,.467,.062)
    for s in S:
        arm=a.joint('arm'+str(s),s*.216,.537,0)
        arm.plume(PINE,[(s*.212,.519,0,.066),(s*.369,.425,.025,.089),(s*.51,.338,.21,.043)])
        arm.spike(c,s*.362,.46,.057,s*.292,.027,.11,.105)
        if queen:
            arm.plume('9d4465',[(s*.479,.38,.161,.072),(s*.812,.644,.095,.095),(s*.911,1.043,.034,.049),(s*.792,1.136,.069,0)])
            for j in range(3): arm.spike(GOLD,s*(.667+j*.098),.56+j*.136,.13,s*.168,.163,.01,.068)
        else:
            h.spike(PINE,s*.308,.824,.022,s*.285,.249,.034,.15,.57)
            h.plume(LEAF,[(0,1.166,0,.035),(s*.184,1.41,0,.152),(s*.454,1.449,-.094,0)],8,.44)
    if queen:
        for i in range(12):
            u=i*tau/12
            h.ball(PINK if i%2 else BERRY,.51*sin(u),.88+.5*cos(u),-.126,.243,.312,.107,-u)
        for i in range(3):bloom(h,(i-1)*.233,1.226-.063*abs(i-1),.208,.182 if i==1 else .126,MILK)
        crown(h,1.393,0,.19)
    else:bloom(h,-.227,1.16,.227,.146)

def bunny(a):
    a.gait='hop'
    c,b=a.c,a.b
    m=a.body
    h=a.joint('head',0,.568,.031)
    m.ball(c,0,.399,-.092,.329,.367,.405)
    m.ball(SNOW,0,.421,-.513,.194)
    m.ball(b,0,.59,0,.365,.095,.337)
    m.ball(GOLD,0,.529,.34,.088)
    for s in S:
        m.ball(c,s*.224,.159,-.066,.232,.194,.265)
        m.ball(b,s*.221,.105,.197,.167,.1,.234)
        m.ball(c,s*.213,.361,.22,.107,.166,.126,-s*.31)
        h.ball(c,s*.24,1.321,0,.156,.444,.154,-s*.354)
        h.ball('f8adab',s*.242,1.346,.081,.087,.344,.094,-s*.354)
    h.ball(c,0,.883,.09,.455,.374,.403,n=16)
    face(h,.181,.908,.451,.096,'a05a36',blush=True)
    for s in S:h.ball(SNOW,s*.068,.771,.474,.086,.073,.059)
    h.ball('d56577',0,.835,.526,.039,.032,.039)
    h.spike(GOLD,0,1.136,.313,0,.398,.156,.084,1,MILK)
    h.band(BRASS,0,1.264,.36,.078,.079,.014)
    a.size=.91

def stump(a):
    m,c,b,t=a.body,a.c,a.b,a.id
    old=t=='altborke'
    m.form(c,[(.19,.4,.32),(.352,.496,.42),(.729,.418,.354),(1.189,.509,.443),
              (1.257,.458,.403,0,0,'c68a53'),(1.256,.295,.25,0,0,'e7b779'),(1.237,.22,.18,0,0,BRASS)],12)
    for i in range(10):
        u=i*tau/10
        x,z=sin(u),cos(u)
        m.plume(shade(c,1.44 if i%2 else .74),[(x*.618,.156,z*.521,.036),(x*.424,.336,z*.369,.114),(x*.406,.606,z*.339,.047),(x*.469,1.131,z*.393,.025)])
    face(m,.19,.798,.349,.096,GOLD,True)
    for s in S:
        l=a.joint('leg'+str(s),s*.219,.28,0)
        l.ball(c,s*.246,.14,0,.191,.157,.276)
        arm=a.joint('arm'+str(s),s*.436,.84,0)
        arm.plume(c,[(s*.391,.814,0,.131),(s*.635,.659,0,.15),(s*.657,.408,.126,.184)])
        arm.ball(b,s*.531,.869,0,.206,.109,.212)
        for j in range(3):arm.spike(c,s*(.554+j*.117),.46,.12,0,-.253,.154,.086)
        m.plume(c,[(s*.317,1,0,.126),(s*.56,1.279,0,.09),(s*.633,1.62,-.13,.027)])
        m.ball(b,s*.464,1.304,-.18,.347,.206,.342)
        if old:
            m.plume(BONE,[(0,.582,.413,.085),(s*.25,.489,.432,.112),(s*.39,.602,.374,0)])
            m.spike(SNOW,s*.146,.54,.416,-s*.095,-.457,.093,.135)
            m.ball(LEAF,s*.204,1.598,-.119,.339,.275,.36)
            bloom(m,s*.403,1.495,.134,.151)
        elif t=='wurzelwaechter':
            for j in range(3):arm.spike(BONE,s*.567,.819,j*.134-.105,s*.242,.321-j*.066,0,.081)
            m.spike(c,s*.541,1.25,0,s*.389,.21,.013,.087)
            m.crest(ICE,0,.475,.458,.133)
        else:
            m.spike(LEAF,0,1.24,0,s*.236,.293,0,.118)
            m.ball(LEAF,s*.162,1.024,.396,.211,.065,.09,s*.235)
    if old:crown(m,1.7,-.101,.215)
    a.size=.845


def wolf(a):
    t,c,b,m=a.id,a.c,a.b,a.body
    cub=t=='frostwelpe'
    dark=t in ('schattenwolf','nachtmahr')
    frost=t in ('frostwolf','fenrik','frostwelpe')
    accent=ICE if frost else LILAC if dark else GOLD
    fur=b if not dark else '8273ba'
    m.ball(c,0,.588,-.135,.338,.357,.686,n=14)
    m.ball(fur,0,.476,.32,.334,.31,.327)
    for s in S:
        for i in range(2):
            z=.308 if i==0 else -.541
            x=s*(.23 if i else .204)
            leg=a.joint('leg'+str(2*i+int(s>0)),x,.576,z)
            leg.ball(c,x,.448,z,.149,.216,.179)
            leg.plume(c,[(x,.431,z,.131),(x,.275,z-.061,.084),(x,.123,z,.079)],8,1,fur)
            leg.ball(fur,x,.096,z+.055,.118,.098,.161)
            for k in S:leg.ball(fur,x+k*.048,.084,z+.172,.06,.058,.081,n=7)
        for i in range(3):m.spike(fur,s*(.092+.07*i),.71,.478,s*.126,-.449+.052*i,.071-.081*i,.113)
    head=a.joint('head',0,.812,.336)
    tail=a.joint('tail',0,.645,-.65)
    tail.plume(c,[(0,.565,-.519,.094),(0,.634,-.892,.157),(.079,.909,-1.052,.194),(.118,1.19,-1.176,.007)],9,1,fur)
    head.ball(c,0,1.049,.465,.456,.415,.42,n=16)
    for s in S:
        head.plume(c,[(s*.169,1.223,.383,.166),(s*.289,1.387,.348,.169),(s*.412,1.714 if not cub else 1.552,.312,.017)],8,.76)
        head.spike(PINK if cub else shade(fur,.52),s*.252,1.3,.472,s*.126,.27 if not cub else .176,-.081,.089,.42)
        for j in range(3):
            head.spike(fur if j<2 else c,s*.228,1+.083*j,.44,s*(.325+.053*j),-.204+j*.086,-.191,.152,.8)
        head.ball(fur,s*.214,.985,.651,.204,.196,.181)
        head.ball(fur,s*.088,.915,.849,.126,.091,.118)
        if not cub:head.spike(MILK,s*.134,.898,.907,0,-.139,.02,.036)
    face(head,.197,1.081,.829,.108 if cub else .086,accent,not cub,cub)
    head.ball(INK,0,.987,.951,.089,.064,.053)
    head.ball('9baac0',-.021,1.015,.991,.026,.014,.014)
    head.crest(accent,0,1.278,.821,.078)
    for s in S:
        for i in range(3):
            m.spike(shade(c,1.3) if i%2==0 else fur,s*.187,.856-i*.051,.183-i*.158,
                    s*.137,-.111,-.323,.08,.56)
        if frost or dark:
            tail.spike(fur,s*.037,.686,-.907,s*.182,.315,-.095,.093,.64)
    if dark:
        for s in S:
            head.plume(INK,[(s*.26,1.239,.382,.15),(s*.485,1.536,.255,.112),(s*.425,1.771,.054,.072),(s*.286,1.82,-.034,0)],8,1,b)
            for i in range(3 if t=='nachtmahr' else 1):
                m.plume(b,[(s*.252,.542,-.129,.087),(s*.465,.814,-.44+i*.19,.131),(s*.519,1.096+i*.144,-.876+i*.158,0)],6,.61)
        if t=='nachtmahr':
            head.spike('eb6aeb',0,1.311,.728,0,.531,.177,.081)
            head.band(GOLD,0,1.551,.799,.062,.059,.02)
    elif frost and not cub:
        for i in range(6 if t=='fenrik' else 3):m.spike(b,0,.826,.236-.148*i,0,.553-.048*i,-.306,.137,.88,ICE)
        if t=='fenrik':
            for s in S:
                head.plume(b,[(s*.33,1.22,.274,.14),(s*.614,1.421,.196,.093),(s*.765,1.749,.021,0)],6,1,ICE)
                head.spike(GOLD,s*.043,1.256,.804,s*.334,.16,-.092,.047)
            m.band(GOLD,0,.71,.302,.383,.399,.046)
            m.crest(ICE,0,.56,.713,.136)
    elif t=='windwolf':
        for s in S:
            for i in range(5): m.spike(SNOW if i%2 else b,s*.26,.615,.002,s*(.371+.05*i),.282+.137*i,-.842+.097*i,.118)
    elif t=='graufang':
        for s in S:
            head.plume(BONE,[(s*.155,.907,.911,.061),(s*.17,.756,.966,.05),(s*.136,.588,1.036,0)])
            for j in range(3):head.spike(c,s*.231,1.167,.265,s*.274,.353-j*.124,-.497,.151)
        m.band(BERRY,0,.739,.265,.379,.39,.069)
    elif cub:
        m.band('3b8ddd',0,.702,.202,.361,.444,.098)
        m.crest(SNOW,0,.656,.686,.093)
    else:
        for i in range(3):head.spike(c,.1*i-.1,1.322,.46,.15,.198-i*.036,-.32,.08)
    a.size=.884

def boar(a):
    # Sturmwild: Frischling, Keiler und Donnerhauer. Buckel, tiefer Kopf, Hauer, Blitzkristalle auf dem Kamm.
    t,c,b,m=a.id,a.c,a.b,a.body
    piglet=t in ('sturmfrischling','blitzfrischling')
    big=t=='gewitterkeiler'
    dark=shade(c,.62)
    m.ball(c,0,.62,-.16,.43,.42,.66,n=16)
    m.ball(c,0,.76 if not piglet else .68,.2,.45,.46 if not piglet else .36,.42,n=16)
    m.ball(dark,0,.4,-.1,.33,.25,.52,n=12)
    for s in S:
        for i in range(2):
            z=.29 if i==0 else -.5
            x=s*.235
            leg=a.joint('leg'+str(2*i+int(s>0)),x,.46,z)
            leg.ball(c,x,.41,z,.155,.2,.17)
            leg.plume(dark,[(x,.38,z,.115),(x,.2,z-.02,.078),(x,.07,z+.01,.088)],8)
            for k in S:leg.ball(INK,x+k*.045,.05,z+.06,.05,.05,.085,n=7)
        # Zottiges Fell an Schulter und Flanke
        for i in range(4):
            m.spike(shade(c,1.25) if i%2 else dark,s*.36,.66-.03*i,.3-.24*i,s*.13,-.27,-.12,.12,.55)
        if piglet:   # Streifen
            for i in range(2):m.plume(b,[(s*(.2+.15*i),.98-.13*i,.15,.012),(s*(.24+.17*i),1.0-.16*i,-.2,.045),(s*(.2+.14*i),.9-.16*i,-.62,.01)],6,.5)
    tail=a.joint('tail',0,.76,-.78)
    tail.plume(c,[(0,.74,-.74,.05),(.03,.82,-.92,.04),(-.05,.92,-.98,.034),(.02,1.0,-.93,.03)],7)
    tail.ball(b,.02,1.02,-.93,.075)
    head=a.joint('head',0,.74,.45)
    y=.7
    head.ball(c,0,y+.02,.6,.33,.32,.36,n=16)
    head.plume(shade(c,1.12),[(0,y-.02,.7,.25),(0,y-.08,.95,.19),(0,y-.1,1.1,.165)],12,.9)
    head.ball('d98a9c',0,y-.1,1.13,.165,.145,.06,n=14)
    for s in S:
        head.ball('6a2a44',s*.06,y-.09,1.185,.034,.05,.02,n=8)
        head.spike(c,s*.21,y+.24,.5,s*.2,.3,-.14,.12,.5)
        head.spike('d98a9c',s*.225,y+.27,.53,s*.13,.19,-.08,.065,.4)
        L=.55 if piglet else 1
        # Hauer: nach vorn und in weitem Bogen nach oben
        head.plume(BONE,[(s*.15,y-.17,.98,.05*L+.012),(s*(.17+.13*L),y-.17,1.02+.06*L,.055*L+.01),(s*(.17+.2*L),y-.17+.17*L,1.03+.08*L,.04*L),(s*(.17+.15*L),y-.17+.36*L,1.0+.05*L,0)],8,1,SNOW)
        if not piglet:head.plume(BONE,[(s*.17,y-.1,.86,.04),(s*.33,y-.06,.9,.038),(s*.38,y+.09,.9,0)],7,1,SNOW)
        head.ball(dark,s*.2,y+.17,.78,.12,.05,.1,s*.35)
    face(head,.165,y+.08,.83,.085 if piglet else .062,ICE if not piglet else '5a78d8',not piglet,piglet)
    # Borstenkamm bis über den Rücken
    n=5 if piglet else 9
    for i in range(n):
        u=i/(n-1)
        z=.5-1.02*u
        h=(.17 if piglet else .36)*(1.1-.6*abs(u-.3))
        m.spike(dark if i%2 else shade(c,1.35),0,1.0+(.1 if not piglet else -.07)-.26*u*u,z,0,h,-.16,.1,.6)
    if t=='blitzfrischling':
        for i in range(3):m.spike(ICE,(i-1)*.1,.95-.06*abs(i-1),.08-.26*i,(i-1)*.08,.36,-.1,.075,1,SNOW)
    if not piglet:
        for s in S:
            for i in range(4 if big else 3):
                z=.22-.25*i
                m.spike(ICE if big else GOLD,s*.2,1.0-.05*i,z,s*(.24+.04*i),(.5 if big else .34)-.06*i,-.14,.095,1,SNOW)
        m.band(BRASS,0,.7,.36,.45,.43,.035,1.45)
    if big:
        # Donnerhauer: Steinpanzer auf der Stirn, gesprungene Runen, Mähne aus Gewitterwolken
        head.ball('6b6f8f',0,y+.27,.72,.24,.11,.2,n=9)
        head.crest(GOLD,0,y+.3,.93,.09)
        for i in range(5):
            u=tau*(i-2)/9
            m.ball('8d8ac0',.47*sin(u),.86+.31*cos(u),.36-.03*abs(i-2),.2,.17,.2,n=10)
            m.ball('b7b4e0',.4*sin(u),.97+.26*cos(u),.28,.13,.1,.13,n=9)
        for s in S:
            m.plume(GOLD,[(s*.42,.88,.1,.018),(s*.46,.7,-.04,.03),(s*.43,.72,-.2,.026),(s*.44,.52,-.36,0)],5,.5)
            head.spike(ICE,s*.13,y+.33,.66,s*.12,.36,-.1,.06,1,SNOW)
    a.size=.9


def jointed_legs(a,n,r,y,z,reach,c,claw):
    for s in S:
        for j in range(n):
            x=s*r
            v=(j-(n-1)*.5)/(n*.5)
            root=z+.31*v
            leg=a.joint('leg'+str(2*j+int(s>0)),x,y,root)
            k=s*(r+reach*(.73-.14*v*v))
            leg.plume(c,[(x,y,root,.08),(k,y+.196,root+v*.28,.078),
                         (s*(r+reach),.055,root+v*.44,.027),(s*(r+reach-.076),.014,root+v*.46,.003)],6,1,claw)
            leg.ball(claw,k,y+.196,root+v*.28,.091,.087,.089,n=7)

def crab(a):
    c,b,t,m=a.c,a.b,a.id,a.body
    jointed_legs(a,3,.329,.296,-.106,.439,c,b)
    m.form(c,[(.186,.322,.283),(.297,.533,.409,0,0,MILK),(.554,.612,.481),
              (.613,.552,.445,0,0,b),(.831,.366,.318),(.904,.181,.14)],10)
    for s in S:
        m.rod((s*.193,.501,.295),(s*.219,.728,.343),.067,.053,c)
        m.ball(MILK,s*.219,.72,.345,.115,.145,.108)
        arm=a.joint('arm'+str(s),s*.416,.381,.13)
        arm.rod((s*.379,.387,.128),(s*.701,.467,.477),.093,.138,shade(c,.75))
        big=1.38 if t=='knacks' and s==1 else 1
        arm.ball(c,s*.726,.571,.559,.217*big,.203*big,.17*big)
        for sign in S:
            arm.plume(c,[(s*(.746+.068*sign),.602,.592,.113*big),(s*(.785+.142*sign*big),.766,.62,.107*big),
                         (s*(.834+.109*sign),.8+.161*big,.666,0)],8,1,b)
        arm.crest(b,s*.734,.579,.74*big,.075)
    face(m,.222,.729,.432,.076,NAVY,a.royal)
    smile(m,.426,.47,.057)
    if t=='tempelkrabbe':
        for s in S:m.band(GOLD,s*.217,.635,.337,.09,.089,.019)
        for i in range(9):m.spike('ffb597' if i%2 else b,0,.671,-.067,.685*sin((i-4)*.322),.669*cos((i-4)*.322),-.21,.139)
        m.ball(SNOW,0,.911,.124,.14)
    elif t=='knacks':
        m.band(GOLD,0,.609,0,.591,.465,.051)
        for i in range(7):
            u=i*tau/7
            m.spike(INK,.34*sin(u),.747,.224*cos(u),.263*sin(u),.43,.178*cos(u),.132,.88,MILK)
        crown(m,.899,0,.206)
    else:
        for i in range(5):
            u=i*tau/5
            m.spike(b,.27*sin(u),.642,.28*cos(u),.22*sin(u),.38+.12*cos(u),.19*cos(u),.204,1)
        if t=='kieselfuerst':
            for s in S:
                claw=a.parts['arm'+str(s)]
                claw.band(BRASS,s*.725,.555,.554,.245,.193,.038)
                claw.crest(GOLD,s*.723,.56,.779,.102)
                m.spike(GOLD,s*.373,.743,-.155,s*.257,.374,-.232,.101,.81,MILK)
            crown(m,.98,0,.237)
            m.crest(GOLD,0,.567,.489,.086)

def beetle(a):
    t,c,b,m=a.id,a.c,a.b,a.body
    jointed_legs(a,3,.216,.286,-.102,.38,c,b)
    m.ball(INK,0,.437,-.107,.419,.303,.574)
    for s in S:
        m.ball(c,s*.174,.565,-.164,.286,.389,.526,-s*.287,n=14)
        for j in range(3):
            m.ball(b,s*.319,.862-.064*abs(j-1),-.451+j*.223,.057,.044,.091,-s*.681)
    m.plume(b,[(0,.53,-.699,.034),(0,.893,-.388,.035),(0,.94,-.182,.041),(0,.853,.171,.033)])
    h=a.joint('head',0,.495,.195)
    h.ball(c,0,.53,.355,.374,.301,.311,n=14)
    face(h,.158,.545,.626,.071,b,False)
    for s in S:
        h.plume(INK,[(s*.204,.698,.375,.039),(s*.355,.906,.548,.027),(s*.292,1.05,.694,.02)])
        h.ball(b,s*.292,1.05,.694,.065)
    if t=='moosschaber':
        for i in range(7):
            u=i*tau/7
            m.ball(b,.216*sin(u),.89,-.167+.276*cos(u),.154,.128,.145)
        bloom(m,.087,1.058,-.068,.173)
        for s in S:h.spike(BONE,s*.147,.42,.569,s*.055,.034,.269,.079)
    elif t=='muschelkaefer':
        for i in range(7):
            u=(i-3)*.417
            m.ball(b,.24*sin(u),.769+.139*cos(u),-.237,.09,.349,.323,-u)
        h.ball(SNOW,0,.778,.542,.089)
    elif t=='sternkaefer':
        m.crest(GOLD,0,.625,-.686,.14)
        m.band(GOLD,0,.792,-.164,.415,.481,.019)
        for s in S:
            for j in range(2):m.spike('8d9eff',s*.224,.765,-.09,s*.617,.227+.163*j,-.627+j*.326,.169,.38,SNOW)
        h.crest(GOLD,0,.783,.585,.103)
    else:
        h.plume(b,[(0,.701,.462,.098),(0,.91,.605,.08),(0,1.182,.552,0)])
        for s in S:h.spike(b,0,.91,.604,s*.152,.208,.073,.059)
        m.ball(GOLD,0,.568,-.595,.254,.178,.134)

def spider(a):
    m=a.body
    jointed_legs(a,4,.245,.512,0,.71,a.c,a.b)
    m.ball(a.c,0,.631,-.341,.477,.463,.535,n=14)
    m.crest(a.b,0,.648,-.89,.23)
    h=a.joint('head',0,.521,.183)
    h.ball(INK,0,.532,.35,.397,.341,.345,n=14)
    for s in S:
        for i in range(3):h.ball(a.b,s*(.126+i*.103),.781-i*.058,.601-.045*i,.049,n=8)
        h.spike(BONE,s*.115,.474,.636,-s*.064,-.237,.131,.069)
        m.spike(a.b,s*.21,.884,-.351,s*.164,.294,-.067,.084)
    face(h,.139,.579,.665,.088,'eb3b96',True)


def boots(a,c,trim,w=.16):
    for s in S:
        x=w*s
        l=a.joint('leg'+str(s),x,.45,0)
        l.rod((x,.128,.018),(x,.458,0),.079,.106,trim)
        l.form(c,[(.012,.133,.178,x,.061),(.064,.142,.197,x,.066,INK),
                  (.174,.128,.176,x,.055),(.203,.111,.117,x,0),(.305,.14,.123,x,0),
                  (.34,.14,.124,x,0,trim)],10)
        l.crest(trim,x,.232,.124,.048)

def goblin(a):
    t,m=a.id,a.body
    rich=t=='schatzkobold'
    skin='93c958' if not rich else '79b580'
    coat='623d77' if rich else '994435'
    boots(a,BROWN,GOLD)
    m.form(coat,[(.362,.295,.206),(.51,.251,.186),(.76,.289,.214),(.831,.159,.124)])
    m.band(BROWN,0,.516,0,.26,.201,.054)
    m.crest(GOLD,0,.521,.262,.074)
    h=a.joint('head',0,.861,0)
    h.ball(skin,0,1.069,.043,.388,.346,.378,n=14)
    for s in S:
        h.plume(skin,[(s*.247,1.098,.023,.134),(s*.436,1.127,.027,.161),(s*.68,1.354,-.071,0)],7,.56)
        h.spike('c47655',s*.355,1.118,.117,s*.222,.124,-.082,.071,.51)
        h.spike(MILK,s*.152,.902,.359,s*.023,.117,.037,.036)
        arm=a.joint('arm'+str(s),s*.228,.708,.008)
        arm.rod((s*.206,.705,0),(s*.392,.475,.143),.111,.079,skin)
        arm.ball(coat,s*.292,.666,.027,.124,.134,.138)
        arm.ball(skin,s*.418,.459,.171,.101,.122,.127)
    face(h,.164,1.103,.376,.083,'ea8b1e',True)
    h.ball(skin,0,1.046,.434,.084,.071,.13)
    h.form(coat,[(1.222,.402,.425,0,.042),(1.302,.406,.421,0,.036,GOLD if rich else BROWN),
            (1.461,.32,.334,-.015,-.021),(1.564,.167,.172,-.126,-.086),
            (1.599,.026,.026,-.283,-.113)],14,True)
    h.plume(coat,[(-.095,1.461,-.047,.138),(-.295,1.563,-.103,.116),(-.428,1.502,-.134,.043)])
    h.band(GOLD if rich else BRASS,0,1.303,.04,.409,.433,.026)
    h.band(GOLD,-.466,1.039,.056,.064,.071,.016,pi/2)
    h.ball(GOLD,-.423,1.48,-.142,.092)
    if rich:
        m.ball('bd7437',0,.743,-.412,.453,.464,.36,n=14)
        m.band(GOLD,0,1.126,-.448,.236,.192,.032)
        for i in range(7):
            u=i*tau/7
            m.ball(GOLD,.197*sin(u),1.187+.059*sin(u*3),-.425+.188*cos(u),.115,.039,.096,rz=u)
        m.crest(GOLD,0,.76,-.793,.193)
        h.crest(BERRY,0,1.342,.457,.093)
        for i in range(4):m.ball(GOLD,.131*i-.205,.677,.222,.036)
        arm.crest(BRASS,.537,.501,.496,.065)
        arm.rod((.503,.427,.291),(.556,.59,.39),.142,.148,GOLD,14)
    else:
        arm.plume(BRASS,[(.401,.261,.2,.043),(.522,.633,.313,.059),(.59,.87,.405,.148),(.618,.986,.428,.12)])
        arm.band('9994a3',.592,.87,.407,.151,.152,.027)
        h.spike('ea7b44',.191,1.265,.332,.183,.405,-.146,.092,.39,MILK)
    a.size=.91

def sword(m,x,y,z,c,large=False):
    h=.882 if large else .619
    m.rod((x,y-.158,z),(x,y+.224,z),.034,.036,BROWN)
    m.ball(GOLD,x,y-.149,z,.052)
    m.plume(GOLD,[(x-.22,y+.274,z,.012),(x,y+.203,z,.069),(x+.22,y+.274,z,.012)],6)
    m.plume('c8e3ff',[(x,y+.218,z,.077),(x,y+.314,z,.121),(x,y+.21+h*.75,z,.079),
                      (x,y+.21+h,z,0)],4,.32,SNOW)
    m.crest(c,x,y+.256,z+.051,.076)
    m.spike(c,x,y+.303,z+.047,0,h*.53,0,.026,.32)

def guard(m,x,y,z,c,trim,r):
    m.rod((x,y,z),(x,y,z+.082),r,r,trim,8)
    m.rod((x,y,z+.087),(x,y,z+.123),r*.878,r*.776,c,8)
    m.crest(trim,x,y,z+.126,r*.573)
    m.crest(ICE,x,y,z+.21,r*.189)

def knight(a):
    t,c,b,m=a.id,a.c,a.b,a.body
    king=a.kind=='boneking'
    glacial=t in ('glazius','frostskelett')
    heavy=king or t in ('geisterritter','ossar')
    metal='43516f' if heavy else '6b5572'
    trim='a6eaff' if glacial else GOLD if heavy else BONE
    glow=ICE if glacial or t=='geisterritter' else 'ff3859' if t=='ossar' else 'dc88ff'
    boots(a,metal if heavy else BROWN,trim)
    m.form(metal if heavy else INK,[(.334,.312,.221),(.397,.322,.236,0,0,trim),
         (.571,.225,.183),(.808,.363,.223),(.921,.228,.201)])
    for i in range(3):
        y=.592+i*.093
        m.plume(trim if heavy else c,[(-.255-i*.025,y+.06,.117,.045),(0,y,.226,.044),(.255+i*.025,y+.06,.117,.045)],6)
    m.band(BROWN,0,.492,0,.267,.216,.047)
    m.crest(trim,0,.504,.263,.083)
    m.band(b,0,.873,0,.301,.238,.082)
    if heavy:
        m.form(b,[(.117,.544,.154,0,-.353),(.179,.536,.154,0,-.35,trim),(.812,.393,.158,0,-.23),
                  (.947,.288,.128,0,-.169)],16)
        m.crest(trim,0,.586,-.447,.127)
        m.crest(glow,0,.789,.283,.109)
    h=a.joint('head',0,.939,0)
    h.ball(c,0,1.239,.022,.37,.356,.351,n=14)
    h.form(c,[(.894,.159,.132,0,.132),(.941,.201,.169,0,.142),
               (1.013,.217,.177,0,.146,INK),(1.151,.262,.182,0,.136)],12)
    for i in range(-2,3):h.ball(c,i*.065,1.006,.328-i*i*.011,.033,.045,.031,n=6)
    for s in S:
        h.ball(INK,s*.143,1.213,.328,.128,.124,.053,s*.29)
        h.ball(glow,s*.14,1.209,.381,.066,.049,.024,s*.33)
        h.ball(SNOW,s*.14,1.219,.399,.031,.023,.014)
        h.ball(c,s*.167,1.348,.308,.162,.044,.052,s*.381)
        arm=a.joint('arm'+str(s),s*.289,.826,0)
        x=s*(.521 if heavy else .422)
        arm.rod((s*.286,.833,0),(x,.527,.124),.085,.067,c)
        arm.ball(metal if heavy else c,x,.561,.124,.117,.132,.122)
        arm.ball(c,x,.479,.203,.09,.093,.092)
        if heavy:
            arm.form(metal,[(.734,.185,.178,s*.416,0),(.812,.228,.205,s*.441,0,trim),
                           (.978,.134,.172,s*.413,0),(1.034,.058,.103,s*.405,0,b)],8)
            for i in range(3 if king else 1):
                arm.spike(trim,s*(.42+.049*i),.908,.096-i*.103,s*.23,.32-.051*i,-.063,.075,1,glow)
        if s==1 and t=='glazius':
            arm.rod((.471,.069,.271),(.771,1.626,.271),.052,.038,metal)
            for i in range(5):arm.band(trim,.527+i*.052,.41+i*.26,.271,.069,.071,.018)
            arm.crest(ICE,.795,1.643,.271,.254)
            for side in S:arm.spike(b,.735,1.38,.271,side*.312,.561,.034,.098,.71,SNOW)
        elif s==1 and t not in ('knochenbrut','ossar'):sword(arm,x,.483,.285,b,king)
        if s==-1 and t in ('gruftwicht','geisterritter','ossar','glazius'):guard(arm,x,.58,.261,b,trim,.323 if heavy else .24)
        if t=='knochenbrut':arm.spike(c,x,.48,.214,s*.227,-.18,.245,.074)
    h.spike(INK,0,1.059,.357,0,.086,.011,.036)
    if t=='gruftwicht':
        h.form(b,[(1.357,.383,.371),(1.397,.394,.382,0,0,trim),
                  (1.591,.288,.254),(1.718,.012,.012)],12)
        h.crest(GOLD,0,1.42,.396,.056)
    elif t=='knochenbrut':
        for s in S:h.spike(c,.181*s,1.448,0,.171*s,.273,-.041,.081)
    elif t=='frostskelett':
        for s in S:
            h.spike(ICE,s*.212,1.22,.19,s*.217,-.373,-.183,.132)
            a.parts['arm'+str(s)].ball(b,s*.349,.747,.063,.151,.093,.117)
        for i in range(-2,3):h.spike(b,.113*i,1.441,0,i*.056,.394-.064*abs(i),-.114,.091,1,ICE)
    elif t=='knochenwicht':
        h.band(b,0,1.43,.018,.337,.313,.055)
        h.spike(BERRY,.244,1.418,0,.266,.287,-.259,.119)
    elif t in ('ossar','geisterritter'):
        h.form(metal,[(1.328,.395,.364),(1.375,.401,.381,0,0,trim),
                (1.572,.269,.273),(1.664,.026,.066)],12)
        h.plume(b,[(0,1.568,0,.141),(0,1.837,-.142,.143),(0,1.686,-.373,.082),(0,1.317,-.494,0)])
        h.crest(trim,0,1.372,.382,.099)
        if t=='ossar':
            for s in S:h.plume(BONE,[(s*.303,1.386,.025,.113),(s*.522,1.584,0,.086),(s*.52,1.854,-.131,0)])
            arm.rod((.569,.153,.274),(.681,1.261,.295),.058,.061,BROWN)
            for s in S:arm.plume(b,[(.675,1.117,.296,.074),(.675+s*.22,1.113,.296,.131),(.675+s*.338,1.113,.296,.246)],6,.34,trim)
    elif king:
        crown(h,1.424,.019,.398,trim,glow,9)
        for s in S:
            if glacial:
                h.spike('c4f8ff',s*.123,1.035,.312,-s*.058,-.394,.087,.119,.67)
                for i in range(3):h.spike(b,s*.239,1.266,.071-i*.093,s*(.257+i*.035),.302+i*.116,-.081,.103,.75,ICE)
            else:
                h.plume(INK,[(s*.239,1.342,.051,.157),(s*.526,1.507,-.05,.109),(s*.68,1.83,-.105,.063),(s*.598,2.079,-.167,0)],8,1,GOLD)
                h.spike(b,s*.231,1.088,0,s*.153,-.302,-.161,.098)
        if glacial:
            for i in range(5):
                h.spike(b,(i-2)*.066,1.03,.327,(i-2)*.023,-.433+abs(i-2)*.078,.102,.056,.86,ICE)
            h.crest(ICE,0,1.43,.426,.102)
        else:
            for s in S:m.spike(b,s*.272,.858,-.23,s*.403,-.719,-.329,.195,.49,GOLD)
            staff=a.parts['arm-1']
            staff.rod((-.473,.08,.278),(-.867,1.566,.288),.033,.043,GOLD)
            staff.crest(b,-.894,1.67,.289,.172)
            staff.band(trim,-.895,1.668,.286,.255,.255,.026,pi/2)
    a.size=1.03 if king else .949


def reef(m,x,y,z,s,c):
    m.plume(c,[(x,y,z,.077),(x+s*.131,y+.186,z,.061),(x+s*.119,y+.394,z-.061,.028)])
    for i in S:
        m.plume(c,[(x+s*.105,y+.139,z,.047),(x+s*(.135+i*.131),y+.232,z,.034),(x+s*(.157+i*.126),y+.333,z,.019)])
        m.ball(MILK,x+s*(.157+i*.126),y+.332,z,.037,n=7)

def golem(a):
    t,c,b,m=a.id,a.c,a.b,a.body
    ocean=t in ('korallenwaechter','korallenkoloss')
    ice=t in ('eisgolem','frostwaechter','kristallkoloss')
    storm=t in ('donnerhueter','orkan')
    core='ff8552' if t=='golemherz' else b
    rock=shade(c,.52)
    band=GOLD if storm or ocean else rock
    m.form(rock,[(.329,.287,.205),(.512,.359,.286),(.553,.364,.278,0,0,band),(.764,.275,.211)],8)
    m.form(c,[(.567,.257,.206),(.938,.507,.349),(1.142,.497,.315),(1.204,.272,.256,0,0,rock)],8)
    for i in range(3):m.crest([band,INK,core][i],0,.905,.344+.057*i,.224-.042*i)
    m.crest(SNOW,0,.945,.533,.049)
    h=a.joint('head',0,1.153,-.034)
    h.form(c,[(1.111,.189,.176),(1.221,.282,.258),(1.484,.286,.24),(1.584,.151,.151,0,0,rock)],8)
    h.form(INK,[(1.25,.236,.195,0,.083),(1.418,.27,.198,0,.088)],8)
    h.crest(core,0,1.338,.292,.077)
    for s in S:
        h.spike(core,s*.049,1.35,.303,s*.177,.053,-.064,.042,.65)
        x=s*.226
        leg=a.joint('leg'+str(s),x,.565,0)
        leg.form(c,[(.012,.195,.23,x,.051),(.081,.223,.293,x,.073,rock),
                    (.221,.198,.238,x,.027),(.302,.163,.161,x,0),
                    (.341,.136,.137,x,0,core),(.481,.141,.15,x,0,rock)],8)
        arm=a.joint('arm'+str(s),s*.467,1.03,0)
        arm.form(c,[(.796,.19,.201,s*.608,0),(.901,.301,.283,s*.631,0,rock),
                    (1.044,.326,.301,s*.609,0),(1.252,.269,.235,s*.583,0),
                    (1.323,.154,.146,s*.537,0,band)],7)
        arm.ball(core,s*.684,.791,0,.127)
        arm.form(rock,[(.239,.193,.181,s*.745,.183),(.397,.259,.244,s*.747,.117),
                       (.576,.238,.238,s*.719,.057,c),(.612,.243,.25,s*.711,.042,core),
                       (.753,.197,.193,s*.673,.021,c)],7)
        for j in range(3):arm.rod((s*(.621+j*.128),.471,.285),(s*(.621+j*.128),.266,.31),.092,.078,c,6)
        if ocean:
            reef(arm,s*.677,1.198,.011,s,'e64e69')
            arm.ball(SNOW,s*.697,1.036,.281,.102)
            if t=='korallenkoloss':
                arm.plume('c43459',[(s*.51,.42,.201,.049),(s*.722,.538,.359,.059),(s*.96,.674,.158,.062)])
                for j in range(4):arm.ball(MILK,s*(.554+j*.113),.392,.376,.052)
                m.spike('bd3751',s*.243,1.021,-.231,s*.703,.723,-.257,.252,.58,'f58073')
                reef(h,s*.186,1.44,.037,s,'da3b5f')
                for i in range(5):arm.spike('ffe8cf',s*.642,1.082,-.172,s*.43*sin(i*.36),.561*cos(i*.36),-.117,.127)
        if ice:
            n={'kristallkoloss':4,'frostwaechter':3,'eisgolem':2}[t]
            for j in range(n):
                arm.spike(b,s*(.507+j*.106),1.163,-.09+j*.043,s*(.123+.097*j),.531-.054*j,-.116,.123,1,ICE)
            if t=='frostwaechter':
                h.plume(b,[(s*.21,1.453,0,.122),(s*.342,1.703,-.112,.097),(s*.253,1.972,-.168,0)],6,1,SNOW)
                arm.crest(GOLD,s*.652,1.06,.314,.11)
            elif t=='kristallkoloss':m.spike('a29bfc',s*.249,1.102,-.207,s*.148,.837,-.202,.19,.88,ICE)
        if t=='steingolem':
            arm.ball(LEAF,s*.615,1.268,.038,.251,.1,.183)
            arm.spike(PINE,s*.627,1.244,.057,s*.191,.306,-.066,.081)
        if t=='golemherz':
            for j in range(2):
                arm.spike(INK,s*.725,1.159,.134-j*.26,s*.297,.414,0,.16,.9,core)
                arm.plume(core,[(s*.501,.936+j*.078,.25,.023),(s*.652,1.024+j*.076,.31,.029),(s*.815,1.07+j*.092,.207,.007)])
        if storm:
            arm.band(GOLD,s*.644,1.032,0,.348,.328,.04)
            arm.crest(core,s*.665,1.041,.389,.074)
            for i in range(4 if t=='orkan' else 2):
                arm.spike(core,s*.629,.969+i*.057,-.157,s*(.65-i*.087),.283+i*.159,-.328,.12,.58,SNOW)
    if t=='korallenkoloss':
        m.band('be4458',0,.618,0,.411,.296,.091)
        m.crest(GOLD,0,.671,.386,.104)
        for s in S:m.plume(GOLD,[(s*.151,.807,.346,.021),(s*.338,.929,.293,.059),(s*.522,1.131,.129,.016)])
    if t=='korallenwaechter':h.ball(MILK,0,1.592,-.021,.151)
    if t=='orkan':
        for s in S:
            h.plume(ICE,[(0,1.358,.289,.036),(s*.154,1.392,.243,.059),(s*.364,1.512,.148,0)])
            for j in range(3):
                m.plume(GOLD,[(s*.177,.813+j*.099,.337,.016),(s*.384,.931+j*.075,.263,.034),(s*.556,.997+j*.084,.144,.011)])
        h.band(GOLD,0,1.817,0,.529,.521,.048,.326)
        h.crest(ICE,0,1.705,.308,.181)
        for s in S:
            h.plume(c,[(s*.121,1.391,.12,.113),(s*.404,1.656,.076,.157),(s*.621,1.902,-.17,.064),(s*.617,2.185,-.239,0)],7,.91,ICE)
            for i in range(4):m.ball('b9eaff',s*(.248+.084*i),1.173,.128-i*.182,.146,.138,.164)
    if t=='donnerhueter':
        for s in S:
            arm=a.parts['arm'+str(s)]
            arm.band(GOLD,s*.716,.579,.091,.268,.258,.025)
            arm.crest(b,s*.669,.435,.409,.066)
        h.plume(GOLD,[(0,1.539,0,.083),(-.137,1.721,.012,.09),(.062,1.821,.015,.077),(-.081,2.016,.03,0)],5,.54)
    a.size=.936 if not storm else .866

def crystal(a):
    m,t=a.body,a.id
    ice=t=='eiskristall'
    c,b=('65c6fa','dcffff') if ice else ('9551cf','ff92ed')
    m.form(c,[(.155,.017,.021),(.53,.239,.237),(.626,.336,.316,0,0,b),
              (1.205,.327,.31),(1.743,.015,.018,0,0,b)],6)
    m.band(GOLD if ice else INK,0,.721,0,.376,.37,.036,.366)
    m.band(b,0,1.065,0,.392,.389,.024,-.386)
    m.crest(SNOW,0,.914,.334,.162)
    m.crest(c,0,.923,.41,.068)
    for i in range(5):
        u=(i+.5)*tau/5
        a.body.spike(b if ice else INK,.3*sin(u),.352,.3*cos(u),.34*sin(u),.391,.34*cos(u),.115,.9,c)
    if not ice:
        for s in S:
            m.plume(INK,[(s*.166,.142,0,.042),(s*.463,.667,0,.096),(s*.591,1.284,0,.059),(s*.426,1.551,0,0)])
    a.gait='float'

def seal(a):
    # Seelensiegel: gebundener Seelenstein mit Schädel, Ketten und vier Grabpfeilern
    m=a.body
    m.form(INK,[(.02,.52,.52),(.12,.55,.55,0,0,'5b3a8c'),(.2,.4,.4),(.26,.34,.34)],8)
    m.form('9551cf',[(.3,.03,.03),(.62,.27,.27,0,0,'e6b8ff'),(1.2,.33,.33),(1.62,.2,.2,0,0,'ff92ed'),(1.95,.012,.012)],6)
    for y,t in ((.66,.34),(1.18,-.34)):m.band(GOLD,0,y,0,.4,.4,.034,t)
    m.ball(MILK,0,1.02,.33,.2,.19,.12)
    m.ball(MILK,0,.88,.36,.12,.08,.08)
    for s in S:m.ball(INK,s*.078,1.02,.43,.056,.066,.04)
    m.crest(GOLD,0,1.33,.33,.12)
    for i in range(4):
        u=(i+.5)*tau/4
        m.spike(INK,.52*sin(u),.1,.52*cos(u),.66*sin(u),1.12,.66*cos(u),.13,.9,'9551cf')
        m.ball('ff92ed',.66*sin(u),1.2,.66*cos(u),.075)
        m.rod((.62*sin(u),.86,.62*cos(u)),(.24*sin(u),1.12,.24*cos(u)),.03,.03,GOLD)
    a.gait='float'

def siren(a):
    m,c,t=a.body,a.c,a.id
    queen=t=='nerissa'
    silk='21407b' if queen else '332449'
    edge=GOLD if queen else 'ff83bb'
    light=ICE if queen else LILAC
    a.gait='float'
    m.form(c,[(.119,.476,.392),(.19,.489,.391,0,0,edge),
              (.546,.252,.204),(.728,.209,.179,0,0,silk),(.953,.293,.215),(.999,.132,.124,0,0,edge)],24,True,6)
    for i in range(8):
        u=i*tau/8
        m.spike(silk,.13*sin(u),.718,.122*cos(u),.37*sin(u),-.564,.359*cos(u),.141,.86,light)
    m.band(edge,0,.718,0,.234,.213,.046)
    m.crest(light,0,.868,.253,.122)
    h=a.joint('head',0,.983,0)
    h.ball(silk,0,1.307,.067,.364,.377,.312,n=14)
    face(h,.136,1.324,.338,.081,light,True)
    h.ball(c,0,1.404,-.09,.451,.445,.357,n=16)
    for s in S:
        h.plume(c,[(s*.183,1.634,.128,.202),(s*.354,1.36,.137,.135),(s*.368,.986,.135,.074),(s*.293,.834,.203,.005)])
        h.plume(c,[(s*.186,1.401,-.12,.216),(s*.38,.841,-.279,.215),(s*.653,.526,-.433,.103),(s*.766,.836,-.641,.003)],8,1,light)
        arm=a.joint('arm'+str(s),s*.222,.927,0)
        arm.plume(silk,[(s*.203,.892,0,.087),(s*.381,.78,.073,.117),(s*.519,.593,.092,.203)],9,.753,edge)
        arm.ball(light,s*.572,.55,.159,.102)
        if queen:
            reef(h,s*.341,1.502,-.073,s,'ff7088')
            for i in range(4):h.spike('ffb2b1',s*.271,1.26,.066,s*(.39-.03*i),.069+i*.13,-.073,.089,.51,MILK)
            m.ball(SNOW,s*.196,.961,.189,.086)
        else:
            h.plume(INK,[(s*.233,1.651,0,.101),(s*.438,1.782,0,.102),(s*.428,2.019,0,.012)],7,.87,edge)
    h.crest(edge,0,1.609,.383,.146)
    h.crest(light,0,1.603,.454,.072)
    arm.rod((.498,.061,.274),(.819,1.639,.281),.042,.031,edge)
    if queen:
        crown(h,1.736,0,.244)
        arm.ball(SNOW,.846,1.786,.28,.134)
        for s in S:arm.spike(GOLD,.79,1.524,.275,s*.206,.42,-.036,.061)
    else:
        arm.band(edge,.835,1.716,.278,.21,.21,.026,pi/2)
        arm.crest(light,.839,1.723,.299,.102)
    a.size=.925

def wisp(a):
    c,b,t,m=a.c,a.b,a.id,a.body
    if t in ('azura','seraphel'):return spirit(a)
    if t in ('eiskristall','grabkristall'):return crystal(a)
    if t=='seelensiegel':return seal(a)
    if t in ('nerissa','schattenpriesterin'):return siren(a)
    a.gait='float'
    if t=='perlenauge':
        m.ball(c,0,.873,0,.446,n=16)
        m.band(GOLD,0,.878,.356,.309,.32,.034,pi/2)
        m.ball(PINE,0,.872,.371,.291,.302,.148)
        m.ball(ICE,0,.872,.45,.232,.251,.102)
        m.ball(INK,0,.878,.511,.154,.209,.078)
        m.ball(SNOW,-.082,.969,.574,.059)
        for i in range(11):
            u=i*tau/11
            m.spike(c,.29*sin(u),.878+.29*cos(u),0,.412*sin(u),.412*cos(u),-.211,.139,.73,b)
        return
    m.form(c,[(.34,.192,.172),(.556,.374,.337),(.919,.419,.371),
        (1.109,.276,.23), (1.378,.042,.044,.112,-.052)],16,True)
    m.ball('1f3760',0,.771,.208,.339,.267,.218,n=14)
    for s in S:
        m.ball(MILK,s*.121,.794,.414,.048,.086,.036,n=10)
        m.ball(ICE,s*.134,.788,.43,.031,.062,.032)
        arm=a.joint('arm'+str(s),s*.307,.732,0)
        arm.ball(b,s*.453,.645,.128,.128,.204,.097,-s*.596)
    tail=a.joint('tail',0,.49,0)
    tail.plume(c,[(0,.51,0,.224),(-.035,.304,-.032,.152),(.129,.136,-.119,.081),(.225,.179,-.279,.017)],9,.86,b)
    if t=='moorgeist':
        for s in S:m.spike(PINE,s*.208,1.062,0,s*.225,.244,-.06,.098)
        bloom(m,.116,1.214,.106,.129,MILK)
    elif t=='irrwisch':
        for s in S:
            for j in range(2):m.ball(b,s*.412,.882+j*.172,-.071,.139,.316,.062,-s*(1.412-.66*j))
        m.crest(GOLD,0,1.056,.29,.086)
    elif t=='irrlichtmutter':
        for i in range(9):
            u=i*tau/9
            m.spike(MILK,.182*sin(u),.981,.182*cos(u),.33*sin(u),.574,.33*cos(u),.126,.83,ICE)
        m.band(GOLD,0,1.498,0,.489,.492,.027,-.316)
        m.crest(GOLD,0,1.092,.323,.127)
    elif t=='sterngeist':
        for i in range(5):
            u=i*tau/5
            m.spike(GOLD,.184*sin(u),.825+.184*cos(u),.003,.643*sin(u),.643*cos(u),.01,.261,.57,MILK)
        m.crest(MILK,0,1.11,.289,.103)
    elif t=='eisgeist':
        for i in range(7):
            u=i*tau/7
            m.spike('789af1',.261*sin(u),.977,.261*cos(u),.232*sin(u),.492,.232*cos(u),.092,.89,b)
        m.band('7eb3ff',0,.502,0,.388,.362,.048)
    elif t=='brandgeist':
        for i in range(4):m.plume(b,[(i*.133-.215,.99,0,.103),(i*.126-.228,1.354,-.116,.111),
                (i*.147-.247,1.48,-.339,.068),(i*.122-.211,1.383,-.468,0)])
        for i in range(6):
            m.ball(ICE,.216*sin(i*1.2),1.432+.073*cos(i*2.7),-.383,.074,n=8)
        m.band(ICE,0,.422,0,.35,.329,.038,.26)
    else:
        for s in S:
            for j in range(3):m.spike('ff9790',s*.258,.655+j*.16,0,s*.39,.061+j*.112,-.051,.109,.62,MILK)
        m.ball(SNOW,.141,1.352,-.034,.106)

# ---- Elite-Gegner (Stufe 30) ----
def spirit(a):
    # Azura: Sternenmagierin mit Himmelsringen. Seraphel: gefallene Wächterin mit einem zerbrochenen Flügel.
    m,t=a.body,a.id
    angel=t=='seraphel'
    robe,dark,edge,light,hair=('f7ecd0','b9a27a',GOLD,'ffe9a0','fff6d8') if angel else ('4a6adf','202a66','cfe2ff',ICE,'dcefff')
    a.gait='float'
    m.form(robe,[(.05,.05,.05),(.16,.4,.34),(.23,.45,.37,0,0,edge),(.28,.43,.35),(.6,.25,.2),
                 (.78,.2,.17,0,0,dark),(.98,.28,.21),(1.05,.13,.12,0,0,edge)],20,True,5)
    for i in range(10):
        u=i*tau/10
        m.spike(dark if i%2 else robe,.2*sin(u),.66,.18*cos(u),.34*sin(u),-.74,.32*cos(u),.12,.7,edge)
    m.band(edge,0,.78,0,.22,.195,.04)
    m.crest(light,0,.93,.25,.12)
    for s in S:m.plume(edge,[(s*.05,.74,.2,.02),(s*.12,.45,.3,.03),(s*.1,.14,.37,.004)],6)
    h=a.joint('head',0,1.04,0)
    h.ball('ffe6d0' if angel else 'cfe0ff',0,1.33,.06,.32,.33,.29,n=14)
    face(h,.125,1.33,.3,.078,'e0a030' if angel else '3f8aff',True)
    smile(h,1.19,.33,.04)
    h.ball(hair,0,1.44,-.07,.4,.36,.34,n=16)
    for i in range(-2,3):h.spike(hair,i*.12,1.64,.16,i*.06,-.2+.02*abs(i),.16,.1,.7,SNOW)
    for s in S:
        h.plume(hair,[(s*.3,1.5,.06,.12),(s*.38,1.2,.1,.1),(s*.34,.92,.14,.05),(s*.36,.72,.1,0)],8)
        h.plume(hair,[(s*.16,1.44,-.2,.2),(s*.3,1.0,-.33,.17),(s*.36,.6,-.42,.1),(s*.46,.34,-.5,0)],8,1,light)
        arm=a.joint('arm'+str(s),s*.23,.96,0)
        arm.plume(robe,[(s*.21,.93,0,.09),(s*.38,.8,.08,.12),(s*.5,.62,.14,.19)],9,.8,edge)
        arm.band(edge,s*.5,.61,.14,.16,.15,.022,.5)
        arm.ball('ffe6d0' if angel else 'cfe0ff',s*.54,.56,.21,.085)
    if angel:
        # Heiligenschein mit Sprung, ein ganzer und ein zerbrochener Flügel, Lichtlanze
        h.band(GOLD,0,1.93,-.03,.3,.3,.032,.24)
        for i in range(5):h.spike(MILK,.3*sin(i*tau/5+.3),1.93,-.03+.3*cos(i*tau/5+.3),.12*sin(i*tau/5+.3),.12,.12*cos(i*tau/5+.3),.045,1,GOLD)
        for s in S:
            n=7 if s<0 else 4
            for i in range(n):
                k=1-i*.09
                e=.86 if s<0 else .5
                m.plume(SNOW if i%2 else 'ffe9b0',[(s*.14,1.0-.05*i,-.2,.07),(s*(.42*k+.14),1.32-.13*i,-.32,.1),(s*(e*k+.2),1.62-.27*i,-.36,.0)],6,.4,light)
            m.crest(GOLD,s*.17,1.0,-.24,.1)
        for i in range(3):m.spike('7fc0ff',.5+.13*i,1.45-.32*i,-.36,.07,-.16,.02,.05,.5,SNOW)
        arm=a.parts['arm1']
        arm.rod((.56,.05,.24),(.72,1.75,.26),.036,.03,GOLD)
        for s in S:arm.spike(MILK,.72,1.72,.26,s*.2,.1,0,.08,.6,GOLD)
        arm.spike(ICE,.72,1.72,.26,.06,.56,.01,.12,.6,SNOW)
    else:
        # Sternenhut, zwei Himmelsringe und schwebende Kristalle
        h.form(dark,[(1.6,.56,.54,0,-.03),(1.65,.57,.55,0,-.03,edge),(1.68,.36,.34,0,-.03),(1.95,.25,.24,.03,-.08),
                     (2.2,.13,.13,.12,-.17),(2.34,.012,.012,.28,-.26)],16)
        h.band(edge,0,1.71,-.03,.35,.33,.034)
        h.crest(light,0,1.76,.34,.11)
        h.ball(light,.29,2.32,-.27,.07,n=8)
        m.band(edge,0,.86,0,.68,.68,.022,.42)
        m.band(light,0,.86,0,.8,.8,.014,-.36)
        for i in range(6):
            u=i*tau/6
            m.crest([light,'8fb0ff',MILK][i%3],.8*sin(u),.86+.8*cos(u)*sin(.36),.8*cos(u)*cos(.36),.085,1.7)
        for s in S:
            m.spike('8fb0ff',s*.2,1.0,-.2,s*.42,.5,-.2,.13,.8,ICE)
            m.spike(dark,s*.22,.9,-.2,s*.56,.16,-.16,.12,.8,ICE)
        a.parts['arm-1'].crest(ICE,-.58,.74,.26,.15)
    a.size=.93

def aldric(a):
    # Der Hüter des Drachengrabs: Knochenritter in Drachenrüstung, Helm aus einem Drachenschädel.
    m,b=a.body,a.b
    bone,old,teal,gold='efe2c0','a48d64','6fffd2',GOLD
    boots(a,'3a4652',bone)
    m.form('2c3640',[(.32,.3,.22),(.4,.33,.25,0,0,gold),(.58,.24,.19),(.84,.4,.26),(.98,.24,.21,0,0,bone)],10)
    for i in range(4):
        y=.55+i*.09
        m.plume(bone,[(-.28-i*.02,y+.08,.1,.05),(0,y,.25,.045),(.28+i*.02,y+.08,.1,.05)],6)
    m.crest(teal,0,.84,.32,.12)
    m.band(b,0,.92,0,.33,.27,.09)
    # zerrissener Umhang
    for i in range(-3,4):m.plume(b if i%2 else '1c5f54',[(i*.09,.95,-.2,.1),(i*.13,.55,-.36,.12),(i*.16,.12+.07*(i%2),-.44,.0)],6,.4,teal)
    h=a.joint('head',0,.96,0)
    h.ball(INK,0,1.24,.03,.31,.32,.3,n=12)
    for s in S:
        h.ball(teal,s*.12,1.22,.33,.06,.045,.03,s*.35)
        h.ball(SNOW,s*.12,1.23,.355,.026,.02,.014)
    # Drachenschädel über dem Kopf: Oberkiefer, Zähne, Hörner
    h.form(bone,[(1.33,.4,.38,0,.02),(1.45,.42,.4,0,.0),(1.62,.3,.3,0,-.04),(1.7,.1,.12,0,-.08)],10)
    h.plume(bone,[(0,1.5,.2,.23),(0,1.44,.5,.17),(0,1.38,.72,.1)],8,.72)
    for s in S:
        h.ball(INK,s*.17,1.53,.32,.075,.06,.06)
        h.ball(teal,s*.17,1.53,.37,.032,.028,.02)
        for i in range(4):h.spike(SNOW,s*(.17-.018*i),1.4,.34+.1*i,0,-.15+.015*i,.02,.035,1)
        h.plume(bone,[(s*.26,1.56,-.06,.13),(s*.52,1.72,-.2,.1),(s*.62,2.0,-.34,.06),(s*.54,2.26,-.4,0)],8,1,gold)
        h.plume(old,[(s*.3,1.42,-.1,.09),(s*.5,1.42,-.26,.06),(s*.6,1.56,-.42,0)],7,1,bone)
        arm=a.joint('arm'+str(s),s*.3,.88,0)
        x=s*.54
        arm.rod((s*.3,.86,0),(x,.55,.13),.085,.07,bone)
        arm.ball('3a4652',x,.57,.13,.12,.13,.12)
        arm.ball(bone,x,.48,.21,.095)
        arm.form('3a4652',[(.76,.2,.2,s*.45,0),(.85,.25,.22,s*.47,0,gold),(1.02,.15,.18,s*.44,0),(1.08,.05,.1,s*.42,0,bone)],8)
        for i in range(3):arm.spike(bone,s*(.44+.06*i),.95,.12-i*.12,s*.26,.34-.06*i,-.05,.085,1,teal)
    sword(a.parts['arm1'],.55,.48,.3,teal,True)
    guard(a.parts['arm-1'],-.55,.58,.27,b,gold,.36)
    a.size=1.0

def grollmar(a):
    # Der wandernde Berg: Bernsteinfels mit einem Gipfel auf dem Rücken, Kiefern und glühenden Spalten.
    m=a.body
    rock,dark,moss,lava='c9803a','6e4426','7fae4a','ffb648'
    m.form(dark,[(.3,.34,.27),(.5,.42,.34),(.56,.4,.32,0,0,GOLD),(.76,.32,.26)],8)
    m.form(rock,[(.56,.34,.28),(.92,.62,.45),(1.16,.6,.42),(1.28,.34,.32,0,0,dark)],8)
    for i in range(3):m.crest([GOLD,INK,lava][i],0,.9,.42+.055*i,.25-.05*i)
    for s in S:
        for j in range(3):m.plume(lava,[(s*.12,.74+j*.16,.43,.012),(s*.3,.8+j*.15,.39,.026),(s*.5,.92+j*.12,.24,.005)],5)
    # der Gipfel
    for x,z,hh,r in ((0,-.34,1.25,.34),(-.32,-.3,.8,.25),(.34,-.28,.95,.26),(.12,-.55,.7,.22)):
        m.spike(dark if x else rock,x,.95,z,x*.3,hh,-.12,r,1,SNOW)
    for x,y,z in ((-.42,1.42,-.18),(.44,1.44,-.12),(.2,1.5,-.12),(-.18,1.46,-.1)):
        m.rod((x,y-.12,z),(x,y+.05,z),.026,.022,BROWN)
        for k in range(3):m.form(PINE if k%2==0 else '3a8a5a',[(y+.02+k*.1,.11-k*.026,.11-k*.026,x,z),(y+.17+k*.1,.008,.008,x,z)],7)
    m.ball(moss,-.3,1.24,.12,.26,.1,.2)
    m.ball(moss,.3,1.24,.1,.24,.1,.2)
    h=a.joint('head',0,1.16,.12)
    h.form(rock,[(1.08,.22,.2,0,.2),(1.2,.31,.28,0,.2),(1.42,.31,.27,0,.18),(1.53,.19,.18,0,.14,moss)],8)
    h.form(INK,[(1.2,.24,.2,0,.29),(1.34,.27,.2,0,.29)],8)
    for s in S:
        h.spike(lava,s*.06,1.27,.51,s*.16,.05,-.05,.048,.65)
        h.plume(dark,[(s*.05,1.39,.47,.045),(s*.24,1.45,.4,.06),(s*.34,1.5,.26,0)],6)
        h.spike(BONE,s*.12,1.12,.42,s*.05,.17,.08,.05)
        h.form(shade(rock,.8),[(1.0,.05,.05,s*.1,.4),(1.12,.12,.1,s*.09,.36)],6)
        x=s*.26
        leg=a.joint('leg'+str(s),x,.56,0)
        leg.form(rock,[(.012,.23,.27,x,.05),(.09,.27,.33,x,.08,dark),(.24,.22,.26,x,.02),(.34,.15,.15,x,0,lava),(.5,.17,.17,x,0,dark)],8)
        arm=a.joint('arm'+str(s),s*.54,1.06,0)
        arm.form(rock,[(.78,.22,.23,s*.7,0),(.92,.36,.34,s*.73,0,dark),(1.1,.39,.36,s*.7,0),(1.32,.3,.27,s*.66,0),(1.42,.15,.14,s*.6,0,moss)],7)
        arm.ball(lava,s*.78,.76,0,.14)
        arm.form(dark,[(.13,.24,.23,s*.86,.2),(.33,.34,.32,s*.87,.14),(.55,.3,.29,s*.83,.06,rock),(.6,.3,.3,s*.82,.05,GOLD),(.75,.22,.22,s*.78,.02,rock)],7)
        for j in range(3):
            arm.rod((s*(.71+j*.16),.42,.33),(s*(.71+j*.16),.17,.36),.115,.095,rock,6)
            arm.spike(lava,s*(.62+j*.12),1.2,-.1+j*.08,s*(.1+.1*j),.42-.05*j,-.1,.1,1,SNOW)
        arm.plume(lava,[(s*.62,.3,.42,.01),(s*.84,.44,.46,.026),(s*1.04,.36,.38,.006)],5)
    a.size=.9

def silkara(a):
    # Die Mondweberin: Spinnenkönigin mit Mondsichel, Krone und Netzschleier.
    m,c,b=a.body,a.c,a.b
    jointed_legs(a,4,.27,.56,0,.86,'2a1f48',b)
    m.ball(c,0,.76,-.5,.56,.56,.66,n=16)
    m.ball('7a5cc0',0,.95,-.52,.42,.4,.52,n=14)
    # Mondsichel auf dem Hinterleib
    m.plume(MILK,[(-.22,1.18,-.3,.01),(-.3,1.32,-.52,.07),(-.2,1.36,-.74,.09),(0,1.32,-.86,.09),(.2,1.36,-.74,.09),(.3,1.32,-.52,.07),(.22,1.18,-.3,.01)],8)
    m.crest(b,0,.8,-1.17,.26)
    for s in S:
        for i in range(3):m.spike(b,s*(.2+.09*i),1.14-.13*i,-.42-.16*i,s*.24,.28-.05*i,-.1,.08,1,SNOW)
        for i in range(4):m.plume('d8c8ff',[(s*.1*i,1.05-.03*i,-.05,.01),(s*(.2+.12*i),.7,-.1,.012),(s*(.3+.12*i),.3+.06*i,-.2,.004)],4)
    h=a.joint('head',0,.58,.2)
    h.ball('3a2a5c',0,.66,.38,.42,.38,.36,n=14)
    h.ball(MILK,0,.86,.26,.4,.24,.32,n=12)
    for s in S:
        for i in range(3):h.ball(b,s*(.12+i*.1),.94-i*.05,.6-.04*i,.045,n=8)
        h.spike(BONE,s*.12,.56,.68,-s*.06,-.28,.12,.075)
        h.plume(MILK,[(s*.32,.86,.3,.12),(s*.44,.6,.3,.1),(s*.42,.34,.36,0)],8,.8,b)
    face(h,.15,.69,.69,.1,'b06aff',True)
    crown(h,1.04,.24,.27,'b6a6e8','ff7fd0',7)
    a.size=.92

def morwurz(a):
    # Der Schreinwächter: uralter Baumriese mit Steinlaternen, Moosbart und Runen.
    m,c=a.body,a.c
    glow,moss,stone='7dff9a','6fae4a','9aa0a8'
    m.form(c,[(.16,.46,.4),(.36,.56,.47),(.74,.46,.4),(1.2,.56,.48),(1.38,.44,.38),(1.44,.2,.18,0,0,'c68a53')],12)
    for i in range(12):
        u=i*tau/12
        x,z=sin(u),cos(u)
        m.plume(shade(c,1.5 if i%2 else .7),[(x*.74,.12,z*.64,.04),(x*.5,.34,z*.43,.12),(x*.46,.7,z*.39,.05),(x*.52,1.24,z*.44,.03)])
    face(m,.2,.93,.42,.1,glow,True)
    for i in range(-3,4):m.plume(moss if i%2 else '4a8a3c',[(i*.09,.76,.42-.02*abs(i),.07),(i*.1,.5,.5-.02*abs(i),.075),(i*.08,.2+.05*abs(i),.5,0)],6,.7)
    m.ball(moss,0,1.42,0,.5,.14,.44)
    # kleiner Schrein auf dem Kopf
    m.form(stone,[(1.46,.26,.22),(1.52,.26,.22),(1.53,.16,.14),(1.74,.16,.14),(1.75,.34,.3,0,0,'c0504a'),(1.8,.36,.32,0,0,'c0504a'),(1.96,.06,.06,0,0,'8a3030')],4)
    m.crest(glow,0,1.64,.16,.075)
    for s in S:
        m.plume(c,[(s*.36,1.2,0,.15),(s*.62,1.5,-.05,.1),(s*.66,1.86,-.16,.05),(s*.8,2.1,-.2,0)])
        for x,y,r in ((.62,1.62,.26),(.78,1.94,.24),(.48,1.86,.2)):m.ball([moss,'86c85a'][int(r*50)%2],s*x,y,-.14,r,r*.66,r,n=10)
        bloom(m,s*.62,1.7,.12,.11,MILK)
        l=a.joint('leg'+str(s),s*.25,.3,0)
        l.ball(c,s*.28,.15,.02,.22,.18,.32)
        for j in range(3):l.spike(c,s*(.2+.09*j),.1,.26,s*(.02+.04*j),-.06,.2,.06)
        arm=a.joint('arm'+str(s),s*.5,.98,0)
        arm.plume(c,[(s*.44,.98,0,.16),(s*.74,.78,.02,.17),(s*.8,.46,.14,.21)])
        arm.ball(moss,s*.62,1.02,0,.24,.13,.24)
        for j in range(4):arm.spike(c,s*(.68+j*.1),.36,.16,s*(.02*j),-.27,.14,.08)
        arm.plume(glow,[(s*.66,.8,.16,.012),(s*.74,.68,.19,.022),(s*.76,.52,.32,.006)],5)
    # Steinlaterne in der linken Hand
    arm=a.parts['arm-1']
    arm.rod((-.84,.44,.3),(-.84,.3,.34),.02,.02,BROWN)
    arm.form(stone,[(.0,.1,.1,-.84,.34),(.05,.12,.12,-.84,.34),(.06,.09,.09,-.84,.34,glow),(.2,.09,.09,-.84,.34,glow),(.21,.17,.17,-.84,.34),(.32,.03,.03,-.84,.34)],6)
    a.size=.86

elites={'aldric':aldric,'grollmar':grollmar,'silkara':silkara,'morwurz':morwurz}
builders={'puff':puff,'shroom':shroom,'shroomking':shroom,'sprout':sprout,'bunny':bunny,'stump':stump,'wolf':wolf,'boar':boar,'crab':crab,'beetle':beetle,'spider':spider,
          'skeleton':knight,'boneking':knight,'golem':golem,'goblin':goblin,'wisp':wisp}

def build():
    clear()
    data=json.loads(subprocess.check_output(['node','--input-type=module','-e',
        "import {MOBS} from './shared/data/mobs.js';console.log(JSON.stringify(Object.values(MOBS)))"],cwd=Path(__file__).resolve().parents[2]))
    dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
    all_models=[]
    for m in data:
        a=Creature(m)
        build_one=elites.get(a.id) or builders.get(a.kind)
        if not build_one:continue   # z. B. Eisgrab: wird im Spiel gebaut
        build_one(a)
        parts=list(a.emit())
        all_models.append((m,parts))
    bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',export_normals=True,export_extras=True,
                              export_texcoords=False,export_materials='NONE',export_yup=True,
                              **({'export_vertex_color':'ACTIVE'} if bpy.app.version>=(4,2,0) else {'export_colors':True}))
    # Im Atelier bleiben alle Gelenke einzeln bearbeitbar.
    mat=bpy.data.materials.new('Wolkenhain · Handbemalt')
    mat.use_nodes=True
    attr=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Col'
    mat.node_tree.links.new(attr.outputs[0],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    for i,(m,parts) in enumerate(all_models):
        group=bpy.data.collections.new(m['name'])
        bpy.context.scene.collection.children.link(group)
        for obj in parts:
            obj.data.materials.append(mat)
            obj.location.x+=(i%8-3.5)*3
            obj.location.y+=(i//8-3.5)*3
            bpy.context.scene.collection.objects.unlink(obj)
            group.objects.link(obj)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.shading.color_type='VERTEX'
                space.overlay.show_overlays=False
                space.region_3d.view_distance=34
    bpy.ops.wm.save_as_mainfile(filepath=str(dest.with_suffix('.blend')),compress=True)
    print(len(all_models),'Modelle exportiert')

if __name__=='__main__': build()   # baer.py nutzt die Werkzeuge hier mit
