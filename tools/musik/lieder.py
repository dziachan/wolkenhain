# Die Musik von Wolkenhain. Aufruf: python3 tools/musik/lieder.py [name …]
# Braucht: apt install fluidsynth fluid-soundfont-gm ffmpeg. Schreibt assets/musik/*.mp3 und client/musik.js.
# Ein Motiv (das "Wolkenhain-Motiv": Quinte hoch, Sexte, zurück auf die Terz) taucht in vielen Stücken wieder auf.
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from satz import Song
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
LIEDER = {}
def lied(f): LIEDER[f.__name__] = f; return f
MAJ = lambda r: {(r + i) % 12 for i in (0, 2, 4, 5, 7, 9, 11)}
MIN = lambda r: {(r + i) % 12 for i in (0, 2, 3, 5, 7, 8, 10)}

@lied
def meadow():   # Sonnenwiesen: Aufbruch, D-Dur
    s = Song(104, seed=1)
    git = s.tr('git', 'gitarre', 44, 84); fl = s.tr('fl', 'floete', 74, 98, 70); st = s.tr('st', 'streicher', 64, 66, 80); pz = s.tr('pz', 'pizz', 54, 88)
    vl = s.tr('vl', 'streicher2', 70, 84, 80); gl = s.tr('gl', 'glocken', 84, 50, 90); hn = s.tr('hn', 'horn', 40, 74, 80); kl = s.tr('kl', 'klarinette', 38, 76, 70); dr = s.tr('dr', 'drums', 64, 58, 50)
    A = 'G A F#m Bm G A D D'; B = 'Bm F#m G D Em F#m G A'
    m1 = 'd5:1 b5:1.5 a5:.5 g5:1 | a5:1.5 g5:.5 f#5:1 e5:1 | f#5 a5 c#6:1.5 b5:.5 | b5:2 f#5:2 | g5 f#5:.5 g5:.5 b5 a5 | a5:.5 g5:.5 e5 c#5 e5 | d5:3 e5:.5 f#5:.5 | a5:2 r a4:.5 d5:.5'
    m2 = 'd5:1 b5:1.5 a5:.5 g5:1 | a5:1.5 b5:.5 c#6 e6 | c#6:1.5 b5:.5 a5 f#5 | b5:2 d6:2 | b5 a5:.5 g5:.5 b5 d6 | c#6:.5 b5:.5 a5 e5 g5 | f#5:3 e5:.5 d5:.5 | d5:3 r'
    mb = 'f#5:2 b5:2 | a5:1.5 g5:.5 f#5 c#5 | d5:2 g5 b5 | a5:3 f#5 | g5:1.5 f#5:.5 e5 g5 | f#5:1.5 e5:.5 c#5 f#5 | b5 a5 g5 d5 | e5:2 a5:2'
    pat = [0, 2, 3, 4, 5, 4, 3, 2]
    a1 = s.prog(0, A); a2 = s.prog(32, A); b = s.prog(64, B); a3 = s.prog(96, A); c = s.prog(128, 'G A Bm F#m G A D D')
    for p in (a1, a2, a3, c): s.arp(git, p, pat, 0.5, 50, 62)
    s.arp(git, b, [0, 3, 4, 5], 0.5, 50, 54)
    s.mel(fl, 0, m1); s.mel(fl, 32, m2, 92); s.mel(vl, 64, mb, 86); s.mel(kl, 64, 'r:4 | r:2 a4 c#5 | b4:2 r:2 | r:2 f#4 a4 | b4:4 | a4:4 | d5:2 b4:2 | c#5:4', 70)
    s.mel(fl, 96, m2, 94); s.mel(hn, 96, 'g4:4 | a4:4 | a4:2 f#4:2 | f#4:4 | g4:4 | e4:4 | f#4:4 | d4:4', 70)
    s.mel(fl, 128, 'd6:2 b5:2 | c#6:2 a5:2 | d6:1.5 c#6:.5 b5 f#5 | a5:4 | b5 a5 g5 d5 | e5:2 c#5:2 | d5:4 | r:4', 84)
    s.mel(gl, 128, 'b6:.5 d6:.5 r:3 | r:4 | b6:.5 f#6:.5 r:3 | r:4 | r:2 d6:.5 g6:.5 b6 | r:4 | a6:.5 f#6:.5 d6:3 | r:4', 60, check=False)
    for p, v in ((a2, 50), (b, 56), (a3, 62), (c, 54)): s.pad(st, p, 55, 4, v)
    s.bass(pz, a1, [(0, 1, 0), (2, 1, 7)], 38, 70)
    for p in (a2, b, a3): s.bass(pz, p, [(0, 1, 0), (1.5, .5, 7), (2, 1, 12), (3, .5, 7)], 38, 78)
    s.bass(pz, c, [(0, 2, 0), (2, 2, 7)], 38, 66)
    s.drums(dr, 32, 8, {70: 'o.o.o.o.o.o.o.o.', 54: '....o.......o...'}); s.drums(dr, 64, 24, {70: 'x.o.x.o.x.o.x.o.', 54: '....x.......x...', 36: 'x.........o.....'})
    return s

@lied
def town():   # Wolkenhain: Marktplatz im Dreivierteltakt, C-Dur
    s = Song(138, 3, seed=2)
    ak = s.tr('ak', 'akkordeon', 50, 70, 60); git = s.tr('git', 'gitarre', 40, 80); kl = s.tr('kl', 'klarinette', 78, 90, 60); fl = s.tr('fl', 'floete', 84, 84, 70)
    pz = s.tr('pz', 'pizz', 60, 86); st = s.tr('st', 'streicher', 64, 62, 80); vl = s.tr('vl', 'violine', 58, 72, 80); gl = s.tr('gl', 'celesta', 90, 56, 80); dr = s.tr('dr', 'drums', 64, 50, 40)
    A = 'C G/B Am Em F C/E Dm G C G/B Am Em F G C C'; B = 'F G Em Am Dm G C C7 F G Em Am D7 D7 G G7'
    m = 'e5:2 g5 | b5:1.5 a5:.5 g5 | a5 c6 b5 | g5:3 | f5 a5 g5 | e5:2 c5 | d5 f5 e5 | d5:3 | e5:2 g5 | b5:1.5 c6:.5 d6 | c6 b5 a5 | g5:2 b5 | a5 c6 a5 | b5 g5 b5 | c6:3 | r:3'
    n = 'a5:2 c6 | b5:2 d6 | g5:2 b5 | c6:2 a5 | f5 a5 d6 | b5:2 g5 | e5 g5 c6 | bb5:3 | a5:2 c6 | b5 d6 b5 | g5:1.5 a5:.5 b5 | c6:2 e6 | d6 c6 a5 | f#5:2 a5 | g5:3 | f5:2 d5'
    a1 = s.prog(0, A); a2 = s.prog(48, A); b = s.prog(96, B); a3 = s.prog(144, A)
    for p in (a1, a2, b, a3): s.bass(pz, p, [(0, .9, 0)], 36, 82); s.stab(git, p, [(1, .4), (2, .4)], 55, 4, 58)
    s.mel(kl, 0, m, 86, leg=.9); s.mel(fl, 48, m, 88, 0, .9); s.mel(kl, 48, 'c5:3 | d5:3 | e5:3 | b4:3 | a4:3 | g4:3 | a4:3 | b4:3 | c5:3 | d5:3 | e5:3 | e5:2 d5 | c5:3 | d5:3 | e5:3 | r:3', 66)
    s.mel(vl, 96, n, 86); s.pad(ak, b, 55, 3, 48); s.pad(st, b, 52, 4, 50); s.mel(fl, 144, m, 92, 0, .9); s.mel(vl, 144, m, 66, -12); s.pad(ak, a3, 55, 3, 50)
    s.arp(gl, b, [3, 5, 4], 1, 67, 50); s.pad(st, a3, 52, 4, 52)
    s.drums(dr, 48, 16, {70: 'o...o.o.o...', 54: '....x...x...'}); s.drums(dr, 144, 16, {70: 'x.o.x.o.x.o.', 54: '....x...x...', 36: 'x...........'})
    return s

