"""Geflügeltes Stadttor. Blender -b -P tools/blender/gate.py"""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).parent))
from forge import clear, save, Mesh

clear()
m=Mesh()
DARK, WOOD, PINE = '3b2940','974847','177077'
GOLD, CREAM, TILE, TEAL = 'eeac47','fff0c8','30506a','2db9b9'
SIDES=(-1,1)


def lantern(x,y,z):
    m.rod((x,y,z+.23),(x,y,z+.64),.027,.023,WOOD)
    m.lathe([(x,y,z-.32,.072,.072,GOLD),(x,y,z-.27,.131,.131,WOOD),
             (x,y,z-.224,.137,.137,'ff884a'),(x,y,z-.14,.203,.203,'ffd06b'),
             (x,y,z+.138,.203,.203,'ffed98'),(x,y,z+.21,.136,.136,WOOD),
             (x,y,z+.278,.14,.14,GOLD)],10)
    m.rod((x,y,z-.29),(x,y,z-.53),.026,.061,'cc314b')


for side in SIDES:
    x=side*3.5
    # Große Steinfüße reichen in den Boden, damit die Säulen auch im Hang sitzen.
    m.lathe([(x,0,-1.7,.67,.67,TILE),(x,0,.31,.67,.67,CREAM),(x,0,.48,.56,.56,GOLD),
             (x,0,.585,.574,.574,TILE),(x,0,1.1,.473,.473,GOLD),(x,0,1.26,.51,.51,WOOD),
             (x,0,4,.335,.335,GOLD),(x,0,4.16,.41,.41,DARK),(x,0,4.39,.4,.4,GOLD),
             (x,0,4.55,.59,.59,WOOD),(x,0,5.24,.42,.42,TILE),(x,0,5.65,.23,.23,GOLD),
             (x,0,5.87,.104,.104,GOLD)],8)
    m.jewel((x,0,5.978),.188,TEAL,6,1.75)
    m.rod((x-side*.19,0,3.54),(side*1.63,0,4.92),.151,.214,DARK)
    for face in SIDES:
        y=face*.487
        m.plate([(x-.314,4.112),(x+.314,4.112),(x+.34,1.98),(x,1.58),(x-.34,1.98)],.047,PINE,y,.085,GOLD)
        m.plate([(x-.212,3.012),(x,3.346),(x+.212,3.012),(x,2.447)],.052,TEAL,y*1.1,.27,CREAM)
        lantern(side*2.561,face*.321,4.06)
    # Aufgebogene, gebänderte Dachkante
    for j in range(7):
        a,b=j/7,(j+1)/7
        def ridge(u):
            return 5.47-.43*math.sin(math.pi*u)+.286*u**6
        for y in (-.58,0,.58):
            k=.34 if not y else -.06
            m.rod((side*4.62*a,y,ridge(a)+k),(side*4.62*b,y,ridge(b)+k),.114,.114,GOLD if not y else TILE)
        for f in SIDES:
            for i in range(3):
                u=a+i/21
                m.rod((side*4.62*u,0,ridge(u)+.301),(side*4.62*u,f*.594,ridge(u)-.06),
                      .151,.165,PINE if i else TILE,8)
    m.plate([(0,5.516),(side*4.51,5.32),(side*4.32,4.81),(side*1.4,4.746),(0,4.344)],.69,WOOD,0,.092,DARK)
    m.rod((0,0,4.885),(side*4.53,0,4.82),.148,.137,GOLD)
    for j in range(3):
        z=4.988+j*.193
        w=1.493+.269*j
        for f in SIDES:
            m.plate([(side*.184,z),(side*w*.72,z+.267),(side*w,z+.53+.141*j),
                     (side*.264,z+.263)],.093,CREAM,.71*f,.131,GOLD)

for f in SIDES:
    m.plate([(0,4.28),(.656,5.299),(0,6.311),(-.656,5.299)],.219,TILE,.765*f,.145,GOLD)
    m.jewel((0,.92*f,5.297),.41,TEAL,4,1.79)
    m.jewel((0,1.249*f,5.336),.132,CREAM,4,1.72)
m.emit('Windtor')
save('../welt/windtor')
