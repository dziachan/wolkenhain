# Schritte

Die Datei `schritte.wav` basiert auf [Impact Sounds 1.0 von Kenney](https://kenney.nl/assets/impact-sounds), freigegeben unter [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Verwendet wurden die Aufnahmen der Reihen `footstep_carpet`, `footstep_concrete`, `footstep_grass` und `footstep_snow`. Sie wurden gefiltert, gekürzt, gemischt und an den Rändern weich ein- und ausgeblendet.

Die Mono-WAV enthält bei 24 kHz und 16 Bit je vier Varianten für Stein, Erde, Gras, Laub, Kies und Moor in dieser Reihenfolge. Jede Variante belegt einschließlich der Pause 140 ms. Die Abspielpositionen in `client/audio.js` beziehen sich auf Sekunden, damit sie auch nach der Umwandlung in die Abtastrate des Browsers stimmen.
