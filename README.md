# ☁ Wolkenhain Online

Ein kleines Browser-MMORPG im Chibi-Anime-Stil (inspiriert von NosTale und Ragnarok Online).
Alle starten als **Vagabund**, leveln durch Monsterjagd und wählen ab **Stufe 15** zwischen
Krieger, Faustkämpfer, Magier, Waldläufer und Priester. Der Kern sind die **Gruppen-Dungeons** mit Endbossen.

## Spielen

**Direkt im Browser:** https://dziachan.github.io/wolkenhain/ (Einzelspieler, Spielstand im Browser, mit `?dev` hinten an der Adresse sind die Dev-Befehle aktiv). Jeder Push auf `main` aktualisiert die Seite nach etwa 1–2 Minuten.

## Eigener Server (Mehrspieler)

[Spielerschutz, Sicherungen und Serverwechsel](docs/Serverwechsel.md)

```bash
npm install
npm start          # normaler Server
npm run dev        # mit Dev-Befehlen (/level, /item, /dungeon …)
```

Dann im Browser `http://localhost:8080` öffnen. Freunde im selben WLAN nutzen die
Netzwerk-Adresse, die der Server beim Start anzeigt (z. B. `http://192.168.x.x:8080`).
Ein freier Name wird erst beim Klick auf „Abenteuer beginnen!“ mit dem gewählten Passwort gespeichert (online mindestens 8 Zeichen).

Port ändern: `PORT=9000 npm start`

## Steuerung

| Taste | Aktion |
|---|---|
| Linksklick | laufen, angreifen, NPC ansprechen, Beute aufheben |
| WASD | laufen |
| Mausrad, +/− | Zoom |
| 1–0 | Hotbar |
| Tab / F | nächstes Ziel / Ziel angreifen |
| Leertaste | Beute aufheben |
| X | hinsetzen (schnellere Erholung) |
| I C K L P H | Inventar, Charakter, Fertigkeiten, Aufträge, Gruppe, Hilfe |
| F10 | Einstellungen für Ton und Grafik öffnen oder schließen (Zahnrad an der Minikarte) |
| M | Große Karte: du, deine Gruppe, Aufträge, Dungeons |
| U | Musik und Umgebungsgeräusche ein- oder ausschalten |
| Enter | Chat (`/g` Gruppe, `/r` Welt, `/w Name` flüstern, `/einladen Name`) |

## Inhalte

- **76 Aufträge** bis Stufe 30, angeboten wird nur, was zur eigenen Stufe passt. Ein gelbes **!** markiert neue Aufträge, ein grünes **?** die Abgabe.
  Mit **L** das Auftragsbuch öffnen und einen aktiven Auftrag markieren. Nur angenommene Aufträge haben eine Route.
  **Wegpfeile** unter der Minikarte oder in **F10** blendet die Pfeile und die Kartenroute ein und aus.
  Der Browser merkt sich die Auswahl. Ein Klick auf das Ziel startet den Lauf, WASD unterbricht ihn.
- Jede Waffe ist für eine Klasse bestimmt. Im Inventar zeigt **✓** tragbare Ausrüstung, **↑** eine fehlende Stufe und **×** eine andere Klasse.
- **Oberwelt** „Wolkenhain-Tal“: Stadt, Sonnenwiesen (1–5), Perlenküste (2–14), Goldhain und Flüsterwald (5–10), Kieselhügel (10–15), Nebelmoor (15–24), Frostgipfel (19–24)
- **Dungeons** (eigene Instanz pro Gruppe):
  - Wurzelhöhle (ab Stufe 8, empfohlen 10–14), Endboss: Pilzkönig Morchel
  - Gruft von Nachtfels (ab Stufe 17, empfohlen 18–24), Endboss: Knochenkönig Varkh
- Jeder Endboss hat zwei eigene Mechaniken, nie beide gleichzeitig. Rote Bodenmarkierungen heißen: raus da! In der Gruppe braucht es einen Tank
- Ab Stufe 30 gibt es jeden Dungeon in einer schweren Version mit dem Ur-Set
- **Elite-Gegner** (Totenkopf auf der Karte) tragen die beste Waffe je Klasse. Wo es ein Teil gibt, steht als „Fundort“ dabei
- Schatztruhe nach dem Endboss mit persönlicher Beute
- Ausrüstung ist am Charakter sichtbar, Seltenheiten: Gewöhnlich, Magisch, Selten, Episch

## Dev-Befehle (`npm run dev`)

`/level N` · `/xp N` · `/gold N` · `/item id [anzahl] [seltenheit]` · `/heal` · `/dungeon wurzelhoehle|gruft` · `/tp x z` · `/toeten` (aktuelles Ziel)

## Technik

- Server: Node.js + `ws`, autoritativ (20 Ticks/s), Spielstände in `data/accounts/` (nicht im Repo)
- Client: Three.js; Figuren, Monster und Symbole werden prozedural auf Canvas gezeichnet
- `shared/` enthält Daten und Kartengenerator für Server und Client
- Tests: `node tools/bot-test.mjs <port>` (zwei Bots spielen bis zum Endboss), `node tools/shot.mjs <port> <ordner>` (Screenshots)
