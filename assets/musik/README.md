# Musik

Alle Stücke sind für Wolkenhain komponiert: Noten und Begleitmuster stehen in `tools/musik/lieder.py`. Gerendert werden sie mit FluidSynth und dem Klangsatz **FluidR3 GM** von Frank Wen (MIT-Lizenz) und dann als MP3 gespeichert.

Neu rechnen: `apt install fluidsynth fluid-soundfont-gm ffmpeg`, danach `python3 tools/musik/lieder.py [name …]`. Das Skript schreibt auch die Schleifenlängen nach `client/musik.js`. Hinter dem Schleifenende folgen vier Sekunden Nachhall, in die der Spieler (`client/music.js`) die nächste Runde startet.
