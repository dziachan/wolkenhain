# Kleiner Satz-Baukasten: Akkorde, Melodien und Begleitmuster -> MIDI (ohne fremde Pakete).
import random, re, struct

STEP = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'maj7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10), 'sus4': (0, 5, 7), 'sus2': (0, 2, 7),
        'dim': (0, 3, 6), 'dim7': (0, 3, 6, 9), 'add9': (0, 4, 7, 14), 'madd9': (0, 3, 7, 14), 'm6': (0, 3, 7, 9), '6': (0, 4, 7, 9), 'aug': (0, 4, 8), '5': (0, 7, 12), 'm7b5': (0, 3, 6, 10)}
GM = dict(klavier=0, cembalo=6, celesta=8, glocken=9, spieluhr=10, vibra=11, marimba=12, xylo=13, roehren=14, orgel=19, akkordeon=21, gitarre=24, stahl=25,
          zerre=30, bass=32, ebass=34, violine=40, viola=41, cello=42, kontrabass=43, tremolo=44, pizz=45, harfe=46, pauke=47, streicher=48, streicher2=49,
          chor=52, stimmen=53, orch=55, trompete=56, posaune=57, tuba=58, horn=60, blech=61, oboe=68, ehorn=69, fagott=70, klarinette=71, piccolo=72, floete=73, block=74,
          pan=75, okarina=79, pad=89, taiko=116)

def pitch(s):
    m = re.fullmatch(r'([a-g])([#b]?)(\d)', s)
    return STEP[m[1]] + (m[2] == '#') - (m[2] == 'b') + 12 * (int(m[3]) + 1)

def chord(name):
    m = re.fullmatch(r'([A-G][#b]?)([a-z0-9]*)(?:/([A-G][#b]?))?', name)
    pc = lambda n: (STEP[n[0].lower()] + ('#' in n) - ('b' in n[1:])) % 12
    return pc(m[1]), QUAL[m[2]], pc(m[3]) if m[3] else pc(m[1])