@lied
def forest():   # Flüsterwald: a-dorisch, Harfe und Oboe
    s = Song(84, seed=3)
    hf = s.tr('hf', 'harfe', 46, 92, 85); ob = s.tr('ob', 'oboe', 76, 84, 80); st = s.tr('st', 'streicher2', 64, 66, 90); vc = s.tr('vc', 'cello', 54, 86, 80)
    ce = s.tr('ce', 'celesta', 92, 56, 100); fl = s.tr('fl', 'floete', 36, 80, 90); ch = s.tr('ch', 'stimmen', 64, 50, 100); kb = s.tr('kb', 'kontrabass', 60, 80, 60)
    A = 'Am D Am D Fmaj7 G Em Am'; B = 'C G Dm Am F C D E7'
    a0 = s.prog(0, 'Am D Am D'); a1 = s.prog(16, A); a2 = s.prog(48, A); b = s.prog(80, B); a3 = s.prog(112, A)
    pat = [0, 2, 4, 5, 6, 5, 4, 2]
    for p in (a0, a1, a2, a3): s.arp(hf, p, pat, .5, 45, 62, 3)
    s.arp(hf, b, [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1], .25, 45, 50, 4)
    m = 'e5:3 d5:.5 c5:.5 | d5 a4 f#5:2 | e5:1.5 d5:.5 c5 a4 | b4:.5 c5:.5 d5:3 | c5:1.5 e5:.5 a5:2 | g5:1.5 f5:.5 d5 b4 | e5:2 g4 b4 | a4:4'
    s.mel(ob, 16, m, 80); s.mel(fl, 48, m, 82, 12); s.mel(vc, 48, 'a3:4 | f#3:4 | a3:2 c4:2 | d4:4 | c4:4 | b3:4 | g3:2 b3:2 | a3:4', 74)
    s.mel(vc, 80, 'g3:2 c4:2 | b3 d4 g4:2 | f4:1.5 e4:.5 d4 a3 | c4:4 | a3 c4 f4:2 | e4:2 g4:2 | f#4:3 a4 | g#4:4', 88)
    s.mel(ob, 112, m, 84); s.mel(fl, 112, 'r:4 | a5:2 f#5:2 | r:4 | d5 f#5 a5:2 | r:4 | b5:2 g5:2 | r:4 | e5:4', 64)
    for p, v in ((a1, 40), (a2, 48), (b, 56), (a3, 50)): s.pad(st, p, 52, 4, v)
    s.pad(ch, b, 57, 3, 50); s.pad(ch, a3, 57, 3, 38)
    for p in (a2, b, a3): s.bass(kb, p, [(0, 4, 0)], 33, 62)
    s.arp(ce, a0, [5, None, None, 7, None, None, 6, None], .5, 69, 44); s.arp(ce, a2, [None, None, 7, None, None, 5, None, None], .5, 69, 40)
    return s

@lied
def hills():   # Windklippen: weit und stolz, G-lydisch
    s = Song(116, seed=4)
    os_ = s.tr('os', 'streicher', 46, 76, 70); hn = s.tr('hn', 'horn', 58, 104, 90); tp = s.tr('tp', 'trompete', 76, 70, 90); fl = s.tr('fl', 'floete', 84, 82, 80); lo = s.tr('lo', 'cello', 70, 84, 70)
    kb = s.tr('kb', 'kontrabass', 60, 88, 60); hf = s.tr('hf', 'harfe', 30, 74, 90); pk = s.tr('pk', 'pauke', 64, 80, 90); st = s.tr('st', 'streicher2', 64, 70, 90); dr = s.tr('dr', 'drums', 64, 60, 80)
    A = 'G A/G Em D G A/G Bm A'; B = 'C D Bm Em C D G G'
    a0 = s.prog(0, 'G A/G G A/G'); a1 = s.prog(16, A); a2 = s.prog(48, A); b = s.prog(80, B); b2 = s.prog(112, 'C D Bm Em Am C D D')
    m = 'd4 g4 b4:1.5 a4:.5 | c#5:2 a4:2 | b4:1.5 a4:.5 g4 e4 | f#4:3 a4 | d4 g4 b4:1.5 d5:.5 | e5:2 c#5:2 | d5:1.5 c#5:.5 b4 f#4 | a4:4'
    n = 'g4:1.5 a4:.5 b4 e5 | d5:2 a4:2 | f#4 b4 d5:1.5 c#5:.5 | b4:4 | e5:1.5 d5:.5 c5 g4 | a4 d5 f#5:2 | g5:3 f#5:.5 e5:.5 | d5:4'
    for p in (a0, a1, a2, b, b2): s.arp(os_, p, [2, 2, 3, 2, 4, 2, 3, 2], .5, 50, 58, .7)
    s.mel(hn, 16, m, 88); s.mel(hn, 48, m, 92); s.mel(tp, 48, m, 66, 12); s.mel(fl, 80, n, 88, 12); s.mel(st, 80, n, 78); s.pad(st, a2, 55, 4, 48)
    s.mel(hn, 112, 'e4:2 g4:2 | f#4:2 a4:2 | b4:2 d5:2 | b4:4 | c5:2 e5:2 | e5:1.5 d5:.5 c5 g4 | a4:4 | d5:4', 96); s.mel(tp, 112, 'g5:4 | a5:4 | f#5:4 | g5:4 | a5:4 | g5:4 | f#5:4 | a5:4', 60)
    for p in (a1, a2, b, b2): s.bass(kb, p, [(0, 1.5, 0), (1.5, .5, 0), (2, 1.5, 7), (3.5, .5, 7)], 31, 78); s.bass(lo, p, [(0, 4, 0)], 43, 60)
    s.arp(hf, b, [0, 1, 2, 3, 4, 5, 6, 7], .5, 50, 60, 3); s.arp(hf, a0, [0, 2, 4, 6, 7, 6, 4, 2], .5, 50, 60, 3)
    s.drums(dr, 48, 24, {41: 'X.....x.x.......', 43: '........x.....x.', 49: '................'}); s.bass(pk, a2, [(0, .5, 0), (3, .5, 7), (3.5, .5, 7)], 38, 70); s.bass(pk, b2, [(0, .5, 0), (2, .5, 0), (3, .25, 0), (3.5, .5, 0)], 38, 80)
    return s

@lied
def moor():   # Nebelmoor: Cello im Nebel, f-Moll
    s = Song(63, seed=5)
    vc = s.tr('vc', 'cello', 60, 104, 100); st = s.tr('st', 'streicher2', 64, 62, 110); eh = s.tr('eh', 'ehorn', 80, 80, 100); hf = s.tr('hf', 'harfe', 40, 70, 110); ch = s.tr('ch', 'stimmen', 64, 54, 120); kb = s.tr('kb', 'kontrabass', 60, 84, 80); vi = s.tr('vi', 'vibra', 88, 52, 120); pd = s.tr('pd', 'pad', 64, 40, 100)
    A = 'Fm Db Eb Cm Fm Db Bbm C'; B = 'Db Ab Eb Fm Bbm Db C C7'
    a1 = s.prog(0, A); b = s.prog(32, B); a2 = s.prog(64, A)
    m = 'c4:1.5 db4:.5 c4 ab3 | f4:3 eb4 | g4:1.5 ab4:.5 g4 eb4 | c4:4 | ab4:1.5 g4:.5 f4 c4 | db4:2 ab4:2 | bb4 ab4 f4 db4 | e4:4'
    s.mel(vc, 0, m, 84); s.mel(eh, 32, 'f5:2 ab5:2 | eb5:3 c5 | bb4 eb5 g5:2 | f5:2 c5:2 | db5:1.5 c5:.5 bb4 f5 | ab5:2 f5:2 | e5:1.5 f5:.5 g5 e5 | c5:4', 74); s.mel(vc, 64, m, 88); s.mel(eh, 64, 'r:4 | ab4:4 | bb4:4 | eb5:4 | r:4 | f5:4 | db5:4 | c5:4', 56)
    for p, v in ((a1, 42), (b, 50), (a2, 50)): s.pad(st, p, 48, 4, v); s.bass(kb, p, [(0, 4, 0)], 29, 60); s.pad(pd, p, 53, 3, 40)
    s.pad(ch, b, 56, 3, 46); s.pad(ch, a2, 56, 3, 40)
    s.arp(hf, a1, [0, 2, 4, None, None, None, None, None], .5, 53, 50, 4); s.arp(hf, b, [0, 1, 2, 3, 4, 3, 2, 1], .5, 53, 50, 4); s.arp(vi, a2, [5, None, None, None, 4, None, 6, None], .5, 65, 42, 4)
    return s

