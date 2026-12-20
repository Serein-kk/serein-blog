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

  /* 首页左上角：本地时间与天气（天气数据来自 Open-Meteo，免 key） */
  (function initHomeBrief() {
    var widget = document.querySelector('[data-home-brief]');
    if (!widget) return;
    var timeEl = widget.querySelector('[data-brief-time]');
    var dateEl = widget.querySelector('[data-brief-date]');
    var weatherEl = widget.querySelector('[data-brief-weather]');
    var iconEl = widget.querySelector('[data-brief-icon]');
    if (!timeEl || !dateEl || !weatherEl || !iconEl) return;

    var WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    var PLACE_KEY = 'serein-blog:place';
    var WEATHER_KEY = 'serein-blog:weather';
    var WEATHER_TTL = 30 * 60 * 1000;
    var PLACE_TTL = 7 * 24 * 60 * 60 * 1000;
    var SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
    var ICONS = {
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
      moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
      cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/>',
      partly: '<circle cx="8" cy="7.5" r="3"/><path d="M8 2.5v1.5M2.5 7.5H4M3.7 3.2l1 1M12.3 3.2l-1 1"/><path d="M17 19H9.5a4.5 4.5 0 0 1-.7-8.95A5.5 5.5 0 0 1 19 11.5a3.75 3.75 0 0 1-2 7.5Z"/>',
      fog: '<path d="M4 8h16M6 12h12M4 16h16"/>',
      rain: '<path d="M7 15.5a4 4 0 0 1-.7-7.95A5.5 5.5 0 0 1 17.5 9a3.5 3.5 0 0 1 .2 6.5H7Z"/><path d="M8 18.5v2M12 18.5v2.5M16 18.5v2"/>',
      snow: '<path d="M7 15.5a4 4 0 0 1-.7-7.95A5.5 5.5 0 0 1 17.5 9a3.5 3.5 0 0 1 .2 6.5H7Z"/><path d="M8 19v2M7 20h2M12 19.5v2M11 20.5h2M16 19v2M15 20h2"/>',
      storm: '<path d="M7 15a4 4 0 0 1-.7-7.9A5.5 5.5 0 0 1 17.5 8.5a3.5 3.5 0 0 1 .3 6.5H7Z"/><path d="M12.8 17.5 10.8 21h2.6l-1.8 3"/>'
    };

    function pad2(value) {
      return value < 10 ? '0' + value : String(value);
    }

    function renderClock() {
      var now = new Date();
      var hours = pad2(now.getHours());
      var minutes = pad2(now.getMinutes());
      timeEl.textContent = hours + ':' + minutes;
      timeEl.setAttribute(
        'datetime',
        now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate()) + 'T' + hours + ':' + minutes
      );
      dateEl.textContent = pad2(now.getMonth() + 1) + '.' + pad2(now.getDate()) + ' ' + WEEKDAYS[now.getDay()];
    }

    function scheduleClock() {
      window.setTimeout(function () {
        renderClock();
        scheduleClock();
      }, 60000 - (Date.now() % 60000) + 250);
    }

    function storageGet(key) {
      try {
        return JSON.parse(window.localStorage.getItem(key) || 'null');
      } catch (error) {
        return null;
      }
    }

    function storageSet(key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch (error) {
        /* 隐私模式下拿不到 localStorage 也不影响显示 */
      }
    }

    function iconMarkup(name) {
      return SVG_OPEN + (ICONS[name] || ICONS.cloud) + '</svg>';
    }

    function weatherInfo(code, isDay) {
      if (code === 0 || code === 1) return { text: '晴', icon: isDay ? 'sun' : 'moon' };
      if (code === 2) return { text: '多云', icon: isDay ? 'partly' : 'cloud' };
      if (code === 3) return { text: '阴', icon: 'cloud' };
      if (code === 45 || code === 48) return { text: '雾', icon: 'fog' };
      if (code >= 51 && code <= 57) return { text: '小雨', icon: 'rain' };
      if (code >= 61 && code <= 67) return { text: '雨', icon: 'rain' };
      if (code >= 71 && code <= 77) return { text: '雪', icon: 'snow' };
      if (code >= 80 && code <= 82) return { text: '阵雨', icon: 'rain' };
      if (code >= 85 && code <= 86) return { text: '阵雪', icon: 'snow' };
      if (code >= 95 && code <= 99) return { text: '雷雨', icon: 'storm' };
      return { text: '—', icon: 'cloud' };
    }

    function showWeather(record) {
      var info = weatherInfo(record.code, record.isDay);
      weatherEl.textContent = info.text + ' · ' + record.temperature + '°C';
      iconEl.innerHTML = iconMarkup(info.icon);
    }

    function showWeatherError() {
      weatherEl.textContent = '天气不可用';
      iconEl.innerHTML = iconMarkup('cloud');
    }

    function fetchJson(url, timeout) {
      var options = { headers: { Accept: 'application/json' } };
      var timer = 0;
      if (window.AbortController) {
        var controller = new AbortController();
        options.signal = controller.signal;
        timer = window.setTimeout(function () {
          controller.abort();
        }, timeout);
      }
      return window.fetch(url, options).then(
        function (response) {
          if (timer) window.clearTimeout(timer);
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        },
        function (error) {
          if (timer) window.clearTimeout(timer);
          throw error;
        }
      );
    }

    function getPlace() {
      var cached = storageGet(PLACE_KEY);
      var usable = cached && isFinite(cached.latitude) && isFinite(cached.longitude);
      if (usable && Date.now() - cached.at < PLACE_TTL) return Promise.resolve(cached);
      return fetchJson('https://get.geojs.io/v1/ip/geo.json', 8000)
        .then(function (data) {
          var place = {
            latitude: Number(data.latitude),
            longitude: Number(data.longitude),
            city: data.city || '',
            at: Date.now()
          };
          if (!isFinite(place.latitude) || !isFinite(place.longitude)) throw new Error('位置数据不可用');
          storageSet(PLACE_KEY, place);
          return place;
        })
        .catch(function (error) {
          if (usable) return cached;
          throw error;
        });
    }

    function loadWeather() {
      if (!window.fetch) {
        showWeatherError();
        return;
      }
      var cached = storageGet(WEATHER_KEY);
      var usable = cached && typeof cached.temperature === 'number' && typeof cached.code === 'number';
      if (usable) {
        showWeather(cached);
        if (Date.now() - cached.at < WEATHER_TTL) return;
      }
      getPlace()
        .then(function (place) {
          var url =
            'https://api.open-meteo.com/v1/forecast?latitude=' +
            encodeURIComponent(place.latitude.toFixed(4)) +
            '&longitude=' +
            encodeURIComponent(place.longitude.toFixed(4)) +
            '&current=temperature_2m,weather_code,is_day&timezone=auto';
          return fetchJson(url, 9000);
        })
        .then(function (data) {
          var current = data && data.current;
          if (!current) throw new Error('天气数据不可用');
          var temperature = Number(current.temperature_2m);
          var code = Number(current.weather_code);
          if (!isFinite(temperature) || !isFinite(code)) throw new Error('天气数据异常');
          var record = {
            temperature: Math.round(temperature),
            code: code,
            isDay: current.is_day !== 0,
            at: Date.now()
          };
          storageSet(WEATHER_KEY, record);
          showWeather(record);
        })
        .catch(function () {
          if (!usable) showWeatherError();
        });
    }

    renderClock();
    widget.hidden = false;
    scheduleClock();
    loadWeather();
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) renderClock();
    });
  })();

  function copyWithClipboard(text, done) {
    var fallback = function () {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (error) {
        ok = false;
      }
      area.remove();
      return ok;
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        done(true);
      }, function () {
        done(fallback());
      });
    } else {
      done(fallback());
    }
  }

  function resetCopyButton(button) {
    window.clearTimeout(button._copyTimer);
    var idleText = button.getAttribute('data-copy-idle') || '复制';
    var label = button.getAttribute('data-copy-label') || '';
    button.textContent = idleText;
    button.setAttribute('aria-label', label ? '复制' + label : idleText);
    button.classList.remove('is-copied');
  }

  var copyButtons = document.querySelectorAll('[data-copy]');
  Array.prototype.forEach.call(copyButtons, function (button) {
    button.hidden = false;
    button.addEventListener('click', function () {
      var text = button.getAttribute('data-copy') || '';
      copyWithClipboard(text, function (ok) {
        button.textContent = ok ? '已复制' : '复制失败';
        button.setAttribute('aria-label', ok ? '已复制' : '复制失败');
        button.classList.toggle('is-copied', ok);
        window.clearTimeout(button._copyTimer);
        button._copyTimer = window.setTimeout(function () {
          resetCopyButton(button);
        }, 1600);
      });
    });
  });

  var qrButtons = document.querySelectorAll('[data-qr]');
  var qrDialog = document.getElementById('qr-dialog');
  if (qrButtons.length && qrDialog) {
    var qrImage = qrDialog.querySelector('[data-qr-image]');
    var qrTitle = qrDialog.querySelector('[data-qr-title]');
    var qrNote = qrDialog.querySelector('[data-qr-note]');
    var qrLabel = qrDialog.querySelector('[data-qr-label]');
    var qrValue = qrDialog.querySelector('[data-qr-value]');
    var qrCopy = qrDialog.querySelector('[data-copy]');

    if (qrImage && qrTitle && qrNote && qrLabel && qrValue && qrCopy) {
      var openQr = function (button) {
        var label = button.getAttribute('data-qr-label') || '';
        var value = button.getAttribute('data-qr-value') || '';
        qrImage.setAttribute('src', button.getAttribute('data-qr-src') || '');
        qrImage.setAttribute('alt', label + '二维码');
        qrTitle.textContent = label + '二维码';
        qrNote.textContent = button.getAttribute('data-qr-note') || '';
        qrLabel.textContent = label;
        qrValue.textContent = value;
        qrCopy.setAttribute('data-copy', value);
        qrCopy.setAttribute('data-copy-label', label);
        resetCopyButton(qrCopy);
        if (typeof qrDialog.showModal === 'function') {
          if (!qrDialog.open) qrDialog.showModal();
        } else {
          qrDialog.setAttribute('open', '');
        }
      };

      Array.prototype.forEach.call(qrButtons, function (button) {
        button.hidden = false;
        button.addEventListener('click', function () {
          openQr(button);
        });
      });
    }
  }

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
