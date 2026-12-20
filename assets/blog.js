/* Serein Blog 页面级交互 — 首页光标光痕 + 加号小球提示 */
(function () {
  'use strict';

  /* 首页光标光痕：沿光标移动轨迹留下一道会淡出的暖光 */
  (function initCursorTrail() {
    if (!document.body || !document.body.classList.contains('page-home')) return;
    if (!window.matchMedia) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var canvas = document.createElement('canvas');
    if (!canvas.getContext) return;
    canvas.className = 'trail-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(canvas, document.body.firstChild);
    var ctx = canvas.getContext('2d');

    var LIFE = 720;
    var MAX_POINTS = 180;
    var width = 0;
    var height = 0;
    var points = [];
    var frameId = 0;
    var core = '255, 250, 236';
    var halo = '255, 196, 110';

    function readPalette() {
      var style = window.getComputedStyle(document.documentElement);
      var nextCore = style.getPropertyValue('--trail-core').trim();
      var nextHalo = style.getPropertyValue('--trail-halo').trim();
      if (nextCore) core = nextCore;
      if (nextHalo) halo = nextHalo;
    }
    readPalette();
    document.addEventListener('serein:themechange', readPalette);

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    function freshness(t, now) {
      var k = 1 - (now - t) / LIFE;
      return k < 0 ? 0 : k > 1 ? 1 : k;
    }

    function draw(now) {
      var n = points.length;
      if (!n) return;
      var head = points[n - 1];
      var headK = freshness(head.t, now);
      var passes = [
        [halo, 11, 2, 0.09, 1.5],
        [halo, 4.5, 1, 0.20, 1.4],
        [core, 1.5, 0.6, 0.95, 1.25]
      ];
      for (var pi = 0; pi < passes.length; pi++) {
        var pass = passes[pi];
        ctx.strokeStyle = 'rgb(' + pass[0] + ')';
        ctx.fillStyle = ctx.strokeStyle;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (var i = 0; i < n; i++) {
          var k = freshness(points[i].t, now);
          if (k <= 0) continue;
          ctx.globalAlpha = pass[3] * Math.pow(k, pass[4]);
          ctx.lineWidth = pass[2] + pass[1] * k;
          ctx.beginPath();
          if (n === 1) {
            ctx.arc(points[0].x, points[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
            ctx.fill();
            continue;
          }
          if (i === 0) {
            ctx.moveTo(points[0].x, points[0].y);
            ctx.lineTo((points[0].x + points[1].x) / 2, (points[0].y + points[1].y) / 2);
          } else if (i === n - 1) {
            ctx.moveTo((points[i - 1].x + points[i].x) / 2, (points[i - 1].y + points[i].y) / 2);
            ctx.lineTo(points[i].x, points[i].y);
          } else {
            ctx.moveTo((points[i - 1].x + points[i].x) / 2, (points[i - 1].y + points[i].y) / 2);
            ctx.quadraticCurveTo(
              points[i].x,
              points[i].y,
              (points[i].x + points[i + 1].x) / 2,
              (points[i].y + points[i + 1].y) / 2
            );
          }
          ctx.stroke();
        }
      }

      if (headK > 0) {
        var radius = 26;
        var glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, radius);
        glow.addColorStop(0, 'rgba(' + core + ', ' + (0.30 * headK).toFixed(3) + ')');
        glow.addColorStop(0.5, 'rgba(' + core + ', ' + (0.09 * headK).toFixed(3) + ')');
        glow.addColorStop(1, 'rgba(' + core + ', 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(head.x, head.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function frame(now) {
      frameId = 0;
      var expired = 0;
      while (expired < points.length && now - points[expired].t > LIFE) expired++;
      if (expired) points.splice(0, expired);
      ctx.clearRect(0, 0, width, height);
      if (!points.length) return;
      draw(now);
      frameId = window.requestAnimationFrame(frame);
    }

    function addPoint(x, y, t) {
      var last = points[points.length - 1];
      if (last) {
        var dx = x - last.x;
        var dy = y - last.y;
        if (dx * dx + dy * dy < 4) {
          last.x = x;
          last.y = y;
          last.t = t;
          return;
        }
      }
      points.push({ x: x, y: y, t: t });
      if (points.length > MAX_POINTS) points.splice(0, points.length - MAX_POINTS);
      if (!frameId) frameId = window.requestAnimationFrame(frame);
    }

    window.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'touch') return;
      var now = performance.now();
      var batch = event.getCoalescedEvents ? event.getCoalescedEvents() : null;
      if (batch && batch.length) {
        for (var i = 0; i < batch.length; i++) {
          addPoint(batch[i].clientX, batch[i].clientY, batch[i].timeStamp || now);
        }
      } else {
        addPoint(event.clientX, event.clientY, event.timeStamp || now);
      }
    }, { passive: true });
  })();

  var add = document.querySelector('[data-bubble-add]');
  var hint = document.querySelector('[data-bubble-hint]');
  if (!add || !hint) return;

  var timer;
  add.addEventListener('click', function (event) {
    hint.textContent = '之后可以从这里添加更多入口。';
    hint.classList.add('is-visible');
    if (event.detail > 0) add.blur();
    window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      hint.classList.remove('is-visible');
    }, 2600);
  });
})();