@lied
def night():   # Oberwelt bei Nacht: Klavier und Sterne, D-Dur ruhig (Wolkenhain-Motiv in Zeitlupe)
    s = Song(66, seed=6)
    kv = s.tr('kv', 'klavier', 58, 88, 90); st = s.tr('st', 'streicher2', 64, 58, 110); ce = s.tr('ce', 'celesta', 88, 54, 110); vc = s.tr('vc', 'cello', 50, 78, 100); ch = s.tr('ch', 'stimmen', 64, 44, 120)
    A = 'Gmaj7 A F#m7 Bm7 Gmaj7 A Dadd9 D'; B = 'Em7 F#m7 Gmaj7 A Em7 F#m7 G Asus4'
    a1 = s.prog(0, A); a2 = s.prog(32, A); b = s.prog(64, B)
    for p in (a1, a2, b): s.arp(kv, p, [0, 2, 3, 4, 5, 4, 3, 2], .5, 45, 42, 3)
    s.mel(kv, 0, 'd5:1 b5:2 a5 | a5:3 e5 | f#5:1.5 e5:.5 c#5 a4 | b4:4 | g5:1.5 f#5:.5 g5 b5 | a5:2 e5:2 | f#5:3 e5 | d5:4', 74)
    s.mel(kv, 32, 'd5:1 b5:2 d6 | c#6:3 a5 | a5:1.5 b5:.5 c#6 e6 | d6:4 | b5:1.5 a5:.5 g5 d5 | e5:2 c#5:2 | e5:3 f#5 | d5:4', 76)
    s.mel(vc, 32, 'g3:4 | a3:4 | a3:2 c#4:2 | b3:4 | d4:4 | c#4:4 | a3:4 | f#3:4', 60); s.mel(vc, 64, 'g4:3 e4 | a4:3 f#4 | b4:2 d4:2 | e4:4 | g4:1.5 a4:.5 b4 g4 | a4:2 c#4:2 | d4:4 | e4:4', 78)
    for p, v in ((a1, 34), (a2, 44), (b, 48)): s.pad(st, p, 52, 4, v)
    s.arp(ce, a2, [None, None, 7, None, None, None, 5, None], .5, 66, 40, 4); s.arp(ce, b, [7, None, 5, None, None, 6, None, None], .5, 66, 40, 4); s.pad(ch, b, 57, 3, 40)
    return s

@lied
def sky():   # Himmelsinseln: schwebend, F-lydisch
    s = Song(92, seed=7)
    hf = s.tr('hf', 'harfe', 44, 84, 100); st = s.tr('st', 'streicher2', 64, 76, 110); ch = s.tr('ch', 'chor', 64, 60, 110); fl = s.tr('fl', 'floete', 78, 90, 90); hn = s.tr('hn', 'horn', 46, 80, 100); gl = s.tr('gl', 'glocken', 90, 44, 110); kb = s.tr('kb', 'kontrabass', 60, 76, 70); vl = s.tr('vl', 'streicher', 70, 78, 90); dr = s.tr('dr', 'drums', 64, 40, 90)
    A = 'F G/F F G/F Dm7 G Am Am'; B = 'Bb C Am Dm Bb C F F'
    a1 = s.prog(0, A); a2 = s.prog(32, A); b = s.prog(64, B); b2 = s.prog(96, 'Bb C Am Dm Gm Bb C C')
    for p in (a1, a2, b, b2): s.arp(hf, p, [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 2, 3, 4, 3], .25, 53, 48, 4)
    m = 'c5:1 a5:2 g5 | g5:1.5 a5:.5 b5:2 | c6:1.5 b5:.5 a5 e5 | g5:4 | f5 a5 d6 c6 | b5:2 g5:2 | a5:3 b5:.5 c6:.5 | e5:4'
    n = 'd5:1 bb5:2 a5 | g5:3 e5 | c6:1.5 b5:.5 a5 e5 | f5:4 | bb5:1.5 c6:.5 d6 f6 | e6:2 c6:2 | c6:4 | r:4'
    s.mel(fl, 0, m, 82); s.mel(vl, 32, m, 84); s.mel(fl, 32, 'r:4 | d6:4 | r:4 | b5:4 | r:4 | d6:4 | c6:4 | e6:4', 60); s.mel(hn, 64, n, 88, -12); s.mel(vl, 64, n, 82); s.mel(vl, 96, 'd6:4 | e6:4 | c6:2 e6:2 | f6:4 | d6:4 | f6:2 d6:2 | e6:4 | g5:4', 84); s.mel(hn, 96, 'f4 bb4 d5:2 | g4 c5 e5:2 | a4:2 c5:2 | a4:4 | g4 bb4 d5:2 | f4:2 bb4:2 | c5:4 | g4:4', 80)
    for p, v in ((a1, 44), (a2, 50), (b, 58), (b2, 62)): s.pad(st, p, 60, 4, v); s.bass(kb, p, [(0, 4, 0)], 34, 62)
    s.pad(ch, a2, 60, 3, 44); s.pad(ch, b, 60, 3, 56); s.pad(ch, b2, 60, 3, 60); s.arp(gl, a1, [7, None, None, 6, None, None, 8, None], .5, 65, 44, 3); s.drums(dr, 64, 16, {51: 'o...o...o...o...', 41: 'x...............'})
    return s

@lied
def cave():   # Wurzelhöhle: tastend, Marimba im Dunkeln, c-Moll
    s = Song(76, seed=8)
    ma = s.tr('ma', 'marimba', 40, 92, 90); vi = s.tr('vi', 'vibra', 86, 70, 120); pz = s.tr('pz', 'pizz', 60, 88, 80); st = s.tr('st', 'tremolo', 64, 50, 110); fg = s.tr('fg', 'fagott', 52, 84, 90); kl = s.tr('kl', 'klarinette', 76, 80, 100); ok = s.tr('ok', 'okarina', 70, 76, 120); kb = s.tr('kb', 'kontrabass', 60, 84, 80); dr = s.tr('dr', 'drums', 64, 44, 120)
    A = 'Cm Cm Ab G Cm Fm Ab G'; B = 'Fm Cm Db Ab Fm Cm G G'
    a1 = s.prog(0, A); a2 = s.prog(32, A); b = s.prog(64, B); a3 = s.prog(96, A)
    for p in (a1, a2, a3): s.arp(ma, p, [0, None, 2, None, 3, 2, None, 1], .5, 48, 62, .8)
    s.arp(ma, b, [0, 2, 3, 4, 3, 2], .5, 48, 54, .8)
    m = 'g4:1.5 ab4:.5 g4 eb4 | c5:3 b4 | c5:.5 eb5:.5 d5 c5 ab4 | g4:4 | eb5:1.5 d5:.5 c5 g4 | ab4 c5 f5:2 | eb5:.5 d5:.5 c5 ab4 c5 | b4:4'
    s.mel(kl, 0, m, 72); s.mel(ok, 32, m, 76, 12); s.mel(fg, 32, 'c3 r g3 r | c3 r eb3 r | ab2 r c3 r | g2 r b2 r | c3 r g3 r | f3 r c3 r | ab2 r c3 r | g2:4', 74)
    s.mel(fg, 64, 'c4:2 ab3:2 | g3:1.5 ab3:.5 g3 eb3 | f3 ab3 db4:2 | c4:4 | ab3:1.5 g3:.5 f3 c4 | eb4:2 c4:2 | d4:2 b3:2 | g3:4', 84); s.mel(kl, 96, m, 76); s.mel(ok, 96, 'r:4 | g5:4 | r:4 | d5:4 | r:4 | c6:4 | r:4 | g5:4', 56)
    for p, v in ((a2, 36), (b, 46), (a3, 44)): s.pad(st, p, 55, 3, v)
    for p in (a1, a2, b, a3): s.bass(kb, p, [(0, 3, 0)], 36, 64)
    s.arp(vi, a1, [None, None, None, 5, None, None, 7, None], .5, 65, 44, 5); s.arp(vi, b, [5, None, None, 7, None, 6, None, None], .5, 65, 44, 5); s.drums(dr, 0, 32, {76: '......o.........', 77: '..............o.', 41: 'o...............'})
    return s

