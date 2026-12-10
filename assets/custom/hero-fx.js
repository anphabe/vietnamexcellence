/* Home cover (VN + EN): a simple, elegant loop that honours the two trophies.
   The key visual stays still; it is shown as two layers (responsive-fix.css §15):
   the background (kv-plate.jpg) and the trophies (kv-trophies.webp) on top.
   - .vnex-halo, between those layers: soft pulses of light running along the
     background's glowing lines (gold and blue), all flowing in towards the podium, one
     after another; and a gentle warm glow on the podium, breathing slowly.
   - .vnex-fx, in front: star glints with a fine horizontal line flash, one at a time,
     on the trophies' stars and edges.
   Nothing moves across the screen. Pauses off-screen / in hidden tabs; skipped for
   reduced motion (the key visual is then simply still). */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var KV_W = 1920, KV_H = 1080;
  // the glowing lines of the background (key-visual px), each listed in the direction the
  // light travels: all of them flow in towards the podium
  var FLOWS = [
    { warm: 1, p: [[60,662],[300,732],[500,812],[700,874],[860,895]] },
    { warm: 1, p: [[90,772],[400,802],[600,844],[820,882]] },
    { warm: 0, p: [[150,500],[400,610],[600,720],[760,795],[950,848],[1080,860]] },
    { warm: 0, p: [[700,1080],[730,1020],[800,950],[920,898],[1080,872]] },
    { warm: 1, p: [[1920,470],[1800,535],[1680,615],[1560,710],[1515,745]] },
    { warm: 1, p: [[1920,620],[1760,690],[1620,750],[1520,785]] },
    { warm: 1, p: [[1920,822],[1740,838],[1600,848],[1520,852]] },
    { warm: 0, p: [[1920,895],[1760,880],[1620,872],[1525,870]] }
  ];
  var FLOW_RUN = 3.2, FLOW_TRAIL = 300;           // seconds per run, trail length (KV px)
  var FLOOR = { x: 1320, y: 935, r: 330 };
  // glint spots: the two stars first and most often, then edges of the trophies
  var GLINTS = [
    { x: 1253, y: 297, k: 1 },   { x: 1451, y: 320, k: 1 },
    { x: 1228, y: 468, k: 0.7 }, { x: 1433, y: 483, k: 0.7 },
    { x: 1253, y: 297, k: 1 },   { x: 1451, y: 320, k: 1 },
    { x: 1239, y: 701, k: 0.75 },{ x: 1433, y: 706, k: 0.75 }
  ];
  var GLINT_EVERY = 2.4, GLINT_LEN = 1.8;          // seconds

  function start() {
    var hero = document.querySelector('.cid-vmjnktGoQX, .cid-vmFIDGv9LO');
    if (!hero || hero.querySelector('.vnex-fx')) return;

    function layer(cls) {
      var c = document.createElement('canvas');
      c.className = cls;
      c.setAttribute('aria-hidden', 'true');
      return c;
    }
    var halo = layer('vnex-halo'), hctx = halo.getContext('2d');
    var front = layer('vnex-fx'), ctx = front.getContext('2d');

    function sprite(stops, size) {
      var n = size || 128, h = n / 2;
      var c = document.createElement('canvas');
      c.width = c.height = n;
      var g = c.getContext('2d');
      var r = g.createRadialGradient(h, h, 0, h, h, h);
      stops.forEach(function (s) { r.addColorStop(s[0], s[1]); });
      g.fillStyle = r; g.fillRect(0, 0, n, n);
      return c;
    }
    var GLOW = sprite([[0, 'rgba(255,250,235,1)'], [0.15, 'rgba(255,228,170,0.65)'], [0.45, 'rgba(240,190,110,0.15)'], [1, 'rgba(230,175,90,0)']]);
    var COOL = sprite([[0, 'rgba(235,245,255,1)'], [0.15, 'rgba(150,200,255,0.65)'], [0.45, 'rgba(70,140,255,0.15)'], [1, 'rgba(40,110,255,0)']]);
    // smooth each line (Catmull-Rom) into evenly spaced points
    FLOWS.forEach(function (f, i) {
      var p = f.p, pts = [];
      for (var k = 0; k < p.length - 1; k++) {
        var a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(p.length - 1, k + 2)];
        for (var j = 0; j < 20; j++) {
          var u = j / 20, u2 = u * u, u3 = u2 * u;
          pts.push([0, 1].map(function (q) {
            return 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u3);
          }));
        }
      }
      pts.push(p[p.length - 1]);
      var len = [0];
      for (var m = 1; m < pts.length; m++) len.push(len[m - 1] + Math.hypot(pts[m][0] - pts[m - 1][0], pts[m][1] - pts[m - 1][1]));
      f.pts = pts; f.len = len; f.L = len[len.length - 1];
      f.period = FLOW_RUN + 2.5 + (i % 3) * 1.3;   // pauses between runs differ per line
      f.ph = (i * 2.3) % f.period;
    });
    function at(f, d) {                             // point at distance d along a line
      var len = f.len, lo = 0, hi = len.length - 1;
      if (d <= 0) return f.pts[0];
      if (d >= f.L) return f.pts[hi];
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (len[mid] < d) lo = mid; else hi = mid; }
      var u = (d - len[lo]) / (len[hi] - len[lo]), a = f.pts[lo], b = f.pts[hi];
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    }
    var STAR = (function () {                       // four-point glint with a long fine line
      var c = document.createElement('canvas'); c.width = 256; c.height = 128;
      var g = c.getContext('2d');
      g.drawImage(GLOW, 96, 32, 64, 64);
      g.globalCompositeOperation = 'lighter';
      function ray(x0, y0, x1, y1, w) {
        var lg = g.createLinearGradient(x0, y0, x1, y1);
        lg.addColorStop(0, 'rgba(255,230,170,0)'); lg.addColorStop(0.5, 'rgba(255,252,240,1)'); lg.addColorStop(1, 'rgba(255,230,170,0)');
        g.fillStyle = lg;
        g.beginPath();
        if (y0 === y1) { g.moveTo(x0, y0); g.lineTo((x0 + x1) / 2, y0 - w); g.lineTo(x1, y1); g.lineTo((x0 + x1) / 2, y0 + w); }
        else { g.moveTo(x0, y0); g.lineTo(x0 + w, (y0 + y1) / 2); g.lineTo(x1, y1); g.lineTo(x0 - w, (y0 + y1) / 2); }
        g.fill();
      }
      ray(0, 64, 256, 64, 1.6);      // fine horizontal line
      ray(128, 16, 128, 112, 2.2);   // short vertical ray
      ray(96, 64, 160, 64, 3);       // bright core cross
      return c;
    })();

    var W = 0, H = 0, DPR = 1, S = 1, OX = 0, OY = 0;
    function X(x) { return OX + x * S; }
    function Y(y) { return OY + y * S; }

    function layout() {
      W = Math.max(1, hero.clientWidth); H = Math.max(1, hero.clientHeight);
      DPR = Math.min(window.devicePixelRatio || 1, 1.5);
      [[halo, hctx, 0.5], [front, ctx, DPR]].forEach(function (l) {
        l[0].width = Math.max(1, Math.round(W * l[2])); l[0].height = Math.max(1, Math.round(H * l[2]));
        l[1].setTransform(l[2], 0, 0, l[2], 0, 0);
      });
      S = Math.max(W / KV_W, H / KV_H);
      OX = (W - KV_W * S) / 2; OY = (H - KV_H * S) / 2;
    }

    var t = 0, last = 0, running = false, visible = true, raf = 0;

    function drawFloor() {
      hctx.globalCompositeOperation = 'source-over';
      hctx.clearRect(0, 0, W, H);
      hctx.globalCompositeOperation = 'lighter';
      // where they stand
      var fe = 0.5 - 0.5 * Math.cos(t * 0.6);
      var fx = X(FLOOR.x), fy = Y(FLOOR.y), fr = FLOOR.r * S;
      hctx.save();
      hctx.translate(fx, fy); hctx.scale(1, 0.22);
      var fg = hctx.createRadialGradient(0, 0, 0, 0, 0, fr);
      fg.addColorStop(0, 'rgba(255,220,150,' + (0.4 + 0.25 * fe) + ')');
      fg.addColorStop(1, 'rgba(255,210,130,0)');
      hctx.fillStyle = fg;
      hctx.fillRect(-fr, -fr, fr * 2, fr * 2);
      hctx.restore();
    }

    // soft pulses of light running along the background's glowing lines
    function drawFlows() {
      hctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < FLOWS.length; i++) {
        var f = FLOWS[i];
        var u = ((t + f.ph) % f.period) / FLOW_RUN;
        if (u >= 1) continue;
        var e = u * u * (3 - 2 * u);                                  // ease in-out
        var head = -FLOW_TRAIL * 0.3 + e * (f.L + FLOW_TRAIL * 0.6);
        var fade = Math.sin(Math.PI * u);
        var spr = f.warm ? GLOW : COOL;
        for (var k = 0; k < 36; k++) {
          var q = k / 35, d = head - q * FLOW_TRAIL;
          if (d < 0 || d > f.L) continue;
          var pt = at(f, d), sz = (k ? 70 : 120) * Math.max(S, 0.6) * (1 - 0.6 * q);
          hctx.globalAlpha = fade * (k ? 0.9 : 1) * Math.pow(1 - q, 1.5);
          hctx.drawImage(spr, X(pt[0]) - sz / 2, Y(pt[1]) - sz / 2, sz, sz);
        }
      }
      hctx.globalAlpha = 1;
    }

    function drawGlints() {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      var n = Math.floor(t / GLINT_EVERY);
      for (var j = n - 1; j <= n; j++) {
        if (j < 0) continue;
        var age = t - j * GLINT_EVERY;
        if (age > GLINT_LEN) continue;
        var p = GLINTS[j % GLINTS.length];
        var e = Math.sin(Math.PI * age / GLINT_LEN);
        e = e * e;                                                 // soft in, soft out
        var sc = Math.max(S, 0.5) * p.k * (0.6 + 0.4 * e);
        var w = 440 * sc, h = 220 * sc;
        ctx.globalAlpha = e;
        ctx.drawImage(STAR, X(p.x) - w / 2, Y(p.y) - h / 2, w, h);
      }
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = 0;
      if (!running) return;
      var dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now; t += dt;
      drawFloor();
      drawFlows();
      drawGlints();
      raf = requestAnimationFrame(frame);
    }

    function update() {
      var should = visible && !document.hidden;
      if (should && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
      else if (!should && running) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
    }

    hero.insertBefore(halo, hero.firstChild);
    hero.appendChild(front);
    hero.classList.add('vnex-layers');
    layout();
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(layout, 150); });
    document.addEventListener('visibilitychange', update);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; update(); }).observe(hero);
    }
    update();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
