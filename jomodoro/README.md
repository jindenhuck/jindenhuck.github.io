# jomodoro

Ein einfacher Pomodoro-Timer mit React: 25 Minuten Fokus, 5 Minuten Pause, nach 4 Runden 15 Minuten lange Pause.

## Entwickeln

```bash
npm install
npm start        # Entwicklungsserver auf http://localhost:3000
npm test         # Tests
```

Die Zeiten lassen sich oben in `src/App.js` (`MODES`, `ROUNDS_UNTIL_LONG_BREAK`) ändern.

## Veröffentlichen

GitHub Pages liefert diesen Ordner direkt aus. Deshalb muss die gebaute App hier im Ordner liegen:

```bash
npm run publish  # baut die App und kopiert sie aus build/ hierher (index.html, static/, ...)
```

Danach die geänderten Dateien committen und pushen. Die App ist dann unter
https://jindenhuck.github.io/jomodoro/ erreichbar.
