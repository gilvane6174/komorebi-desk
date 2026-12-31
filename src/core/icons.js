/*
 * こもれびデスク — 線画のアイコンと、光の粒で描く目印
 * ・24×24の線画。1本目が主の線（文字と同じ色）、2本目が差し色（--gold）
 * ・画像ファイルは使わず、画面の中でSVGを組み立てる（innerHTMLは使わない）
 * ・紹介サイト（tools/landing.cjs）からも同じ形を使う
 */
(function (root) {
  'use strict';
  var ICONS = {
    home: ['M4 11.6 12 5l8 6.6M6.2 10.2v9.3h11.6v-9.3', 'M12 18C10 16.6 10.1 14.1 12 12C13.9 14.1 14 16.6 12 18zM12 18L12 14.1'],
    desk: ['M3.5 14h17M5.6 14v5.5M18.4 14v5.5M7.6 14c1.3-1.5 3.1-1.5 4.4 0 1.3-1.5 3.1-1.5 4.4 0', 'M12 12C9.48 11.51 8.51 9.07 9.44 6.24C12.16 7.45 13.32 9.8 12 12zM12 12L10.33 8.26M12 12C11.39 10.02 12.77 8.39 15.14 7.98C15.31 10.38 14.07 12.11 12 12zM12 12L14.04 9.39'],
    client: ['M6 11h10v4.2a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4zM16 12.3h1.4a1.9 1.9 0 0 1 0 3.8H16M5 21h12', 'M9.2 8.6c-.9-1 .9-1.8 0-3.2M12.8 8.6c-.9-1 .9-1.8 0-3.2'],
    facility: ['M6.5 6h2.6M14.9 6h2.6v13.5h-11V6M9.1 4.5h5.8v3H9.1z', 'M9.2 13.4l2.1 2.1 3.8-4.2'],
    staff: ['M4 5.8h11v7.4H9.2l-2.7 2.6v-2.6H4zM17.4 9.6H20v7.2h-1.7v2.5l-2.6-2.5h-5', 'M9.5 12C7.9 10.88 7.98 8.88 9.5 7.2C11.02 8.88 11.1 10.88 9.5 12zM9.5 12L9.5 8.88'],
    custody: ['M4.5 8.4h14.2a1 1 0 0 1 1 1v8.9a1 1 0 0 1-1 1H5.5a1 1 0 0 1-1-1zM4.5 8.4l10.6-3.6v3.6', 'M19.7 12.2h-3.6a1.7 1.7 0 0 0 0 3.4h3.6'],
    medlist: ['M6.8 12.2 12.2 6.8a3.55 3.55 0 0 1 5 5l-5.4 5.4a3.55 3.55 0 0 1-5-5z', 'M9.5 9.5l5 5M13.6 8.6c.6-.5 1.3-.5 1.8 0'],
    salon: ['M8.4 15.9 16.2 4.6M15.6 15.9 7.8 4.6', 'M4.8 17.8a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0zM14.8 17.8a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0z'],
    shop: ['M6 12.4v7.1h12v-7.1M10.3 19.5v-4.3h3.4v4.3', 'M4.4 9.4 6 4.9h12l1.6 4.5a2.53 2.53 0 0 1-5.06 0 2.53 2.53 0 0 1-5.08 0 2.53 2.53 0 0 1-5.06 0zM9.46 9.4l.7-4.5M14.54 9.4l-.7-4.5'],
    tutor: ['M12 8c-2-1.7-5-2-8-1.5v11.4c3-.5 6-.2 8 1.6 2-1.8 5-2.1 8-1.6V6.5C17 6 14 6.3 12 8zM12 8v11.5', 'M6.5 10.2c1.2-.1 2.2.1 3.2.6M6.5 13.2c1.2-.1 2.2.1 3.2.6M17.5 10.2c-1.2-.1-2.2.1-3.2.6'],
    craft: ['M4.3 12a7.7 7.7 0 1 0 15.4 0a7.7 7.7 0 1 0 -15.4 0zM6.7 12a5.3 5.3 0 1 0 10.6 0a5.3 5.3 0 1 0 -10.6 0z', 'M9.6 10.3a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0zM13 10.3a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0zM9.6 13.7a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0zM13 13.7a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0z'],
    work: ['M4.8 12.6a7.2 7.2 0 1 0 14.4 0a7.2 7.2 0 1 0 -14.4 0zM10 3.6h4', 'M12 8.4v4.3l2.9 1.7'],
    service: ['M12 20.8c-4.2-4.4-6.3-7.5-6.3-10.3a6.3 6.3 0 0 1 12.6 0c0 2.8-2.1 5.9-6.3 10.3z', 'M9.3 11 12 8.6l2.7 2.4M10.2 10.4v2.9h3.6v-2.9'],
    creator: ['M12 3.6 16.9 12l-2.4 5.2h-5L7.1 12zM9 20h6', 'M12 3.6v6.9M10.7 11.8a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0z'],
    invoice: ['M6.5 4.5h8l3 3v12h-11zM14.5 4.5v3h3', 'M9.7 9.8l2.3 3.2 2.3-3.2M12 13v3.8M10 13.3h4M10 15.1h4'],
    money: ['M5.5 8v8.3c0 1.5 2.9 2.7 6.5 2.7s6.5-1.2 6.5-2.7V8M5.5 12.2c0 1.5 2.9 2.7 6.5 2.7s6.5-1.2 6.5-2.7', 'M5.5 8c0-1.5 2.9-2.7 6.5-2.7s6.5 1.2 6.5 2.7-2.9 2.7-6.5 2.7S5.5 9.5 5.5 8z'],
    tax: ['M6 4.5h12v15H6zM9 4.5v15', 'M11.6 9h3.9M11.6 12h3.9M11.6 15h2.3'],
    health: ['M12 19.7C6.4 15.9 4 12.9 4 9.7a4.15 4.15 0 0 1 8-1.6 4.15 4.15 0 0 1 8 1.6c0 3.2-2.4 6.2-8 10z', 'M7.3 12.3h2.3l1.4-2.5 2 4.3 1.2-1.8h2.5'],
    pension: ['M4.5 12.6a7.5 7.5 0 0 1 15 0zM12 5.1V3.7M12 12.6v5.1a1.8 1.8 0 0 0 3.6 0', 'M9.3 12.6c0-3.4 1-6 2.7-7.5 1.7 1.5 2.7 4.1 2.7 7.5'],
    team: ['M4.3 10.4a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0zM15.9 10.4a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0 -3.8 0zM3.4 17.2c0-2.3 1.2-3.7 3-3.7M20.6 17.2c0-2.3-1.2-3.7-3-3.7', 'M9.4 8.4a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0zM7.5 18.8c0-3.2 1.9-5.2 4.5-5.2s4.5 2 4.5 5.2'],
    make: ['M12 4.3l7 3.6v8.2l-7 3.6-7-3.6V7.9zM5 7.9l7 3.6 7-3.6M12 11.5v8.2', 'M8.5 6.1l7 3.6v3'],
    shift: ['M5 6.5h14v13H5zM5 10.3h14M8.6 4.4v3.5M15.4 4.4v3.5', 'M12 18.2C9.9 16.73 10.01 14.11 12 11.9C13.99 14.11 14.1 16.73 12 18.2zM12 18.2L12 14.11'],
    settings: ['M4.5 8h6.3M15.2 8h4.3M4.5 16h2.3M11.2 16h8.3', 'M10.8 8a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0zM6.8 16a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0z'],
    info: ['M4.2 12a7.8 7.8 0 1 0 15.6 0a7.8 7.8 0 1 0 -15.6 0z', 'M12 11.2v4.9M12 8v.4'],
    full: ['M12 11.2C9.56 9.49 9.68 6.44 12 3.88C14.32 6.44 14.44 9.49 12 11.2zM12 11.2L12 6.44M12 12.8C14.44 14.51 14.32 17.56 12 20.12C9.68 17.56 9.56 14.51 12 12.8zM12 12.8L12 17.56', 'M12.8 12C14.51 9.56 17.56 9.68 20.12 12C17.56 14.32 14.51 14.44 12.8 12zM12.8 12L17.56 12M11.2 12C9.49 14.44 6.44 14.32 3.88 12C6.44 9.68 9.49 9.56 11.2 12zM11.2 12L6.44 12'],
    user: ['M8.7 8a3.3 3.3 0 1 0 6.6 0a3.3 3.3 0 1 0 -6.6 0zM5.8 19.6c0-3.7 2.6-6 6.2-6s6.2 2.3 6.2 6', 'M12 19.4C10.56 18.39 10.63 16.59 12 15.08C13.37 16.59 13.44 18.39 12 19.4zM12 19.4L12 16.59'],
    note: ['M6 4.5h12v10.5l-4.5 4.5H6zM18 15h-4.5v4.5', 'M9 8.6h6M9 11.6h6M9 14.6h2.3'],
    search: ['M4.6 10.6a6 6 0 1 0 12 0a6 6 0 1 0 -12 0zM15.1 15.1l4.5 4.5', 'M10.6 13.9C9.13 11.8 10.13 9.37 12.75 7.98C13.88 10.73 13.08 13.24 10.6 13.9zM10.6 13.9L12 10.05'],
    guide: ['M6 4.5h10.5a1.5 1.5 0 0 1 1.5 1.5v13.500H7.500A1.500 1.500 0 0 1 6 18zM6 18a1.500 1.500 0 0 1 1.500-1.500H18', 'M10.2 9a1.800 1.800 0 1 1 2.600 1.600c-.6.3-.8.6-.8 1.200M12 13.900v.2'],
    claims: ['M4.5 5.500h15v10.500h-8l-3.500 3.300V16H4.500z', 'M12 8.300v3.300M12 13.500v.3'],
    menu: ['M5 7h14M5 17h14', 'M5 12h14'],
    nolog: ['M4 6.5h16v11.5H4zM13.8 10.5h3.5M13.8 13.8h3.5M7.1 10.8a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0zM6 15.6c.3-1.5 1.3-2.3 2.8-2.3s2.5.8 2.8 2.3', 'M3.5 20.5 20.5 3.8'],
    inside: ['M5 5.5h14v10H5zM2.8 18.8h18.4', 'M12 14C9.7 12.39 9.82 9.52 12 7.1C14.18 9.52 14.3 12.39 12 14zM12 14L12 9.52'],
    own: ['M3.8 7h5.8l1.8 2.2h8.8v9.8H3.8z', 'M12 16.8v-4.9M9.7 14 12 11.7l2.3 2.3']
  };
  // 主のマーク（120×120）：開いた帳面から枝が伸び、後ろに日の光。下は机
  var MARK = {
    line: 'M60 82C59 68 62 54 58 40M59.9 70C66 67 70 62 73 57M60.6 60C54 58 49 54 46 49M60 50C65 47 68 43 70 38M60 86C52 78 40 77 30 80V89.5M60 86C68 78 80 77 90 80V89.5M60 86V91M36 83.5C44 82 52 83 57 87M84 83.5C76 82 68 83 63 87M18 92H102M27 92V108M93 92V108',
    sun: 'M33.5 66.5A33 33 0 1 1 86.5 66.5',
    leaf: 'M58 40C50.82 36.34 50 28.13 55.24 20.39C62.42 26.38 63.89 34.51 58 40zM58 40L56.21 27.26M73 57C73.38 49.69 79.9 45.97 88.26 47.46C85.94 55.63 79.74 59.86 73 57zM73 57L82.92 50.8M46 49C39.16 51.63 33.11 47.18 31.08 38.93C39.49 37.73 45.87 41.68 46 49zM46 49L36.3 42.46',
    leafGold: 'M70 38C68.79 31.77 73.49 27.27 80.84 26.78C80.6 34.14 76.27 38.99 70 38zM70 38L77.04 30.71M53 57.5C49.25 61 44.16 59.7 40.68 54.88C45.82 51.89 51 52.78 53 57.5zM53 57.5L44.99 55.8M67 66C69.48 61.52 74.73 61.18 79.53 64.68C75.56 69.11 70.36 69.87 67 66zM67 66L75.15 65.14'
  };
  // 画面のIDや版の名前から、使う形を選ぶ
  var ALIAS = { quicknotes: 'note', freelance: 'work', life: 'client' };
  function key(id) { return ICONS[id] ? id : ICONS[ALIAS[id]] ? ALIAS[id] : 'note'; }

  // ---- 文字列のSVG（紹介サイトのビルド用） ----
  var STROKE = ' fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
  function text(id) { var d = ICONS[key(id)]; return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"' + STROKE + '><path d="' + d[0] + '" stroke="currentColor"/><path class="au" d="' + d[1] + '"/></svg>'; }
  function markText(line, gold, leaf) {
    return '<path d="' + MARK.line + '" stroke="' + line + '"/><path d="' + MARK.sun + MARK.leafGold + '" stroke="' + gold + '"/><path d="' + MARK.leaf + '" stroke="' + leaf + '"/>';
  }
  function logoText() { return '<svg class="mark" viewBox="12 8 96 104" aria-hidden="true" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + markText('currentColor', 'var(--gold)', 'var(--leaf)') + '</svg>'; }
  // ブラウザのタブに出すアイコン（データURI。外部ファイルなし）
  function favicon() {
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="27" fill="#0d2a1b"/><g fill="none" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" transform="translate(9 8) scale(.85)">' + markText('#eef5e6', '#e3bd66', '#a4d9a8') + '</g></svg>');
  }
  var api = { ICONS: ICONS, MARK: MARK, key: key, text: text, logoText: logoText, favicon: favicon };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  var doc = root.document, NS = 'http://www.w3.org/2000/svg';
  function node(tag, attrs, kids) {
    var el = doc.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { el.appendChild(c); });
    return el;
  }
  var LINE = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' };
  function attrs(more) { var o = {}; [LINE, more].forEach(function (x) { Object.keys(x).forEach(function (k) { o[k] = x[k]; }); }); return o; }
  api.svg = function (id) {
    var d = ICONS[key(id)];
    return node('svg', attrs({ class: 'ic', viewBox: '0 0 24 24', 'stroke-width': '1.5' }), [node('path', { d: d[0], stroke: 'currentColor' }), node('path', { d: d[1], class: 'au' })]);
  };
  api.logo = function () {
    return node('svg', attrs({ class: 'mark', viewBox: '12 8 96 104', 'stroke-width': '2.6' }), [node('path', { d: MARK.line, stroke: 'currentColor' }), node('path', { d: MARK.sun + MARK.leafGold, class: 'au' }), node('path', { d: MARK.leaf, class: 'lf' })]);
  };

  // ---- 光の粒の目印：線の上に粒を並べて、版のアイコンを描く。集まる動きは開いたときの1回だけ ----
  var W = 220, H = 220, played = false;
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  function along(d, step, scale, ox, oy, put) {
    d.split(/(?=M)/).forEach(function (part) {
      var p = node('path', { d: part }), n = p.getTotalLength ? p.getTotalLength() : 0;
      for (var s = 0; s <= n; s += step) { var q = p.getPointAtLength(s); put(q.x * scale + ox, q.y * scale + oy); }
    });
  }
  function dots(id) {
    var r = rnd(7919), out = [], d = ICONS[key(id)], k = 6.1, o = W / 2 - 12 * k;
    function put(color, spread, size) { return function (x, y) { for (var i = 0; i < 2; i++) out.push({ x: x + (r() - .5) * spread, y: y + (r() - .5) * spread, s: size * (.55 + r() * .75), c: color, a: .55 + r() * .45, t: r() }); }; }
    // 'M'で始まる線ごとに分けるため、続きの小文字 m は使っていない
    along(d[0], .12, k, o, o, put('#e9f3e2', 1.8, .9));
    along(d[1], .12, k, o, o, put('#e6c271', 2, 1));
    for (var i = 0; i < 520; i++) { // 後ろの日の輪
      var th = -Math.PI * 1.18 + r() * Math.PI * 1.36, rad = 95 + (r() + r() - 1) * 5;
      out.push({ x: W / 2 + Math.cos(th) * rad, y: H / 2 + Math.sin(th) * rad, s: .4 + r() * .7, c: r() < .72 ? '#dcb45c' : '#8fcf9b', a: .25 + r() * .6, t: r() });
    }
    for (i = 0; i < 46; i++) { th = r() * Math.PI * 2; rad = 84 + r() * 25; out.push({ x: W / 2 + Math.cos(th) * rad, y: H / 2 + Math.sin(th) * rad, s: .7 + r() * 1.3, c: '#f0d592', a: .18 + r() * .5, t: r() }); }
    return out;
  }
  api.emblem = function (id) {
    var cv = doc.createElement('canvas'), dpr = Math.min(2, root.devicePixelRatio || 1), html = doc.documentElement;
    cv.className = 'emblem'; cv.width = W * dpr; cv.height = H * dpr; cv.setAttribute('aria-hidden', 'true');
    var g = cv.getContext('2d'), list = dots(id);
    if (!g) return cv;
    g.scale(dpr, dpr);
    function paint(p) {
      g.clearRect(0, 0, W, H);
      list.forEach(function (q) {
        var e = Math.min(1, Math.max(0, p * 1.7 - q.t * .7)); e = 1 - Math.pow(1 - e, 3);
        var far = (1 - e) * 46, th = q.t * 40; g.globalAlpha = q.a * e; g.fillStyle = q.c;
        g.beginPath(); g.arc(q.x + Math.cos(th) * far, q.y + Math.sin(th) * far - far * .6, q.s, 0, 6.2832); g.fill();
      });
      g.globalAlpha = 1;
    }
    var still = html.classList.contains('calm') || (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (played || still || !root.requestAnimationFrame) { paint(1); return cv; }
    played = true; var from = 0; paint(1);
    root.requestAnimationFrame(function tick(now) {
      if (!from) from = now; var p = Math.min(1, (now - from) / 1600); paint(p);
      if (p < 1 && cv.isConnected) root.requestAnimationFrame(tick);
    });
    return cv;
  };

  // タブのアイコン（通信なし）
  if (doc && doc.head) { var l = doc.createElement('link'); l.rel = 'icon'; l.type = 'image/svg+xml'; l.setAttribute('href', favicon()); doc.head.appendChild(l); }
  // 公開サイトで開いたときだけ、ホーム画面などにアイコンを置くための設定を読む（保存したHTMLでは何もしない）
  var app = doc && doc.querySelector('meta[name="komorebi-app"]');
  if (app && root.location.protocol === 'https:' && /^[a-z]{2,20}$/.test(app.content)) { var m = doc.createElement('link'); m.rel = 'manifest'; m.setAttribute('href', 'apps/' + app.content + '.webmanifest'); doc.head.appendChild(m); }
  root.KDIcons = api;
})(this);
