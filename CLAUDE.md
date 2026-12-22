# Wolkenhain Online: Hinweise für Claude

Browser-MMORPG im Chibi-Anime-Look (Mischung aus **NosTale** und **Ragnarok Online**). Reines JavaScript: Node-Server + Three.js-Client, ohne Build-Schritt.

## Arbeitsweise des Users
- Er schreibt Deutsch. Antworte auf Deutsch mit korrekten Umlauten, auch in Kommentaren, Commit-Nachrichten und Spieltexten.
- Er arbeitet von überall über **Claude Code im Browser** und hat dort kein Terminal. Erledige Setup-Schritte, Tests und Git selbst.
- Gespielt wird über **GitHub Pages**. Jeder Push auf `main` veröffentlicht das Spiel nach etwa 1–2 Minuten automatisch neu. Pages liefert den Branch `main` direkt aus, ohne Build-Schritt. Die Startseite `index.html` leitet auf `client/` weiter. Änderungen sieht er erst, wenn sie auf `main` sind. Nenne am Ende immer den Branch oder PR und ob die Änderung schon auf `main` ist.
- Er spielt im Moment allein. Darum läuft das Spiel auf Pages im **Einzelspieler-Modus**: Der komplette Server läuft im Browser-Tab, der Spielstand liegt in `localStorage`. Der Mehrspieler-Server (`npm start`) bleibt erhalten und muss weiter funktionieren.

## Spieldesign (Wünsche des Users, bitte einhalten)
- **Der Look ist das Wichtigste:** Chibi-Figuren mit großem Kopf und Umriss, bunte gemalte Welt, Schadenszahlen im RO-Stil.
- **Flyff-artig:**
  - Alle starten als **Vagabund**. Ab **Stufe 15** wählen sie eine Klasse: Krieger, Magier, Waldläufer oder Priester.
  - Monster grinden ist der Kern. Quests sind nur Beiwerk und bringen kaum etwas.
  - Neue Ausrüstung ist **am Charakter sichtbar** (Waffe, Rüstung, Hut). Pro Stufe gibt es Skill- und Statuspunkte.
- **Schwerpunkt:** die Levelphase und **WoW-artige Gruppen-Dungeons** mit großem Endboss und Mechaniken. Dem User sind sie „ganz, ganz wichtig“.