@lied
def temple():   # Korallentempel: gläsern, E-lydisch, Harfenwellen
    s = Song(78, seed=9)
    hf = s.tr('hf', 'harfe', 50, 88, 115); ce = s.tr('ce', 'celesta', 86, 66, 120); ch = s.tr('ch', 'chor', 64, 70, 120); st = s.tr('st', 'streicher2', 64, 66, 115); pf = s.tr('pf', 'pan', 40, 86, 115); vc = s.tr('vc', 'cello', 58, 84, 100); vi = s.tr('vi', 'vibra', 78, 56, 120); kb = s.tr('kb', 'kontrabass', 60, 74, 80)
    A = 'E F#/E E F#/E C#m G#m A B'; B = 'A B G#m C#m A E F#m B'
    a1 = s.prog(0, A); a2 = s.prog(32, A); b = s.prog(64, B)
    for p in (a1, a2, b): s.arp(hf, p, [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1], .25, 40, 46, 5)
    m = 'b4:1 g#5:2 f#5 | a#5:3 g#5 | b5:1.5 a#5:.5 g#5 e5 | f#5:4 | e5 g#5 c#6:2 | b5:1.5 a5:.5 g#5 d#5 | e5:2 c#5:2 | d#5 f#5 b5:2'
    s.mel(pf, 0, m, 78); s.mel(ce, 32, m, 74, 12); s.mel(vc, 32, 'e3:4 | f#3:4 | g#3:4 | a#3:4 | c#4:4 | b3:4 | a3:4 | b3:4', 66); s.mel(vc, 64, 'c#4:2 e4:2 | d#4:3 f#4 | b3 d#4 g#4:2 | e4:4 | c#4 e4 a4:2 | g#4:2 e4:2 | f#4:1.5 e4:.5 c#4 a3 | b3:4', 86); s.mel(pf, 64, 'r:4 | b5:4 | r:4 | g#5:4 | r:4 | b5:4 | a5:4 | f#5:4', 60)
    for p, v in ((a1, 40), (a2, 48), (b, 54)): s.pad(st, p, 56, 4, v); s.pad(ch, p, 59, 3, v); s.bass(kb, p, [(0, 4, 0)], 28, 58)
    s.arp(vi, b, [7, None, None, 6, None, None, 5, None], .5, 64, 42, 5)
    return s

@lied
def crypt():   # Gruft: etwas ist hinter dir, d-Moll
    s = Song(72, seed=10)
    og = s.tr('og', 'orgel', 64, 54, 110); cb = s.tr('cb', 'cembalo', 38, 70, 90); ch = s.tr('ch', 'chor', 64, 74, 120); st = s.tr('st', 'tremolo', 64, 60, 110); rg = s.tr('rg', 'roehren', 84, 78, 120); vc = s.tr('vc', 'cello', 54, 92, 100); vl = s.tr('vl', 'violine', 80, 70, 115); kb = s.tr('kb', 'kontrabass', 60, 92, 90); pk = s.tr('pk', 'pauke', 64, 84, 110)
    A = 'Dm Bb Gm A Dm Eb Gm A'; B = 'Bb C Dm Dm Gm Dm Eb A'
    a0 = s.prog(0, 'Dm Dm'); a1 = s.prog(8, A); a2 = s.prog(40, A); b = s.prog(72, B)
    s.arp(cb, a1, [0, 2, 3, 4, 3, 2], .5, 50, 50, .9); s.arp(cb, a2, [0, 2, 3, 4, 5, 4, 3, 2], .5, 50, 56, .9)
    m = 'd4:1.5 e4:.5 f4 a4 | bb4:2 f4:2 | g4:1.5 a4:.5 bb4 g4 | a4:2 c#4:2 | f4:1.5 e4:.5 d4 a4 | bb4:2 g4:2 | bb4 a4 g4 d4 | e4:2 c#4:2'
    s.mel(vc, 8, m, 84); s.mel(vl, 40, m, 78, 12); s.mel(vc, 40, 'd3:4 | bb2:4 | g3:4 | a3:4 | d3:4 | eb3:4 | g3:4 | a3:4', 66); s.mel(ch, 72, 'd5:2 f5:2 | e5:2 g5:2 | f5:1.5 e5:.5 d5 a4 | d5:4 | bb4:2 d5:2 | a4:2 f5:2 | g5:2 eb5:2 | e5:2 c#5:2', 92)
    for p, v in ((a1, 38), (a2, 48), (b, 58)): s.pad(st, p, 50, 4, v); s.bass(kb, p, [(0, 4, 0)], 33, 70)
    s.pad(og, b, 50, 4, 60); s.pad(ch, a2, 57, 3, 50); s.bass(pk, a0, [(0, .5, 0), (.75, .5, 0)], 38, 80)   # Herzschlag
    for p in (a1, a2): s.bass(pk, p, [(0, .5, 0), (.75, .5, 0)], 38, 58)
    s.bass(pk, b, [(0, .5, 0), (.75, .5, 0), (2, .5, 0), (2.75, .5, 0)], 38, 72)
    for t in (0, 8, 24, 40, 56, 72, 88): s.note(rg, t, 6, 62, 80)
    return s

@lied
def ice():   # Frostzitadelle: Spieluhr im Sturm, e-Moll
    s = Song(70, seed=11)
    su = s.tr('su', 'spieluhr', 76, 84, 115); ce = s.tr('ce', 'celesta', 90, 54, 120); st = s.tr('st', 'streicher2', 64, 76, 115); ch = s.tr('ch', 'chor', 64, 62, 120); hn = s.tr('hn', 'horn', 46, 88, 110); vc = s.tr('vc', 'cello', 54, 80, 100); kb = s.tr('kb', 'kontrabass', 60, 84, 90); hf = s.tr('hf', 'harfe', 40, 66, 110); dr = s.tr('dr', 'taiko', 64, 72, 110)
    A = 'Em C G D Em C Am B'; B = 'C D Em Bm C D G B7'
    a1 = s.prog(0, A); a2 = s.prog(32, A); b = s.prog(64, B); b2 = s.prog(96, 'C D Em Bm Am C B B')
    m = 'b5:1 g5 e5 b5 | c6:1.5 b5:.5 g5:2 | d6:1 b5 g5 d6 | a5:4 | e6 b5 g5 e6 | g6:1.5 e6:.5 c6:2 | e6 c6 a5 c6 | b5:4'
    n = 'e4:2 g4:2 | f#4:2 a4:2 | b4:3 g4 | f#4:4 | g4:2 c5:2 | a4 d5 f#5:2 | g5:2 d5:2 | d#5:4'
    s.mel(su, 0, m, 80); s.mel(su, 32, m, 84); s.mel(vc, 32, 'e3:4 | g3:4 | b3:4 | a3:4 | g3:4 | e3:4 | c4:4 | b3:4', 68); s.mel(hn, 64, n, 90); s.mel(st, 96, n.replace('g4:2 c5:2 | a4 d5 f#5:2 | g5:2 d5:2 | d#5:4', 'e4:2 c5:2 | e5:2 g4:2 | f#4:4 | b4:4'), 86, 12); s.mel(hn, 96, 'g4:4 | a4:4 | g4:4 | d4:4 | c4:4 | e4:4 | d#4:4 | f#4:4', 80)
    for p, v in ((a1, 34), (a2, 48), (b, 58)): s.pad(st, p, 55, 4, v)
    for p in (a2, b, b2): s.bass(kb, p, [(0, 4, 0)], 28, 70); s.pad(ch, p, 59, 3, 52)
    for p in (a2, b, b2): s.arp(hf, p, [0, 2, 4, 5, 4, 2], .5, 52, 50, 3)
    s.arp(ce, a1, [None, None, None, 7, None, None, None, 6], .5, 64, 40, 4); s.bass(dr, b, [(0, .5, 0), (2.5, .5, 0)], 36, 74); s.bass(dr, b2, [(0, .5, 0), (1.5, .5, 0), (2.5, .5, 0), (3.5, .5, 7)], 36, 84)
    return s

