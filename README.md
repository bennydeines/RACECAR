# RC RUSH 🏎️

3D RC-Car-Rennspiel im Browser: 4 Strecken, Sprünge, Drift-Physik, Ghost-Bestzeiten und 2-Spieler-Splitscreen.
Ohne Installation, ohne Build-Tools. Reines HTML/JS mit Three.js.

## Steuerung

| Aktion | Spieler 1 | Spieler 2 |
|---|---|---|
| Gas / Bremse / Rückwärts | W / S | ↑ / ↓ |
| Lenken | A / D | ← / → |
| Springen | Leertaste | Enter |
| Zurück auf die Strecke | R | Shift rechts (oder Backspace) |

`Esc`/`P` = Pause, `M` = Ton an/aus. **Tipp:** Bremsen und gleichzeitig lenken lässt das Heck kommen (Drift).

## Auf GitHub Pages veröffentlichen (nur Browser, keine Zusatz-App)

1. Auf github.com: **New repository**, z. B. `rc-rush`, auf **Public** stellen und anlegen.
2. Im leeren Repo auf **„uploading an existing file“** klicken.
3. Die **Inhalte** des entpackten Ordners hineinziehen: `index.html`, `README.md` sowie die Ordner `css`, `js` und `lib`.
   ⚠️ `index.html` muss im Repo **ganz oben** liegen, nicht in einem Unterordner wie `rcrush/index.html`.
   Edge und Chrome übernehmen die Ordner beim Hineinziehen.
4. **Commit changes** klicken.
5. **Settings → Pages → Branch: `main` / `(root)` → Save.**
6. Nach 1–2 Minuten ist das Spiel unter `https://<dein-name>.github.io/rc-rush/` erreichbar.

Lokal geht es auch: `index.html` doppelklicken. Dafür ist eine Internetverbindung nötig, weil Three.js geladen wird.

## Three.js offline / bei blockiertem CDN

Das Spiel lädt Three.js zuerst aus `lib/three.min.js` und danach von jsDelivr bzw. unpkg.
Blockiert ein Firmennetz das CDN, lade die Datei
`https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js` herunter und lege sie als `lib/three.min.js` ab.

## Bestzeiten & Ghost

* Jede gültige Runde landet in der Top-10-Liste der Strecke.
* Die schnellste Runde wird als **Ghost** gespeichert. Danach fährst du immer gegen deine Bestzeit, inklusive Live-Abstand (grün = schneller).
* Gespeichert wird im Browser (`localStorage`). Die Zeiten gelten also pro Gerät und pro Browser.
* Abkürzen zählt nicht: Die Strecke hat Sektoren, die alle durchfahren werden müssen.

## Dateien

```
index.html      Einstieg + Loader
css/style.css   Menü & HUD
js/tracks.js    Streckendaten, Spline, Höhenfeld
js/car.js       Fahrphysik (Grip, Drift, Sprung, Kollision)
js/race.js      Runden, Sektoren, Ghost, Bestenliste
js/world.js     3D-Welt je Thema (Garten, Wüste, Stadt, Schnee)
js/carmodel.js  RC-Buggy-Modell
js/effects.js   Staub, Rauch, Bremsspuren
js/game.js      Spielablauf, Kameras, Splitscreen, HUD, Minimap
js/ui.js        Menü, Pause, Ergebnis
js/input.js     Tastatur (2 Spieler)
js/audio.js     Synthetischer Sound (WebAudio)
```

Physik-Tuning steht in `js/car.js` unter `RC.CAR_PARAMS`, also Grip, Lenkung, Endgeschwindigkeit und Sprunghöhe.