## Systeme (Stand)
- **Kamera:** Zoom per Mausrad oder `+`/`-`. Mit gedrückter rechter Maustaste drehen und neigen, Mittelklick setzt auf Blick nach Norden zurück. Laufen und Angreifen bleiben auf Linksklick.
- **Höhen und Inseln** (`shared/sky.js`, `client/render/sky.js`). Zwei Höhenstufen im Norden der Oberwelt. Die vier Stadttore führen per Aufwind nach `himmel`. Fünf Inseln mit vier Brücken, Avia im Windhafen, sechs Aufträge ab Stufe 18, Windkelche und vier Jagdgebiete. Ein Fall über die Kante führt zur nächsten Terrasse oder ins Tal. Karte, Laufgitter und Höhenfunktion sind in beiden Spielmodi gleich. Der Boden unter den Wolken ist Kulisse.
- **Aufwinde** (`server/sky.js`, `client/ui/lifts.js`). Alle drei Reittiere einschließlich Frostdrache sind Bodenreittiere. Die Aufwinde erlauben die Reise zu den Inseln und zum aktiven Wolkenwal auch zu Fuß. Wer sich oben abmeldet, startet wieder in der Stadt.
- **Wolkenwal**. Alle drei Stunden ab 00 Uhr UTC für 18 Minuten, Warnung fünf Minuten vorher. An den Stadttoren über „Zum Wolkenwal“ an Bord. Eine gemeinsame Instanz `wal` pro Ereignis, Boss Orkan mit wandernden Fontänen und Blaslöchern. Je anwesendem lebendem Kampfteilnehmer 35 % persönliche Chance auf den Reif des Wolkenwals. Beim Abtauchen kehren alle ins Tal zurück. Testen im Dev-Modus mit `/wal` und `/wal ende`.
- **Dungeon-Fallen** (`shared/trials.js`, `server/trials.js`, `client/render/trials.js`). Fünf Fallen je Dungeon mit 5,1 s Rhythmus und Vorwarnung (Orte in `shared/wege.js`), dazu einzelne Patrouillen. Die früheren Zwei-Schalter-Tore gibt es nicht mehr, sie sind durch die Dungeon-Spielweisen ersetzt.
- **Veredeln** (`shared/data/refine.js`): +1 bis +10 beim Schmied Bruno mit Funkelsteinen und Gold. Ab +4 fällt ein Fehlschlag eine Stufe zurück (Schutzrolle verhindert das). Leuchten an Waffe und Rüstung je Stufe (`avatar.js`).
- **Reittiere** (`shared/data/mounts.js`, `client/render/mount.js`): ab Stufe 10 bei Stallmeisterin Hanni, Taste R. Angreifen lässt absteigen.
- **Dungeons** (`DUNGEONS` in `shared/maps.js`, `server/instance.js`, `server/boss.js`): Abschnitte mit **Siegeltoren** (`doors`: Rechteck `r`, `need` = Gruppen-Nummern, `seal` = schließt sich während des Endbosskampfs). Zwischenbosse pro Abschnitt. Bosse springen Spieler an, die zu lange auf Abstand bleiben (Anti-Kiten). Gruppen-Mechaniken: `soak` (Kreise besetzen), `mark` (Gezeichneter muss weg von der Gruppe), `stack` (alle zusammen), Schutzkristall-Phase (Boss nimmt kaum Schaden), harte Raserei nach Zeitlimit. **Keine Unterbrechen-Mechanik** (es gibt keinen Unterbrechungszauber) und **keine Warnkreise bei normalen Monstern in der Oberwelt** (User-Wunsch).
- **Spieltempo**. Ziel bei konzentriertem Solospiel sind rund **5 Stunden** bis Stufe 30, mit dem Klassenwechsel nach etwa einer Stunde. Die Richtwerte für Stufe 5/10/15/20/25/30 sind 10/30/60/120/210/300 Minuten. `killsToNext` und `xpToNext` in `shared/formulas.js` legen die Kurve fest. `applyLevelUps` verrechnet vorhandene EP auch beim Login und überträgt den Rest ab Stufe 30 zu Paragon. Je weiterem lebenden Mitglied innerhalb von 40 m steigen die gemeinsamen Monster-EP vor der Teilung um 30 % (`PARTY_XP_PERCENT`, Weltboss ausgenommen). Aufträge behalten die doppelten EP (`QUEST_XP_MUL` in `npcs.js`). Ausrüstung soll sich wieder lohnen: kein neues Teil alle paar Sekunden, aber auch nicht eine halbe Stunde dieselbe Ausrüstung. Die allgemeinen Ausrüstungschancen stehen in `server/loot.js`.
- **Tag, Nacht und Wetter** (`shared/worldtime.js`, `client/render/ambient.js`): Ein Spieltag dauert 40 Minuten. Server und Client rechnen mit derselben Uhr, der Client gleicht nur den Versatz aus (`now` in `welcome`, Nachricht `clock`). Wetter wechselt alle 7 Minuten je Gegend (Wiese, Wald, Hügel, Moor, Frost um die Zitadelle): Regen, Nebel, Wind, Schnee. Die Nebeldistanzen in der Oberwelt folgen dem tatsächlichen Kameraabstand (`setFogRange` in `ambient.js`, geprüft in `tools/world-test.mjs`). Nachts Laterne um die eigene Figur, hellere Lampen, Glühwürmchen, Grillen statt Vögel. **Nachtwesen** (`NIGHT_MOBS`, `nightTick` in `server/instance.js`): nachts in jedem Oberwelt-Lager ein paar Stück, eine Stufe über dem Lager, mehr Erfahrung, Mondstaub. Testmodus: `/zeit 0–23`, `/wetter regen|nebel|wind|schnee|klar|aus`.
- **Begleiter** (`shared/data/companions.js`, `server/pets.js`, `client/render/companion.js`): ab Stufe 5 bei Stallmeisterin Hanni (erster geschenkt). Schweben hinterher und sammeln im Umkreis von 9 m Beute ein. Was gesammelt wird, stellt der Spieler im Fenster ein (Taste J): Ausrüstung (ab Seltenheit), Set-Teile und Unikate, Tränke und Rollen, Plunder, Funkelsteine. Die Figuren sind noch **Platzhalter** aus Grundformen.
- **Bestiarium** (`client/bestiarium.html#fenrik`). Alle 69 Gegner einschließlich Nachtwesen und Bosse stammen aus `tools/blender/bestiary.py` (Exportbefehle im Dateikopf). `client/render/bestiary.js` lädt `monster/bestiarium.glb` einmal und teilt die Geometrien. Die Gelenke bleiben pro Figur beweglich. Bis zum Laden und bei Fehlern zeigt `mob3d.js` die bisherigen Modelle. Bei neuen Gegnern auch das Bestiarium exportieren und mit laufendem Server `node tools/bestiary-test.mjs 8091` sowie `node tools/target-test.mjs 8091` ausführen.
- **Monster-Reviere in der Oberwelt** (`CAMPS` in `shared/maps.js`): Jede Art hat ihr eigenes Gebiet, Lager verschiedener Arten überschneiden sich nicht. Lücken werden mit der Art des nächsten festen Lagers im selben Gebiet gefüllt, nie zufällig gemischt.
- **Vier Dungeons**, jeder mit eigener Kulisse (`theme`) und eigenem Set: Wurzelhöhle (`cave`, Stufe 10–14, Set Sporenkönig), Korallentempel (`temple`, versunkener Tempel am Glitzersee, 14–18, Set Gezeitenwacht), Gruft von Nachtfels (`crypt`, 18–24, Set Schatten von Nachtfels), Frostzitadelle (`ice`, Eisfestung im Nordosten, 25–30, Set Ewiger Frost). Kulisse pro Thema: Boden in `paintDungeonFloor`, Wände in `wallTexture`, Licht in `scene.setMood`, Partikel und Deko in `world.js`, Musik in `assets/musik/`. Grundriss und Spielweise siehe „Dungeon-Spielweisen“. Gezeitenwacht und Ewiger Frost haben eigene Blender-Modelle inklusive Krone, Schild und Stiefeln (`regalia` in `tools/blender/armor.py`).
- **Prolog „Die Sturmnacht“** (`shared/prolog.js` Straße, Schritte, Ahnen · `server/prolog.js` Ablauf · `client/render/prolog.js` Kulisse, Wetter, Kamera, Anzeige): Neue Figuren (`create` mit `prolog: true`) starten auf der überfallenen Straße, lernen Laufen, Kämpfen, Anlegen und Fertigkeiten, leihen sich an einem von fünf Ahnensteinen die Kraft einer Klasse (Stufe 25), schlagen den Gewitterkeiler Donnerhauer und kommen bei Sonnenaufgang mit Stufe 3 in der Stadt an. **Während der geborgten Kraft ist `p.c` nur eine Kopie** (`p.ghost` = Klasse); die echte Figur ist immer `p.acc.char`, nur sie wird gespeichert. Der Fortschritt steht in `char.prolog` (fehlt = fertig), bei Abbruch geht es an den Steinen weiter.
- **Dungeon-Spielweisen** (`shared/wege.js` Grundrisse, Höhen, Zeiten · `server/wege.js` Regeln · `client/render/wege.js` Bild und Anzeige): Jeder Dungeon spielt sich anders, die Boss-Mechaniken bleiben gleich.
  - `finsternis` (Wurzelhöhle): dunkles Labyrinth, das eigene Licht verglimmt in 48 s, Leuchtpilze füllen es auf und zeigen mit Sporen den Weg. 10 von 19 öffnen den Bossraum. Karte deckt sich erst auf.
  - `jagd` (Gruft): Varkh ist von Anfang an da, unverwundbar und jagt. Vier Seelensiegel in vier Flügeln brechen, dann beginnt der Endkampf in der Rundhalle.
  - `gezeiten` (Korallentempel): 24 s Ebbe, 24 s Flut (`tideAt`). Tore mit `tide: -1` nur bei Ebbe, `tide: 1` nur bei Flut.
  - `aufstieg` (Frostzitadelle): Spirale außen um den Turm, Wärme sinkt in 27 s, Feuerschalen sind Rettung und Wiederbelebungspunkt, alle 24 s eine Sturmböe.
  - Karten mit Höhen haben `def.height`: `map.groundAt` = fester Boden, `map.heightAt` = Boden oder Wasseroberfläche (`map.tide`, setzt nur der Client). Im Client immer `heightAt`/`world.ground` benutzen, nie y = 0.
