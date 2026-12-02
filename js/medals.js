/* RC RUSH – Medaillen-Referenzzeiten (= Gold), Bestzeit eines Test-Bots im Buggy (120 Hz).
 * Autor = -5 %, Silber = +12 %, Bronze = +30 %.
 */
(function (global) {
  'use strict';
  const RC = global.RC = global.RC || {};
  (RC.FILES = RC.FILES || {})['medals'] = 4;
  RC.MEDALS = {
    'garten': 27.6,
    'garten@r': 27.9,
    'canyon': 33,
    'canyon@r': 33.3,
    'neon': 26.8,
    'neon@r': 26.9,
    'stunt': 32,
    'stunt@r': 31,
    'schnee': 44,
    'schnee@r': 43.6,
    'herbst': 42.5,
    'herbst@r': 43.5,
    'zimmer': 35.5,
    'zimmer@r': 35.3,
    'dach': 43.5,
    'dach@r': 43
  };
})(typeof window !== 'undefined' ? window : globalThis);
