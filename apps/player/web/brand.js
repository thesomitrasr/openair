// The one place for the app's name. A rename is this file, then "node build.mjs".
(function (g) {
  g.BRAND = { family: 'TheOpenAir', app: 'Player', name: 'TheOpenAir Player', by: 'by Timidlly', slug: 'player', version: '0.1.0', id: 'com.timidlly.openair.player' };
  if (typeof module !== 'undefined') module.exports = g.BRAND;
})(typeof window !== 'undefined' ? window : globalThis);