@lied
def autumn():   # Goldhain: Erntewalzer im Laub, F-Dur
    s = Song(108, 3, seed=21)
    git = s.tr('git', 'gitarre', 44, 84, 70); vi = s.tr('vi', 'violine', 58, 82, 85); kl = s.tr('kl', 'klarinette', 78, 84, 75); st = s.tr('st', 'streicher', 64, 62, 85); pz = s.tr('pz', 'pizz', 58, 84); vc = s.tr('vc', 'cello', 46, 78, 80); ce = s.tr('ce', 'celesta', 92, 48, 100); dr = s.tr('dr', 'drums', 64, 46, 50)
    A = 'F C/E Dm Bb F Gm C C F C/E Dm Bb Gm C F F'; B = 'Dm Am Bb F Gm Dm C C7 Dm Am Bb F Gm C F F'
    a0 = s.prog(0, 'F C/E Dm Bb'); a1 = s.prog(12, A); a2 = s.prog(60, A); b = s.prog(108, B); a3 = s.prog(156, A)
    m = 'c5:2 a5 | g5:2 e5 | f5:1.5 g5:.5 a5 | f5:2 d5 | c5 f5 a5 | bb5:2 g5 | g5:1.5 f5:.5 e5 | c5:3 | c5:2 a5 | c6:2 g5 | a5:1.5 g5:.5 f5 | d5:2 f5 | d5 g5 bb5 | g5:2 e5 | f5:3 | r:3'
    n = 'a4:2 d5 | c5:2 e5 | d5 f5 bb5 | a5:3 | g5:1.5 a5:.5 bb5 | a5:2 f5 | e5 g5 c6 | bb5:3 | a5:2 f5 | e5:2 c5 | f5 d5 bb4 | c5:3 | d5 g5 bb5 | e5:2 g5 | f5:3 | r:3'
    pat = [0, 3, 4, 5, 4, 3]
    for p in (a0, a1, a2, a3): s.arp(git, p, pat, .5, 48, 60)
    s.arp(git, b, [0, 4, 3, 5, 4, 3], .5, 48, 52)
    s.mel(kl, 12, m, 82); s.mel(vi, 60, m, 84); s.mel(kl, 60, 'a4:3 | g4:3 | a4:3 | bb4:3 | a4:3 | d5:3 | e5:3 | g4:3 | a4:3 | c5:3 | a4:3 | f4:3 | bb4:3 | g4:3 | a4:3 | r:3', 62)
    s.mel(vc, 108, n, 90, -12); s.mel(vi, 156, m, 86); s.mel(kl, 156, m, 60, -12)
    for p, v in ((a2, 46), (b, 54), (a3, 54)): s.pad(st, p, 53, 4, v)
    for p in (a1, a2, b, a3): s.bass(pz, p, [(0, .9, 0), (2, .7, 7)], 36, 74)
    s.arp(ce, a0, [5, None, 7, None, 6, None], .5, 65, 42); s.arp(ce, b, [None, None, 7, None, 5, None], .5, 65, 40)
    s.drums(dr, 60, 48, {70: 'o...o.o.o...', 54: '........o...'})
    return s

@lied
def coast():   # Perlenküste: leicht und salzig, A-Dur mit Marimba, Gitarre und Panflöte
    s = Song(112, seed=22)
    ma = s.tr('ma', 'marimba', 40, 80, 65); git = s.tr('git', 'gitarre', 84, 74, 60); fl = s.tr('fl', 'pan', 72, 90, 90); st = s.tr('st', 'streicher', 64, 58, 90); kl = s.tr('kl', 'floete', 50, 78, 85); bs = s.tr('bs', 'bass', 60, 92, 40); hf = s.tr('hf', 'harfe', 92, 64, 100); dr = s.tr('dr', 'drums', 64, 58, 45)
    A = 'A E/G# F#m D A E D E'; B = 'D E C#m F#m Bm E A A7'; C = 'D E F#m C#m D Bm E E7'
    a0 = s.prog(0, 'A D A D'); a1 = s.prog(16, A); a2 = s.prog(48, A); b = s.prog(80, B); c = s.prog(112, C); a3 = s.prog(144, A)
    m = 'e5:1.5 c#5:.5 e5 a5 | g#5:1.5 f#5:.5 e5:2 | c#5:1.5 e5:.5 a5 c#6 | a5:1.5 f#5:.5 d5:2 | e5:1.5 c#5:.5 e5 a5 | b5:1.5 a5:.5 g#5 e5 | f#5 a5 f#5 d5 | e5:3 r'
    n = 'f#5:1.5 a5:.5 d6:2 | b5:1.5 g#5:.5 e5:2 | e5:1.5 g#5:.5 c#6:2 | a5:3 f#5 | d5:1.5 f#5:.5 b5 a5 | g#5:1.5 b5:.5 e6:2 | c#6:3 b5 | a5:2 r:2'
    o = 'a5:2 f#5:2 | g#5:2 b5:2 | c#6:2 a5:2 | g#5:4 | f#5:2 a5:2 | d6:2 b5:2 | b5:3 g#5 | e5:4'
    syn = [0, None, 3, 4, None, 3, 5, None]
    for p in (a0, a1, a2, b, a3): s.arp(ma, p, syn, .5, 57, 62, 1.1)
    for p in (a1, a2, b, c, a3): s.stab(git, p, [(.5, .4), (1.5, .4), (2.5, .4), (3.5, .4)], 57, 3, 46)
    s.mel(fl, 16, m, 84); s.mel(fl, 48, m, 86); s.mel(kl, 48, 'a4:4 | b4:4 | a4:4 | f#4:4 | a4:4 | g#4:4 | a4:4 | b4:4', 62, 12); s.mel(kl, 80, n, 86); s.mel(kl, 112, o, 82); s.mel(fl, 144, m, 88)
    for p, v in ((a2, 44), (b, 50), (c, 58), (a3, 48)): s.pad(st, p, 56, 4, v)
    for p in (a1, a2, b, a3): s.bass(bs, p, [(0, 1.4, 0), (1.5, .5, 7), (2.5, .5, 7), (3, .9, 12)], 33, 72)
    s.bass(bs, c, [(0, 2, 0), (2, 2, 7)], 33, 66); s.arp(hf, c, [0, 1, 2, 3, 4, 5, 6, 7], .5, 52, 54, 3)
    s.drums(dr, 48, 16, {70: 'o.oxo.oxo.oxo.ox', 75: 'x.....x.....x...'}); s.drums(dr, 144, 8, {70: 'o.oxo.oxo.oxo.ox', 75: 'x.....x.....x...'}); s.drums(dr, 112, 8, {70: 'o...o...o...o...'})
    return s

