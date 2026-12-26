/* 天賦星盤的畫布元件，三頁共用。由毒爆頁的編譯檔（assets/index-BwgK_J6M.js）抽出來，短變數名是編譯後留下的，沒有改；
   毒爆頁由 tools/patch-board.py 改成用這一份（window.StarMap），冰霜和剔骨透過 assets/tree-panel.js 用。
   和編譯檔裡那份不同的地方：打開就看得到整條路線（focusAllocated）；武器組一／二用不同顏色（LINES、SET_COLOR、drawMarks）；
   這個階段新點的節點外圍加圈（fresh）；名稱貼著節點放，放遠了會拉線（drawLabels、leader）；搜尋時路線上的排前面（search）；
   昇華盤只標大點的名字。 */
(function () {
  const ART = new URL('./', document.currentScript.src).href;
  const SET_COLOR = ['', '#ff9a7a', '#7fdc94'];
  const LINES = [
    [
      ['rgba(200,164,92,.18)', 6],
      ['rgba(227,192,120,.78)', 2.6],
      ['#F4E4B4', 1.2],
    ],
    [
      ['rgba(224,122,95,.22)', 6],
      ['rgba(236,134,104,.85)', 2.6],
      ['#FFD9CC', 1.1],
    ],
    [
      ['rgba(111,191,115,.22)', 6],
      ['rgba(118,204,136,.85)', 2.6],
      ['#D8F7DC', 1.1],
    ],
  ];
  function nodeStats(s, e, t, i) {
    if (s.f && s.f & 2 && s.sw?.[String(e)]) {
      const r = s.sw[String(e)];
      return [...(r.s ?? []), ...(r.sEn?.length ? ['（此效果暫無官方中文）'] : [])];
    }
    if (s.f && s.f & 1) {
      if (t && i) {
        if (i.str.includes(s.i)) return ['+5力量'];
        if (i.dex.includes(s.i)) return ['+5敏捷'];
        if (i.int.includes(s.i)) return ['+5智慧'];
      }
      return s.s?.length ? s.s : ['能力：任何能力值+5'];
    }
    const a = [...(s.s ?? [])];
    return (s.sEn?.length && a.push('（此效果暫無官方中文）'), a);
  }
  const Ke = {
    crown: ['M4 17.5 L3.2 8.5 L8.2 12 L12 5.2 L15.8 12 L20.8 8.5 L20 17.5 Z', 'M4.6 20.5 H19.4'],
    eye: [
      'M2.8 12 C5.4 6.8 8.6 4.8 12 4.8 C15.4 4.8 18.6 6.8 21.2 12 C18.6 17.2 15.4 19.2 12 19.2 C8.6 19.2 5.4 17.2 2.8 12 Z',
      'M15.2 12 A3.2 3.2 0 1 1 8.8 12 A3.2 3.2 0 1 1 15.2 12 Z',
    ],
    skull: [
      'M6 10.5 A6 6 0 0 1 18 10.5 C18 13 17 14.4 15.8 15.4 V18.5 H8.2 V15.4 C7 14.4 6 13 6 10.5 Z',
      'M10.4 18.5 V16.2 M13.6 18.5 V16.2',
    ],
    flame: [
      'M12 3 C14.4 6.4 17.4 8.8 17.4 13 A5.4 5.4 0 0 1 6.6 13 C6.6 10.4 8 8.4 9.4 6.6 C9.7 8.2 10.4 9.4 11.6 10.2 C11.3 7.8 11.4 5.4 12 3 Z',
    ],
    spark: ['M12 3 L13.6 10.4 L21 12 L13.6 13.6 L12 21 L10.4 13.6 L3 12 L10.4 10.4 Z'],
  };
  const ye = new Map();
  function Qe(s) {
    if (!ye.has(s)) {
      const e = Ke[s] || Ke.spark;
      ye.set(
        s,
        e.map((t) => new Path2D(t)),
      );
    }
    return ye.get(s);
  }
  function te(s, e, t) {
    const i = [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)],
      a = [parseInt(e.slice(1, 3), 16), parseInt(e.slice(3, 5), 16), parseInt(e.slice(5, 7), 16)],
      r = i.map((o, l) => Math.round(o + (a[l] - o) * t));
    return 'rgb(' + r[0] + ',' + r[1] + ',' + r[2] + ')';
  }
  const et = {
    allocated: { light: '#F3E2FF', mid: '#A56BE8', dark: '#2E1050', halo: 'rgba(176,112,255,', rim: '#F1D892', glyph: '#FFF8E6' },
    available: { light: '#D9C6EE', mid: '#6E4C96', dark: '#1C1030', halo: 'rgba(150,110,210,', rim: '#9C8458', glyph: '#E9DDF7' },
    dim: { light: '#8E7EA3', mid: '#3E3150', dark: '#140E1C', halo: 'rgba(120,100,150,', rim: '#5E5040', glyph: '#B7AACB' },
  };
  function se(s, e, t, i) {
    return [
      [s, e - t * 1.2 * i],
      [s + t * 0.95 * i, e],
      [s, e + t * 1.2 * i],
      [s - t * 0.95 * i, e],
    ];
  }
  function ie(s, e) {
    (s.beginPath(), e.forEach((t, i) => (i === 0 ? s.moveTo(t[0], t[1]) : s.lineTo(t[0], t[1]))), s.closePath());
  }
  function Xs(s, e, t, i) {
    const a = et[e.state] || et.dim,
      r = e.r,
      o = e.x,
      l = e.y,
      n = i ? 0.5 : 0.5 + 0.5 * Math.sin(t / 900 + o * 0.01);
    s.save();
    const c = e.state === 'allocated' ? 0.42 + n * 0.12 : e.state === 'available' ? 0.18 : 0.06,
      d = s.createRadialGradient(o, l, r * 0.6, o, l, r * 2.9);
    if (
      (d.addColorStop(0, a.halo + c.toFixed(3) + ')'),
      d.addColorStop(1, a.halo + '0)'),
      (s.fillStyle = d),
      s.beginPath(),
      s.arc(o, l, r * 2.9, 0, Math.PI * 2),
      s.fill(),
      e.state === 'allocated')
    ) {
      const y = i ? 0 : t / 120;
      (s.save(),
        (s.lineWidth = e.notable ? 2 : 1.4),
        (s.strokeStyle = 'rgba(241,216,146,0.42)'),
        s.setLineDash([1.5, 2.5, 5, 2.5]),
        (s.lineDashOffset = -y),
        s.beginPath(),
        s.arc(o, l, r * 1.75 + 3, 0, Math.PI * 2),
        s.stroke(),
        s.setLineDash([]),
        (s.lineWidth = 0.8),
        (s.strokeStyle = 'rgba(200,150,255,0.35)'),
        s.beginPath(),
        s.arc(o, l, r * 1.75 + 6, 0, Math.PI * 2),
        s.stroke(),
        s.restore());
    }
    const h = se(o, l, r, 1.2);
    (ie(s, h),
      (s.fillStyle = '#0E0A08'),
      s.fill(),
      (s.lineWidth = 2),
      (s.lineJoin = 'round'),
      (s.strokeStyle = a.rim),
      s.stroke(),
      e.notable &&
        (s.save(),
        s.setLineDash([2.2, 2.4]),
        (s.lineWidth = 1.6),
        (s.strokeStyle = a.rim),
        ie(s, se(o, l, r, 1.48)),
        s.stroke(),
        s.restore()));
    const u = se(o, l, r, 1),
      p = se(o, l, r, 0.45),
      b = -0.6,
      $ = -0.8;
    for (let y = 0; y < 4; y++) {
      const w = (y + 1) % 4,
        C = [(u[y][0] + u[w][0]) / 2, (u[y][1] + u[w][1]) / 2],
        M = [(p[y][0] + p[w][0]) / 2, (p[y][1] + p[w][1]) / 2],
        _ = [
          { pts: [u[y], C, M, p[y]], bias: 0.12 },
          { pts: [C, u[w], p[w], M], bias: -0.12 },
        ];
      for (const F of _) {
        const L = F.pts.reduce((E, I) => E + I[0], 0) / 4 - o,
          k = F.pts.reduce((E, I) => E + I[1], 0) / 4 - l,
          v = Math.hypot(L, k) || 1,
          A = (L / v) * b + (k / v) * $ + F.bias;
        (ie(s, F.pts),
          (s.fillStyle = A > 0.05 ? te(a.mid, a.light, Math.min(1, A) * 0.85) : te(a.mid, a.dark, 0.35 + Math.min(1, -A) * 0.45)),
          s.fill(),
          (s.lineWidth = 0.6),
          (s.strokeStyle = 'rgba(255,255,255,0.2)'),
          s.stroke());
      }
    }
    const f = s.createLinearGradient(o - r * 0.45, l - r * 0.55, o + r * 0.45, l + r * 0.55);
    if (
      (f.addColorStop(0, te(a.mid, a.light, 0.6)),
      f.addColorStop(1, te(a.mid, a.dark, 0.45)),
      ie(s, p),
      (s.fillStyle = f),
      s.fill(),
      s.beginPath(),
      s.ellipse(o - r * 0.3, l - r * 0.46, r * 0.26, r * 0.12, -0.9, 0, Math.PI * 2),
      (s.fillStyle = 'rgba(255,255,255,' + (e.state === 'dim' ? 0.16 : 0.58) + ')'),
      s.fill(),
      e.glyph && e.state === 'allocated')
    ) {
      const y = (r * 1.05) / 24;
      (s.save(),
        s.translate(o - 12 * y, l - 12 * y),
        s.scale(y, y),
        (s.lineWidth = 2.4),
        (s.lineCap = 'round'),
        (s.lineJoin = 'round'),
        (s.strokeStyle = 'rgba(20,8,34,0.85)'),
        Qe(e.glyph).forEach((w) => s.stroke(w)),
        (s.lineWidth = 1.5),
        (s.strokeStyle = a.glyph),
        Qe(e.glyph).forEach((w) => s.stroke(w)),
        s.restore());
    }
    s.restore();
  }
  function Js(s, e, t, i, a) {
    const r = () => {
      (s.beginPath(), s.moveTo(e.x, e.y), a ? s.quadraticCurveTo(a.x, a.y, t.x, t.y) : s.lineTo(t.x, t.y));
    };
    (s.save(),
      (s.lineCap = 'round'),
      i
        ? (r(),
          (s.lineWidth = 7),
          (s.strokeStyle = 'rgba(150,90,230,0.38)'),
          (s.shadowColor = 'rgba(170,110,255,0.6)'),
          (s.shadowBlur = 8),
          s.stroke(),
          (s.shadowBlur = 0),
          r(),
          (s.lineWidth = 1.7),
          (s.strokeStyle = '#EAD08E'),
          s.stroke())
        : (r(), (s.lineWidth = 1.2), (s.strokeStyle = 'rgba(214,190,240,0.32)'), s.stroke()),
      s.restore());
  }
  function Ks(s, e, t, i) {
    return e.some((a) => s.x < a.x + a.w + t && s.x + s.w + t > a.x && s.y < a.y + a.h + i && s.y + s.h + i > a.y);
  }
  function gt(s, e, t, i, a) {
    const r = a.fontSize;
    (s.save(), (s.font = '700 ' + r + 'px ' + a.fontFamily));
    const o = Math.ceil(s.measureText(e).width) + 22,
      l = r + 12,
      n = t.r * 1.3 + 10,
      c = [],
      d = a.hub;
    if (d) {
      const v = t.x - d.x,
        A = t.y - d.y,
        E = Math.hypot(v, A) || 1,
        I = v / E,
        j = A / E;
      for (const N of [n, n + 18, n + 36, n + 56, n + 78])
        c.push(
          [t.x + I * N - o / 2, t.y + j * N - l / 2],
          [t.x + I * N - j * 18 - o / 2, t.y + j * N + I * 18 - l / 2],
          [t.x + I * N + j * 18 - o / 2, t.y + j * N - I * 18 - l / 2],
        );
    }
    for (const v of [n, n + 22, n + 44, n + 68])
      c.push(
        [t.x - o / 2, t.y + v],
        [t.x - o / 2, t.y - v - l],
        [t.x + v, t.y - l / 2],
        [t.x - v - o, t.y - l / 2],
        [t.x + v * 0.7, t.y + v * 0.7],
        [t.x - v * 0.7 - o, t.y + v * 0.7],
        [t.x + v * 0.7, t.y - v * 0.7 - l],
        [t.x - v * 0.7 - o, t.y - v * 0.7 - l],
      );
    const h = a.padL || 4,
      u = a.padT || 4,
      p = a.padR || 4,
      b = a.padB || 4,
      $ = (v, A) => ({ x: Math.min(Math.max(v, h), a.boundsW - o - p), y: Math.min(Math.max(A, u), a.boundsH - l - b), w: o, h: l });
    let f = null;
    for (const [v, A] of c) {
      const E = $(v, A);
      if (!Ks(E, i, 8, 6)) {
        f = E;
        break;
      }
    }
    if (!f) {
      let v = 1 / 0;
      for (const [A, E] of c) {
        const I = $(A, E),
          j = i.reduce((N, O) => {
            const wt = Math.max(0, Math.min(I.x + I.w, O.x + O.w) - Math.max(I.x, O.x)),
              kt = Math.max(0, Math.min(I.y + I.h, O.y + O.h) - Math.max(I.y, O.y));
            return N + wt * kt;
          }, 0);
        j < v && ((v = j), (f = I));
      }
    }
    const y = Math.min(Math.max(t.x, f.x), f.x + f.w),
      w = Math.min(Math.max(t.y, f.y), f.y + f.h),
      C = y - t.x,
      M = w - t.y,
      _ = Math.hypot(C, M),
      F = t.r * 1.25 + 2;
    if (_ > F + 3) {
      const v = t.x + (C / _) * F,
        A = t.y + (M / _) * F;
      ((s.lineWidth = 1),
        (s.strokeStyle = 'rgba(233,206,143,0.6)'),
        s.beginPath(),
        s.moveTo(v, A),
        s.lineTo(y, w),
        s.stroke(),
        (s.fillStyle = '#E9CE8F'),
        s.beginPath(),
        s.arc(v, A, 1.8, 0, Math.PI * 2),
        s.fill());
    }
    const L = t.state === 'allocated',
      k = a.tone === 'center';
    (s.beginPath(),
      s.roundRect(f.x, f.y, f.w, f.h, 3),
      (s.fillStyle = L && !k ? '#22162E' : '#1A1024'),
      s.fill(),
      (s.lineWidth = 1),
      (s.strokeStyle = k || L ? 'rgba(233,206,143,0.8)' : 'rgba(201,160,232,0.6)'),
      s.stroke(),
      s.beginPath(),
      s.roundRect(f.x + 2.5, f.y + 2.5, f.w - 5, f.h - 5, 2),
      (s.strokeStyle = 'rgba(255,255,255,0.07)'),
      s.stroke(),
      (s.fillStyle = k || L ? '#E9CE8F' : '#C9A0E8'));
    for (const v of [f.x + 6, f.x + f.w - 6]) {
      const A = f.y + f.h / 2;
      (s.beginPath(), s.moveTo(v, A - 2.6), s.lineTo(v + 2.6, A), s.lineTo(v, A + 2.6), s.lineTo(v - 2.6, A), s.closePath(), s.fill());
    }
    return (
      (s.textAlign = 'center'),
      (s.textBaseline = 'middle'),
      (s.fillStyle = k ? '#F1D892' : L ? '#FFF5DC' : '#F4E8FF'),
      s.fillText(e, f.x + f.w / 2, f.y + f.h / 2 + 0.5),
      s.restore(),
      i.push(f),
      f
    );
  }
  function tt(s, e, t, i, a, r, o) {
    const l = e.ringR;
    (s.save(),
      (s.font = '600 12px ' + a.fontFamily),
      (s.fillStyle = 'rgba(233,206,143,0.16)'),
      (s.textAlign = 'center'),
      (s.textBaseline = 'middle'));
    const n = t + '・',
      c = [],
      d = Math.PI * 2 * l;
    let h = 0,
      u = !1;
    for (; !u;)
      for (const b of n) {
        const $ = s.measureText(b).width + 2;
        if (h + $ > d - 14) {
          u = !0;
          break;
        }
        (c.push([b, h + $ / 2]), (h += $));
      }
    const p = o ? 0 : r / 6e4;
    for (const [b, $] of c) {
      const f = $ / l + p - Math.PI / 2;
      (s.save(), s.translate(e.x + Math.cos(f) * l, e.y + Math.sin(f) * l), s.rotate(f + Math.PI / 2), s.fillText(b, 0, 0), s.restore());
    }
    return (s.restore(), gt(s, t, e, i, Object.assign({}, a, { tone: 'center' })));
  }
  function Qs(s, e) {
    const i = getComputedStyle(document.documentElement).getPropertyValue('--poe-font-sans').trim() || 'sans-serif',
      a = s.getBoundingClientRect();
    return {
      fontFamily: i,
      fontSize: a.width < 600 ? 13 : 14,
      boundsW: a.width,
      boundsH: a.height,
      padL: e && e.padL,
      padT: e && e.padT,
      padR: e && e.padR,
      padB: e && e.padB,
    };
  }
  const vt = {
    small: { r: 4.2, lw: 1.1, labelZoom: 1 / 0 },
    notable: { r: 8.6, lw: 1.6, labelZoom: 0.055 },
    keystone: { r: 12.5, lw: 2.1, labelZoom: 0.03 },
    jewel: { r: 9.2, lw: 1.6, labelZoom: 0.08 },
    start: { r: 13.5, lw: 2.2, labelZoom: 0 },
    ascendancy: { r: 7.4, lw: 1.5, labelZoom: 0.04 },
  };
  function ei(s) {
    return Math.max(0.72, Math.min(1.35, s / 0.04));
  }
  function bt(s) {
    return s === 0 || s === 5
      ? 'start'
      : s === 2
        ? 'notable'
        : s === 3
          ? 'keystone'
          : s === 4
            ? 'jewel'
            : s === 6 || s === 7
              ? 'ascendancy'
              : 'small';
  }
  function ti(s, e) {
    const t = typeof s == 'number' ? bt(s) : s;
    return vt[t].r * ei(e);
  }
  function si(s, e) {
    const t = typeof s == 'number' ? bt(s) : s;
    return e >= vt[t].labelZoom;
  }
  function ae(s) {
    let e = (s + 1) * 2654435761;
    return ((e = (e ^ (e >> 13)) * 1274126177), ((e ^ (e >> 16)) >>> 0) / 4294967295);
  }
  function ii(s, e, t, i, a, r) {
    const o = s.createRadialGradient(i.cx, i.cy, 0, i.cx, i.cy, Math.max(e, t) * 0.72);
    (o.addColorStop(0, '#16120E'),
      o.addColorStop(0.55, '#0C0A08'),
      o.addColorStop(1, '#070605'),
      (s.fillStyle = o),
      s.fillRect(0, 0, e, t));
    const l = [90, 170, 260, 360, 470];
    for (let n = 0; n < l.length; n++) {
      const c = l[n];
      (s.beginPath(),
        s.arc(i.cx, i.cy, c, 0, Math.PI * 2),
        (s.strokeStyle = n % 2 === 0 ? 'rgba(200,164,92,0.10)' : 'rgba(200,164,92,0.05)'),
        (s.lineWidth = 1),
        s.stroke());
    }
    ((s.strokeStyle = 'rgba(200,164,92,0.05)'),
      (s.lineWidth = 1),
      s.beginPath(),
      s.moveTo(i.cx - 520, i.cy),
      s.lineTo(i.cx + 520, i.cy),
      s.moveTo(i.cx, i.cy - 520),
      s.lineTo(i.cx, i.cy + 520),
      s.stroke());
    for (let n = 0; n < 140; n++) {
      const c = ae(n * 3) * e,
        d = ae(n * 3 + 1) * t,
        h = 0.5 + ae(n * 3 + 2) * 1;
      let u = 0.1 + ae(n * 7) * 0.22;
      (r || (u *= 0.78 + 0.22 * Math.sin(a / 1600 + n * 1.7)),
        s.beginPath(),
        s.arc(c, d, h, 0, Math.PI * 2),
        (s.fillStyle = n % 9 === 0 ? `rgba(233,206,143,${u.toFixed(3)})` : `rgba(186,170,140,${u.toFixed(3)})`),
        s.fill());
    }
  }
  function ai(s, e, t, i, a, r) {
    s.save();
    const o = s.createRadialGradient(e, t, i * 0.1, e, t, i);
    (o.addColorStop(0, 'rgba(80,52,110,0.18)'),
      o.addColorStop(1, 'rgba(10,8,16,0.02)'),
      s.beginPath(),
      s.arc(e, t, i, 0, Math.PI * 2),
      (s.fillStyle = o),
      s.fill(),
      s.beginPath(),
      s.arc(e, t, i, 0, Math.PI * 2),
      (s.strokeStyle = 'rgba(168,140,112,0.42)'),
      (s.lineWidth = 2),
      s.stroke(),
      s.beginPath(),
      s.arc(e, t, Math.max(8, i - 6), 0, Math.PI * 2),
      (s.strokeStyle = 'rgba(233,206,143,0.28)'),
      (s.lineWidth = 1),
      s.stroke());
    let l = null;
    return (s.restore(), l);
  }
  const ne = 512;
  function ni(s) {
    return () => {
      ((s |= 0), (s = (s + 1831565813) | 0));
      let e = Math.imul(s ^ (s >>> 15), 1 | s);
      return ((e = (e + Math.imul(e ^ (e >>> 7), 61 | e)) ^ e), ((e ^ (e >>> 14)) >>> 0) / 4294967296);
    };
  }
  function ri(s) {
    return s < 0.5 ? 4 * s * s * s : 1 - Math.pow(-2 * s + 2, 3) / 2;
  }
  class StarMap {
    canvas;
    ctx;
    tree;
    byId = new Map();
    allocated = new Set();
    weapon1 = new Set();
    weapon2 = new Set();
    fresh = new Set();
    classId = 10;
    ascendancy = null;
    ascendancyZh = null;
    attrChoice;
    cam = { x: 0, y: 0, zoom: 0.03 };
    vx = 0;
    vy = 0;
    dragging = !1;
    moved = !1;
    lastX = 0;
    lastY = 0;
    pointers = new Map();
    pinchDist = 0;
    atlas;
    stardust;
    dirty = !0;
    raf = 0;
    alive = !0;
    onResize = () => this.resize();
    filter = 'all';
    pathOnly = !1;
    nearAllocated = new Set();
    hoverId = null;
    selectedId = null;
    pulseId = null;
    pulseUntil = 0;
    fly = null;
    grid = new Map();
    visibleAsc = new Set();
    viewMode = 'tree';
    lastAscPaint = 0;
    astrolabe = null;
    ascDisc = null;
    ascTitleBox = null;
    freshColor = '#9fe8ff';
    mine = null; // 使用者自己點過的節點（貼角色代碼時才有）
    onSelect = null;
    onHover = null;
    constructor(e, t) {
      this.canvas = e;
      const i = e.getContext('2d');
      if (!i) throw new Error('無法建立畫布');
      ((this.ctx = i), (this.tree = t));
      for (const a of t.nodes) this.byId.set(a.i, a);
      (this.buildGrid(), (this.atlas = this.buildAtlas()), (this.stardust = this.buildStardust()), this.bind(), this.resize(), this.loop());
    }
    destroy() {
      ((this.alive = !1), cancelAnimationFrame(this.raf), window.removeEventListener('resize', this.onResize));
    }
    setCharacter(e) {
      ((this.allocated = e.allocated),
        (this.weapon1 = new Set(e.weapon1)),
        (this.weapon2 = new Set(e.weapon2)),
        (this.fresh = new Set(e.fresh ?? [])),
        (this.classId = e.classId),
        (this.ascendancy = e.ascendancy),
        (this.ascendancyZh = e.ascendancyZh ?? null),
        (this.attrChoice = e.attrChoice),
        (this.visibleAsc = new Set(e.ascendancy ? [e.ascendancy] : [])),
        e.ascendancy === 'Witch3b' && this.visibleAsc.add('Witch3'),
        this.rebuildNearAllocated(),
        (this.dirty = !0));
    }
    setFilter(e) {
      ((this.filter = e), (this.dirty = !0));
    }
    setPathOnly(e) {
      ((this.pathOnly = e), (this.dirty = !0));
    }
    setViewMode(e) {
      ((this.viewMode = e), this.ensureArt(e), e === 'asc' && this.focusAscendancy(), (this.dirty = !0));
    }
    ensureArt(e) {
      const t = ART + (e === 'asc' ? 'ascendancy_disc.webp' : 'tree_astrolabe.webp');
      if (e === 'asc' ? this.ascDisc : this.astrolabe) return;
      const a = new Image();
      ((a.decoding = 'async'),
        (a.onload = () => {
          this.dirty = !0;
        }),
        (a.src = t),
        e === 'asc' ? (this.ascDisc = a) : (this.astrolabe = a));
    }
    focusAscendancy() {
      const t = this.tree.nodes.filter((p) => p.a && this.nodeVisible(p));
      if (!t.length) return;
      let i = 1 / 0,
        a = 1 / 0,
        r = -1 / 0,
        o = -1 / 0;
      for (const p of t) ((i = Math.min(i, p.x)), (a = Math.min(a, p.y)), (r = Math.max(r, p.x)), (o = Math.max(o, p.y)));
      const l = 120;
      ((i -= l), (r += l), (a -= l), (o += l));
      const n = this.canvas.clientWidth || 1,
        c = this.canvas.clientHeight || 1,
        d = Math.max(420, r - i),
        h = Math.max(420, o - a),
        u = Math.min(0.46, Math.min((n * 0.9) / d, (c * 0.78) / h));
      this.cam = { x: (i + r) / 2, y: (a + o) / 2, zoom: u };
    }
    setSelected(e) {
      ((this.selectedId = e), (this.dirty = !0));
    }
    getCamera() {
      return { ...this.cam };
    }
    setCamera(e) {
      ((this.cam = { ...e }), (this.dirty = !0));
    }
    allocatedCoreNodes() {
      const e = [];
      for (const i of this.allocated) {
        const a = this.byId.get(i);
        !a || !this.nodeVisible(a) || ((a.t === 2 || a.t === 3 || a.t === 7) && e.push(a));
      }
      const t = (i) => (i.t === 7 ? 0 : i.t === 3 ? 1 : 2);
      return e.sort((i, a) => t(i) - t(a) || i.n.localeCompare(a.n, 'zh-Hant'));
    }
    rebuildNearAllocated() {
      this.nearAllocated = new Set(this.allocated);
      for (const e of this.tree.edges)
        (this.allocated.has(e[0]) || this.allocated.has(e[1])) && (this.nearAllocated.add(e[0]), this.nearAllocated.add(e[1]));
    }
    inFocusPath(e) {
      return !this.pathOnly || this.filter === 'unallocated' || this.nearAllocated.has(e) || e === this.selectedId;
    }
    search(e) {
      const t = e.trim();
      if (!t) return [];
      const i = (n) => (this.allocated.has(n.i) ? 0 : 4) + (n.n.includes(t) ? 0 : 2) + (n.t === 1 || n.t === 6 ? 1 : 0),
        a = new Set(),
        r = this.tree.nodes.filter((n) => this.nodeVisible(n) && (n.n + (n.s ?? []).join('')).includes(t));
      return r
        .sort((n, c) => i(n) - i(c))
        .filter((n) => !a.has(n.n) && a.add(n.n))
        .slice(0, 12);
    }
    flyTo(e) {
      const t = this.byId.get(e);
      t &&
        ((this.selectedId = e),
        (this.pulseId = e),
        (this.pulseUntil = performance.now() + 1200),
        (this.fly = { t0: performance.now(), from: { ...this.cam }, to: { x: t.x, y: t.y, zoom: Math.max(this.cam.zoom, 0.11) } }),
        (this.dirty = !0));
    }
    zoomBy(e, t, i) {
      const a = this.canvas.getBoundingClientRect(),
        r = t ?? a.width / 2,
        o = i ?? a.height / 2,
        l = this.screenToWorld(r, o);
      this.cam.zoom = Math.min(0.35, Math.max(0.008, this.cam.zoom * e));
      const n = this.screenToWorld(r, o);
      ((this.cam.x += l.x - n.x), (this.cam.y += l.y - n.y), (this.dirty = !0));
    }
    resetView() {
      const e = this.tree.bounds,
        t = this.canvas.clientWidth || 1,
        i = this.canvas.clientHeight || 1,
        a = Math.max(e.maxX - e.minX, e.maxY - e.minY) + 600;
      ((this.cam = { x: (e.minX + e.maxX) / 2, y: (e.minY + e.maxY) / 2, zoom: Math.min(t, i) / a }), (this.dirty = !0));
    }
    focusAllocated() {
      if (this.viewMode === 'asc' || this.filter === 'asc') {
        this.focusAscendancy();
        return;
      }
      let e = 1 / 0,
        t = 1 / 0,
        i = -1 / 0,
        a = -1 / 0;
      for (const n of this.allocated) {
        const c = this.byId.get(n);
        c && !c.a && ((e = Math.min(e, c.x)), (i = Math.max(i, c.x)), (t = Math.min(t, c.y)), (a = Math.max(a, c.y)));
      }
      if (e > i) {
        this.resetView();
        return;
      }
      const r = this.canvas.clientWidth || 1,
        o = this.canvas.clientHeight || 1;
      this.vx = this.vy = 0;
      this.fly = null;
      this.cam = { x: (e + i) / 2, y: (t + a) / 2, zoom: Math.min(0.12, (r - 56) / (i - e + 1), (o - 56) / (a - t + 1)) };
      this.dirty = !0;
    }
    resize() {
      const e = Math.min(2, window.devicePixelRatio || 1),
        t = this.canvas.clientWidth,
        i = this.canvas.clientHeight;
      ((this.canvas.width = Math.max(1, Math.floor(t * e))),
        (this.canvas.height = Math.max(1, Math.floor(i * e))),
        this.ctx.setTransform(e, 0, 0, e, 0, 0),
        (this.dirty = !0));
    }
    getNode(e) {
      return this.byId.get(e);
    }
    statsFor(e) {
      return nodeStats(e, this.classId, this.allocated.has(e.i), this.attrChoice);
    }
    nodeVisible(e) {
      if (!e.a) return !0;
      if (this.viewMode !== 'asc' && !this.showsAsc()) return !1;
      if (this.ascendancy === 'Witch3b') {
        if (e.a === 'Witch3b') return !0;
        if (e.a === 'Witch3') {
          const t = this.tree.ascendancies.Witch3b?.overrides;
          return !t || !(String(e.i) in t);
        }
        return !1;
      }
      return this.visibleAsc.has(e.a);
    }
    buildGrid() {
      for (const e of this.tree.nodes) {
        const t = `${Math.floor(e.x / ne)}:${Math.floor(e.y / ne)}`,
          i = this.grid.get(t) ?? [];
        (i.push(e.i), this.grid.set(t, i));
      }
    }
    buildStardust() {
      const e = document.createElement('canvas');
      ((e.width = 1024), (e.height = 1024));
      const t = e.getContext('2d'),
        i = ni(20261222),
        a = Math.round(((1024 * 1024) / 1e4) * 14);
      for (let r = 0; r < a; r++) {
        const o = i() * 1024,
          l = i() * 1024,
          n = 0.6 + i() * 1;
        ((t.globalAlpha = 0.04 + i() * 0.08),
          (t.fillStyle = i() < 0.18 ? '#C8A45C' : '#8A8174'),
          t.beginPath(),
          t.arc(o, l, n, 0, Math.PI * 2),
          t.fill());
      }
      return ((t.globalAlpha = 1), e);
    }
    buildAtlas() {
      const e = document.createElement('canvas');
      ((e.width = 1024), (e.height = 512));
      const t = e.getContext('2d'),
        i = (n, c, d) => {
          (t.save(), t.translate(n * 64 + 32, c * 64 + 32), t.scale(2, 2), d(t), t.restore());
        },
        a = (n, c, d) => {
          const h = n.createRadialGradient(0, 0, c * 0.2, 0, 0, Math.min(15.5, c * 2.2));
          (h.addColorStop(0, d),
            h.addColorStop(1, 'rgba(0,0,0,0)'),
            (n.fillStyle = h),
            n.beginPath(),
            n.arc(0, 0, Math.min(15.5, c * 2.2), 0, Math.PI * 2),
            n.fill());
        };
      (i(0, 0, (n) => {
        ((n.strokeStyle = '#3A4658'),
          (n.lineWidth = 2),
          n.beginPath(),
          n.arc(0, 0, 14.6, 0, Math.PI * 2),
          n.stroke(),
          n.beginPath(),
          n.arc(0, 0, 11, 0, Math.PI * 2),
          n.stroke());
      }),
        i(0, 1, (n) => {
          (a(n, 16, 'rgba(227,192,120,.45)'),
            (n.strokeStyle = '#E3C078'),
            (n.lineWidth = 2),
            n.beginPath(),
            n.arc(0, 0, 14.6, 0, Math.PI * 2),
            n.stroke(),
            n.beginPath(),
            n.arc(0, 0, 11, 0, Math.PI * 2),
            n.stroke());
        }),
        i(1, 0, (n) => {
          ((n.fillStyle = '#161410'),
            (n.strokeStyle = '#2A261F'),
            (n.lineWidth = 1),
            n.beginPath(),
            n.arc(0, 0, 5, 0, Math.PI * 2),
            n.fill(),
            n.stroke());
        }),
        i(1, 1, (n) => {
          a(n, 5, 'rgba(227,192,120,.4)');
          const c = n.createRadialGradient(0, 0, 0, 0, 0, 5);
          (c.addColorStop(0, '#F0D79A'),
            c.addColorStop(1, '#C8A45C'),
            (n.fillStyle = c),
            (n.strokeStyle = '#E3C078'),
            n.beginPath(),
            n.arc(0, 0, 5, 0, Math.PI * 2),
            n.fill(),
            n.stroke());
        }));
      const r = (n, c, d) => {
        ((n.strokeStyle = d), (n.lineWidth = 1.4));
        for (const [h, u] of [
          [0, -1],
          [0, 1],
          [-1, 0],
          [1, 0],
        ])
          (n.beginPath(), n.moveTo(h * (c + 1), u * (c + 1)), n.lineTo(h * (c + 4), u * (c + 4)), n.stroke());
      };
      (i(2, 0, (n) => {
        ((n.fillStyle = '#1C1914'),
          (n.strokeStyle = '#3A3228'),
          (n.lineWidth = 1.5),
          n.beginPath(),
          n.arc(0, 0, 9, 0, Math.PI * 2),
          n.fill(),
          n.stroke(),
          r(n, 9, '#4A576C'));
      }),
        i(2, 1, (n) => {
          a(n, 9, 'rgba(227,192,120,.5)');
          const c = n.createRadialGradient(0, 0, 0, 0, 0, 9);
          (c.addColorStop(0, '#F0D79A'),
            c.addColorStop(1, '#C8A45C'),
            (n.fillStyle = c),
            (n.strokeStyle = '#E3C078'),
            (n.lineWidth = 2),
            n.beginPath(),
            n.arc(0, 0, 9, 0, Math.PI * 2),
            n.fill(),
            n.stroke(),
            r(n, 9, '#E3C078'));
        }));
      const o = (n, c) => {
        n.beginPath();
        for (let d = 0; d < 8; d++) {
          const h = Math.PI / 8 + (d * Math.PI) / 4,
            u = Math.cos(h) * c,
            p = Math.sin(h) * c;
          d === 0 ? n.moveTo(u, p) : n.lineTo(u, p);
        }
        n.closePath();
      };
      (i(3, 0, (n) => {
        ((n.fillStyle = '#16130F'), (n.strokeStyle = '#3A3228'), (n.lineWidth = 2), o(n, 14), n.fill(), n.stroke(), o(n, 9), n.stroke());
      }),
        i(3, 1, (n) => {
          (a(n, 14, 'rgba(227,192,120,.55)'),
            (n.fillStyle = '#6B5320'),
            (n.strokeStyle = '#E3C078'),
            (n.lineWidth = 2.5),
            o(n, 14),
            n.fill(),
            n.stroke(),
            o(n, 9),
            n.stroke(),
            (n.fillStyle = '#F0D79A'),
            n.beginPath(),
            n.arc(0, 0, 2.4, 0, Math.PI * 2),
            n.fill());
        }));
      const l = (n, c) => {
        (n.beginPath(), n.moveTo(0, -c), n.lineTo(c, 0), n.lineTo(0, c), n.lineTo(-c, 0), n.closePath());
      };
      return (
        i(4, 0, (n) => {
          ((n.fillStyle = '#141210'),
            (n.strokeStyle = '#3A342C'),
            (n.lineWidth = 1.6),
            l(n, 13),
            n.fill(),
            n.stroke(),
            l(n, 7),
            n.stroke());
        }),
        i(4, 1, (n) => {
          (a(n, 12, 'rgba(227,192,120,.5)'),
            (n.fillStyle = '#3A2E16'),
            (n.strokeStyle = '#F0D79A'),
            (n.lineWidth = 2),
            l(n, 13),
            n.fill(),
            n.stroke(),
            (n.strokeStyle = '#E3C078'),
            l(n, 7),
            n.stroke(),
            (n.fillStyle = '#F4E9C8'),
            l(n, 3.2),
            n.fill());
        }),
        i(5, 0, (n) => {
          ((n.fillStyle = '#1A1618'), (n.strokeStyle = '#3E3450'), n.beginPath(), n.arc(0, 0, 7, 0, Math.PI * 2), n.fill(), n.stroke());
        }),
        i(5, 1, (n) => {
          a(n, 7, 'rgba(160,107,200,.5)');
          const c = n.createRadialGradient(0, 0, 0, 0, 0, 7);
          (c.addColorStop(0, '#C9A0E8'),
            c.addColorStop(1, '#A06BC8'),
            (n.fillStyle = c),
            n.beginPath(),
            n.arc(0, 0, 7, 0, Math.PI * 2),
            n.fill());
        }),
        i(6, 0, (n) => {
          ((n.fillStyle = '#1A1618'),
            (n.strokeStyle = '#3E3450'),
            (n.lineWidth = 1.5),
            n.beginPath(),
            n.arc(0, 0, 10, 0, Math.PI * 2),
            n.fill(),
            n.stroke(),
            r(n, 10, '#5E4A7A'));
        }),
        i(6, 1, (n) => {
          a(n, 10, 'rgba(160,107,200,.5)');
          const c = n.createRadialGradient(0, 0, 0, 0, 0, 10);
          (c.addColorStop(0, '#C9A0E8'),
            c.addColorStop(1, '#A06BC8'),
            (n.fillStyle = c),
            n.beginPath(),
            n.arc(0, 0, 10, 0, Math.PI * 2),
            n.fill(),
            r(n, 10, '#C9A0E8'));
        }),
        i(7, 0, (n) => {
          ((n.strokeStyle = '#3E3450'), (n.lineWidth = 2), n.beginPath(), n.arc(0, 0, 14, 0, Math.PI * 2), n.stroke());
        }),
        i(7, 1, (n) => {
          (a(n, 14, 'rgba(160,107,200,.5)'),
            (n.strokeStyle = '#C9A0E8'),
            (n.lineWidth = 2),
            n.beginPath(),
            n.arc(0, 0, 14, 0, Math.PI * 2),
            n.stroke());
        }),
        e
      );
    }
    spriteIndex(e) {
      const t = this.allocated.has(e.i) ? 1 : 0;
      return e.t === 0
        ? { col: 0, row: t, r: 16 }
        : e.t === 1
          ? { col: 1, row: t, r: 5 }
          : e.t === 2
            ? { col: 2, row: t, r: 9 }
            : e.t === 3
              ? { col: 3, row: t, r: 14 }
              : e.t === 4
                ? { col: 4, row: t, r: 10 }
                : e.t === 5
                  ? { col: 7, row: t, r: 14 }
                  : e.t === 6
                    ? { col: 5, row: t, r: 7 }
                    : { col: 6, row: t, r: 10 };
    }
    drawnRadius(e) {
      const t = Math.max(0.7, Math.min(1.6, this.cam.zoom / 0.03)),
        i = this.spriteIndex(e),
        r = this.allocated.has(e.i) && (e.t === 0 || e.t === 2 || e.t === 3 || e.t === 4 || e.t === 5 || e.t === 7) ? 1.04 : 1;
      return Math.min(ti(e.t, this.cam.zoom) * 2.15, i.r * 2.05 * t * r) / 2;
    }
    screenToWorld(e, t) {
      const i = this.canvas.clientWidth,
        a = this.canvas.clientHeight;
      return { x: (e - i / 2) / this.cam.zoom + this.cam.x, y: (t - a / 2) / this.cam.zoom + this.cam.y };
    }
    worldToScreen(e, t) {
      const i = this.canvas.clientWidth,
        a = this.canvas.clientHeight;
      return { x: (e - this.cam.x) * this.cam.zoom + i / 2, y: (t - this.cam.y) * this.cam.zoom + a / 2 };
    }
    hitTest(e, t) {
      const i = this.screenToWorld(e, t),
        a = Math.floor(i.x / ne),
        r = Math.floor(i.y / ne);
      let o = null,
        l = 22;
      for (let n = a - 1; n <= a + 1; n++)
        for (let c = r - 1; c <= r + 1; c++)
          for (const d of this.grid.get(`${n}:${c}`) ?? []) {
            const h = this.byId.get(d);
            if (!h || !this.nodeVisible(h) || !this.passFilter(h) || !this.inFocusPath(h.i)) continue;
            const u = this.worldToScreen(h.x, h.y),
              p = Math.hypot(u.x - e, u.y - t),
              b = Math.max(this.spriteIndex(h).r + 4, 22);
            p <= b && p < l && ((o = h), (l = p));
          }
      return o;
    }
    passFilter(e) {
      return this.filter === 'all'
        ? !0
        : this.filter === 'keystone'
          ? e.t === 3
          : this.filter === 'jewel'
            ? e.t === 4
            : this.filter === 'notable'
              ? e.t === 2 || e.t === 7
              : this.filter === 'allocated'
                ? this.allocated.has(e.i)
                : this.filter === 'unallocated'
                  ? !this.allocated.has(e.i)
                  : this.filter === 'asc'
                    ? !!e.a
                    : !0;
    }
    bind() {
      const e = this.canvas;
      ((e.style.touchAction = 'none'),
        e.addEventListener('pointerdown', (i) => {
          if (
            (e.setPointerCapture(i.pointerId),
            this.pointers.set(i.pointerId, { x: i.clientX, y: i.clientY }),
            (this.dragging = !0),
            (this.moved = !1),
            (this.lastX = i.clientX),
            (this.lastY = i.clientY),
            (this.vx = 0),
            (this.vy = 0),
            this.pointers.size === 2)
          ) {
            const a = [...this.pointers.values()];
            this.pinchDist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
          }
        }),
        e.addEventListener('pointermove', (i) => {
          const a = e.getBoundingClientRect();
          if (
            (this.pointers.has(i.pointerId) && this.pointers.set(i.pointerId, { x: i.clientX, y: i.clientY }), this.pointers.size === 2)
          ) {
            const r = [...this.pointers.values()],
              o = Math.hypot(r[0].x - r[1].x, r[0].y - r[1].y);
            (this.pinchDist && this.zoomBy(o / this.pinchDist, (r[0].x + r[1].x) / 2 - a.left, (r[0].y + r[1].y) / 2 - a.top),
              (this.pinchDist = o),
              (this.moved = !0));
            return;
          }
          if (this.dragging) {
            const r = i.clientX - this.lastX,
              o = i.clientY - this.lastY;
            (Math.hypot(r, o) > 7 && (this.moved = !0),
              (this.cam.x -= r / this.cam.zoom),
              (this.cam.y -= o / this.cam.zoom),
              (this.vx = -r / this.cam.zoom),
              (this.vy = -o / this.cam.zoom),
              (this.lastX = i.clientX),
              (this.lastY = i.clientY),
              (this.dirty = !0));
          } else if (i.pointerType === 'mouse') {
            const r = this.hitTest(i.clientX - a.left, i.clientY - a.top);
            ((this.hoverId = r?.i ?? null), this.onHover?.(r, i.clientX, i.clientY), (this.dirty = !0));
          }
        }));
      const t = (i) => {
        if ((this.pointers.delete(i.pointerId), this.pointers.size < 2 && (this.pinchDist = 0), !this.moved && this.dragging)) {
          const a = e.getBoundingClientRect(),
            r = this.hitTest(i.clientX - a.left, i.clientY - a.top);
          ((this.selectedId = r?.i ?? null), this.onSelect?.(r));
        }
        ((this.dragging = !1), (this.dirty = !0));
      };
      (e.addEventListener('pointerup', t),
        e.addEventListener('pointercancel', t),
        e.addEventListener(
          'wheel',
          (i) => {
            i.preventDefault();
            const a = e.getBoundingClientRect();
            this.zoomBy(i.deltaY < 0 ? 1.12 : 1 / 1.12, i.clientX - a.left, i.clientY - a.top);
          },
          { passive: !1 },
        ),
        e.addEventListener('dblclick', (i) => {
          const a = e.getBoundingClientRect();
          this.zoomBy(i.shiftKey ? 1 / 1.6 : 1.6, i.clientX - a.left, i.clientY - a.top);
        }),
        window.addEventListener('resize', this.onResize));
    }
    loop = () => {
      if (!this.alive) return;
      this.raf = requestAnimationFrame(this.loop);
      const e = performance.now();
      if (this.fly) {
        const i = Math.min(1, (e - this.fly.t0) / 600),
          a = ri(i);
        ((this.cam.x = this.fly.from.x + (this.fly.to.x - this.fly.from.x) * a),
          (this.cam.y = this.fly.from.y + (this.fly.to.y - this.fly.from.y) * a),
          (this.cam.zoom = this.fly.from.zoom + (this.fly.to.zoom - this.fly.from.zoom) * a),
          (this.dirty = !0),
          i >= 1 && (this.fly = null));
      } else
        !this.dragging &&
          (Math.abs(this.vx) > 0.2 || Math.abs(this.vy) > 0.2) &&
          ((this.cam.x += this.vx), (this.cam.y += this.vy), (this.vx *= 0.92), (this.vy *= 0.92), (this.dirty = !0));
      this.pulseId && e < this.pulseUntil && (this.dirty = !0);
      const t = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? !1;
      (this.viewMode === 'asc' && !t && !document.hidden && e - this.lastAscPaint > 66 && (this.dirty = !0),
        this.dirty && ((this.dirty = !1), this.draw(e)));
    };
    draw(e) {
      const t = this.ctx,
        i = this.canvas.clientWidth,
        a = this.canvas.clientHeight,
        r = Math.min(2, window.devicePixelRatio || 1);
      t.setTransform(r, 0, 0, r, 0, 0);
      const o = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? !1;
      ii(t, i, a, { cx: i / 2, cy: a / 2 }, e, o);
      const l = 1024,
        n = (((-this.cam.x * this.cam.zoom) % l) + l) % l,
        c = (((-this.cam.y * this.cam.zoom) % l) + l) % l;
      (t.save(), (t.globalAlpha = 0.28));
      for (let p = -n; p < i; p += l) for (let b = -c; b < a; b += l) t.drawImage(this.stardust, p, b);
      t.restore();
      const d = this.viewMode === 'asc' ? this.ascDisc : this.astrolabe;
      if (d?.complete && d.naturalWidth) {
        const p = Math.min(i, a) * (this.viewMode === 'asc' ? 0.78 : 0.72);
        (t.save(), (t.globalAlpha = this.viewMode === 'asc' ? 0.42 : 0.35), t.drawImage(d, (i - p) / 2, (a - p) / 2, p, p), t.restore());
      }
      if (((this.ascTitleBox = null), this.viewMode === 'asc')) {
        const p = Math.min(i, a) * 0.78;
        this.ascTitleBox = ai(t, i / 2, a / 2, p / 2);
      }
      const h = t.createRadialGradient(i / 2, a / 2, Math.min(i, a) * 0.35, i / 2, a / 2, Math.max(i, a) * 0.72);
      (h.addColorStop(0, 'rgba(0,0,0,0)'),
        h.addColorStop(1, 'rgba(0,0,0,.42)'),
        (t.fillStyle = h),
        t.fillRect(0, 0, i, a),
        t.save(),
        t.setTransform(
          (window.devicePixelRatio > 2 ? 2 : window.devicePixelRatio || 1) * this.cam.zoom,
          0,
          0,
          (window.devicePixelRatio > 2 ? 2 : window.devicePixelRatio || 1) * this.cam.zoom,
          (window.devicePixelRatio > 2 ? 2 : window.devicePixelRatio || 1) * (i / 2 - this.cam.x * this.cam.zoom),
          (window.devicePixelRatio > 2 ? 2 : window.devicePixelRatio || 1) * (a / 2 - this.cam.y * this.cam.zoom),
        ),
        this.viewMode !== 'asc' && this.drawRings(t),
        this.drawAscRegions(t),
        this.viewMode !== 'asc' && (this.drawEdges(t, !1), this.drawEdges(t, !0), this.drawNodes(t)),
        t.restore());
      const u = Math.min(2, window.devicePixelRatio || 1);
      (t.setTransform(u, 0, 0, u, 0, 0),
        this.viewMode === 'asc' ? this.drawAscLayer(t, e, o) : this.drawLabels(t),
        this.drawPulse(t, e),
        (this.lastAscPaint = e));
    }
    drawAscLayer(e, t, i) {
      const a = Qs(this.canvas, { padT: 58, padR: 16, padB: 22, padL: 14 }),
        r = i ? 0 : t,
        o = this.tree.nodes.filter((f) => f.a && this.nodeVisible(f) && this.passFilter(f)),
        l = new Map();
      for (const f of o) {
        const y = this.worldToScreen(f.x, f.y),
          w = this.allocated.has(f.i),
          C = this.nearAllocated.has(f.i),
          M = f.t === 5,
          _ = f.t === 7 || f.t === 6 || M,
          F = M ? 13 : _ ? 11 : 7,
          L = w && _ ? F * 1.35 : w ? F * 0.8 : _ ? F : F * 0.8;
        l.set(f.i, {
          x: y.x,
          y: y.y,
          r: L,
          state: w ? 'allocated' : C ? 'available' : 'dim',
          glyph: w && (_ || M) ? (M ? 'crown' : f.t === 7 ? 'spark' : 'eye') : w ? 'spark' : null,
          notable: _,
          label: !M && f.t === 7 ? f.n : '',
          isCenter: M,
          ringR: M ? 34 : 0,
        });
      }
      const n = Array.from(l.values()),
        d = n.find((f) => f.isCenter) || { x: this.canvas.clientWidth / 2, y: this.canvas.clientHeight / 2 };
      for (const f of this.tree.edges) {
        const y = l.get(f[0]),
          w = l.get(f[1]);
        if (!y || !w) continue;
        const C = (y.x + w.x) / 2,
          M = (y.y + w.y) / 2,
          _ = { x: C + (d.x - C) * 0.15, y: M + (d.y - M) * 0.15 };
        Js(e, y, w, y.state === 'allocated' && w.state === 'allocated', _);
      }
      for (const f of n) Xs(e, f, r, i);
      const h = n.map((f) => ({ x: f.x - f.r * 1.2 - 4, y: f.y - f.r * 1.45 - 4, w: f.r * 2.4 + 8, h: f.r * 2.9 + 8 })),
        u = n.find((f) => f.isCenter),
        p = this.ascendancyZh || (this.ascendancy ? this.tree.ascendancies[this.ascendancy]?.zh : '') || '';
      if (u && p) tt(e, u, p, h, a, r, i);
      else if (p) {
        const f = this.canvas.clientWidth,
          y = this.canvas.clientHeight;
        tt(e, { x: f / 2, y: y / 2, r: 13, ringR: 34 }, p, h, a, r, i);
      }
      const b = Object.assign({}, a, { hub: d }),
        $ = n.filter((f) => f.label).sort((f, y) => Math.hypot(y.x - d.x, y.y - d.y) - Math.hypot(f.x - d.x, f.y - d.y));
      for (const f of $) gt(e, f.label, f, h, b);
    }
    drawRings(e) {
      const t = Math.max(0, 1 - this.cam.zoom / 0.08);
      if (!(t <= 0.02)) {
        ((e.strokeStyle = `rgba(200,164,92,${0.028 * t})`), (e.lineWidth = 1 / this.cam.zoom));
        for (const i of [8e3, 13e3]) (e.beginPath(), e.arc(0, 0, i, 0, Math.PI * 2), e.stroke());
        e.strokeStyle = `rgba(200,164,92,${0.018 * t})`;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          (e.beginPath(), e.moveTo(Math.cos(a) * 4e3, Math.sin(a) * 4e3), e.lineTo(Math.cos(a) * 15e3, Math.sin(a) * 15e3), e.stroke());
        }
      }
    }
    showsAsc() {
      return this.filter === 'asc' || !!this.byId.get(this.selectedId)?.a;
    }
    drawAscRegions(e) {
      if (!this.showsAsc()) return;
      const t = new Map();
      for (const i of this.tree.nodes) {
        if (!i.a || !this.nodeVisible(i)) continue;
        const a = t.get(i.a) ?? [];
        (a.push(i), t.set(i.a, a));
      }
      if (this.viewMode !== 'asc')
        for (const i of t.values()) {
          let a = 1 / 0,
            r = 1 / 0,
            o = -1 / 0,
            l = -1 / 0;
          for (const d of i) ((a = Math.min(a, d.x)), (r = Math.min(r, d.y)), (o = Math.max(o, d.x)), (l = Math.max(l, d.y)));
          const n = 280,
            c = e.createRadialGradient((a + o) / 2, (r + l) / 2, 40, (a + o) / 2, (r + l) / 2, Math.max(o - a, l - r) * 0.7 + n);
          (c.addColorStop(0, 'rgba(168,112,214,.10)'),
            c.addColorStop(0.55, 'rgba(120,72,168,.04)'),
            c.addColorStop(1, 'rgba(200,164,92,.01)'),
            (e.fillStyle = c),
            this.roundRect(e, a - n, r - n, o - a + n * 2, l - r + n * 2, 180),
            e.fill());
        }
    }
    roundRect(e, t, i, a, r, o) {
      (e.beginPath(),
        e.moveTo(t + o, i),
        e.arcTo(t + a, i, t + a, i + r, o),
        e.arcTo(t + a, i + r, t, i + r, o),
        e.arcTo(t, i + r, t, i, o),
        e.arcTo(t, i, t + a, i, o),
        e.closePath());
    }
    edgeVisible(e) {
      const t = this.byId.get(e[0]),
        i = this.byId.get(e[1]);
      return !!t && !!i && this.nodeVisible(t) && this.nodeVisible(i) && this.passFilter(t) && this.passFilter(i);
    }
    addEdge(e, t) {
      const i = this.byId.get(t[0]),
        a = this.byId.get(t[1]);
      if ((e.moveTo(i.x, i.y), t.length === 2)) {
        e.lineTo(a.x, a.y);
        return;
      }
      const r = t[2],
        o = t[3],
        l = (Math.hypot(i.x - r, i.y - o) + Math.hypot(a.x - r, a.y - o)) / 2,
        n = Math.atan2(i.y - o, i.x - r),
        c = Math.atan2(a.y - o, a.x - r),
        d = (((c - n) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      e.arc(r, o, l, n, c, d > Math.PI);
    }
    drawEdges(e, t) {
      const i = this.tree.edges.filter((a) => {
        if (!this.edgeVisible(a)) return !1;
        const r = this.allocated.has(a[0]) && this.allocated.has(a[1]);
        return !(t !== r || (this.pathOnly && !this.nearAllocated.has(a[0]) && !this.nearAllocated.has(a[1])));
      });
      if (!t) {
        (e.beginPath(), (e.strokeStyle = this.pathOnly ? 'rgba(90,78,58,.05)' : 'rgba(90,78,58,.08)'), (e.lineWidth = 0.6 / this.cam.zoom));
        for (const a of i) this.addEdge(e, a);
        e.stroke();
        return;
      }
      for (const g of [0, 1, 2]) {
        const l = i.filter((n) => this.edgeSet(n) === g);
        l.length && this.drawAllocatedSmooth(e, l, LINES[g]);
      }
    }
    setOf(e) {
      return this.weapon1.has(e) ? 1 : this.weapon2.has(e) ? 2 : 0;
    }
    edgeSet(e) {
      const t = this.setOf(e[0]),
        i = this.setOf(e[1]);
      return t && i && t !== i ? -1 : t || i;
    }
    drawAllocatedSmooth(e, t, o) {
      const i = new Map();
      for (const l of t) (i.has(l[0]) || i.set(l[0], []), i.has(l[1]) || i.set(l[1], []), i.get(l[0]).push(l[1]), i.get(l[1]).push(l[0]));
      const a = new Set();
      for (const [l, n] of i) {
        if (n.length !== 2) continue;
        const c = this.byId.get(l),
          d = this.byId.get(n[0]),
          h = this.byId.get(n[1]);
        if (!c || !d || !h) continue;
        const u = d.x - c.x,
          p = d.y - c.y,
          b = h.x - c.x,
          $ = h.y - c.y,
          f = Math.hypot(u, p) || 1,
          y = Math.hypot(b, $) || 1;
        (u * b + p * $) / (f * y) > -0.82 && a.add(l);
      }
      const r = (l, n) => {
        const c = n.x - l.x,
          d = n.y - l.y,
          h = Math.hypot(c, d) || 1,
          u = Math.min(h * 0.42, 280);
        return { x: l.x + (c / h) * u, y: l.y + (d / h) * u };
      };
      ((e.lineCap = 'round'), (e.lineJoin = 'round'));
      for (const [l, n] of o) {
        (e.beginPath(), (e.strokeStyle = l), (e.lineWidth = n / this.cam.zoom));
        for (const c of t) {
          if (c.length !== 2) {
            this.addEdge(e, c);
            continue;
          }
          const d = this.byId.get(c[0]),
            h = this.byId.get(c[1]),
            u = a.has(d.i) ? r(d, h) : d,
            p = a.has(h.i) ? r(h, d) : h;
          (e.moveTo(u.x, u.y), e.lineTo(p.x, p.y));
        }
        for (const c of a) {
          const d = this.byId.get(c),
            h = i.get(c),
            u = this.byId.get(h[0]),
            p = this.byId.get(h[1]),
            b = r(d, u),
            $ = r(d, p);
          (e.moveTo(b.x, b.y), e.quadraticCurveTo(d.x, d.y, $.x, $.y));
        }
        e.stroke();
      }
    }
    drawNodes(e) {
      const t = this.canvas.clientWidth,
        i = this.canvas.clientHeight;
      for (const a of this.tree.nodes) {
        if (!this.nodeVisible(a) || !this.passFilter(a)) continue;
        const r = this.worldToScreen(a.x, a.y);
        if (r.x < -30 || r.y < -30 || r.x > t + 30 || r.y > i + 30) continue;
        const o = this.allocated.has(a.i),
          l = this.inFocusPath(a.i);
        e.globalAlpha = l ? (o ? 1 : this.pathOnly ? 0.72 : a.t === 1 || a.t === 6 ? 0.42 : 0.55) : 0.05;
        const n = this.spriteIndex(a),
          d = (this.drawnRadius(a) * 2) / this.cam.zoom;
        e.drawImage(this.atlas, n.col * 64 + 1, n.row * 64 + 1, 62, 62, a.x - d / 2, a.y - d / 2, d, d);
        e.globalAlpha = 1;
        this.drawMarks(e, a, d);
      }
    }
    leader(e, t, i) {
      const a = Math.max(i.x, Math.min(t.x, i.x + i.w)),
        r = Math.max(i.y, Math.min(t.y, i.y + i.h));
      if (Math.hypot(a - t.x, r - t.y) < 16) return;
      e.strokeStyle = 'rgba(227,192,120,.6)';
      e.lineWidth = 1;
      e.beginPath();
      e.moveTo(t.x, t.y);
      e.lineTo(a, r);
      e.stroke();
    }
    drawMarks(e, t, i) {
      if (!this.allocated.has(t.i)) return;
      const a = this.setOf(t.i),
        r = 1 / this.cam.zoom;
      if (a) {
        e.strokeStyle = SET_COLOR[a];
        e.lineWidth = 2.2 * r;
        e.beginPath();
        e.arc(t.x, t.y, i * (t.t === 1 ? 0.2 : 0.3) + 1.5 * r, 0, Math.PI * 2);
        e.stroke();
      }
      if (this.mine && t.t !== 0 && t.t !== 5) {
        // 點過的右下角一個綠點，沒點的整圈橘色；拉遠時小點只剩顏色
        const o = t.t === 1 && this.cam.zoom < 0.05, h = this.mine.has(t.i), n = i * (t.t === 1 ? 0.2 : 0.3);
        e.beginPath();
        if (h) {
          const q = o ? 0 : n * 0.72;
          e.arc(t.x + q, t.y + q, (o ? 2.6 : t.t === 1 ? 3.6 : 5) * r, 0, Math.PI * 2);
          e.fillStyle = '#97dba4';
          e.fill();
          e.lineWidth = 1.2 * r;
          e.strokeStyle = '#0d0a08';
        } else {
          e.arc(t.x, t.y, o ? 3.8 * r : n + 3 * r, 0, Math.PI * 2);
          e.lineWidth = (o ? 1.4 : 2.4) * r;
          e.strokeStyle = '#ffb45c';
        }
        e.stroke();
      } else if (this.fresh.has(t.i)) {
        const o = t.t === 1 && this.cam.zoom < 0.05;
        e.strokeStyle = this.freshColor;
        e.lineWidth = (o ? 1.1 : 1.6) * r;
        e.setLineDash(o ? [] : [3.2 * r, 2.6 * r]);
        e.beginPath();
        e.arc(t.x, t.y, o ? 3.6 * r : i * (t.t === 1 ? 0.2 : 0.3) + (this.cam.zoom < 0.05 ? 3 : 5) * r, 0, Math.PI * 2);
        e.stroke();
        e.setLineDash([]);
      }
    }
    drawLabels(e) {
      if (this.cam.zoom < 0.012 && this.viewMode !== 'asc') return;
      ((e.font = '12px "Microsoft JhengHei", "PingFang TC", "Noto Sans CJK TC", sans-serif'),
        (e.textAlign = 'center'),
        (e.textBaseline = 'middle'));
      const t = [];
      for (const d of this.tree.nodes) {
        if (
          !this.nodeVisible(d) ||
          !this.passFilter(d) ||
          !this.allocated.has(d.i) ||
          !this.inFocusPath(d.i) ||
          (this.viewMode === 'asc' && d.t === 5) ||
          (this.viewMode === 'asc' && this.canvas.clientWidth < 520 && d.t !== 7)
        )
          continue;
        const h = this.viewMode === 'asc' ? Math.max(this.cam.zoom, 0.05) : this.cam.zoom,
          u = d.t === 0 || d.t === 2 || d.t === 3;
        (this.viewMode === 'tree' && d.a) ||
          (this.viewMode === 'asc' && !d.a) ||
          ((si(d.t, h) || u || (this.viewMode === 'asc' && (d.t === 6 || d.t === 7))) && t.push(d));
      }
      t.sort((d, h) => {
        const u = (p) => (p.t === 7 || p.t === 3 || p.t === 0 ? 0 : p.t === 2 || p.t === 5 ? ((this.mine ? !this.mine.has(p.i) : this.fresh.has(p.i)) ? 1 : 2) : 3);
        return u(d) - u(h);
      });
      const i = this.viewMode === 'asc' ? (this.canvas.clientWidth < 520 ? 6 : 10) : this.canvas.clientWidth < 520 ? 12 : 24,
        a = [],
        r = this.canvas.clientWidth,
        o = this.canvas.clientHeight;
      this.ascTitleBox && a.push(this.ascTitleBox);
      for (const d of this.tree.nodes) {
        if (!this.nodeVisible(d) || (this.viewMode === 'tree' && d.a) || (this.viewMode === 'asc' && !d.a) || d.t === 1 || d.t === 6)
          continue;
        const h = this.worldToScreen(d.x, d.y);
        if (h.x < -36 || h.y < -36 || h.x > r + 36 || h.y > o + 36 || (!this.allocated.has(d.i) && this.viewMode !== 'asc')) continue;
        const p = this.drawnRadius(d) + (this.viewMode === 'asc' && (d.t === 5 || d.t === 7) ? 10 : 4);
        a.push({ x: h.x - p, y: h.y - p, w: p * 2, h: p * 2 });
      }
      const l = (d) => a.some((h) => d.x < h.x + h.w + 4 && d.x + d.w + 4 > h.x && d.y < h.y + h.h + 4 && d.y + d.h + 4 > h.y),
        n = (d) => d.x >= 8 && d.y >= 8 && d.x + d.w <= r - 8 && d.y + d.h <= o - 8;
      let c = 0;
      for (const d of t) {
        if (c >= i) break;
        const h = this.worldToScreen(d.x, d.y);
        if (h.x < -40 || h.y < -20 || h.x > r + 40 || h.y > o + 20) continue;
        const u = t.filter((k) => k.n === d.n),
          p = d.s?.join('').match(/(\d+)\s*%/);
        let b = d.n;
        if (u.length > 1) {
          const v = [...u].sort((A, E) => A.y - E.y || A.x - E.x).findIndex((A) => A.i === d.i) + 1;
          b = `${d.n}${p ? ` +${p[1]}%` : ''}・${v}`;
        }
        const f = Math.ceil(e.measureText(b).width) + 12,
          y = 18,
          w = this.viewMode === 'asc' ? [34, 52, 70] : [9, 15, 24, 36, 50],
          C = [];
        for (const k of w)
          C.push(
            { o: k, x: h.x - f / 2, y: h.y + k },
            { o: k, x: h.x - f / 2, y: h.y - k - y },
            { o: k, x: h.x + k, y: h.y - y / 2 },
            { o: k, x: h.x - k - f, y: h.y - y / 2 },
            { o: k, x: h.x + k, y: h.y + k },
            { o: k, x: h.x - k - f, y: h.y + k },
            { o: k, x: h.x + k, y: h.y - k - y },
            { o: k, x: h.x - k - f, y: h.y - k - y },
          );
        const M = r / 2,
          _ = o / 2;
        C.sort((k, v) => {
          if (this.viewMode !== 'asc' && k.o !== v.o) return k.o - v.o;
          const A = Math.hypot(k.x + f / 2 - M, k.y + y / 2 - _) - Math.hypot(h.x - M, h.y - _);
          return Math.hypot(v.x + f / 2 - M, v.y + y / 2 - _) - Math.hypot(h.x - M, h.y - _) - A;
        });
        const F = C.find((k) => n({ ...k, w: f, h: y }) && !l({ ...k, w: f, h: y }));
        if (!F) continue;
        const L = { x: F.x, y: F.y, w: f, h: y };
        (a.push(L),
          (c += 1),
          (e.fillStyle = 'rgba(8,10,14,.78)'),
          this.viewMode !== 'asc' && this.leader(e, h, L),
          (e.fillStyle = 'rgba(8,10,14,.82)'),
          (e.strokeStyle = SET_COLOR[this.setOf(d.i)] || 'rgba(227,192,120,.72)'),
          (e.lineWidth = 1),
          e.beginPath(),
          e.roundRect(L.x, L.y, L.w, L.h, 5),
          e.fill(),
          e.stroke(),
          (e.fillStyle = '#F4E9C8'),
          e.fillText(b, L.x + L.w / 2, L.y + L.h / 2 + 0.5));
      }
      e.textBaseline = 'alphabetic';
    }
    drawPulse(e, t) {
      const i = this.pulseId ?? this.selectedId ?? this.hoverId;
      if (!i) return;
      const a = this.byId.get(i);
      if (!a) return;
      const r = this.worldToScreen(a.x, a.y),
        o = this.pulseId === i && t < this.pulseUntil,
        l = o ? (t % 1200) / 1200 : 0;
      ((e.strokeStyle = o ? `rgba(244,233,200,${0.9 - l * 0.5})` : 'rgba(227,192,120,.7)'),
        (e.lineWidth = 2),
        e.beginPath(),
        e.arc(r.x, r.y, 16 + l * 10, 0, Math.PI * 2),
        e.stroke(),
        o && (e.beginPath(), e.arc(r.x, r.y, 22 + l * 12, 0, Math.PI * 2), e.stroke()));
    }
  }

  window.StarMap = StarMap;
  window.StarMap.stats = nodeStats;
})();
