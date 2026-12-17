# 3D-Figuren: Checkliste für Modelle und Animationen

Dateien hochladen nach `assets/models/` (siehe [README dort](../assets/models/README.md)).

## Technische Vorgaben

- [ ] Format **GLB**, Animationen in der Datei
- [ ] **Alle menschlichen Figuren mit demselben Rig** (gleiche Knochennamen), damit Animationen für alle gelten
- [ ] Animationen **in-place** (keine Root-Motion)
- [ ] Y nach oben, Figur schaut nach +Z, Füße im Nullpunkt, alle Figuren im gleichen Maßstab
- [ ] Spieler 5.000–15.000 Dreiecke, Monster 2.000–8.000, Bosse bis 20.000; Textur 1024 × 1024
- [ ] Chibi, etwa 2,5–3 Köpfe hoch, Hand-painted-Texturen; Rigging aus T- oder A-Pose
- [ ] 30 fps
- [ ] Namen der Knochen für **Hand rechts**, **Hand links** und **Kopf** notieren: _______________
- [ ] Waffen, Schilde und Hüte als eigene GLB ohne Rig, Griffpunkt im Nullpunkt
- [ ] Entscheidung Charakter-Editor: Haare als eigene Meshes und Haut/Augen als eigene Materialien (Farben wählbar)? Sonst festes Aussehen je Klasse und Geschlecht.

## Schritt 1: Testfigur

- [ ] `spieler/vagabund_m.glb` mit `idle`, `run`, `attack_1h_a`, `hit`, `death`
- [ ] `waffen/holzknueppel.glb`
- [ ] Hochladen, Claude baut es ein, Maßstab und Look prüfen

## Spielerfiguren

Figuren: Vagabund, Krieger, Magier, Waldläufer, Priester, jeweils männlich und weiblich.

### Grundanimationen (Pflicht)

| Erledigt | Name | Art | Länge | Wofür |
|---|---|---|---|---|
| [ ] | `idle` | Loop | 2–3 s | Stehen und Atmen |
| [ ] | `run` | Loop | ca. 0,7 s pro Schrittzyklus | Laufen (5,4 m/s) |
| [ ] | `hit` | einmal | 0,3 s | Treffer einstecken |
| [ ] | `death` | einmal | 1–1,5 s | Umfallen, endet liegend |
| [ ] | `sit` | Loop | 2 s | Sitzen (Taste X) |
| [ ] | `cast_loop` | Loop | 1 s | Zauber aufladen |
| [ ] | `cast_release` | einmal | 0,4 s | Zauber loslassen |
| [ ] | `pickup` | einmal | 0,5 s | Beute aufheben (optional) |
| [ ] | `levelup` | einmal | 1 s | Jubeln (optional) |

### Angriffe je Waffe

Höchstens 0,8 s. Bei jedem Angriff den **Treffer-Frame** notieren.

| Erledigt | Name | Klasse | Treffer-Frame |
|---|---|---|---|
| [ ] | `attack_1h_a` | Vagabund (Knüppel) | |
| [ ] | `attack_1h_b` | Vagabund (Knüppel) | |
| [ ] | `attack_sword_a` | Krieger | |
| [ ] | `attack_sword_b` | Krieger | |
| [ ] | `attack_staff` | Magier | |
| [ ] | `attack_bow` | Waldläufer | |
| [ ] | `attack_scepter` | Priester | |

Optional: `idle` und `run` je Waffe (gezogener Bogen, Schwert vor dem Körper …).

### Fertigkeiten

| Erledigt | Name | Fertigkeiten |
|---|---|---|
| [ ] | `heavy_strike` | Kräftiger Hieb |
| [ ] | `throw` | Steinwurf |
| [ ] | `spin_attack` | Wirbelschlag |
| [ ] | `shout` | Mutiger Ruf, Kriegsschrei, Spott |
| [ ] | `shield_bash` | Schildschlag |
| [ ] | `ground_slam` | Erdstoß |
| [ ] | `shield_raise` | Bollwerk |
| [ ] | `cast_up` | Meteorschauer, Segen, Heilkreis |
| [ ] | `cast_ground` | Frostnova |
| [ ] | `buff_self` | Manaschild, Adlerauge, Verschnaufen |
| [ ] | `bow_charged` | Gezielter Schuss |
| [ ] | `bow_up` | Pfeilhagel |
| [ ] | `backflip` | Rückwärtssalto (auf der Stelle) |
| [ ] | `cast_heal` | Heilung, Wiederbelebung |

Feuerball, Kettenblitz und Heiliges Licht nutzen `cast_loop` und `cast_release`.

## Monster

Pro Körperform: `idle`, `run`, `attack`, `hit`, `death`.
Puschel, Pilz, Krabbe, Käfer und Spinne: nur das Modell reicht, die Bewegung macht der Code.

| Erledigt | Körperform | Monster | Animationen nötig? |
|---|---|---|---|
| [ ] | Puschel | Puschel | nur Modell |
| [ ] | Pilz | Hüpfpilz, Leuchtpilz, Sporling | nur Modell |
| [ ] | Spross | Blattling, Dornenmutter | ja |
| [ ] | Hase | Hornhase | ja |
| [ ] | Baumstumpf | Wurzelwicht, Wurzelwächter | ja |
| [ ] | Wolf | Waldwolf, Schattenwolf | ja |
| [ ] | Krabbe | Steinkrabbe | nur Modell |
| [ ] | Kobold | Kobold | ja |
| [ ] | Käfer | Funkenkäfer, Moosschaber | nur Modell |
| [ ] | Irrlicht | Moorgeist | ja, plus `cast` |
| [ ] | Skelett | Knochenwicht, Gruftwicht, Geisterritter, Knochenbrut, Gruftwächter Ossar | ja |
| [ ] | Golem | Steingolem | ja |
| [ ] | Spinne | Gruftspinne | nur Modell |

### Bosse

Zusätzlich zu den fünf Grundanimationen: `slam`, `cast`, `summon`, `roar`, `intro`.

| Erledigt | Boss | Wofür die Extras |
|---|---|---|
| [ ] | Pilzkönig Morchel | `slam` Pilzstampfer, `cast` Sporenregen, `summon` Sporlinge, `roar` Raserei, `intro` Kampfbeginn |
| [ ] | Knochenkönig Varkh | `slam` Knochensturm, `cast` Seelenfeuer, `summon` Knochenbrut, `roar` Phase 2, `intro` Kampfbeginn |

## NPCs

Spieler-Rig, Animationen `idle` und `talk`, optional `wave`.
