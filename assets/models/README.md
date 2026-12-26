# 3D-Modelle

Hier kommen die GLB-Dateien rein. Einfach im Browser auf GitHub in den passenden Ordner gehen,
oben rechts **Add file → Upload files** und die Dateien hineinziehen.

| Ordner | Inhalt |
|---|---|
| `spieler/` | Spielerfiguren mit Rig und Animationen, z. B. `vagabund_m.glb`, `krieger_w.glb` |
| `waffen/` | Waffen ohne Rig, Griffpunkt im Nullpunkt, z. B. `holzknueppel.glb`, `drachenzahn.glb` |
| `ausruestung/` | Hüte, Helme, Schilde ohne Rig, z. B. `eisenhelm.glb`, `schild.glb` |
| `monster/` | `bestiarium.glb` enthält alle Monster und Bosse mit Gelenken und Vertexfarben. [Blender-Export](../../tools/blender/bestiary.py). `brumm.glb` ist Brumm, der Bär des Bärenhüters. Modell aus Meshy, verkleinert mit [optimize-tier.mjs](../../tools/optimize-tier.mjs) |
| `npcs/` | NPCs mit Spieler-Rig, z. B. `schmied_bruno.glb` |

Dateinamen bitte klein, ohne Umlaute und Leerzeichen (`ae`, `oe`, `ue`, `ss`, Unterstrich statt Leerzeichen).
Die komplette Liste der Animationen steht in [`docs/3D-Animationen.md`](../../docs/3D-Animationen.md).
Eine Datei darf beim Hochladen im Browser höchstens 25 MB groß sein.

## Spielversion

Das Spiel lädt `spieler/basis.glb`. Die Datei wird aus dem hochgeladenen Meshy-Export gebaut
(`tools/optimize-model.mjs`): nur die benötigten Animationen, kleinere Textur, ca. 2 MB statt 16 MB.

## Ausrüstung der Spielfigur

Die drei GLB-Dateien liegen neben `basis.glb` in `spieler/`. Der Client lädt sie über relative Pfade.
Die Gegenstände behalten ihre IDs aus `shared/data/items.js`. Die Garderobe im Testmodus
(`client/?lokal&dev`, Taste **G**) erlaubt das Anprobieren ohne Stufen- und Klassengrenzen.

| Datei | Blender-Skript | Zuordnung im Spiel |
|---|---|---|
| `waffen.glb` | `weapons.py` | `look.st` oder `look.w`, optional mit `_g` für leuchtende Einlagen |
| `ruestung.glb` | `armor.py` mit `masquerade.py` | `Schnitt__Teil`, z. B. `plate__Spine1`. Der Schnitt folgt `look.cut` oder `look.s`. |
| `hair.glb` | `hair.py` | Inaktiv. Das Spiel nutzt nur die Originalfrisuren der beiden Körper. Frühere Varianten umfassten `0_full` bis `5_full` und die schmaleren Varianten `_low` unter Hüten, optional `_acc` und `_band` |

`tools/blender/forge.py` baut die Netze mit Farben pro Flächenecke. In Blender ist Z oben und
−Y vorne. Der Griff liegt im Ursprung. Der GLB-Export dreht die Figuren für Three.js nach +Z.
Bei der Rüstung dienen reines Rot und Grün als Masken für Stoff und Besatz. Die anderen Farben bleiben fest.
`client/render/gear.js` setzt die Teile zusammen und spiegelt die rechte Seite. `client/render/avatar.js`
überträgt die Skelettgewichte auf Wams und Gürtel, befestigt starre Teile am passenden Knochen und
blendet die vom Schuh oder Handschuh verdeckten Körperflächen aus. Bei einer neuen Basisfigur
die Schnittebenen in `fittedBody` und die Griffpositionen an die neue Ruhepose anpassen.

### Neu erzeugen und prüfen

Im Projektordner mit Blender 4.3.2 ausführen. Die Skripte ersetzen die jeweilige GLB-Datei.
Die Komprimierung mit glTF Transform hält die Downloads klein.

```bash
blender -b --python-exit-code 1 -P tools/blender/weapons.py
blender -b --python-exit-code 1 -P tools/blender/armor.py
blender -b --python-exit-code 1 -P tools/blender/hair.py
for name in waffen ruestung hair; do
  file="assets/models/spieler/$name.glb"
  npx --yes --package=@gltf-transform/cli@4.3.0 gltf-transform quantize "$file" "$file.tmp.glb" --quantize-position 14 --quantize-normal 8 && mv "$file.tmp.glb" "$file"
done
```

Der Anprobetest benötigt einen laufenden Spielserver und Playwright mit Chromium.
Mit `CHROMIUM` lässt sich ein vorhandener Browser angeben.

```bash
CHROMIUM=/usr/bin/chromium node tools/gear-test.mjs 8091
```

Der Test prüft die Anbindung am Skelett, Waffenwechsel, Symbole und Hutkombinationen.
Für die Sichtprüfung zusätzlich im Spiel von vorne und hinten laufen und mit jeder Waffenart angreifen.

## reittiere/

`lamm.glb`, `hase.glb`, `wolf.glb`: Modelle des Nutzers aus Meshy (Lamm, Flufftail, Crimson Spirit Wolf) mit Laufanimation, verkleinert mit `tools/optimize-tier.mjs`. Netz und Farben sind unverändert.
