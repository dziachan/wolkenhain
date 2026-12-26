"""Wolkenhain · Brumm, der Bär des Bärenhüters. Gleiche Werkstatt wie das Bestiarium. Aufruf im Projektstamm:

blender -b -t 4 --python-exit-code 1 -P tools/blender/baer.py -- roh.glb
gltf-transform quantize roh.glb assets/models/monster/baer.glb --quantize-position 15 --quantize-normal 10 --quantize-color 8
"""
import bpy, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from bestiary import *

FUR,DARK,CREAM,SCARF='b8743c','8a5028','f6d6a2','4f9a58'

def baer(a):
    m=a.body
    # Dick und gemütlich: tiefer Bauch, runder Rücken, mächtige Schultern
    m.ball(FUR,0,.74,-.2,.56,.53,.74,n=18)
    m.ball(FUR,0,.86,.2,.53,.5,.46,n=18)
    m.ball(DARK,0,.98,-.02,.44,.36,.62,n=16)
    m.ball(CREAM,0,.55,-.08,.43,.36,.6,n=16)
    m.ball(CREAM,0,.72,.42,.32,.32,.3,n=14)
    for s in S:
        # Zotteln an Schulter, Flanke und Hüfte
        for i in range(4):
            m.spike(FUR if i%2 else DARK,s*(.47-.02*(i%2)),.8-.03*i,.32-.27*i,s*.13,-.3,-.09,.14,.55)
        for i in range(3):
            m.spike(shade(FUR,1.18),s*.2,1.2-.04*i,.12-.26*i,s*.12,.09,-.24,.1,.5)
        for i in range(2):
            z=.34 if i==0 else -.56
            x=s*(.35 if i==0 else .33)
            leg=a.joint('leg'+str(2*i+int(s>0)),x,.62,z)
            leg.ball(FUR,x,.5,z,.235,.28,.25,n=14)
            leg.plume(FUR,[(x,.45,z,.2),(x,.26,z+.01,.165),(x,.12,z+.03,.17)],12,1,DARK)
            leg.ball(DARK,x,.1,z+.07,.195,.115,.23,n=14)
            for k in (-1,0,1):
                leg.ball(DARK,x+k*.1,.085,z+.24,.07,.07,.075,n=8)
                leg.spike(BONE,x+k*.1,.08,z+.28,k*.015,-.055,.13,.032,1,SNOW)
    tail=a.joint('tail',0,.86,-.86)
    tail.ball(DARK,0,.88,-.94,.13,.13,.12,n=10)
    head=a.joint('head',0,1.12,.4)
    y=1.3
    head.ball(FUR,0,y,.56,.45,.41,.4,n=18)
    for s in S:
        head.ball(FUR,s*.33,y+.33,.46,.16,.165,.085,n=14)
        head.ball('e79a7c',s*.33,y+.325,.51,.1,.105,.055,n=12)
        head.ball(FUR,s*.27,y-.12,.66,.21,.19,.2,n=12)
        for j in range(2):head.spike(DARK if j else FUR,s*.36,y-.1+.1*j,.52,s*.16,-.12+.05*j,-.12,.11,.6)
        # Buschige Brauen, damit er nicht nur niedlich ist
        head.plume(DARK,[(s*.09,y+.15,.93,.012),(s*.17,y+.205,.91,.036),(s*.28,y+.19,.84,.008)],7,.7)
    head.ball(CREAM,0,y-.1,.86,.215,.165,.19,n=16)
    head.ball(CREAM,0,y-.2,.84,.15,.09,.14,n=12)
    head.ball(INK,0,y-.03,1.035,.088,.062,.055,n=12)
    head.ball('a9b4d0',-.026,y-.008,1.082,.026,.014,.012,n=8)
    head.plume(BROWN,[(0,y-.09,1.05,.011),(0,y-.15,1.045,.012)],5)
    smile(head,y-.17,1.03,.085)
    for s in S:head.spike(SNOW,s*.062,y-.165,1.015,0,-.06,.012,.022)
    face(head,.175,y+.055,.905,.062,'9a5a24',False,True)
    for i in range(3):head.spike(shade(FUR,1.2),(i-1)*.08,y+.37,.62,(i-1)*.06,.13,.06,.065,.7)
    # Halstuch in Waldgrün mit Zipfel, dazu ein goldenes Glöckchen
    m.band(SCARF,0,1.02,.4,.425,.36,.085,.5)
    m.ball(shade(SCARF,.8),.0,.86,.77,.1,.09,.07,n=10)
    for s in S:m.spike(SCARF,s*.05,.84,.76,s*.13,-.27,.05,.1,.4,shade(SCARF,1.35))
    m.ball(GOLD,0,.79,.83,.068,n=10)
    m.ball(INK,0,.745,.875,.018,.022,.012,n=6)
    # Honigtopf auf dem Rücken, mit Riemen festgebunden
    m.band('7a4528',0,.84,-.3,.52,.5,.035,1.57)
    m.form('d8823a',[(1.27,.13,.13,0,-.34),(1.32,.2,.2,0,-.34),(1.45,.215,.215,0,-.34),(1.55,.15,.15,0,-.34),(1.58,.17,.17,0,-.34,'8a4a24'),(1.62,.17,.17,0,-.34,'8a4a24')],14,True)
    m.ball('ffc83a',0,1.62,-.34,.15,.045,.15,n=12)
    for x,l in ((-.13,.17),(.05,.11),(.15,.2)):m.plume('ffc83a',[(x,1.61,-.2,.04),(x*1.05,1.61-l*.6,-.155,.035),(x*1.05,1.61-l,-.145,.024)],7)
    a.size=.92

def build():
    clear()
    a=Creature({'id':'baer','c':'#'+FUR,'c2':'#'+CREAM,'kind':'baer'})
    baer(a)
    list(a.emit())
    bpy.ops.export_scene.gltf(filepath=str(Path(sys.argv[sys.argv.index('--')+1]).resolve()),export_format='GLB',export_normals=True,export_extras=True,
                              export_texcoords=False,export_materials='NONE',export_yup=True,
                              **({'export_vertex_color':'ACTIVE'} if bpy.app.version>=(4,2,0) else {'export_colors':True}))

if __name__=='__main__': build()
