# RC RUSH 🏎️ (v2)

3D-RC-Car-Rennspiel im Browser: 8 Strecken × 2 Richtungen, echte Sprünge, Banden, Steilkurven, Boost-Pads,
Medaillen, Ghost-Bestzeiten und 2-Spieler-Splitscreen. Reines HTML/JS mit Three.js, ohne Build-Tools.

## Steuerung

| Aktion | Spieler 1 | Spieler 2 |
|---|---|---|
| Gas / Bremse / Rückwärts | W / S | ↑ / ↓ |
| Lenken | A / D | ← / → |
| Springen | Leertaste | Enter |
| Zurück auf die Strecke | R | Shift rechts |
| Kamera (Verfolger / Weit / Stoßstange) | C | Strg rechts |

`Esc` = Pause, `M` = Ton an/aus.

**Tricks:** Bremsen und gleichzeitig lenken = Drift. Wer gerade landet, bekommt einen Speed-Bonus. Springen auf der Rampe = extra hoch.

## Strecken

| Strecke | Stufe | Besonderheit |
|---|---|---|
| Gartenparty | Leicht | Einsteiger-Kurs, Kicker, Boost |
| Canyon Rush | Mittel | Höhenmeter, 2 große Sprünge |
| Neon City | Mittel | Nacht, enge Ecken |
| Stunt-Park | Mittel | **Banden**, 4 Kicker, 4 Sprunghügel, Boosts |
| Schneepass | Schwer | Wenig Grip, Drift |
| Herbstwald | Schwer | Serpentinen, kein Meter geradeaus |
| Kinderzimmer | Schwer | **Banden**, orange Spielzeugbahn auf Bücherstapeln, Steilkurven |
| Rooftop Run | Extrem | **Banden**, 16–38 m über der Stadt, steile Rampen, Steilkurven |

Jede Strecke gibt es auch **rückwärts**, mit eigener Bestenliste und eigenem Ghost.

**Aus der Map fallen:** Auf Strecken mit Banden ist die Bande physikalisch unendlich hoch. Man kommt also auch per Sprung nicht hinaus.
Auf offenen Strecken setzt das Spiel das Auto automatisch zurück, wenn es zu weit von der Strecke weg ist. Außerdem begrenzt ein äußerer Zaun die Map.

## Medaillen

Pro Strecke und Richtung gibt es 💎 Autor, 🥇 Gold, 🥈 Silber und 🥉 Bronze.
Die Gold-Zeit ist die Bestzeit eines Test-Bots (`js/medals.js`). Autor liegt 5 % darunter, Silber 12 % und Bronze 30 % darüber.

## Auf GitHub Pages veröffentlichen (nur Browser)

1. Öffne dein bestehendes Repo (oder lege über **New repository** ein neues an, auf **Public**).
2. Wähle **Add file → Upload files** und ziehe die **Inhalte** des entpackten Ordners hinein: `index.html`, `README.md`, `css`, `js` und `lib`.
   Gleichnamige Dateien werden dabei überschrieben. ⚠️ `index.html` muss im Repo **ganz oben** liegen.
3. Klicke auf **Commit changes**. Falls noch nicht geschehen: **Settings → Pages → Branch `main` / `(root)`**.
4. Nach 1–2 Minuten ist das Spiel live. Falls die alte Version noch erscheint, mit `Strg+F5` neu laden.

## Three.js offline / bei blockiertem CDN

Das Spiel lädt Three.js zuerst aus `lib/three.min.js` und danach von jsDelivr bzw. unpkg.
Ist das CDN blockiert, lade `https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js` herunter und lege die Datei als `lib/three.min.js` ab.

## Eigene Strecke bauen

Die Strecken stehen in `js/tracks.js` unter `RC.TRACK_DEFS`. Punkte werden als `[x, z, höhe]` angegeben. Zusätzlich gibt es `ramps`, `humps`, `boosts`,
`walls: true` (Banden), `deck: true` (Bahn auf Stützen) und `bank` (Steilkurven). Wichtig: Teile der Strecke müssen mindestens etwa 25 m Abstand zueinander haben.