- **Dungeon-Beute:** Jeder Dungeon hat sein eigenes Set. Die Truhe hat nur eine **erhöhte Chance** auf ein Set-Teil, nie eine Garantie, und welches Teil kommt, ist **reiner Zufall** (Doppelte möglich, nicht abhängig davon, was fehlt). Das volle Set soll sich schwer erfarmen lassen (ausdrücklicher User-Wunsch).
- **Sets** (`shared/data/sets.js`): Boni ab 2 Teilen (Krit, Angriffstempo, Angriff/Magie …). Set-Teile gibt es **nur als Beute**, nie in einem Laden.
- **Wege und Fertigkeiten** (`shared/data/paths.js`, `server/builds.js`, `client/ui/buildtab.js`, `client/render/buildfx.js`): je Klasse 3 Wege (15 insgesamt). Normale Angriffe laufen von selbst; jeder Weg hat dazu FÜNF eigene aktive Fertigkeiten mit Abklingzeit (`feuer1` … `feuer5`, die fünfte ist die Entfesselung) auf Stufe 15, 15, 17, 19, 23. Sie bauen aufeinander auf: Zustände am Ziel (`mark`, `dot`, `slow`, `stun`; Liste `STATES`) machen andere stärker (`vs`) oder werden verbraucht (`eat`). Die Eigenart (`proc`) macht zufällig eine Fertigkeit sofort bereit. Entscheidungen auf 21 (`forms`) und 25 (`mods`) sowie die Meisterschaft auf 29 verändern einzelne Fertigkeiten per `set`-Flicken; `kitDef(id, code)` baut die fertige Definition, `code` wie `feuer.0.1.0` geht mit `sk` an alle Clients. Rang 1 ist gratis (`syncKit`), Ränge 2–5 kosten Punkte. Entscheidungen wechselt man außerhalb des Kampfes frei, den Weg gegen Gold. **Nie wieder ein einziger Dauer-Skill je Klasse** (ausdrücklicher Wunsch). Leiste: `want` leuchtet, wenn das Ziel den passenden Zustand hat, `hot`, wenn die Eigenart ausgelöst hat. Neue Fertigkeit = Daten in `paths.js` + `look` in `buildfx.js` (Nahkampf: siehe nächster Punkt) + Klang in `MAIN_SOUNDS` + ggf. Zeichen in `skillGlyph`. Nachrichten: `sk`, `cast`, `dash`, `mk` (Zustand), `bereit`, `charge` (Achtung: `ready` gehört dem Spielstart). In `shared/data/skills.js` stehen nur unterstützende Skills.
- **Nahkampf-Fertigkeiten** (Krieger, Faustkämpfer, Kampfpriester; `client/render/moves.js`, `client/render/meleefx.js`, `MELEE_SOUNDS` in `client/audio.js`): jede Fertigkeit hat eine EIGENE Bewegung, eigene Effekte und einen eigenen Klang. **Nie wieder denselben Schlag, Einschlagstern oder Klang für mehrere Fertigkeiten** (ausdrücklicher Wunsch). Jeder Weg hat ein Element: Himmelsfaust Feuer/Riesenfäuste, Beben Fels, Sturm Wind/Blitz/Doppelgänger (Cyan), Wächter blaue Schilde, Henker Blutrot/Dunkelheit, Klingentanz goldener Wirbelwind, Kampfpriester Licht. `at` (ms) in `shared/data/paths.js` ist der Trefferzeitpunkt für Server, Bewegung, Effekt und Klang zugleich; wer ihn ändert, passt die Zeiten in `MELEE_SOUNDS` an. `moves.js` beschreibt Bewegungen als Haltungen (Hüfte, Drehung, Ziele für Hände und Füße, Klingenrichtung) und backt sie zu Clips. Bausteine in `meleefx.js`: `trail` (Spur der echten Klinge/Faust), `spirit` (Doppelgänger, auch als Riese), `fistShot`, `slabs`, `shieldWall`, `tornado`, `cut`, `giantWeapon`, `lift` (Ziel fliegt hoch, Bosse kaum). Kräftige Farben deckend zeichnen (`ring`, `rune`, `burst` dort), denn leuchtendes Rot wird auf Gras gelb.
- **Schadenszahlen**: schnelle Treffer auf dasselbe Ziel laufen in einer Zahl zusammen, Nebenziele (`sd`) klein, Wuchttreffer (`b`) riesig.
- **Ausrüstungs-Effekte und Talente** (`shared/data/effects.js`): Effekte auf Ausrüstung (Lebensraub, Krit-Explosion, Tempo-Rausch, Dornen, Manaraub, Henker, Kettenblitz), Talente ab Stufe 8/16/24 (Umlernen bei Elara), legendäre Unikate (`uniq`, Seltenheit 4) nur von seltenen Monstern, Champions und Bossen.
- **Beute:** Läden verkaufen nur Grundausrüstung bis Stufe 10. Normale Monster haben zusätzlich zu ihren festen Tabellen 2,5 % Chance auf gemeinsame Ausrüstung. Bei 60 % der allgemeinen Ausrüstungsfunde wird eine der anwesenden, EP-berechtigten Klassen gleichgewichtet gewählt. Die übrigen 40 % sind offen. Keine Sets oder Unikate in dieser Auswahl. Persönliche Truhen haben 40 % Chance auf Klassenausrüstung, getrennt von den Setwürfen. Details in `server/loot.js`.
- **Abwechslung:** Champions (5 % der Oberwelt-Monster, `CHAMPS`), seltene Monster je Zone (`rare`), Invasionen alle 10–18 Minuten (`invasionTick`), Sprung- und Fernangriffe.
- **Erfolge und Titel** (`shared/data/achievements.js`), Sammlungsfenster (Taste O). Dev: `/champ [typ]`, `/invasion`.
- **Aufträge** (`shared/data/npcs.js`): Typen kill, bring, gather (Sammelstellen in der Welt), explore, deliver. Jeder NPC kann Auftraggeber sein (`giver`), Ketten über `after`.

