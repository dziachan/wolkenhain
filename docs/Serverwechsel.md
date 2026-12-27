# Wolkenhain sicher betreiben und umziehen

Der aktive Server schreibt in genau **eine** Welt. Nur eine laufende Spielinstanz darf sie verändern. Der aktuelle Railway-Pfad bleibt automatisch erhalten. Auf dem nächsten Hoster bestimmt `WORLD_DIR` das Weltverzeichnis. Eine ausdrücklich konfigurierte Welt ohne Unterordner `accounts` startet nur mit `WH_NEW_WORLD=1`. Diese Option beim Umzug ausgeschaltet lassen.

## Was bereits funktioniert

- Passwort ändern in der Online-Charakterauswahl. Das aktuelle Passwort ist erforderlich. Ältere Auswahlfenster und Wechseltickets verlieren ihre Gültigkeit. Ein Zurücksetzen ohne Kenntnis des Passworts ist nicht vorgesehen.
- **N** öffnet die Freundesliste. Namen eintragen und **Blockieren** oder **Melden** wählen. Rechtsklick auf Spieler und die Chatbefehle `/block Name`, `/freigeben Name` und `/melden Name Grund` funktionieren ebenfalls. Eine Blockierung betrifft alle Figuren beider Konten. Bereits bestehende Gruppen werden nicht aufgelöst.
- Meldungen landen ausschließlich auf dem Spielserver in `meldungen/JJJJ-MM.jsonl` unterhalb der Welt. Nur die Administration erhält Dateizugriff. Namen und Freitext vertraulich behandeln. Meldungen regelmäßig prüfen und die Dateien nach Ablauf der Aufbewahrungsfrist entfernen. Es werden keine vollständigen Chats mitgeschrieben. Meldungen lösen keine automatischen Strafen aus.
- Die Produktionsumgebung deaktiviert Testrechte. Häufige große Positionskorrekturen werden protokolliert. Das kann auch an Verbindungsproblemen liegen. Änderungen am Handelsangebot erfordern eine neue Bestätigung beider Seiten.
- Bei Railway muss ein dauerhaftes Volume vorhanden sein. Fehlt es, bleiben Logins gesperrt. `/health` muss **ok** zurückgeben. Im Header `X-Besucher` sollte ein Kürzel statt „unbekannt“ stehen. Die Kontrolle ersetzt keinen tatsächlichen Wiederherstellungstest.

## Sicherungen

Die sieben täglichen Kopien unter `sicherung` schützen vor beschädigten Spielständen. Der Verlust des ganzen Volumes würde auch diese Kopien treffen. Einen zweiten, unabhängigen Speicher und einen separat verwahrten Schlüssel einrichten. Für ein vollständiges Archiv ist Node.js ab 22 vorgesehen.

Einmal auf einer vertrauenswürdigen Maschine im Projektordner einen Schlüssel erstellen. Der Beispielpfad liegt außerhalb des Projekts.

```bash
umask 077
npm run world -- key "$HOME/wolkenhain.whkey"
export WH_KEY_FILE="$HOME/wolkenhain.whkey"
```

Den Schlüssel in einem Passwortmanager sichern. Ihn weder in Git noch zusammen mit der Sicherung veröffentlichen. Ohne ihn sind die verschlüsselten Archive nicht wiederherstellbar. Als Alternative zu `WH_KEY_FILE` kann der Dateiinhalt als geheime Variable `WH_BACKUP_KEY` hinterlegt werden. Eine Schlüsseldatei hat Vorrang.

Für die automatische Zusatzsicherung im **Spielserverprozess** den Schlüssel und `WH_BACKUP_DIR` setzen. Das Ziel muss ein vorhandener, beschreibbarer absoluter Pfad auf unabhängigem Speicher mit Hardlink-Unterstützung sein. Ein lokaler Ordner auf demselben Volume reicht für eine externe Kopie nicht. Der Server prüft beim Start und stündlich, ob das Archiv für den UTC-Tag fehlt. Die erste erfolgreiche Kopie mit mindestens einem Konto wird nach der Verschlüsselung nochmals gelesen und geprüft. Fehler erscheinen im Serverlog. Speicherplatz und Aufbewahrung am Ziel separat regeln. Ohne dieses Ziel werden nur die lokalen Tageskopien erzeugt.

## Geplanter Umzug

