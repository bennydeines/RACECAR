# RC RUSH 🏎️ (v4)

3D-RC-Car-Rennspiel im Browser mit 8 Strecken × 2 Richtungen, 3 Spielmodi, KI-Gegnern, Items, 4 Fahrzeugklassen, Ghost-Zeitfahren,
2-Spieler-Splitscreen und Gamepad-Unterstützung. Reines HTML/JS mit Three.js, ohne Build-Tools.

## Modi
| Modus | Was passiert |
|---|---|
| ⏱ Zeitfahren | Allein gegen die Uhr und den eigenen Ghost, mit Medaillen und Bestenliste |
| 🏁 Rennen | Gegen 0–7 KI-Gegner (Leicht / Mittel / Profi), ohne Items |
| 🎁 Item-Chaos | Item-Boxen wie bei Mario Kart: Turbo, Rakete, Ölfleck, E-Puls, Schild, Fake-Box |

Die Items sind an die Pick-ups aus Re-Volt angelehnt. Welches Item man bekommt, hängt von der Platzierung ab: Vorne gibt es eher Verteidigung, hinten eher Angriff und Turbo.
Alle Effekte sind kurz, und ein Schild blockt einen Treffer. Raketen kann man durch Springen ausweichen.

## Steuerung
| Aktion | P1 | P2 | Gamepad |
|---|---|---|---|
| Gas / Bremse | W / S | ↑ / ↓ | RT / LT |
| Lenken | A / D | ← / → | linker Stick |
| Springen | Leertaste | Enter | A |
| Item | E | Strg rechts oder - | B / X |
| Reset | R | Shift rechts | Back |
| Kamera | C | . | Y |

`Esc` = Pause, `M` = Ton, `F` = FPS-Anzeige.

**Fahrtechnik:**
- **Drift-Boost:** Bremsen und lenken, dann mit Gas weiterdriften. Bei blauen Funken gibt es einen kleinen Boost, bei orangen einen großen, sobald du loslässt.
- **Windschatten:** Dicht hinter einem Auto bist du etwa 5 % schneller.
- **Gerade landen:** Gibt einen Speed-Bonus.

## Fahrzeugklassen
Buggy (Allrounder) · Monster-Truck (springt hoch, egal auf welchem Untergrund) · Tourenwagen (schnell auf Asphalt) · Drifter (starker Drift-Boost).
Die Medaillenzeiten wurden mit dem Buggy ermittelt.

## Grafik
Im Menü stehen **Auto / Hoch / Mittel / Niedrig** zur Wahl. Auto startet auf Hoch und schaltet herunter, wenn die Bildrate dauerhaft unter 45 FPS fällt.

## Auf GitHub Pages aktualisieren (nur Browser)
1. Im Repo **Add file → Upload files** wählen.
2. Die **Inhalte** des entpackten Ordners hineinziehen: `index.html`, `README.md`, `css`, `js` und `lib`. Gleichnamige Dateien werden überschrieben.
3. **Commit changes** klicken, 1–2 Minuten warten und dann mit **Strg+F5** neu laden.
4. Liegt auf GitHub noch eine alte Datei, zeigt das Spiel beim Start an, welche es ist. Diese Datei dann einzeln im Ordner `js` hochladen.
   **Neu in v4 sind `js/ai.js` und `js/items.js`.**

Bestzeiten und Ghosts aus älteren Versionen bleiben erhalten.

## Three.js offline / bei blockiertem CDN
Lade `https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js` herunter und lege die Datei als `lib/three.min.js` ab.
