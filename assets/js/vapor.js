/* 16-bit backdrop: a stepped aurora skyline drawn once at low resolution and
   scaled up with image-rendering: pixelated, plus a sparse field of twinkling
   square stars. Colors are the polar void palette from extended_head.html.
   Markup lives in layouts/partials/vapor-bg.html. */
(function () {
  var root = document.querySelector('.vapor');
  if (!root) return;
  var sky = root.querySelector('.vapor__sky');
  var stars = root.querySelector('.vapor__stars');
  if (!sky || !stars) return;

  var PX = 6;                 // one "pixel" = 6 device px
  var SKY_RATIO = 0.61;       // sky height as a fraction of the viewport
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Deterministic PRNG so the skyline is stable across reloads.
  function rng(seed) {
    return function () {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function size(canvas) {
    var w = Math.ceil(window.innerWidth / PX);
    var h = Math.ceil((window.innerHeight * SKY_RATIO) / PX);
    canvas.width = w;
    canvas.height = h;
    return { w: w, h: h };
  }

  /* ---------------------------------------------------------------- sky */
  function drawSky() {
    var d = size(sky);
    var w = d.w, h = d.h;
    var ctx = sky.getContext('2d');
    var rand = rng(20251202);
    ctx.clearRect(0, 0, w, h);

    // Aurora ribbons: back to front, each a stepped band of varying thickness.
    var ribbons = [
      { base: 0.30, amp1: 0.09, f1: 0.030, amp2: 0.03, f2: 0.11, thick: 0.10, color: 'rgba(100, 118, 140, 0.45)' },
      { base: 0.24, amp1: 0.08, f1: 0.026, amp2: 0.03, f2: 0.09, thick: 0.09, color: 'rgba(124, 200, 217, 0.22)' },
      { base: 0.18, amp1: 0.07, f1: 0.034, amp2: 0.02, f2: 0.13, thick: 0.07, color: 'rgba(124, 200, 217, 0.34)' },
      { base: 0.13, amp1: 0.05, f1: 0.040, amp2: 0.02, f2: 0.17, thick: 0.045, color: 'rgba(143, 211, 168, 0.30)' }
    ];
    ribbons.forEach(function (r, i) {
      var p1 = i * 1.7, p2 = i * 0.9;
      ctx.fillStyle = r.color;
      for (var x = 0; x < w; x++) {
        var y = r.base * h
          + Math.sin(x * r.f1 + p1) * r.amp1 * h
          + Math.sin(x * r.f2 + p2) * r.amp2 * h;
        var t = r.thick * h * (0.8 + 0.4 * Math.sin(x * 0.05 + p2));
        var top = Math.round(y - t / 2);
        var bot = Math.round(y + t / 2);
        ctx.fillRect(x, top, 1, bot - top);
        // Dither crumbs along the edges for the 16-bit look.
        if (rand() < 0.22) ctx.fillRect(x, top - 1, 1, 1);
        if (rand() < 0.22) ctx.fillRect(x, bot, 1, 1);
      }
    });

    // Haze bands above the horizon.
    var hazes = [
      { from: 0.74, to: 0.80, color: 'rgba(100, 118, 140, 0.22)' },
      { from: 0.80, to: 0.86, color: 'rgba(100, 118, 140, 0.38)' },
      { from: 0.86, to: 0.93, color: 'rgba(229, 86, 106, 0.22)' },
      { from: 0.93, to: 1.00, color: 'rgba(229, 86, 106, 0.34)' }
    ];
    hazes.forEach(function (b) {
      ctx.fillStyle = b.color;
      ctx.fillRect(0, Math.round(b.from * h), w, Math.round((b.to - b.from) * h) + 1);
    });

    // Stepped mountain silhouette, two layers.
    function ridge(baseY, maxH, step, color, seed) {
      var r = rng(seed);
      ctx.fillStyle = color;
      var y = baseY - r() * maxH;
      for (var x = 0; x < w; x += step) {
        y += (r() - 0.5) * maxH * 0.6;
        y = Math.max(baseY - maxH, Math.min(baseY - 1, y));
        ctx.fillRect(x, Math.round(y), step, h - Math.round(y));
      }
    }
    ridge(h * 0.97, h * 0.16, 3, '#0F1520', 7);
    ridge(h, h * 0.11, 2, '#05070B', 11);

    // A pixel "north star" near the upper right, with a sparse orbit of dots.
    var sx = Math.round(w * 0.74), sy = Math.round(h * 0.33);
    ctx.fillStyle = 'rgba(124, 200, 217, 0.55)';
    ctx.fillRect(sx - 7, sy, 15, 1);
    ctx.fillRect(sx, sy - 9, 1, 19);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(sx - 3, sy, 7, 1);
    ctx.fillRect(sx, sy - 4, 1, 9);
    ctx.fillRect(sx - 1, sy - 1, 3, 3);
    var orbit = rng(3);
    for (var k = 0; k < 14; k++) {
      var a = orbit() * Math.PI * 2, rr = 10 + orbit() * 9;
      ctx.fillStyle = k % 3 === 0 ? '#EBCB8B' : 'rgba(230, 238, 242, 0.7)';
      ctx.fillRect(Math.round(sx + Math.cos(a) * rr), Math.round(sy + Math.sin(a) * rr * 0.75), 1, 1);
    }
  }

  /* -------------------------------------------------------------- stars */
  var field = [];
  function seedStars() {
    var d = size(stars);
    var r = rng(99);
    var n = Math.round((d.w * d.h) / 140);
    field = [];
    for (var i = 0; i < n; i++) {
      field.push({
        x: Math.floor(r() * d.w),
        y: Math.floor(r() * d.h * 0.78),
        s: r() < 0.12 ? 2 : 1,
        phase: r() * Math.PI * 2,
        speed: 0.6 + r() * 1.4,
        tint: r() < 0.25 ? '124, 200, 217' : '230, 238, 242'
      });
    }
  }
  var last = 0;
  function drawStars(t) {
    if (!reduced) requestAnimationFrame(drawStars);
    if (t - last < 90 && last !== 0) return; // ~11 fps: steppy, like a sprite sheet
    last = t;
    var ctx = stars.getContext('2d');
    ctx.clearRect(0, 0, stars.width, stars.height);
    var sec = t / 1000;
    for (var i = 0; i < field.length; i++) {
      var s = field[i];
      var a = 0.25 + 0.75 * Math.abs(Math.sin(sec * s.speed + s.phase));
      ctx.fillStyle = 'rgba(' + s.tint + ',' + a.toFixed(2) + ')';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
  }

  function build() {
    drawSky();
    seedStars();
    drawStars(0);
  }
  build();
  if (!reduced) requestAnimationFrame(drawStars);

  var timer;
  window.addEventListener('resize', function () {
    clearTimeout(timer);
    timer = setTimeout(build, 150);
  });
})();
