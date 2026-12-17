# 3D-Modelle

Hier kommen die GLB-Dateien rein. Einfach im Browser auf GitHub in den passenden Ordner gehen,
oben rechts **Add file → Upload files** und die Dateien hineinziehen.

| Ordner | Inhalt |
|---|---|
| `spieler/` | Spielerfiguren mit Rig und Animationen, z. B. `vagabund_m.glb`, `krieger_w.glb` |
| `waffen/` | Waffen ohne Rig, Griffpunkt im Nullpunkt, z. B. `holzknueppel.glb`, `drachenzahn.glb` |
| `ausruestung/` | Hüte, Helme, Schilde ohne Rig, z. B. `eisenhelm.glb`, `schild.glb` |
| `monster/` | Monster und Bosse, z. B. `kobold.glb`, `pilzkoenig.glb` |
| `npcs/` | NPCs mit Spieler-Rig, z. B. `schmied_bruno.glb` |

Dateinamen bitte klein, ohne Umlaute und Leerzeichen (`ae`, `oe`, `ue`, `ss`, Unterstrich statt Leerzeichen).
Die komplette Liste der Animationen steht in [`docs/3D-Animationen.md`](../../docs/3D-Animationen.md).
Eine Datei darf beim Hochladen im Browser höchstens 25 MB groß sein.

## Spielversion

Das Spiel lädt `spieler/basis.glb`. Die Datei wird aus dem hochgeladenen Meshy-Export gebaut
(`tools/optimize-model.mjs`): nur die benötigten Animationen, kleinere Textur, ca. 2 MB statt 16 MB.
Haare, Hüte, Rüstungen und Waffen sind vorerst Platzhalter aus Grundformen (`client/render/avatar.js`).
