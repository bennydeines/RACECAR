/* RC RUSH – Medaillen-Referenzzeiten (= Gold).
 * Automatisch erzeugt: Bestzeit eines Test-Bots je Strecke/Richtung (3 Runden, 120 Hz).
 * Autor = -5 %, Silber = +12 %, Bronze = +30 %.
 */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['medals'] = 3;
  RC.MEDALS = {
    'garten': 27.6,
    'garten@r': 27.9,
    'canyon': 33,
    'canyon@r': 33.3,
    'neon': 26.8,
    'neon@r': 26.8,
    'schnee': 44,
    'schnee@r': 43.6,
    'herbst': 42.5,
    'herbst@r': 43.5,
    'stunt': 31.4,
    'stunt@r': 31.3,
    'zimmer': 35.5,
    'zimmer@r': 35.3,
    'dach': 43.5,
    'dach@r': 43.1
  };
})(typeof window !== 'undefined' ? window : globalThis);