@lied
def frost():   # Frostgipfel: weiter Himmel über dem Schnee, h-Moll, Klavier, Chor und fernes Horn
    s = Song(76, seed=23)
    kl = s.tr('kl', 'klavier', 58, 82, 105); st = s.tr('st', 'streicher2', 64, 72, 110); ch = s.tr('ch', 'stimmen', 64, 54, 120); hn = s.tr('hn', 'horn', 44, 88, 110); gl = s.tr('gl', 'glocken', 90, 44, 120); vc = s.tr('vc', 'cello', 54, 82, 100); kb = s.tr('kb', 'kontrabass', 60, 80, 80); fl = s.tr('fl', 'floete', 80, 76, 110)
    A = 'Bm G D A Bm G Em F#m'; B = 'G A F#m Bm G D Em A'
    a1 = s.prog(0, A); a2 = s.prog(32, A); b = s.prog(64, B); a3 = s.prog(96, A)
    m = 'f#5:3 b5 | d6:1.5 c#6:.5 b5:2 | a5:3 f#5 | e5:4 | f#5:2 b5 d6 | g5:3 b5 | e5:1.5 f#5:.5 g5 b5 | a5:4'
    n = 'd4:2 g4:2 | a4:3 c#5 | c#5:2 a4:2 | b4:4 | d5:2 b4:2 | a4:2 f#4:2 | g4:1.5 a4:.5 b4 e5 | c#5:4'
    for p, v in ((a1, 54), (a2, 58), (a3, 56)): s.arp(kl, p, [0, 2, 4, 5, 4, 2, 3, 2], .5, 50, v, 3)
    s.arp(kl, b, [0, 1, 2, 3, 4, 5, 6, 7], .5, 47, 54, 3)
    s.mel(kl, 0, m, 72); s.mel(fl, 32, m, 78); s.mel(vc, 32, 'b3:4 | b3:4 | a3:4 | e3:4 | b3:4 | g3:4 | g3:4 | a3:4', 66); s.mel(hn, 64, n, 92); s.mel(fl, 64, 'b5:4 | c#6:4 | a5:4 | f#5:4 | g5:4 | a5:4 | b5:4 | e5:4', 58); s.mel(st, 96, m, 80); s.mel(hn, 96, 'b3:4 | d4:4 | f#4:4 | e4:4 | f#4:4 | g4:4 | g4:4 | c#4:4', 74)
    for p, v in ((a1, 30), (a2, 46), (b, 56), (a3, 50)): s.pad(st, p, 54, 4, v)
    s.pad(ch, b, 59, 3, 50); s.pad(ch, a3, 59, 3, 46)
    for p in (a2, b, a3): s.bass(kb, p, [(0, 4, 0)], 31, 66)
    s.arp(gl, a1, [7, None, None, None, 5, None, None, None], .5, 66, 38, 4); s.arp(gl, a3, [None, None, 7, None, None, None, 6, None], .5, 66, 38, 4)
    return s

# ------------------------------------------------------------------ Kämpfe
def kampf(s, prs, ost, taiko=True, kit=None):
    lo = s.tr('lo', 'streicher', 50, 92, 60); kb = s.tr('kb', 'kontrabass', 60, 100, 50)
    for p in prs: s.arp(lo, p, ost, .25, 43, 78, .55); s.bass(kb, p, [(0, .4, 0), (.75, .4, 0), (1.5, .4, 0), (2, .4, 0), (2.75, .4, 0), (3.5, .4, 7)], 31, 92)
    dr = s.tr('dr', 'drums', 64, 88, 70); tk = s.tr('tk', 'taiko', 64, 104, 80)
    t0, n = prs[0][0][0], int(sum(d for p in prs for _, d, *_ in p) / s.meter)
    s.drums(dr, t0, n, kit or {36: 'X..x..x...X..x..', 38: '....X.......X..o', 42: 'x.o.x.o.x.o.x.o.'})
    if taiko:
        for p in prs: s.bass(tk, p, [(0, .5, 0), (.75, .4, 0), (1.5, .4, 7), (2.5, .5, 0), (3, .3, 7), (3.25, .3, 7), (3.5, .3, 0)], 36, 92)
    for p in prs: s.note(dr, p[0][0], 2, 49, 104)
    return lo, kb, dr, tk

@lied
def boss_pilzkoenig():   # Pilzkönig: tapsig, wuchtig, größenwahnsinnig – g-Moll
    s = Song(142, seed=20)
    tu = s.tr('tu', 'tuba', 52, 104, 60); bl = s.tr('bl', 'blech', 64, 96, 80); fg = s.tr('fg', 'fagott', 44, 92, 60); xy = s.tr('xy', 'xylo', 84, 74, 70); vl = s.tr('vl', 'streicher', 74, 88, 80); ch = s.tr('ch', 'chor', 64, 72, 100); hn = s.tr('hn', 'horn', 50, 92, 90)
    I = 'Gm Gm Eb D'; A = 'Gm Eb Cm D Gm Eb A7 D'; B = 'Eb F Gm Gm Cm Gm A7 D7'
    i = s.prog(0, I); a1 = s.prog(16, A); a2 = s.prog(48, A); b = s.prog(80, B); b2 = s.prog(112, B)
    kampf(s, [i, a1, a2, b, b2], [0, 0, 2, 0, 0, 1, 0, 2, 0, 0, 2, 0, 3, 2, 1, 0])
    m = 'd4 g4 bb4:.5 a4:.5 g4 | g4:1.5 bb4:.5 eb5:2 | eb5 d5:.5 c5:.5 g4 c5 | d5:3 a4:.5 bb4:.5 | d5:1.5 c5:.5 bb4 g4 | eb5 g5:.5 f5:.5 eb5 bb4 | c#5:1.5 e5:.5 a4 c#5 | d5:4'
    n = 'g5:3 bb4:.5 c5:.5 | a5:2 f5 c5 | bb5:1.5 a5:.5 g5 d5 | g5:4 | eb5:1.5 d5:.5 c5 g5 | d5:2 bb4:2 | c#5 e5 g5 e5 | f#5:2 a5:2'
    s.mel(fg, 16, m, 92, -12); s.mel(xy, 16, m, 74, 12, .5, False); s.mel(bl, 48, m, 92); s.mel(vl, 48, m, 80, 12); s.mel(vl, 80, n, 94); s.mel(hn, 80, 'bb4:4 | c5:4 | d5:4 | bb4:4 | c5:4 | bb4:4 | a4:4 | a4:4', 84); s.mel(bl, 112, n, 96, -12); s.mel(vl, 112, n, 90); s.pad(ch, b2, 58, 4, 78); s.pad(ch, i, 55, 3, 70)
    for p in (i, a1, a2, b, b2): s.bass(tu, p, [(0, .5, 0), (1, .5, 7), (2, .5, 0), (3, .5, 7)], 31, 92)
    return s