- **Bosse mit Auftritt:** `server/arena.js` schickt `{t:'boss', ev:'intro'|'again'|'mini'|'phase'|'end'}` und `{t:'room', k:'dornen'|'flut'|'frost'|'nacht'|null}`. Während der Kamerafahrt (`INTRO_MS`) ist der Boss über `mob.cineUntil` eingefroren und unverwundbar. Die Raumgefahr der zweiten Phase rechnet `shared/arena.js` für Server und Client gemeinsam, damit Bild und Schaden übereinstimmen. Client: `client/cinema.js` (Kamera, Namenskarte, Zeitlupe) und `client/render/arena.js` (Raumeffekte). Test: `/boss` springt zum Endboss, `/boss 2` startet Phase 2, `/boss 0` besiegt ihn.
- **Musik:** Noten in `tools/musik/lieder.py`, gerendert nach `assets/musik/*.mp3`, Schleifenlängen in `client/musik.js` (wird erzeugt). `client/music.js` spielt und überblendet, `client/audio.js` wählt das Stück (Gebiet, Nacht, Boss). MP3s müssen mit Range-Anfragen ausgeliefert werden, sonst bleibt Safari stumm.
- **Icons:** Keine Emojis in der Oberfläche. `client/ui/glyphs.js` ersetzt sie in jedem HTML-Text (`emo`) durch gezeichnete SVGs. Ein neues Emoji braucht dort einen Eintrag in `E` und eine Zeichnung in `G`.