1. **Vorbereiten.** Dieselbe Spielversion auf beiden Rechnern verwenden. Wartung ankündigen. Auf Railway `WH_MAINTENANCE=1` setzen und das geordnete Ende des bisherigen Prozesses abwarten. Der bisherige Server speichert beim Beenden, die Wartungsinstanz nimmt keine Spielverbindungen an. Bei eigenem Hosting alternativ den Prozess geordnet stoppen. In der alten Serverkonsole die gleichen Pfadvariablen wie beim Spiel verwenden.
2. **Exportieren.** Mit dem separat bereitgestellten Schlüssel arbeiten. Das folgende Beispiel nutzt auf Railway den gemounteten Speicher für die vorübergehende Übergabedatei. Für jeden weiteren Export einen neuen Dateinamen wählen.

```bash
export ARCHIV="${RAILWAY_VOLUME_MOUNT_PATH:?Volume fehlt}/umzug.whb"
npm run world -- export "$ARCHIV"
npm run world -- verify "$ARCHIV"
```

3. **Übertragen.** Die Datei über einen privaten, authentifizierten Kanal übertragen. Den Schlüssel getrennt bereitstellen. Auf dem neuen Rechner im Projektverzeichnis ausführen. Das übergeordnete Verzeichnis muss beschreibbar sein. Das Ziel darf noch nicht existieren.

```bash
export WH_KEY_FILE="$HOME/wolkenhain.whkey"
export WH_WORLD="$HOME/wolkenhain-welt"
npm run world -- verify "$HOME/umzug.whb"
npm run world -- import "$HOME/umzug.whb" "$WH_WORLD"
```

4. **Prüfen.** Konten-, Charakter- und Ranglistenzahlen mit dem Export vergleichen. Die Welt enthält alle gespeicherten Kontodaten einschließlich Passwortprüfwerten, Nebenfiguren, Inventaren, Gold, Quests, Kostümen, Blocklisten und reservierten Namen. Laufende Kämpfe, nicht zugestellte Nachrichten im Arbeitsspeicher, Browser-Einzelspielerstände, alte Tageskopien und das private Meldungsarchiv sind separat. Das Format unterstützt bis zu 256 MiB unkomprimierte Daten und lädt die Welt in den Arbeitsspeicher. Vor einem größeren Umzug den Speicherbedarf einplanen.
5. **Starten.** Für einen privaten Test auf dem neuen Rechner ohne Railway-Variablen genügt der folgende Befehl. Nach dem Test mit Strg+C beenden.

```bash
WORLD_DIR="$WH_WORLD" BIND_HOST=127.0.0.1 NODE_ENV=production npm start
```

6. **Mit eigener Domain veröffentlichen.** DNS auf den neuen VPS richten. Docker mit Compose und die Ports 80 und 443 bereitstellen. Die mitgelieferte Konfiguration setzt Caddy vor den WebSocket-Server und fordert automatisch ein TLS-Zertifikat an. Der Spielport bleibt intern. Als Eigentümer des importierten Verzeichnisses ohne Root-Rechte ausführen.

```bash
export WH_UID="$(id -u)" WH_GID="$(id -g)"
export WH_DOMAIN=spiel.example.org
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

Die Beispieldomain durch die eigene Domain ersetzen. Die vier Compose-Variablen für spätere Neustarts geschützt aufbewahren. Bei einer eigenen Proxy-Konfiguration `TRUST_PROXY=1` nur aktivieren, wenn ausschließlich der Proxy an den Spielport kommt und `X-Real-IP` selbst setzt. Für automatische externe Sicherungen auf dem VPS den separaten Speicher und die Schlüsseldatei zusätzlich in den Container einbinden und die Pfade als Umgebungsvariablen setzen.

7. **Freigeben.** Anmeldung, Speichern, Wiederanmeldung und Rangliste mit einem eigenen Testkonto prüfen. Erst dann den neuen Link teilen und den Online-Verweis der GitHub-Pages-Version in `client/net.js` ändern. Das Spiel nutzt für Mehrspieler immer die Domain, über die es aufgerufen wird. Die alte Welt gesperrt aufbewahren.

**Rückweg.** Vor der Freigabe den neuen Server stoppen und die bisherige Instanz aus der Wartung holen. Nach neuen Spielfortschritten zuerst die neue Welt geordnet exportieren und zurück übertragen. Ein einfaches Umschalten auf die alte Kopie würde die neuen Fortschritte verlieren.

## Regelmäßige Prüfung

```bash
node tools/world-test-transfer.mjs
node tools/player-safety-test.mjs
node tools/login-test.mjs
```

Diese Tests verwenden eigene Testdaten. Zusätzlich regelmäßig eine echte Sicherung in ein neues, isoliertes Verzeichnis zurückspielen. Zugriff auf Hosting und GitHub mit Zwei-Faktor-Anmeldung schützen. Kostenwarnungen und Schutz gegen große Traffic-Spitzen beim Hoster konfigurieren.