@lied
def boss_nerissa():   # Gezeitenkönigin: Wellen aus Streichern und Harfe – c#-Moll
    s = Song(146, seed=21)
    vl = s.tr('vl', 'streicher', 72, 98, 90); hf = s.tr('hf', 'harfe', 36, 86, 90); ch = s.tr('ch', 'chor', 64, 90, 110); hn = s.tr('hn', 'horn', 50, 96, 90); fl = s.tr('fl', 'piccolo', 86, 60, 90); so = s.tr('so', 'violine', 80, 92, 90); tp = s.tr('tp', 'trompete', 60, 76, 90)
    I = 'C#m A F#m G#'; A = 'C#m A E B C#m A F#m G#'; B = 'A B G#m C#m A B E G#7'
    i = s.prog(0, I); a1 = s.prog(16, A); a2 = s.prog(48, A); b = s.prog(80, B); b2 = s.prog(112, B)
    kampf(s, [i, a1, a2, b, b2], [0, 2, 3, 2, 0, 2, 3, 2, 0, 2, 3, 2, 0, 3, 2, 1])
    for p in (i, a1, a2, b, b2): s.arp(hf, p, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 8, 7, 6, 5, 4, 2], .25, 49, 54, 2)
    m = 'g#4:1 e5:2 d#5 | c#5:1.5 d#5:.5 e5 a5 | g#5:3 b5 | f#5:4 | e5:1.5 d#5:.5 c#5 g#5 | a5:2 e5 c#5 | f#5:1.5 g#5:.5 a5 f#5 | g#5:2 b#5:2'.replace('b#5', 'c6')
    n = 'c#6:3 a5 | b5:2 f#5 d#6 | d#6:1.5 c#6:.5 b5 g#5 | e6:4 | c#6:1.5 b5:.5 a5 e5 | f#5 b5 d#6:2 | e6:2 b5:2 | d#6:2 c6:2'
    s.mel(so, 16, m, 92); s.mel(vl, 48, m, 92); s.mel(so, 48, m, 80, 12); s.mel(hn, 48, 'c#4:4 | e4:4 | b4:4 | f#4:4 | g#4:4 | a4:4 | c#5:4 | c5:4', 80); s.mel(vl, 80, n, 94); s.mel(hn, 80, 'e4:2 a4:2 | d#4:2 b4:2 | b4:4 | g#4:4 | a4:4 | f#4:4 | b4:4 | g#4:4', 86); s.mel(vl, 112, n, 98); s.mel(tp, 112, n, 82, -12)
    s.pad(ch, i, 56, 4, 74); s.pad(ch, b, 56, 4, 74); s.pad(ch, b2, 56, 4, 88)
    for t in (15, 47, 79, 111): s.gliss(hf, t, 49, 92, 1, MIN(1), 70)
    return s

@lied
def boss_knochenkoenig():   # Knochenkönig: Orgel, Chor und Sturm – d-Moll
    s = Song(164, seed=22)
    og = s.tr('og', 'orgel', 64, 76, 100); ch = s.tr('ch', 'chor', 64, 98, 110); bl = s.tr('bl', 'posaune', 48, 96, 80); vl = s.tr('vl', 'streicher', 76, 94, 80); zg = s.tr('zg', 'zerre', 64, 46, 50); cb = s.tr('cb', 'cembalo', 34, 74, 70); rg = s.tr('rg', 'roehren', 84, 86, 110); tp = s.tr('tp', 'trompete', 70, 82, 90)
    I = 'Dm Dm Bb A'; A = 'Dm Bb Gm A Dm Bb Eb A'; B = 'Bb C Dm Dm Gm Dm Eb A7'
    i = s.prog(0, I); a1 = s.prog(16, A); a2 = s.prog(48, A); b = s.prog(80, B); b2 = s.prog(112, B); br = s.prog(144, 'Gm Dm Bb A Gm Dm Eb A')
    kampf(s, [i, a1, a2, b, b2, br], [0, 0, 3, 0, 0, 2, 0, 0, 3, 0, 2, 0, 1, 0, 2, 0], kit={36: 'X.x.X.x.X.x.X.xx', 38: '....X.......X...', 42: 'x.x.x.x.x.x.x.x.'})
    m = 'd5:1.5 e5:.5 f5 a5 | bb5:2 f5:2 | g5:1.5 a5:.5 bb5 g5 | a5:2 c#5:2 | f5:.5 e5:.5 d5 a5 d6 | d6:1.5 c6:.5 bb5 f5 | g5 bb5 eb6:2 | c#6:2 a5:2'
    n = 'd5:2 f5:2 | e5:2 g5:2 | a5:3 f5 | d5:4 | bb5:2 g5:2 | a5:2 f5:2 | g5:1.5 f5:.5 eb5 bb5 | a5:4'
    s.arp(cb, a1, [0, 2, 3, 4, 5, 4, 3, 2], .25, 50, 58, .8); s.mel(vl, 16, m, 90); s.mel(vl, 48, m, 94); s.mel(tp, 48, m, 78, -12); s.mel(ch, 80, n, 100); s.mel(bl, 80, n, 86, -12); s.mel(ch, 112, n, 104); s.mel(vl, 112, 'bb5:1 a5 bb5 d6 | c6 bb5 c6 e6 | d6 c6 a5 f5 | a5 f5 d5 a5 | g5 bb5 d6 g6 | f6 e6 d6 a5 | bb5 g5 eb5 g5 | a5 c#6 e6 g5', 88); s.mel(og, 144, 'd5:1 bb4 g4 d5 | f5 d5 a4 f5 | d5 f5 bb5 f5 | e5 c#5 a4 e5 | g5 d5 bb4 g5 | a5 f5 d5 a5 | bb5 g5 eb5 bb5 | a5:4', 92); s.pad(ch, br, 57, 4, 80)
    for p in (i, b, b2): s.pad(og, p, 50, 4, 70)
    for p in (a2, b2, br): s.bass(zg, p, [(0, .45, 0), (.5, .2, 0), (.75, .2, 0), (1, .45, 0), (1.5, .45, 0), (2, .45, 0), (2.5, .2, 0), (2.75, .2, 0), (3, .45, 7), (3.5, .45, 0)], 38, 84)
    for p in (i, a1, a2, b, b2, br): s.note(rg, p[0][0], 4, 62, 96)
    return s

@lied
def boss_glazius():   # Frostkönig: majestätisch und kalt, Spieluhr gegen Blech – e-Moll
    s = Song(134, seed=23)
    bl = s.tr('bl', 'blech', 54, 98, 90); ch = s.tr('ch', 'chor', 64, 94, 115); su = s.tr('su', 'spieluhr', 88, 80, 110); vl = s.tr('vl', 'streicher', 74, 94, 90); hn = s.tr('hn', 'horn', 44, 98, 95); gl = s.tr('gl', 'glocken', 94, 54, 110); tp = s.tr('tp', 'trompete', 70, 80, 95)
    I = 'Em Em C B'; A = 'Em C G D Em C Am B'; B = 'C D Em Bm C D G B7'
    i = s.prog(0, I); a1 = s.prog(16, A); a2 = s.prog(48, A); b = s.prog(80, B); b2 = s.prog(112, B)
    kampf(s, [i, a1, a2, b, b2], [0, 0, 2, 3, 0, 0, 2, 3, 0, 0, 2, 3, 4, 3, 2, 1], kit={36: 'X.....x.X..x....', 38: '........X.......', 49: '................', 42: 'x.o.x.o.x.o.x.o.'})
    m = 'b4 e5 g5:1.5 f#5:.5 | e5:2 c5 g5 | b5:1.5 a5:.5 g5 d5 | f#5:2 a5:2 | g5:1.5 f#5:.5 e5 b5 | c6:2 g5 e5 | a5:1.5 b5:.5 c6 a5 | b5:2 d#5:2'
    n = 'e5:2 g5:2 | f#5:2 a5:2 | b5:3 g5 | f#5:2 d5:2 | g5:2 c6:2 | a5 d6 f#6:2 | g6:2 d6:2 | d#6:2 b5:2'
    s.mel(su, 0, 'b5 g5 e5 b5 | e6 b5 g5 e6 | g6:1.5 e6:.5 c6:2 | b5:4', 90); s.mel(hn, 16, m, 96, -12); s.mel(vl, 48, m, 94); s.mel(bl, 48, m, 90, -12); s.mel(ch, 80, n, 98); s.mel(hn, 80, n, 84, -12); s.mel(vl, 112, n, 98); s.mel(tp, 112, n, 88, -12); s.pad(ch, b2, 59, 4, 92); s.pad(ch, i, 55, 4, 70)
    s.mel(su, 112, 'b6 g6 e6 b6 | a6 f#6 d6 a6 | b6 g6 e6 b6 | f#6 d6 b5 f#6 | g6 e6 c6 g6 | a6 f#6 d6 a6 | b6 g6 d6 b6 | a6 f#6 d#6 b5', 78, check=False)
    s.arp(gl, a2, [7, None, None, None, 6, None, None, None], .5, 64, 48, 2)
    return s