## Aufbau
| Ordner | Inhalt |
|---|---|
| `shared/` | Daten (`data/items, mobs, skills, classes, npcs`), Formeln, Kartengenerator (`maps.js`), Wegfindung. Wird von Server **und** Client geladen. |
| `server/core.js` | Spielkern ohne Node-Abhängigkeit: Login, Nachrichten, Spielschleife. Bekommt ein `store`-Objekt. |
| `server/index.js`, `server/store.js` | Nur Node: HTTP, WebSocket, Spielstände als JSON in `data/` (nicht im Repo). |
| `server/*.js` (Rest) | Spiellogik: `instance` (Karten und Dungeon-Instanzen), `combat`, `boss`, `handlers` (alle Client-Nachrichten und Chatbefehle), `party`, `inventory`, `entities`, `account` (Charakterdaten). |
| `client/local.js` | Einzelspieler: startet `server/core.js` im Browser und speichert in `localStorage`; Spielstand-Export/-Import. |
| `client/net.js` | WebSocket oder lokaler Modus. Lokal wird gespielt auf `*.github.io`, bei `?lokal` oder wenn kein Server antwortet. |
| `client/game.js` | Spielzustand, Eingabe, Kamera, Nachrichten. |
| `client/render/` | `scene` (Three.js), `world` (Terrain, Wasser, Gras, Dungeons), `props` (Low-Poly-Deko), `avatar` (3D-Spielerfigur aus `assets/models/spieler/basis.glb`: Toon-Look, Umrisse, Frisuren und Platzhalter-Rüstungen aus Grundformen), `chibi`/`sprites` (prozedurale 2D-Figuren, Rückfall wenn das Modell nicht lädt), `entity`, `fx`, `icons`. |
| `client/ui/hud.js` | Komplette Oberfläche: Fenster, Hotbar, Minimap, Dialoge. |

