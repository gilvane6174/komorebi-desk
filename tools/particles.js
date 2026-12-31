// 細かい光の粒を集めて絵を描く（tools/icons.py がブラウザの中で使う。配布するHTMLには入らない）
// layers：{ d: 線の形, c: 粒の色[], w: 線の太さ, fill: 中も粒で満たす, n: 粒の量 }／ box：[絵の左, 上, 一辺の長さ]
window.particles = function (cv, box, layers, opt) {
  opt = opt || {};
  const S = cv.width, k = S / box[2], g = cv.getContext('2d'), NS = 'http://www.w3.org/2000/svg';
  let seed = opt.seed || 90210; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = () => (r() + r() + r() + r() - 2) * .87;
  const svg = document.body.appendChild(document.createElementNS(NS, 'svg')), X = x => (x - box[0]) * k, Y = y => (y - box[1]) * k, u = S / 1024;
  const dot = (x, y, s, c, a) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, s * u, 0, 6.2832); g.fill(); };
  const pick = a => a[Math.floor(r() * a.length)];
  for (const L of layers) {
    // 下地：にじむ光と細い芯。小さく表示しても形が分かるようにする
    const p = new Path2D(L.d); g.save(); g.setTransform(k, 0, 0, k, -box[0] * k, -box[1] * k); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = L.c[0];
    g.globalAlpha = .17; g.filter = 'blur(' + 17 * u + 'px)'; g.lineWidth = L.w * 1.5; g.stroke(p); g.filter = 'blur(' + 2.2 * u + 'px)'; g.globalAlpha = L.core || .4; g.lineWidth = L.w * .6; g.stroke(p); g.restore();
    g.globalCompositeOperation = 'lighter';
    for (const part of L.d.split(/(?=M)/)) {
      const el = document.createElementNS(NS, 'path'); el.setAttribute('d', part); svg.appendChild(el);
      const len = el.getTotalLength(), many = len * k / u * (L.n || 1) * 4.2;
      for (let i = 0; i < many; i++) {
        const q = el.getPointAtLength(r() * len), far = r() < .2, sp = L.w * k * (far ? 1.25 + r() * r() * 2.2 : .33), a = far ? .12 + r() * .45 : .3 + r() * .55;
        dot(X(q.x) + n() * sp, Y(q.y) + n() * sp, far ? .5 + Math.pow(r(), 3) * 1.5 : .55 + Math.pow(r(), 5) * 2.5, pick(L.c), a);
      }
      if (L.fill && /z\s*$/i.test(part)) {
        const b = el.getBBox(), m = b.width * b.height * k * k / (u * u) * .045;
        for (let i = 0; i < m; i++) { const pt = svg.createSVGPoint(); pt.x = b.x + r() * b.width; pt.y = b.y + r() * b.height; if (el.isPointInFill(pt)) dot(X(pt.x), Y(pt.y), .5 + Math.pow(r(), 4) * 1.6, pick(L.c), .14 + r() * .5); }
      }
    }
    g.globalCompositeOperation = 'source-over';
  }
  // まわりに漂う粒
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < (opt.dust || 0); i++) { const t = r() * 6.2832, d = (opt.near || .36) * S + Math.abs(n()) * S * .14; dot(S / 2 + Math.cos(t) * d, S * (opt.cy || .5) + Math.sin(t) * d, .45 + Math.pow(r(), 5) * 3, pick(opt.c), .1 + r() * .55); }
  // ところどころに強い光
  for (let i = 0; i < (opt.glint || 0); i++) { const L = layers[Math.floor(r() * layers.length)], el = document.createElementNS(NS, 'path'); el.setAttribute('d', L.d); svg.appendChild(el); const q = el.getPointAtLength(r() * el.getTotalLength()), x = X(q.x), y = Y(q.y), s = (5 + r() * 8) * u, f = g.createRadialGradient(x, y, 0, x, y, s); f.addColorStop(0, '#fffbe6'); f.addColorStop(.25, '#fff0c0aa'); f.addColorStop(1, '#fff0c000'); g.globalAlpha = .85; g.fillStyle = f; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
  svg.remove(); return true;
};