@lied
def boss():   # Zwischenbosse, Weltboss, Invasion – a-Moll
    s = Song(152, seed=24)
    bl = s.tr('bl', 'blech', 54, 94, 80); vl = s.tr('vl', 'streicher', 74, 92, 80); hn = s.tr('hn', 'horn', 46, 92, 90); ch = s.tr('ch', 'chor', 64, 70, 100)
    A = 'Am F Dm E Am F G E'; B = 'F G Am Am Dm Am B7 E'
    i = s.prog(0, 'Am Am'); a1 = s.prog(8, A); a2 = s.prog(40, A); b = s.prog(72, B)
    kampf(s, [i, a1, a2, b], [0, 0, 2, 0, 3, 0, 2, 0, 0, 0, 2, 0, 3, 2, 1, 0])
    m = 'a4 e5:1.5 d5:.5 c5 | c5:1.5 a4:.5 f5:2 | f5 e5:.5 d5:.5 a4 d5 | e5:2 g#4:2 | c5 a5:1.5 g5:.5 e5 | f5:1.5 a5:.5 c6:2 | b5:1.5 a5:.5 g5 d5 | e5:4'
    s.mel(hn, 8, m, 92); s.mel(vl, 40, m, 94, 0); s.mel(bl, 40, m, 82, -12); s.mel(vl, 72, 'a5:2 c6:2 | b5:2 d6:2 | c6:1.5 b5:.5 a5 e5 | a5:4 | f5:2 a5:2 | e5:2 c6:2 | b5 a5 f#5 d#5 | e5:2 g#5:2', 96); s.mel(bl, 72, 'c5:4 | d5:4 | e5:4 | c5:4 | a4:4 | c5:4 | b4:4 | b4:4', 84); s.pad(ch, b, 57, 4, 76)
    return s

@lied
def start():   # Das Einstiegsabenteuer und der Anmeldebildschirm: das Thema groß, D-Dur
    s = Song(88, seed=25)
    hf = s.tr('hf', 'harfe', 40, 84, 100); st = s.tr('st', 'streicher', 64, 84, 100); fl = s.tr('fl', 'floete', 78, 88, 90); hn = s.tr('hn', 'horn', 48, 96, 100); ch = s.tr('ch', 'chor', 64, 66, 115); vl = s.tr('vl', 'streicher2', 72, 92, 100); kb = s.tr('kb', 'kontrabass', 60, 88, 70); gl = s.tr('gl', 'glocken', 88, 52, 110); pk = s.tr('pk', 'pauke', 64, 84, 100); dr = s.tr('dr', 'drums', 64, 64, 100)
    A = 'G A F#m Bm G A D D'; B = 'Bb C Dm Dm Gm A D D'
    a0 = s.prog(0, 'D Gmaj7'); a1 = s.prog(8, A); a2 = s.prog(40, A); b = s.prog(72, B)
    for p in (a0, a1, a2, b): s.arp(hf, p, [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 2, 3, 2, 1], .25, 50, 48, 4)
    m1 = 'd5:1 b5:2 g5 | a5:2 e5:2 | f#5 a5 c#6:1.5 b5:.5 | b5:2 f#5:2 | g5 f#5:.5 g5:.5 b5 a5 | a5:1.5 g5:.5 e5 c#5 | d5:4 | r:4'
    m2 = 'd5:1 b5:2 d6 | c#6:2 a5:2 | a5 c#6 e6:1.5 c#6:.5 | d6:2 b5:2 | b5 a5:.5 b5:.5 d6 b5 | c#6:1.5 b5:.5 a5 e5 | f#5:4 | r:2 a5 d6'
    s.mel(fl, 8, m1, 82); s.mel(vl, 40, m2, 96); s.mel(hn, 40, 'g4:4 | a4:4 | a4:2 c#5:2 | d5:4 | d5:4 | c#5:4 | a4:4 | d4 f#4 a4:2', 86)
    s.mel(hn, 72, 'd5:3 bb4 | e5:3 c5 | f5:1.5 e5:.5 d5 a4 | d5:4 | bb4:1.5 a4:.5 g4 d5 | c#5:2 e5:2 | f#5:4 | d5:4', 96); s.mel(vl, 72, 'f5:4 | g5:4 | a5:4 | f5:4 | g5:4 | a5:4 | a5:4 | f#5:4', 82)
    s.pad(st, a1, 55, 4, 46); s.pad(st, a2, 55, 4, 62); s.pad(st, b, 55, 4, 68); s.pad(ch, a2, 57, 4, 56); s.pad(ch, b, 57, 4, 70)
    for p in (a1, a2, b): s.bass(kb, p, [(0, 4, 0)], 31, 72)
    s.bass(pk, a2, [(0, .5, 0), (3.5, .5, 0)], 38, 66); s.bass(pk, b, [(0, .5, 0), (2, .5, 0), (3, .5, 0), (3.5, .5, 0)], 38, 78); s.drums(dr, 40, 1, {49: 'X...............'}); s.drums(dr, 72, 1, {49: 'X...............'}); s.arp(gl, a0, [7, None, 5, None, 6, None, None, None], .5, 62, 48, 3)
    return s

# ------------------------------------------------------------------ Rechnen
TAIL = 4.0   # Sekunden Nachhall hinter dem Schleifenende (der Client blendet dort die nächste Runde ein)
def render(name):
    s = LIEDER[name]()
    loop = s.len * 60 / s.bpm
    with tempfile.TemporaryDirectory() as d:
        mid, wav, out = f'{d}/a.mid', f'{d}/a.wav', os.path.join(ROOT, 'assets/musik', name + '.mp3')
        s.write(mid)
        subprocess.run(['fluidsynth', '-niq', '-r', '44100', '-g', '0.5', '-o', 'synth.reverb.room-size=0.78', '-o', 'synth.reverb.damp=0.35', '-o', 'synth.reverb.level=0.75', '-o', 'synth.reverb.width=0.9', '-o', 'synth.polyphony=512', '-F', wav, SF, mid], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        lu = -15 if name.startswith('boss') else -18
        flt = f'apad=whole_dur={loop + TAIL},atrim=0:{loop + TAIL},highpass=f=32,equalizer=f=280:t=q:w=1:g=-1.5,treble=g=1.5:f=7000'
        m = subprocess.run(['ffmpeg', '-hide_banner', '-i', wav, '-af', flt + f',loudnorm=I={lu}:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
        j = json.loads(m[m.rindex('{'):])
        gain = lu - float(j['input_i'])
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', flt + f',volume={gain:.2f}dB,alimiter=limit=0.84:level=false,afade=t=out:st={loop + TAIL - 1.5}:d=1.5', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', out], check=True)
    bad, tot = s.lint()
    return name, round(loop, 3), os.path.getsize(out), bad, tot, float(j['input_i']), float(j['input_tp']), getattr(s, 'bad', [])

if __name__ == '__main__':
    os.makedirs(os.path.join(ROOT, 'assets/musik'), exist_ok=True)
    names = [n for n in sys.argv[1:] if n in LIEDER] or list(LIEDER)
    path = os.path.join(ROOT, 'client/musik.js')
    old = json.loads(open(path).read().split('=', 1)[1].rstrip().rstrip(';')) if os.path.exists(path) else {}
    with ThreadPoolExecutor(3) as ex:
        for n, loop, size, bad, tot, i, tp, l in ex.map(render, names):
            old[n] = loop
            print(f'{n:20s} {loop:6.1f} s  {size / 1e6:.2f} MB  fremde Töne {bad}/{tot}  {i:.1f} LUFS', l[:6] if '-v' in sys.argv else '')
    open(path, 'w').write('// Erzeugt von tools/musik/lieder.py: Schleifenlänge der Stücke in Sekunden (danach folgt der Nachhall).\nexport const MUSIK = ' + json.dumps(old, indent=2) + ';\n')