**Regeln, die du nicht brechen darfst:**
- Server-Module außer `index.js` und `store.js` dürfen **nichts aus `node:` importieren und kein `process` benutzen**. Sie laufen auch im Browser.
- Importe im Client sind **relativ** (`../shared/...`, `../../shared/...`), weil Pages unter `/wolkenhain/` liegt. Keine absoluten Pfade wie `/shared/`.
- Three.js (r187) liegt **im Repo** unter `vendor/three/` (`three.module.js`, `three.core.js`) und `vendor/three-addons/`. Es kommt über die Importmap in `client/index.html`. Ein neues Addon aus `node_modules/three/examples/jsm/` muss nach `vendor/three-addons/` kopiert und committet werden, sonst fehlt es auf Pages. Es gibt bewusst keinen GitHub-Actions-Workflow, weil dem Login das `workflow`-Recht fehlt.

## Testen (vor jedem Commit)
```bash
npm install
node --check server/*.js shared/*.js client/*.js     # Syntax
DEV=1 PORT=8091 node server/index.js &               # Testserver mit Dev-Befehlen
node tools/bot-test.mjs 8091                         # 2 Bots: Login, Gruppe, Dungeon, Boss, Beute (endet mit "Alle Tests bestanden.")
node tools/sky-test.mjs                              # Aufwinde, Reittiere, Absturz, Wal, Fallen, Patrouillen
node tools/weg-test.mjs [dungeon …]                  # ohne Server: die vier Dungeon-Spielweisen
node tools/start-test.mjs [klasse …]                 # ohne Server: Prolog „Die Sturmnacht“ mit allen Klassen, Abbruch, Überspringen
node tools/quest-test.mjs                            # alle Aufträge inklusive Windhafen und Rückweg
for t in town gear outfit login settings target; do node tools/$t-test.mjs 8091 || exit 1; done
node tools/boss-sim.mjs [dungeon …]                  # ohne Server: alle Endbosse im Zeitraffer, Phasen, Tore, Truhe
node tools/loot-test.mjs                             # Klassenverteilung, Gruppenbeute und Dungeontruhen
node tools/xp-test.mjs                               # Levelkurve, alte Spielstände und EP-Verteilung in Gruppen
node tools/world-test.mjs                            # ohne Server: Tag/Nacht, Nachtwesen, Begleiter und Einsammel-Filter
```
- Screenshots: `npx playwright install chromium` einmalig, dann `node tools/shot.mjs 8091 <ordner> [name] [befehle...]`. Mit `Q='client/?lokal&dev'` davor wird der Einzelspieler-Modus geprüft. Befehle: `wait:ms`, `shot:name`, `key:K`, `hold:K/ms`, `click:x,y`, `js:ausdruck` oder ein Chatbefehl wie `/level 15`.
- SwiftShader (headless) läuft mit 10–20 FPS. Das ist normal.
- Den Testserver danach wieder beenden.

- `node tools/build-test.mjs [klasse]`: alle Wege und Entscheidungen, gespielt mit `tools/rotation.mjs` (drückt wie ein geübter Spieler); zeigt Schaden einzeln/Gruppe, `-v` mit Anteilen je Fertigkeit.
- `node tools/build-shots.mjs 8091 <ordner> 88,220 feuer.1.0`: Bilder aller fünf Fertigkeiten je Weg im Spiel (die Stelle muss begehbar sein).
- `node tools/move-shots.mjs 8091 <ordner> [fx] henker4 sturm1 …`: Filmstreifen einer Nahkampf-Bewegung, mit `fx` samt Effekten (Seite `client/_moves.html`, angehaltene Uhr). `WAFFE=<id>` wählt eine andere Waffe.

## Dev-Befehle
`/prolog 5` startet das Einstiegsabenteuer ab Schritt n (0–8). `?stadt` in der Adresse schickt neue Figuren direkt in die Stadt.
`/pfad feuer 1 0` setzt Klasse, Weg und beide Entscheidungen, `/puppen 5` stellt Übungsziele auf.
Aktiv mit `npm run dev` oder im Browser mit `?dev` in der Adresse (z. B. `…/wolkenhain/client/?dev`):
`/level N` · `/xp N` · `/gold N` · `/item id [anzahl] [seltenheit]` · `/heal` · `/dungeon wurzelhoehle|gruft|korallentempel|frostzitadelle` · `/tp x z` · `/toeten`

## Offene Punkte
- Dungeons skalieren nach Gruppengröße beim Betreten (`DUNGEON_SCALE` in `server/entities.js`). Balance-Test allein: `node tools/solo-test.mjs <port> <stufe> [dungeon]`.
