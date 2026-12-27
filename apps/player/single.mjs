// node single.mjs <out.html>  ->  the whole player in one page.
import fs from 'node:fs'; const d = 'dist/', r = f => fs.readFileSync(d + f, 'utf8'), b = (f, t) => `data:${t};base64,` + fs.readFileSync(d + f).toString('base64');
const js = s => s.replace(/<\/script/gi, '<\\/script');
let h = r('index.html');
const about = 'A video and music player for files on your own device. Open a file and it plays, with subtitles, speed, volume above 100 percent, repeat of a part, picture settings and a sleep timer. Works with taps and slides on a phone and with the usual keys on a computer.';
h = h.replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, '').replace('</title>', `</title>\n<meta name="claude:search" content="${about}">`)
  .replace('<link rel="stylesheet" href="openair.css">', () => '<style>' + r('openair.css').replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(${b(f, 'font/woff2')})`) + '</style>').replace('<link rel="stylesheet" href="player.css">', () => '<style>' + r('player.css') + '</style>')
  .replaceAll('src="icon.svg"', () => `src="${b('icon-192.png', 'image/png')}"`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => '<script>' + js(r(f)) + '</script>');
h = h.replace("fetch('licenses.txt')", () => 'Promise.resolve(new Response(' + JSON.stringify(r('licenses.txt')) + '))').replace("artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }]", 'artwork: []');
fs.writeFileSync(process.argv[2], h); console.log(process.argv[2], h.length);