class Song:
    def __init__(self, bpm, meter=4, seed=1, swing=0):
        self.bpm, self.meter, self.rnd, self.swing = bpm, meter, random.Random(seed), swing
        self.tracks, self.len, self.checks = {}, 0, []
    # ---------------- Spuren
    def tr(self, name, inst, pan=64, vol=100, rev=60, cho=0):
        ch = 9 if inst == 'drums' else [c for c in range(16) if c != 9][sum(1 for t in self.tracks.values() if t['ch'] != 9)]
        self.tracks[name] = dict(ch=ch, prog=0 if inst == 'drums' else GM[inst], pan=pan, vol=vol, rev=rev, cho=cho, ev=[])
        return name
    def note(self, tr, t, d, p, v, hum=0.012):
        if self.swing and abs((t * 2) % 2 - 1) < 0.01: t += self.swing
        t += self.rnd.uniform(-hum, hum)
        self.tracks[tr]['ev'].append((max(0, t), d, int(p), int(max(1, min(127, v + self.rnd.uniform(-5, 5))))))
    def cc(self, tr, t, num, val): self.tracks[tr].setdefault('cc', []).append((max(0, t), num, int(max(0, min(127, val)))))
    def swell(self, tr, t0, t1, a, b, n=16):
        for i in range(n + 1): self.cc(tr, t0 + (t1 - t0) * i / n, 11, a + (b - a) * i / n)
    # ---------------- Akkordfolge: "G A F#m Bm" = je ein Takt, "G:2 A:2" = Schläge
    def prog(self, at, text):
        out, t = [], at
        for tok in text.replace('|', ' ').split():
            n, _, d = tok.partition(':'); d = float(d) if d else self.meter
            out.append((t, d, *chord(n))); t += d
        self.len = max(self.len, t)
        self.checks.append(out)
        return out
    def end(self, pr): return pr[-1][0] + pr[-1][1]
    # ---------------- Muster
    def mel(self, tr, at, text, v=88, tr_=0, leg=0.96, check=True, accent=5):
        t = at
        for tok in text.replace('|', ' ').split():
            n, _, d = tok.partition(':'); d = float(d) if d else 1
            if n != 'r':
                acc = accent if abs(t % self.meter) < 0.01 else 0
                for k in n.split('+'): self.note(tr, t, d * leg, pitch(k) + tr_, v + acc)
                if check: self.checks.append(('m', tr, t, d, pitch(n.split('+')[-1]) + tr_))
            t += d
        assert abs((t - at) % self.meter) < 1e-6, f'{tr}: Melodie ab {at} hat {t - at} Schläge: {text[:50]}'
        return t
    def voices(self, pr, lo, n=4):
        prev = None
        for t, d, root, q, _ in pr:
            tones = sorted({(root + i) % 12 for i in q})
            cand = []
            for s in range(lo - 7, lo + 8):
                v = [p for p in range(s, s + 26) if p % 12 in tones][:n]
                if len(v) == n: cand.append(v)
            best = min(cand, key=lambda v: sum(abs(a - b) for a, b in zip(v, prev)) + abs(v[0] - lo) * 0.3 if prev else abs(v[0] - lo))
            prev = best
            yield t, d, best
    def pad(self, tr, pr, lo=55, n=4, v=62, leg=1.02):
        for t, d, vs in self.voices(pr, lo, n):
            for p in vs: self.note(tr, t, d * leg, p, v, 0.02)
    def arp(self, tr, pr, pat, rate=0.5, lo=55, v=64, hold=1.6, n=6, skip=()):
        for t, d, vs in self.voices(pr, lo, n):
            k = 0
            while k * rate < d - 1e-6:
                p = pat[k % len(pat)]
                if p is not None and k % len(pat) not in skip: self.note(tr, t + k * rate, rate * hold, vs[p % n] + 12 * (p // n), v + (6 if k % 4 == 0 else 0))
                k += 1
    # Rhythmus: Liste (Schlag, Länge, Stufe) mit Stufe 0 = Grundton, 7 = Quinte, 12 = Oktave
    def bass(self, tr, pr, rhythm, lo=33, v=80):
        for t, d, root, q, b in pr:
            base = lo + (b - lo) % 12
            for o, l, s in rhythm:
                if o < d - 1e-6: self.note(tr, t + o, min(l, d - o) * 0.95, base + (6 if s == 7 and 6 in q else s), v + (6 if o == 0 else 0))
    def stab(self, tr, pr, rhythm, lo=55, n=4, v=80):
        for t, d, vs in self.voices(pr, lo, n):
            for o, l in rhythm:
                if o < d - 1e-6:
                    for p in vs: self.note(tr, t + o, l, p, v + (8 if o == 0 else 0))
    # Schlagwerk: Zeichenketten in Sechzehnteln, X = laut, x = normal, o = leise
    def drums(self, tr, at, bars, pats, res=0.25):
        L = {'X': 116, 'x': 90, 'o': 56}
        for b in range(bars):
            for p, s in pats.items():
                s = s.replace(' ', '')
                for k in range(int(self.meter / res)):
                    c = s[(k + b * int(self.meter / res)) % len(s)]
                    if c in L: self.note(tr, at + b * self.meter + k * res, 0.3, p, L[c], 0.006)
    def gliss(self, tr, t, a, b, dur, scale, v=60):
        ps = [p for p in range(min(a, b), max(a, b) + 1) if p % 12 in scale]
        if a > b: ps.reverse()
        for i, p in enumerate(ps): self.note(tr, t + dur * i / len(ps), 0.6, p, v + 20 * i / len(ps), 0.003)
    # ---------------- Prüfen: Wie oft liegt ein langer Melodieton auf der Eins neben dem Akkord?
    def lint(self):
        prs = [c for c in self.checks if isinstance(c, list)]
        bad = tot = 0
        for c in self.checks:
            if isinstance(c, list): continue
            _, tr, t, d, p = c
            if d < 1: continue
            for pr in prs:
                for ct, cd, root, q, b in pr:
                    if ct - 1e-6 <= t < ct + cd - 1e-6:
                        tot += 1
                        tones = {(root + i) % 12 for i in q} | {(root + 2) % 12, (root + 9) % 12, (root + 11) % 12 if 4 in q else (root + 10) % 12}
                        if p % 12 not in tones or any((p - x) % 12 == 1 for x in {(root + i) % 12 for i in q} if (root + 11) % 12 != p % 12 and p % 12 not in {(root + i) % 12 for i in q}): bad += 1; self.bad = getattr(self, 'bad', []) + [(tr, t, p % 12, root)]
        return bad, tot
    # ---------------- MIDI schreiben
    def write(self, path):
        PPQ = 480
        def vlq(n):
            o = [n & 127]; n >>= 7
            while n: o.append(128 | (n & 127)); n >>= 7
            return bytes(reversed(o))
        def chunk(evs):
            data, last = b'', 0
            for t, _, b in sorted(evs, key=lambda e: (e[0], e[1])): data += vlq(t - last) + b; last = t
            data += b'\x00\xff\x2f\x00'
            return b'MTrk' + struct.pack('>I', len(data)) + data
        tk = lambda b: int(round(b * PPQ))
        out = [chunk([(0, 0, b'\xff\x51\x03' + int(60e6 / self.bpm).to_bytes(3, 'big'))])]
        for t in self.tracks.values():
            c, ev = t['ch'], []
            if c != 9: ev.append((0, 0, bytes([0xC0 | c, t['prog']])))
            for n, v in ((7, t['vol']), (10, t['pan']), (91, t['rev']), (93, t['cho']), (11, 110)): ev.append((0, 1, bytes([0xB0 | c, n, v])))
            for tt, n, v in t.get('cc', []): ev.append((tk(tt), 2, bytes([0xB0 | c, n, v])))
            for tt, d, p, v in t['ev']:
                if 0 < p < 128: ev += [(tk(tt), 4, bytes([0x90 | c, p, v])), (max(tk(tt) + 20, tk(tt + d)), 3, bytes([0x80 | c, p, 0]))]
            out.append(chunk(ev))
        open(path, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 1, len(out), PPQ) + b''.join(out))
