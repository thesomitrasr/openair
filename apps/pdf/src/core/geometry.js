// Items are kept in "page as you see it" points: x to the right, y down, from the top left corner,
// with cx,cy the middle of the item, w,h its own size and angle clockwise in degrees.

/** Matrix from "as you see it" (y up) to the PDF's own space. box = {x,y,width,height}, r = 0|90|180|270 */
export function displayMatrix({ x, y, width: W, height: H }, r) {
  if (r === 90) return [0, 1, -1, 0, x + W, y];
  if (r === 180) return [-1, 0, 0, -1, x + W, y + H];
  if (r === 270) return [0, -1, 1, 0, x, y + H];
  return [1, 0, 0, 1, x, y];
}
export const displaySize = (box, r) => (r % 180 ? { w: box.height, h: box.width } : { w: box.width, h: box.height });

/** Matrix that puts an item's own box (0..w, 0..h, y up) on a page of height pageH. */
export function itemMatrix(it, pageH) {
  const a = (-(it.angle || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), mx = it.cx, my = pageH - it.cy;
  return [c, s, -s, c, mx - (c * it.w) / 2 + (s * it.h) / 2, my - (s * it.w) / 2 - (c * it.h) / 2].map((n) => +n.toFixed(5));
}

/** The page turned a quarter clockwise: move what is on it. (w,h) is the page before the turn. */
export const turnItem = (it, h) => ({ ...it, cx: h - it.cy, cy: it.cx, angle: ((it.angle || 0) + 90) % 360 });

/** A smooth line through points, as segments for both the screen and the PDF. */
export function smooth(p) {
  if (p.length < 3) return p.length < 2 ? [['M', p[0][0], p[0][1]], ['L', p[0][0] + 0.01, p[0][1]]] : [['M', ...p[0]], ['L', ...p[1]]];
  const out = [['M', ...p[0]]];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    out.push(['C', b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]]);
  }
  return out;
}
export const MARKS = { // unit square, y down
  tick: [[[0.12, 0.55], [0.4, 0.84], [0.9, 0.16]]],
  cross: [[[0.16, 0.16], [0.84, 0.84]], [[0.84, 0.16], [0.16, 0.84]]],
};
export const LINE = 1.25, BASE = 0.97; // line height and baseline, in font sizes
