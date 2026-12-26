/* Serein Blog 页面级交互 — 首页光标光痕 + 加号小球提示 */
(function () {
  'use strict';

  var homeBriefStarted = false;

  /* 首页光标光痕：沿光标移动轨迹留下一道会淡出的暖光 */
  (function initCursorTrail() {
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
      if (!document.body || !document.body.classList.contains('page-home')) return;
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
  function initHomeBrief() {
    if (homeBriefStarted) return;
    var widget = document.querySelector('[data-home-brief]');
    if (!widget) return;
    homeBriefStarted = true;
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
      if (code === 0 || code === 1) return { text: '晴', icon: isDay ? 'sun' : 'moon', kind: 'clear' };
      if (code === 2) return { text: '多云', icon: isDay ? 'partly' : 'cloud', kind: 'partly' };
      if (code === 3) return { text: '阴', icon: 'cloud', kind: 'cloudy' };
      if (code === 45 || code === 48) return { text: '雾', icon: 'fog', kind: 'fog' };
      if (code >= 51 && code <= 57) return { text: '小雨', icon: 'rain', kind: 'rain' };
      if (code >= 61 && code <= 67) return { text: '雨', icon: 'rain', kind: 'rain' };
      if (code >= 71 && code <= 77) return { text: '雪', icon: 'snow', kind: 'snow' };
      if (code >= 80 && code <= 82) return { text: '阵雨', icon: 'rain', kind: 'rain' };
      if (code >= 85 && code <= 86) return { text: '阵雪', icon: 'snow', kind: 'snow' };
      if (code >= 95 && code <= 99) return { text: '雷雨', icon: 'storm', kind: 'storm' };
      return { text: '—', icon: 'cloud', kind: 'unknown' };
    }

    function announceWeather(kind, isDay, wind) {
      try {
        document.dispatchEvent(
          new CustomEvent('serein:weather', {
            detail: {
              kind: kind,
              isDay: isDay !== false,
              wind: isFinite(wind) ? wind : 0
            }
          })
        );
      } catch (error) {
        /* 不支持 CustomEvent 的环境只影响像素树，不影响天气文字 */
      }
    }

    function showWeather(record) {
      var info = weatherInfo(record.code, record.isDay);
      weatherEl.textContent = info.text + ' · ' + record.temperature + '°C';
      iconEl.innerHTML = iconMarkup(info.icon);
      announceWeather(info.kind, record.isDay, record.wind);
    }

    function showWeatherError() {
      weatherEl.textContent = '天气不可用';
      iconEl.innerHTML = iconMarkup('cloud');
      announceWeather('unknown', true, 0);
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
        if (Date.now() - cached.at < WEATHER_TTL && typeof cached.wind === 'number') return;
      }
      getPlace()
        .then(function (place) {
          var url =
            'https://api.open-meteo.com/v1/forecast?latitude=' +
            encodeURIComponent(place.latitude.toFixed(4)) +
            '&longitude=' +
            encodeURIComponent(place.longitude.toFixed(4)) +
            '&current=temperature_2m,weather_code,is_day,wind_speed_10m&wind_speed_unit=kmh&timezone=auto';
          return fetchJson(url, 9000);
        })
        .then(function (data) {
          var current = data && data.current;
          if (!current) throw new Error('天气数据不可用');
          var temperature = Number(current.temperature_2m);
          var code = Number(current.weather_code);
          var wind = Number(current.wind_speed_10m);
          if (!isFinite(temperature) || !isFinite(code)) throw new Error('天气数据异常');
          var record = {
            temperature: Math.round(temperature),
            code: code,
            isDay: current.is_day !== 0,
            wind: isFinite(wind) ? wind : 0,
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
  }

  /* 首页右侧：背景音乐（支持音频文件与 Web Audio 生成曲目，点击后才发声） */
  (function initHomeMusic() {
    var widget = document.querySelector('[data-home-music]');
    if (!widget) return;
    var toggle = widget.querySelector('[data-music-toggle]');
    var stateEl = widget.querySelector('[data-music-state]');
    var titleEl = widget.querySelector('[data-music-title]');
    var artistEl = widget.querySelector('[data-music-artist]');
    var coverEl = widget.querySelector('[data-music-cover]');
    var countEl = widget.querySelector('[data-music-count]');
    if (!toggle || !stateEl || !titleEl || !artistEl || !coverEl) return;
    var AudioCtor = window.AudioContext || window.webkitAudioContext;
    var MUSIC_POSITION_KEY = 'serein-blog:music-position';
    var MUSIC_DRAG_MARGIN = 8;
    var dragState = null;

    function clampMusicPosition(x, y) {
      var maxX = Math.max(MUSIC_DRAG_MARGIN, window.innerWidth - widget.offsetWidth - MUSIC_DRAG_MARGIN);
      var maxY = Math.max(MUSIC_DRAG_MARGIN, window.innerHeight - widget.offsetHeight - MUSIC_DRAG_MARGIN);
      return {
        x: Math.min(Math.max(x, MUSIC_DRAG_MARGIN), maxX),
        y: Math.min(Math.max(y, MUSIC_DRAG_MARGIN), maxY)
      };
    }

    function setMusicPosition(x, y) {
      widget.style.left = Math.round(x) + 'px';
      widget.style.top = Math.round(y) + 'px';
      widget.style.right = 'auto';
      widget.style.bottom = 'auto';
    }

    function saveMusicPosition() {
      var rect = widget.getBoundingClientRect();
      try {
        window.localStorage.setItem(MUSIC_POSITION_KEY, JSON.stringify({
          x: Math.round(rect.left),
          y: Math.round(rect.top)
        }));
      } catch (error) {
        /* 隐身模式或禁用存储时忽略 */
      }
    }

    function readMusicPosition() {
      var raw;
      try {
        raw = window.localStorage.getItem(MUSIC_POSITION_KEY);
      } catch (error) {
        return null;
      }
      if (!raw) return null;
      try {
        var saved = JSON.parse(raw);
        if (!saved || typeof saved.x !== 'number' || typeof saved.y !== 'number' ||
            !isFinite(saved.x) || !isFinite(saved.y)) return null;
        return saved;
      } catch (error) {
        return null;
      }
    }

    function applySavedMusicPosition() {
      var saved = readMusicPosition();
      if (!saved) return;
      var position = clampMusicPosition(saved.x, saved.y);
      setMusicPosition(position.x, position.y);
    }

    function initMusicDrag() {
      widget.addEventListener('pointerdown', function (event) {
        if (event.button !== 0 || event.isPrimary === false) return;
        var target = event.target;
        if (target && target.closest && target.closest('button, a, input, textarea, select, [role="button"]')) return;
        var rect = widget.getBoundingClientRect();
        dragState = {
          pointerId: event.pointerId,
          offsetX: event.clientX - rect.left,
          offsetY: event.clientY - rect.top,
          startX: event.clientX,
          startY: event.clientY,
          moved: false
        };
        event.preventDefault();
      });

      window.addEventListener('pointermove', function (event) {
        if (!dragState || event.pointerId !== dragState.pointerId) return;
        if (!dragState.moved) {
          if (Math.abs(event.clientX - dragState.startX) < 4 &&
              Math.abs(event.clientY - dragState.startY) < 4) return;
          dragState.moved = true;
          widget.classList.add('is-dragging');
        }
        var position = clampMusicPosition(event.clientX - dragState.offsetX, event.clientY - dragState.offsetY);
        setMusicPosition(position.x, position.y);
        event.preventDefault();
      }, { passive: false });

      function finishDrag(event) {
        if (!dragState) return;
        if (event && typeof event.pointerId === 'number' && event.pointerId !== dragState.pointerId) return;
        var moved = dragState.moved;
        dragState = null;
        widget.classList.remove('is-dragging');
        if (moved) saveMusicPosition();
      }

      window.addEventListener('pointerup', finishDrag);
      window.addEventListener('pointercancel', finishDrag);
      window.addEventListener('blur', function () { finishDrag(); });
      window.addEventListener('resize', function () {
        if (!widget.style.left || !widget.style.top) return;
        var x = parseFloat(widget.style.left);
        var y = parseFloat(widget.style.top);
        if (!isFinite(x) || !isFinite(y)) return;
        var position = clampMusicPosition(x, y);
        setMusicPosition(position.x, position.y);
      });

      applySavedMusicPosition();
    }

    var dialog = document.getElementById('music-dialog');
    var toggles = [toggle];
    var dialogToggleLabel = null;
    var nowCover = null;
    var nowTitle = null;
    var nowArtist = null;
    var trackButtons = [];
    if (dialog) {
      var dialogToggle = dialog.querySelector('[data-music-toggle]');
      dialogToggleLabel = dialog.querySelector('[data-music-toggle-label]');
      nowCover = dialog.querySelector('[data-music-now-cover]');
      nowTitle = dialog.querySelector('[data-music-now-title]');
      nowArtist = dialog.querySelector('[data-music-now-artist]');
      if (dialogToggle) toggles.push(dialogToggle);
      trackButtons = Array.prototype.slice.call(dialog.querySelectorAll('[data-music-track]'));
    }

    var CHORD_STEPS = 8;
    var LOOKAHEAD = 3.2;
    var PRESETS = {
      paper: {
        tempo: 66,
        chords: [
          [174.61, 220, 261.63, 329.63, 392],
          [146.83, 174.61, 220, 261.63, 329.63],
          [116.54, 146.83, 174.61, 220, 293.66],
          [130.81, 164.81, 196, 220, 293.66]
        ],
        melody: [
          [4, null, 2, 3, null, 1, 2, null],
          [3, null, 1, 2, null, 0, 1, null],
          [2, null, 4, 3, null, 2, 1, null],
          [3, null, 2, 1, null, 0, null, 2]
        ],
        scale: [349.23, 392, 440, 523.25, 587.33],
        noteWave: 'triangle',
        padFilter: 1300,
        melodyFilter: 2600,
        delayTime: 0.42,
        feedback: 0.26,
        wet: 0.22,
        master: 0.7
      },
      stairs: {
        tempo: 74,
        chords: [
          [130.81, 196, 246.94, 293.66, 329.63],
          [110, 164.81, 196, 246.94, 329.63],
          [87.31, 146.83, 174.61, 220, 261.63],
          [98, 146.83, 196, 246.94, 329.63]
        ],
        melody: [
          [4, null, 3, 2, null, 4, 1, null],
          [2, null, 4, 3, null, 1, 2, null],
          [1, null, 3, 4, null, 2, 1, null],
          [0, null, 2, 3, null, 4, 2, null]
        ],
        scale: [329.63, 392, 440, 493.88, 587.33],
        noteWave: 'sine',
        padFilter: 1600,
        melodyFilter: 3100,
        delayTime: 0.36,
        feedback: 0.22,
        wet: 0.18,
        master: 0.68
      },
      pool: {
        tempo: 58,
        chords: [
          [146.83, 174.61, 220, 261.63, 329.63],
          [116.54, 146.83, 174.61, 220, 293.66],
          [98, 146.83, 174.61, 220, 261.63],
          [110, 146.83, 196, 220, 293.66]
        ],
        melody: [
          [4, null, 2, 1, null, 3, null, 2],
          [3, null, 1, 0, null, 2, 1, null],
          [2, null, 3, 4, null, 1, 0, null],
          [1, null, 0, 2, null, 3, 2, null]
        ],
        scale: [293.66, 349.23, 392, 440, 523.25],
        noteWave: 'sine',
        padFilter: 1100,
        melodyFilter: 2300,
        delayTime: 0.52,
        feedback: 0.3,
        wet: 0.25,
        master: 0.64
      },
      garden: {
        tempo: 78,
        chords: [
          [130.81, 196, 246.94, 293.66, 392],
          [87.31, 146.83, 174.61, 220, 261.63],
          [110, 164.81, 196, 220, 261.63],
          [98, 146.83, 196, 246.94, 329.63]
        ],
        melody: [
          [0, null, 2, 3, null, 4, 2, null],
          [1, null, 3, 2, null, 4, null, 3],
          [2, null, 4, 3, null, 2, 1, null],
          [0, null, 1, 2, null, 3, 4, null]
        ],
        scale: [261.63, 293.66, 329.63, 392, 440],
        noteWave: 'triangle',
        padFilter: 1700,
        melodyFilter: 3200,
        delayTime: 0.34,
        feedback: 0.18,
        wet: 0.16,
        master: 0.66
      }
    };
    var PRESET_ORDER = ['paper', 'stairs', 'pool', 'garden'];
    var tracks = [];
    Array.prototype.forEach.call(trackButtons, function (button) {
      var cover = button.querySelector('.music-item-cover');
      var rawSrc = button.getAttribute('data-music-src') || '';
      var src = rawSrc;
      if (rawSrc) {
        try {
          src = new URL(rawSrc, document.baseURI).href;
        } catch (error) {
          src = rawSrc;
        }
      }
      tracks.push({
        title: button.getAttribute('data-music-title') || '',
        artist: button.getAttribute('data-music-artist') || '',
        preset: button.getAttribute('data-music-preset') || '',
        src: src,
        cover: cover ? cover.innerHTML : ''
      });
    });
    if (!tracks.length) {
      tracks.push({
        title: titleEl.textContent.trim(),
        artist: artistEl.textContent.trim(),
        preset: 'paper',
        src: '',
        cover: coverEl.innerHTML
      });
    }
    var activeIndex = 0;
    var activePreset = PRESETS.paper;
    var ctx = null;
    var master = null;
    var padBus = null;
    var melodyBus = null;
    var timer = 0;
    var nextTime = 0;
    var step = 0;
    var playing = false;
    var audioEl = null;

    function stepDuration() {
      return 60 / activePreset.tempo / 2;
    }

    function twoDigits(value) {
      return value < 10 ? '0' + value : String(value);
    }

    function presetFor(track, index) {
      return PRESETS[track.preset] || PRESETS[PRESET_ORDER[index % PRESET_ORDER.length]] || PRESETS.paper;
    }

    function updateState(state, active) {
      stateEl.textContent = state;
      Array.prototype.forEach.call(toggles, function (button) {
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
        button.setAttribute('aria-label', active ? '暂停背景音乐' : '播放背景音乐');
      });
      if (dialogToggleLabel) dialogToggleLabel.textContent = active ? '暂停' : '播放';
      widget.classList.toggle('is-playing', active);
      if (dialog) dialog.classList.toggle('is-playing', active);
    }

    function applyCurrent(index) {
      activeIndex = index;
      var track = tracks[index] || tracks[0];
      activePreset = presetFor(track, index);
      titleEl.textContent = track.title;
      artistEl.textContent = track.artist;
      if (track.cover) {
        coverEl.innerHTML = track.cover;
        if (nowCover) nowCover.innerHTML = track.cover;
      }
      if (countEl) countEl.textContent = twoDigits(index + 1) + ' / ' + twoDigits(tracks.length);
      if (nowTitle) nowTitle.textContent = track.title;
      if (nowArtist) nowArtist.textContent = track.artist;
      Array.prototype.forEach.call(trackButtons, function (button, buttonIndex) {
        var isActive = buttonIndex === index;
        button.classList.toggle('is-active', isActive);
        if (isActive) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
    }

    function openMusicDialog() {
      if (!dialog) return;
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }

    function createMix(audio, preset) {
      var masterGain = audio.createGain();
      masterGain.gain.setValueAtTime(0.0001, audio.currentTime);
      masterGain.gain.linearRampToValueAtTime(preset.master, audio.currentTime + 0.9);

      var compressor = audio.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 20;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.25;
      masterGain.connect(compressor);
      compressor.connect(audio.destination);

      var padFilter = audio.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = preset.padFilter;
      padFilter.Q.value = 0.5;
      padFilter.connect(masterGain);

      var melodyFilter = audio.createBiquadFilter();
      melodyFilter.type = 'lowpass';
      melodyFilter.frequency.value = preset.melodyFilter;
      melodyFilter.Q.value = 0.5;
      melodyFilter.connect(masterGain);

      var delay = audio.createDelay(1.5);
      delay.delayTime.value = preset.delayTime;
      var feedback = audio.createGain();
      feedback.gain.value = preset.feedback;
      var delayTone = audio.createBiquadFilter();
      delayTone.type = 'lowpass';
      delayTone.frequency.value = 1800;
      var wet = audio.createGain();
      wet.gain.value = preset.wet;

      var padSend = audio.createGain();
      padSend.gain.value = 0.22;
      padSend.connect(delay);
      var melodySend = audio.createGain();
      melodySend.gain.value = 0.5;
      melodySend.connect(delay);
      delay.connect(delayTone);
      delayTone.connect(feedback);
      feedback.connect(delay);
      delayTone.connect(wet);
      wet.connect(masterGain);

      var pBus = audio.createGain();
      pBus.connect(padFilter);
      pBus.connect(padSend);
      var mBus = audio.createGain();
      mBus.connect(melodyFilter);
      mBus.connect(melodySend);

      return { master: masterGain, padBus: pBus, melodyBus: mBus };
    }

    function schedulePad(freqs, when) {
      var hold = stepDuration() * CHORD_STEPS;
      var attack = 1.5;
      var release = 2.0;
      var peak = 0.10 / Math.sqrt(freqs.length);
      for (var i = 0; i < freqs.length; i++) {
        var at = when + i * 0.04;
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = i < 2 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freqs[i], at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.linearRampToValueAtTime(peak, at + attack);
        gain.gain.setValueAtTime(peak, at + hold);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + hold + release);
        osc.connect(gain);
        gain.connect(padBus);
        osc.start(at);
        osc.stop(at + hold + release + 0.1);
      }
    }

    function scheduleNote(freq, when) {
      var osc = ctx.createOscillator();
      var sub = ctx.createOscillator();
      var subGain = ctx.createGain();
      var gain = ctx.createGain();
      osc.type = activePreset.noteWave || 'triangle';
      osc.frequency.setValueAtTime(freq, when);
      sub.type = 'sine';
      sub.frequency.setValueAtTime(freq * 2, when);
      subGain.gain.value = 0.12;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(0.08, when + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 2.4);
      osc.connect(gain);
      sub.connect(subGain);
      subGain.connect(gain);
      gain.connect(melodyBus);
      osc.start(when);
      sub.start(when);
      osc.stop(when + 2.5);
      sub.stop(when + 2.5);
    }

    function scheduleStep(index, when) {
      var chordIndex = Math.floor(index / CHORD_STEPS) % activePreset.chords.length;
      var within = index % CHORD_STEPS;
      if (within === 0) schedulePad(activePreset.chords[chordIndex], when);
      var note = activePreset.melody[chordIndex][within];
      if (note !== null && note !== undefined) scheduleNote(activePreset.scale[note], when);
    }

    function tick() {
      if (!ctx) return;
      if (nextTime < ctx.currentTime - 1) nextTime = ctx.currentTime + 0.05;
      var stepSize = stepDuration();
      var guard = 0;
      while (nextTime < ctx.currentTime + LOOKAHEAD && guard < 40) {
        scheduleStep(step, nextTime);
        nextTime += stepSize;
        step += 1;
        guard += 1;
      }
    }

    function stopTrack() {
      if (!audioEl) return;
      var el = audioEl;
      audioEl = null;
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch (error) {
        /* 已释放或浏览器不支持 */
      }
    }

    function handleTrackEnded() {
      if (!playing || !audioEl) return;
      var track = tracks[activeIndex] || tracks[0];
      if (!track || !track.src || tracks.length < 2) {
        try {
          audioEl.currentTime = 0;
          var replay = audioEl.play();
          if (replay && replay.catch) replay.catch(function () {});
        } catch (error) {
          /* 忽略单曲重播失败 */
        }
        return;
      }
      stopTrack();
      applyCurrent((activeIndex + 1) % tracks.length);
      try {
        startAudio();
      } catch (error) {
        playing = false;
        updateState('NO AUDIO', false);
      }
    }

    function handleTrackError() {
      if (!audioEl) return;
      playing = false;
      updateState('NO AUDIO', false);
    }

    function startAudio() {
      var track = tracks[activeIndex] || tracks[0];
      if (track && track.src) {
        if (audioEl && audioEl._trackIndex !== activeIndex) stopTrack();
        if (!audioEl) {
          audioEl = new window.Audio();
          audioEl.preload = 'metadata';
          audioEl.src = track.src;
          audioEl._trackIndex = activeIndex;
          audioEl.addEventListener('ended', handleTrackEnded);
          audioEl.addEventListener('error', handleTrackError);
        }
        var expected = audioEl;
        var playPromise = audioEl.play();
        if (playPromise && playPromise.catch) {
          playPromise.catch(function (error) {
            if (audioEl !== expected) return;
            if (error && error.name === 'AbortError') return;
            handleTrackError();
          });
        }
        return;
      }
      if (!AudioCtor) throw new Error('AudioContext unavailable');
      var audio = new AudioCtor();
      var mix = createMix(audio, activePreset);
      ctx = audio;
      master = mix.master;
      padBus = mix.padBus;
      melodyBus = mix.melodyBus;
      step = 0;
      nextTime = audio.currentTime + 0.18;
      if (audio.state === 'suspended' && audio.resume) {
        var resumed = audio.resume();
        if (resumed && resumed.catch) resumed.catch(function () {});
      }
      tick();
      timer = window.setInterval(tick, 300);
    }

    function stopAudio() {
      stopTrack();
      window.clearInterval(timer);
      timer = 0;
      playing = false;
      var audio = ctx;
      var gain = master;
      ctx = null;
      master = null;
      padBus = null;
      melodyBus = null;
      if (!audio) return;
      try {
        if (gain) {
          var now = audio.currentTime;
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
          gain.gain.linearRampToValueAtTime(0.0001, now + 0.15);
        }
      } catch (error) {
        /* 浏览器不支持自动化参数时直接关闭 */
      }
      window.setTimeout(function () {
        try {
          audio.close();
        } catch (error) {
          /* 已关闭或不可用 */
        }
      }, 200);
    }

    function playAudio() {
      if (playing) return;
      playing = true;
      updateState('PLAYING', true);
      try {
        startAudio();
      } catch (error) {
        playing = false;
        stopTrack();
        if (ctx && ctx.close) ctx.close();
        ctx = null;
        master = null;
        padBus = null;
        melodyBus = null;
        window.clearInterval(timer);
        timer = 0;
        updateState('NO AUDIO', false);
        Array.prototype.forEach.call(toggles, function (button) {
          button.disabled = true;
          button.setAttribute('aria-label', '当前浏览器无法播放音乐');
        });
      }
    }

    function pauseAudio() {
      if (!playing) return;
      if (audioEl) {
        audioEl.pause();
        playing = false;
        updateState('PAUSED', false);
        return;
      }
      stopAudio();
      updateState('PAUSED', false);
    }

    function togglePlayback() {
      if (playing) pauseAudio();
      else playAudio();
    }

    Array.prototype.forEach.call(toggles, function (button) {
      button.addEventListener('click', togglePlayback);
    });

    Array.prototype.forEach.call(trackButtons, function (button, index) {
      button.addEventListener('click', function () {
        if (index === activeIndex) {
          if (!playing) playAudio();
          return;
        }
        stopAudio();
        applyCurrent(index);
        playAudio();
      });
    });

    Array.prototype.forEach.call(widget.querySelectorAll('[data-music-open]'), function (button) {
      button.addEventListener('click', openMusicDialog);
    });

    applyCurrent(0);
    updateState('READY', false);
    widget.hidden = false;
    initMusicDrag();
  })();

  var lastTreeWeather = null;
  var treeWeatherEventsBound = false;
  var treeMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function initSpaceTree() {
    function windLevel(speed) {
      if (typeof speed !== 'number' || !isFinite(speed)) return 'calm';
      if (speed >= 38) return 'gale';
      if (speed >= 20) return 'windy';
      if (speed >= 8) return 'breeze';
      return 'calm';
    }

    function applyWeather(tree, detail) {
      if (!tree) return;
      detail = detail || {};
      tree.setAttribute('data-weather', detail.kind || 'unknown');
      tree.setAttribute('data-day', detail.isDay === false ? 'night' : 'day');
      tree.setAttribute('data-wind', windLevel(detail.wind));
    }

    function initInteraction(tree) {
      if (tree.getAttribute('data-tree-ready') === 'true') return;
      tree.setAttribute('data-tree-ready', 'true');
      if (treeMotionQuery && treeMotionQuery.matches) return;

      var drag = null;
      var pokeTimer = 0;

      function setPull(deg) {
        tree.style.setProperty('--tree-pull-r', deg.toFixed(2) + 'deg');
      }

      function poke(clientX) {
        var rect = tree.getBoundingClientRect();
        var dir = clientX < rect.left + rect.width / 2 ? 1 : -1;
        tree.style.setProperty('--tree-poke-r', (dir * 5.5) + 'deg');
        tree.classList.remove('is-poked');
        void tree.offsetWidth;
        tree.classList.add('is-poked');
        window.clearTimeout(pokeTimer);
        pokeTimer = window.setTimeout(function () {
          tree.classList.remove('is-poked');
        }, 820);
      }

      function endDrag(event) {
        if (!drag || event.pointerId !== drag.id) return;
        var moved = drag.moved;
        var id = drag.id;
        drag = null;
        if (tree.releasePointerCapture) {
          try {
            tree.releasePointerCapture(id);
          } catch (error) {
            /* 指针已被释放 */
          }
        }
        tree.classList.remove('is-pulling');
        setPull(0);
        if (!moved) poke(event.clientX);
      }

      tree.addEventListener('pointerdown', function (event) {
        if (event.button && event.button !== 0) return;
        var target = event.target;
        if (!target || !target.closest || !target.closest('.tree-photo-tree')) return;
        window.clearTimeout(pokeTimer);
        tree.classList.remove('is-poked');
        drag = {
          id: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          width: tree.getBoundingClientRect().width || 1,
          moved: false
        };
        if (tree.setPointerCapture) {
          try {
            tree.setPointerCapture(event.pointerId);
          } catch (error) {
            /* 指针捕获不可用时仍可拖拽 */
          }
        }
      });

      tree.addEventListener('pointermove', function (event) {
        if (!drag || event.pointerId !== drag.id) return;
        var dx = event.clientX - drag.startX;
        var dy = event.clientY - drag.startY;
        if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 6) {
          drag.moved = true;
          tree.classList.add('is-pulling');
        }
        if (drag.moved) {
          setPull(Math.max(-10, Math.min(10, (dx / drag.width) * 34)));
        }
      });

      tree.addEventListener('pointerup', endDrag);
      tree.addEventListener('pointercancel', function (event) {
        if (!drag || event.pointerId !== drag.id) return;
        drag = null;
        tree.classList.remove('is-pulling');
        setPull(0);
      });
      tree.addEventListener('pointerleave', function () {
        if (!drag) tree.style.removeProperty('--tree-pull-r');
      });
    }

    if (!treeWeatherEventsBound) {
      treeWeatherEventsBound = true;
      document.addEventListener('serein:weather', function (event) {
        lastTreeWeather = event.detail || null;
        var trees = document.querySelectorAll('[data-space-tree]');
        Array.prototype.forEach.call(trees, function (tree) {
          applyWeather(tree, lastTreeWeather);
        });
      });
    }

    var trees = document.querySelectorAll('[data-space-tree]');
    Array.prototype.forEach.call(trees, function (tree) {
      initInteraction(tree);
      if (lastTreeWeather) applyWeather(tree, lastTreeWeather);
    });
  }

  function initHomeQuote() {
    var host = document.querySelector('[data-home-quote]');
    var data = document.getElementById('yasu-quotes-data');
    if (!host || !data) return;

    var quotes;
    try {
      quotes = JSON.parse(data.textContent || '[]');
    } catch (error) {
      return;
    }
    if (!Array.isArray(quotes)) return;
    quotes = quotes.filter(function (quote) {
      return quote && typeof quote.text === 'string' && quote.text.trim();
    });
    if (!quotes.length) {
      host.hidden = true;
      return;
    }

    var textEl = host.querySelector('[data-home-quote-text]');
    var sourceEl = host.querySelector('[data-home-quote-source]');
    var stageEl = host.querySelector('[data-home-quote-stage]') || (textEl ? textEl.parentNode : null);
    if (!textEl || !sourceEl || !stageEl) return;

    var current = 0;
    var switching = false;
    var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    function prefersReducedMotion() {
      return !!(motionQuery && motionQuery.matches);
    }

    function quoteSourceText(quote) {
      var author = quote.author ? '— ' + quote.author : '';
      var source = quote.source || '';
      return (author + (author && source ? ' ' : '') + source).trim();
    }

    function paint(index) {
      var quote = quotes[index];
      if (!quote) return;
      textEl.textContent = quote.text;
      var meta = quoteSourceText(quote);
      sourceEl.textContent = meta;
      sourceEl.hidden = !meta;
    }

    function nextIndex() {
      if (quotes.length < 2) return current;
      var index = current;
      while (index === current) {
        index = Math.floor(Math.random() * quotes.length);
      }
      return index;
    }

    function vaporSupported() {
      if (prefersReducedMotion()) return false;
      if (!window.HTMLCanvasElement) return false;
      try {
        var probe = document.createElement('canvas');
        return !!(probe.getContext && probe.getContext('2d'));
      } catch (error) {
        return false;
      }
    }

    function createVapor() {
      var canvas = document.createElement('canvas');
      canvas.className = 'home-quote-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      stageEl.appendChild(canvas);
      var ctx = canvas.getContext('2d');
      if (!ctx) {
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        return null;
      }

      var width = 1;
      var height = 1;
      var dpr = 1;
      var topPad = 0;
      var active = false;
      var built = false;
      var running = false;
      var pendingResize = false;
      var rafId = 0;
      var lastTime = 0;
      var elapsed = 0;
      var core = [];
      var outgoing = [];
      var wisps = [];
      var points = [];
      var colors = { ink: '#1c2430', orange: '#f97316' };
      var maxParticles = 2200;
      var sizeMin = 1.3;
      var sizeMax = 2.1;
      var LEVELS = 16;
      var buckets = [];
      var i;
      for (i = 0; i < LEVELS * 2; i++) buckets.push([]);

      host.classList.add('is-vapor');

      function readFont() {
        var style = window.getComputedStyle(textEl);
        var size = parseFloat(style.fontSize) || 24;
        var lineHeight = parseFloat(style.lineHeight);
        if (!lineHeight || !isFinite(lineHeight)) lineHeight = size * 1.6;
        return {
          string: (style.fontStyle || 'normal') + ' ' + (style.fontWeight || '400') + ' ' + size + 'px ' + style.fontFamily,
          size: size,
          lineHeight: lineHeight,
          letterSpacing: parseFloat(style.letterSpacing) || 0
        };
      }

      function readColors() {
        var style = window.getComputedStyle(textEl);
        if (style.color) colors.ink = style.color;
        var orange = window.getComputedStyle(host).getPropertyValue('--orange').trim();
        if (orange) colors.orange = orange;
      }

      function isHome() {
        return !!(document.body && document.body.classList.contains('page-home') && !document.hidden);
      }

      function resizeCanvas() {
        if (!active) return false;
        var stageRect = stageEl.getBoundingClientRect();
        var rect = canvas.getBoundingClientRect();
        var nextWidth = Math.max(1, Math.round(rect.width));
        var nextHeight = Math.max(1, Math.round(rect.height));
        var nextDpr = Math.min(window.devicePixelRatio || 1, 2);
        var changed = nextWidth !== width || nextHeight !== height || nextDpr !== dpr;
        width = nextWidth;
        height = nextHeight;
        dpr = nextDpr;
        topPad = stageRect.top - rect.top;
        if (changed) {
          canvas.width = Math.round(width * dpr);
          canvas.height = Math.round(height * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        maxParticles = width < 640 ? 1800 : 3600;
        sizeMin = width < 640 ? 1.0 : 1.25;
        sizeMax = width < 640 ? 1.6 : 1.9;
        return changed;
      }

      function wrapLines(context, text, maxWidth) {
        var lines = [];
        var paragraphs = String(text).split(/\r?\n/);
        for (var p = 0; p < paragraphs.length; p++) {
          var chars = paragraphs[p];
          var line = '';
          for (var c = 0; c < chars.length; c++) {
            var test = line + chars.charAt(c);
            if (line && context.measureText(test).width > maxWidth) {
              lines.push(line);
              line = chars.charAt(c);
            } else {
              line = test;
            }
          }
          lines.push(line);
        }
        return lines;
      }

      function sample() {
        var font = readFont();
        var stageHeight = stageEl.getBoundingClientRect().height;
        var maxWidth = Math.max(60, stageEl.getBoundingClientRect().width - 4);
        var image = document.createElement('canvas');
        image.width = Math.max(1, Math.round(width));
        image.height = Math.max(1, Math.round(height));
        var octx = image.getContext('2d', { willReadFrequently: true });
        if (!octx) return [];
        octx.clearRect(0, 0, image.width, image.height);
        octx.font = font.string;
        if ('letterSpacing' in octx) octx.letterSpacing = font.letterSpacing + 'px';
        var lines = wrapLines(octx, textEl.textContent || '', maxWidth);
        var total = lines.length * font.lineHeight;
        var centerY = topPad + stageHeight / 2;
        var startY = centerY - total / 2 + font.lineHeight / 2;
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';
        octx.fillStyle = '#ffffff';
        for (var l = 0; l < lines.length; l++) {
          octx.fillText(lines[l], width / 2, startY + l * font.lineHeight);
        }
        var pixels = octx.getImageData(0, 0, image.width, image.height).data;
        var found = [];
        var step = 1;
        for (var y = 0; y < image.height; y += step) {
          for (var x = 0; x < image.width; x += step) {
            if (pixels[(y * image.width + x) * 4 + 3] > 100) {
              found.push({ x: x, y: y });
            }
          }
        }
        if (found.length > maxParticles) {
          var ratio = found.length / maxParticles;
          var limited = [];
          for (var n = 0; n < maxParticles; n++) {
            limited.push(found[Math.floor(n * ratio)]);
          }
          found = limited;
        }
        points = found;
        return found;
      }

      function makeParticle(point, animate) {
        var particle = {
          tx: point.x,
          ty: point.y,
          x: point.x,
          y: point.y,
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          alpha: animate ? 0 : 0.92,
          accent: Math.random() < 0.07,
          phase: Math.random() * Math.PI * 2,
          speed: 0.45 + Math.random() * 0.75,
          noise: 0.45 + Math.random() * 0.85,
          age: animate ? 0 : 2,
          delay: animate ? Math.random() * 0.35 : 0,
          entering: animate
        };
        if (animate) {
          particle.x = point.x + (Math.random() * 2 - 1) * width * 0.22;
          particle.y = point.y + (0.15 + Math.random() * 0.35) * height;
        }
        return particle;
      }

      function makeWisp() {
        var seed = points.length ? points[Math.floor(Math.random() * points.length)] : { x: width / 2, y: height / 2 };
        return {
          x: seed.x + (Math.random() * 2 - 1) * 16,
          y: seed.y + (Math.random() * 2 - 1) * 12,
          vx: (Math.random() * 2 - 1) * 5,
          vy: -(5 + Math.random() * 15),
          size: 0.9 + Math.random() * 1.8,
          alpha: 0,
          age: Math.random() * 1.2,
          life: 1.1 + Math.random() * 1.5,
          phase: Math.random() * Math.PI * 2,
          accent: Math.random() < 0.12
        };
      }

      function buildCore(animate) {
        var found = sample();
        var next = [];
        for (var k = 0; k < found.length; k++) next.push(makeParticle(found[k], animate));
        core = next;
        var count = Math.min(150, Math.max(24, Math.round(next.length * 0.06)));
        var nextWisps = [];
        for (var w = 0; w < count; w++) nextWisps.push(makeWisp());
        wisps = nextWisps;
      }

      function settle() {
        buildCore(false);
        outgoing = [];
        built = true;
      }

      function change() {
        if (!active) return;
        var old = core;
        outgoing = [];
        for (var k = 0; k < old.length; k++) {
          var p = old[k];
          outgoing.push({
            x: p.x,
            y: p.y,
            size: p.size,
            alpha: p.alpha || 0.92,
            accent: p.accent,
            vx: (Math.random() * 2 - 1) * 46,
            vy: -(16 + Math.random() * 48),
            phase: p.phase,
            fade: 0.55 + Math.random() * 0.5
          });
        }
        resizeCanvas();
        buildCore(true);
        built = true;
      }

      function update(dt) {
        var k;
        var p;
        for (k = 0; k < core.length; k++) {
          p = core[k];
          p.age += dt;
          if (p.age < p.delay) continue;
          var alphaEase = 1 - Math.pow(0.955, dt * 60);
          p.alpha += (0.94 - p.alpha) * alphaEase;
          var pull;
          if (p.entering) {
            pull = 1 - Math.pow(0.90, dt * 60);
            if (p.age > 1.8) p.entering = false;
          } else {
            pull = 1 - Math.pow(0.972, dt * 60);
          }
          var swayX = Math.sin(elapsed * p.speed + p.phase) * p.noise;
          var swayY = Math.cos(elapsed * p.speed * 0.83 + p.phase * 1.7) * p.noise * 0.7;
          p.x += (p.tx + swayX - p.x) * pull;
          p.y += (p.ty + swayY - p.y) * pull;
        }
        for (k = outgoing.length - 1; k >= 0; k--) {
          p = outgoing[k];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx += Math.sin(elapsed * 1.3 + p.phase) * 20 * dt;
          p.vy -= 10 * dt;
          p.alpha -= p.fade * dt;
          p.size += 0.35 * dt;
          if (p.alpha <= 0.01) outgoing.splice(k, 1);
        }
        for (k = 0; k < wisps.length; k++) {
          p = wisps[k];
          p.age += dt;
          if (p.age > p.life) {
            wisps[k] = makeWisp();
            continue;
          }
          p.x += (p.vx + Math.sin(elapsed * 1.1 + p.phase) * 6) * dt;
          p.y += p.vy * dt;
          p.alpha = Math.sin(Math.PI * (p.age / p.life)) * 0.28;
        }
      }

      function addToBucket(p) {
        if (p.alpha <= 0.01) return;
        var level = Math.max(0, Math.min(LEVELS - 1, Math.floor(p.alpha * LEVELS)));
        var index = (p.accent ? LEVELS : 0) + level;
        buckets[index].push(p);
      }

      function drawBuckets() {
        for (var b = 0; b < buckets.length; b++) {
          var bucket = buckets[b];
          if (!bucket.length) continue;
          var accent = b >= LEVELS;
          var level = b % LEVELS;
          ctx.fillStyle = accent ? colors.orange : colors.ink;
          ctx.globalAlpha = (level + 1) / LEVELS;
          for (var k = 0; k < bucket.length; k++) {
            var p = bucket[k];
            var s = p.size;
            ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
          }
          bucket.length = 0;
        }
        ctx.globalAlpha = 1;
      }

      function render() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        for (var k = 0; k < wisps.length; k++) addToBucket(wisps[k]);
        for (var o = 0; o < outgoing.length; o++) addToBucket(outgoing[o]);
        for (var c = 0; c < core.length; c++) addToBucket(core[c]);
        drawBuckets();
      }

      function frame(now) {
        if (!running) return;
        var dt = lastTime ? (now - lastTime) / 1000 : 1 / 60;
        if (!isFinite(dt) || dt <= 0) dt = 1 / 60;
        if (dt > 0.05) dt = 0.05;
        lastTime = now;
        elapsed += dt;
        if (pendingResize) {
          pendingResize = false;
          resizeCanvas();
          settle();
        }
        update(dt);
        render();
        rafId = window.requestAnimationFrame(frame);
      }

      function start() {
        active = true;
        readColors();
        var changed = resizeCanvas();
        if (!built || changed) settle();
        if (running) return;
        running = true;
        lastTime = 0;
        rafId = window.requestAnimationFrame(frame);
      }

      function stop() {
        active = false;
        running = false;
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }

      function syncActive() {
        if (isHome()) start();
        else stop();
      }

      function queueResize() {
        if (active) pendingResize = true;
      }

      function syncMotionPreference() {
        if (prefersReducedMotion()) {
          stop();
          host.classList.remove('is-vapor');
        } else {
          host.classList.add('is-vapor');
          syncActive();
        }
      }

      if (window.ResizeObserver) {
        var resizeObserver = new ResizeObserver(queueResize);
        resizeObserver.observe(stageEl);
      }
      window.addEventListener('resize', queueResize);
      if (window.MutationObserver && document.body) {
        var bodyObserver = new MutationObserver(syncActive);
        bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      }
      document.addEventListener('visibilitychange', syncActive);
      document.addEventListener('serein:themechange', readColors);
      if (motionQuery && motionQuery.addEventListener) {
        motionQuery.addEventListener('change', syncMotionPreference);
      }
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
          if (active && built) {
            resizeCanvas();
            settle();
          }
        }).catch(function () {});
      }
      syncActive();
      return { change: change };
    }

    var vapor = vaporSupported() ? createVapor() : null;

    function rotate() {
      if (switching || document.hidden) return;
      if (document.body && !document.body.classList.contains('page-home')) return;
      var next = nextIndex();
      if (next === current) return;
      if (!vapor || prefersReducedMotion()) {
        current = next;
        paint(current);
        return;
      }
      switching = true;
      current = next;
      paint(current);
      vapor.change();
      window.setTimeout(function () {
        switching = false;
      }, 700);
    }

    paint(0);
    if (vapor) vapor.change();
    window.setInterval(rotate, 10000);
  }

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

  var pageCleanups = [];
  var commentsCleanup = null;

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var closer = target.closest('[data-dialog-close]');
    if (closer) {
      var dialog = closer.closest('dialog');
      if (dialog) {
        event.preventDefault();
        closeDialog(dialog);
      }
      return;
    }
    if (target.tagName === 'DIALOG' && target.classList.contains('dialog')) closeDialog(target);
  });

  function initPageWidgets(scope) {
    scope = scope || document;
    var copyButtons = scope.querySelectorAll('[data-copy]');
    Array.prototype.forEach.call(copyButtons, function (button) {
      if (button._sereinCopyBound) return;
      button._sereinCopyBound = true;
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

    var qrButtons = scope.querySelectorAll('[data-qr]');
    var qrDialog = document.getElementById('qr-dialog');
    if (!qrButtons.length || !qrDialog) return;
    var qrImage = qrDialog.querySelector('[data-qr-image]');
    var qrTitle = qrDialog.querySelector('[data-qr-title]');
    var qrNote = qrDialog.querySelector('[data-qr-note]');
    var qrLabel = qrDialog.querySelector('[data-qr-label]');
    var qrValue = qrDialog.querySelector('[data-qr-value]');
    var qrCopy = qrDialog.querySelector('[data-copy]');
    if (!qrImage || !qrTitle || !qrNote || !qrLabel || !qrValue || !qrCopy) return;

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

  function initCodeCopy(scope) {
    var figures = (scope || document).querySelectorAll('.code');
    Array.prototype.forEach.call(figures, function (figure) {
      var head = figure.querySelector('.code-head');
      var code = figure.querySelector('pre code') || figure.querySelector('pre');
      if (!head || !code || head.querySelector('[data-copy-code]')) return;
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'copy-btn';
      button.setAttribute('data-copy-code', '');
      button.setAttribute('aria-label', '复制代码');
      button.setAttribute('aria-live', 'polite');
      button.textContent = '复制';
      head.appendChild(button);
      var resetTimer;
      button.addEventListener('click', function () {
        copyWithClipboard(code.textContent || '', function (copied) {
          button.textContent = copied ? '已复制' : '复制失败';
          button.classList.toggle('is-copied', copied);
          window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(function () {
            button.textContent = '复制';
            button.classList.remove('is-copied');
          }, 1600);
        });
      });
    });
  }

  function initToc(scope) {
    var tocs = (scope || document).querySelectorAll('.toc');
    Array.prototype.forEach.call(tocs, function (toc) {
      var links = [];
      var targets = [];
      Array.prototype.forEach.call(toc.querySelectorAll('a[href^="#"]'), function (link) {
        var href = link.getAttribute('href');
        var target = href && href.length > 1 ? document.getElementById(href.slice(1)) : null;
        if (!target) return;
        links.push(link);
        targets.push(target);
      });
      if (!links.length) return;
      var header = document.querySelector('.topbar');
      var ticking = false;
      function sync() {
        ticking = false;
        var offset = (header ? header.getBoundingClientRect().height : 0) + 32;
        var current = null;
        for (var i = 0; i < targets.length; i += 1) {
          if (targets[i].getBoundingClientRect().top <= offset) current = targets[i];
          else break;
        }
        Array.prototype.forEach.call(links, function (link) {
          if (current && link.getAttribute('href') === '#' + current.id) {
            link.setAttribute('aria-current', 'location');
          } else {
            link.removeAttribute('aria-current');
          }
        });
      }
      function onScroll() {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(sync);
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', sync);
      pageCleanups.push(function () {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', sync);
      });
      sync();
    });
  }

  function initComments() {
    if (commentsCleanup) {
      commentsCleanup();
      commentsCleanup = null;
    }
    var host = document.querySelector('[data-comments]');
    if (!host) return;
    var repo = host.getAttribute('data-comments-repo') || '';
    var term = host.getAttribute('data-comments-term') || 'pathname';
    if (!repo) return;

    var frameObserver = null;

    function mount() {
      Array.prototype.forEach.call(host.querySelectorAll('script[data-comments-script], .utterances, iframe.utterances-frame'), function (node) {
        node.remove();
      });
      var note = host.querySelector('[data-comments-note]');
      if (note) {
        note.hidden = false;
        note.textContent = '评论区加载中…';
      }
      var script = document.createElement('script');
      script.src = 'https://utteranc.es/client.js';
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.setAttribute('data-comments-script', '');
      script.setAttribute('repo', repo);
      script.setAttribute('issue-term', term);
      script.setAttribute('theme', document.documentElement.getAttribute('data-theme') === 'dark' ? 'github-dark' : 'github-light');
      script.addEventListener('error', function () {
        if (!note) return;
        note.hidden = false;
        note.textContent = '评论区加载失败，请检查网络后再刷新。';
      });
      host.appendChild(script);
    }

    mount();
    if (window.MutationObserver) {
      frameObserver = new MutationObserver(function () {
        var frame = host.querySelector('iframe');
        var note = host.querySelector('[data-comments-note]');
        if (frame && note) note.hidden = true;
      });
      frameObserver.observe(host, { childList: true, subtree: true });
    }

    var onTheme = function () {
      mount();
    };
    document.addEventListener('serein:themechange', onTheme);
    commentsCleanup = function () {
      document.removeEventListener('serein:themechange', onTheme);
      if (frameObserver) frameObserver.disconnect();
    };
    pageCleanups.push(commentsCleanup);
  }

  function initPageContent(scope) {
    initCodeCopy(scope);
    initToc(scope);
    initPageWidgets(scope);
    initSpaceTree();
    initComments();
  }

  function cleanupPage() {
    for (var i = 0; i < pageCleanups.length; i += 1) {
      try {
        pageCleanups[i]();
      } catch (error) {
        /* 页面自己的清理失败不应阻断换页 */
      }
    }
    pageCleanups.length = 0;
  }

  function initBubbleHint() {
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
  }

  function absolutizePersistent() {
    var areas = document.querySelectorAll('.topbar, .footer, #home-view');
    Array.prototype.forEach.call(areas, function (area) {
      Array.prototype.forEach.call(area.querySelectorAll('a[href]'), function (link) {
        var raw = link.getAttribute('href');
        if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(raw)) return;
        try {
          link.setAttribute('href', new URL(raw, document.baseURI).href);
        } catch (error) {
          /* 保留原始相对地址 */
        }
      });
      Array.prototype.forEach.call(area.querySelectorAll('img[src]'), function (image) {
        var raw = image.getAttribute('src');
        if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(raw)) return;
        try {
          image.setAttribute('src', new URL(raw, document.baseURI).href);
        } catch (error) {
          /* 保留原始相对地址 */
        }
      });
    });
  }

  function absolutizeFavicon() {
    var icon = document.querySelector('link[rel="icon"][href]');
    if (!icon) return;
    var raw = icon.getAttribute('href');
    if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) return;
    try {
      icon.setAttribute('href', new URL(raw, document.baseURI).href);
    } catch (error) {
      /* 保留原始相对地址 */
    }
  }

  function syncActiveNav(doc) {
    var active = doc.querySelector('.topbar [data-nav-key][aria-current="page"]');
    var activeKey = active ? active.getAttribute('data-nav-key') : '';
    var links = document.querySelectorAll('.topbar [data-nav-key]');
    Array.prototype.forEach.call(links, function (link) {
      if (activeKey && link.getAttribute('data-nav-key') === activeKey) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function syncBrand(doc, url) {
    var persistent = document.querySelector('.topbar .brand');
    var next = doc.querySelector('.topbar .brand');
    if (!persistent || !next) return;
    var href = next.getAttribute('href') || '';
    if (!href) return;
    if (href.charAt(0) === '#') {
      persistent.setAttribute('href', href);
      return;
    }
    try {
      persistent.setAttribute('href', new URL(href, url.href).href);
    } catch (error) {
      persistent.setAttribute('href', href);
    }
  }

  function syncMeta(doc) {
    if (doc.title) document.title = doc.title;
    var pairs = [
      'meta[name="description"]',
      'meta[property="og:title"]',
      'meta[property="og:description"]'
    ];
    for (var i = 0; i < pairs.length; i += 1) {
      var next = doc.querySelector(pairs[i]);
      var current = document.querySelector(pairs[i]);
      if (!next || !current) continue;
      current.setAttribute('content', next.getAttribute('content') || '');
    }
    var nextRobots = doc.querySelector('meta[name="robots"]');
    var currentRobots = document.querySelector('meta[name="robots"]');
    if (nextRobots) {
      if (!currentRobots) {
        currentRobots = document.createElement('meta');
        currentRobots.setAttribute('name', 'robots');
        document.head.appendChild(currentRobots);
      }
      currentRobots.setAttribute('content', nextRobots.getAttribute('content') || '');
    } else if (currentRobots) {
      currentRobots.remove();
    }
  }

  function syncHomeHeading(isHome) {
    var heading = document.querySelector('[data-home-heading]');
    if (!heading) return;
    var tag = isHome ? 'h1' : 'span';
    if (heading.tagName.toLowerCase() === tag) return;
    var replacement = document.createElement(tag);
    replacement.className = heading.className;
    replacement.setAttribute('data-home-heading', '');
    while (heading.firstChild) replacement.appendChild(heading.firstChild);
    heading.parentNode.replaceChild(replacement, heading);
  }

  function initRouter() {
    if (!window.history || !history.pushState || !window.fetch || !window.DOMParser) return;
    if (location.protocol === 'file:') return;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

    absolutizeFavicon();

    var contentKey = location.pathname + location.search;
    var navToken = 0;
    var scrollMemory = {};

    function closeMobileNav() {
      var toggle = document.querySelector('.topbar [data-nav-toggle]');
      if (toggle && toggle.getAttribute('aria-expanded') === 'true') toggle.click();
    }

    function scrollToHash(hash) {
      if (!hash || hash.length < 2) return false;
      var id = hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch (error) {
        /* 保留原始 id */
      }
      var target = document.getElementById(id);
      if (!target) return false;
      target.scrollIntoView();
      return true;
    }

    function applyRoute(doc, url, push) {
      var nextView = doc.getElementById('page-view');
      var pageView = document.getElementById('page-view');
      if (!nextView || !pageView) return false;
      var targetKey = url.pathname + url.search;
      var previousKey = contentKey;
      cleanupPage();
      absolutizePersistent();
      Array.prototype.forEach.call(nextView.querySelectorAll('img[src]'), function (image) {
        var raw = image.getAttribute('src');
        if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(raw)) return;
        try {
          image.setAttribute('src', new URL(raw, url.href).href);
        } catch (error) {
          /* 保留原始相对地址 */
        }
      });
      Array.prototype.forEach.call(nextView.querySelectorAll('image'), function (image) {
        var raw = image.getAttribute('href') || image.getAttribute('xlink:href');
        if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(raw)) return;
        try {
          image.setAttribute('href', new URL(raw, url.href).href);
        } catch (error) {
          /* 保留原始相对地址 */
        }
      });
      pageView.innerHTML = nextView.innerHTML;
      document.body.classList.toggle('page-home', doc.body.classList.contains('page-home'));
      syncHomeHeading(doc.body.classList.contains('page-home'));
      contentKey = targetKey;
      syncActiveNav(doc);
      syncBrand(doc, url);
      syncMeta(doc);
      initPageContent(pageView);
      if (doc.body.classList.contains('page-home')) initHomeBrief();
      if (push) {
        scrollMemory[previousKey] = window.scrollY;
        scrollMemory[targetKey] = 0;
        try {
          history.pushState({}, '', url.pathname + url.search + url.hash);
        } catch (error) {
          window.location.href = url.href;
          return true;
        }
      }
      var restored = false;
      if (url.hash) restored = scrollToHash(url.hash);
      if (!restored) {
        var saved = scrollMemory[targetKey];
        if (!push && typeof saved === 'number') window.scrollTo(0, saved);
        else window.scrollTo(0, 0);
      }
      return true;
    }

    function load(url, push) {
      var token = ++navToken;
      if (push) closeMobileNav();
      window.fetch(url.href, { headers: { Accept: 'text/html' } })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.text();
        })
        .then(function (html) {
          if (token !== navToken) return;
          var doc = new DOMParser().parseFromString(html, 'text/html');
          if (!applyRoute(doc, url, push)) {
            window.location.href = url.href;
          }
        })
        .catch(function () {
          if (token !== navToken) return;
          window.location.href = url.href;
        });
    }

    document.addEventListener('click', function (event) {
      if (event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
      if (!link) return;
      if (link.hasAttribute('download') || link.hasAttribute('data-no-router')) return;
      if (link.target && link.target !== '_self') return;
      var href = link.getAttribute('href');
      if (!href || href.charAt(0) === '#') return;
      var url;
      try {
        url = new URL(href, document.baseURI);
      } catch (error) {
        return;
      }
      if (url.origin !== location.origin) return;
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      if (!/\.html?$/i.test(url.pathname) && !/\/$/.test(url.pathname)) return;
      event.preventDefault();
      load(url, true);
    });

    window.addEventListener('popstate', function () {
      var url = new URL(location.href);
      var targetKey = url.pathname + url.search;
      if (targetKey === contentKey) {
        var handled = false;
        if (url.hash) handled = scrollToHash(url.hash);
        if (!handled) {
          var saved = scrollMemory[targetKey];
          window.scrollTo(0, typeof saved === 'number' ? saved : 0);
        }
        return;
      }
      scrollMemory[contentKey] = window.scrollY;
      load(url, false);
    });
  }

  /* 首页主题拉绳：拉过阈值切换主题，松手后回弹 */
  (function initThemePull() {
    var buttons = document.querySelectorAll('.theme-pull');
    if (!buttons.length) return;
    var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var ANCHOR_X = 32;
    var ANCHOR_Y = 3;
    var REST_Y = 70;
    var LIMIT_X = 18;
    var MIN_Y = -6;
    var MAX_Y = 58;
    var THRESHOLD = 34;
    var suppressClickUntil = 0;

    document.addEventListener('click', function (event) {
      if (window.performance.now() > suppressClickUntil) return;
      var target = event.target;
      if (!target || !target.closest || !target.closest('.theme-pull')) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    }

    Array.prototype.forEach.call(buttons, function (button) {
      var rope = button.querySelector('.theme-pull-rope');
      var knob = button.querySelector('.theme-pull-knob');
      if (!rope || !knob) return;

      var state = {
        x: 0, y: 0, vx: 0, vy: 0,
        dragging: false, moved: false, triggered: false,
        pointerId: null, startPointerX: 0, startPointerY: 0,
        startX: 0, startY: 0, frame: 0
      };

      function draw() {
        var kx = ANCHOR_X + state.x;
        var ky = REST_Y + state.y;
        rope.setAttribute('d',
          'M' + ANCHOR_X + ' ' + ANCHOR_Y +
          ' C' + ANCHOR_X + ' ' + (ANCHOR_Y + 24 + state.y * .18).toFixed(2) +
          ' ' + (ANCHOR_X + state.x * .55).toFixed(2) + ' ' + (ANCHOR_Y + 49 + state.y * .35).toFixed(2) +
          ' ' + kx.toFixed(2) + ' ' + ky.toFixed(2));
        knob.setAttribute('transform', 'translate(' + kx.toFixed(2) + ' ' + ky.toFixed(2) + ') rotate(' + (state.x * .55).toFixed(2) + ')');
      }

      function stopSpring() {
        if (!state.frame) return;
        window.cancelAnimationFrame(state.frame);
        state.frame = 0;
      }

      function settle() {
        if (reduceMotion && reduceMotion.matches) {
          state.x = 0;
          state.y = 0;
          state.vx = 0;
          state.vy = 0;
          draw();
          return;
        }
        stopSpring();
        var last = window.performance.now();
        function tick(now) {
          if (state.dragging) {
            state.frame = 0;
            return;
          }
          var dt = Math.min(2.4, Math.max(0.35, (now - last) / 16.667));
          last = now;
          state.vx = (state.vx - 0.16 * state.x) * 0.86;
          state.vy = (state.vy - 0.16 * state.y) * 0.86;
          state.x += state.vx * dt;
          state.y += state.vy * dt;
          draw();
          if (Math.abs(state.x) < 0.12 && Math.abs(state.y) < 0.12 && Math.abs(state.vx) < 0.06 && Math.abs(state.vy) < 0.06) {
            state.x = 0;
            state.y = 0;
            state.vx = 0;
            state.vy = 0;
            state.frame = 0;
            draw();
            return;
          }
          state.frame = window.requestAnimationFrame(tick);
        }
        state.frame = window.requestAnimationFrame(tick);
      }

      function onPointerDown(event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (event.isPrimary === false) return;
        stopSpring();
        state.dragging = true;
        state.moved = false;
        state.triggered = false;
        state.pointerId = event.pointerId;
        state.startPointerX = event.clientX;
        state.startPointerY = event.clientY;
        state.startX = state.x;
        state.startY = state.y;
        state.vx = 0;
        state.vy = 0;
        suppressClickUntil = 0;
        if (button.setPointerCapture) {
          try {
            button.setPointerCapture(event.pointerId);
          } catch (error) {}
        }
      }

      function onPointerMove(event) {
        if (!state.dragging || state.pointerId !== event.pointerId) return;
        var dx = event.clientX - state.startPointerX;
        var dy = event.clientY - state.startPointerY;
        if (!state.moved) {
          if (Math.sqrt(dx * dx + dy * dy) < 5) return;
          state.moved = true;
          button.classList.add('is-pulling');
        }
        event.preventDefault();
        var nextX = clamp(state.startX + dx, -LIMIT_X, LIMIT_X);
        var nextY = clamp(state.startY + dy, MIN_Y, MAX_Y);
        state.vx = (nextX - state.x) * 0.6;
        state.vy = (nextY - state.y) * 0.6;
        state.x = nextX;
        state.y = nextY;
        if (!state.triggered && state.y >= THRESHOLD) {
          state.triggered = true;
          suppressClickUntil = 0;
          button.click();
          suppressClickUntil = window.performance.now() + 400;
        }
        draw();
      }

      function finish(event) {
        if (!state.dragging || state.pointerId !== event.pointerId) return;
        state.dragging = false;
        state.pointerId = null;
        button.classList.remove('is-pulling');
        if (button.releasePointerCapture) {
          try {
            button.releasePointerCapture(event.pointerId);
          } catch (error) {}
        }
        if (state.moved) {
          suppressClickUntil = window.performance.now() + 400;
          settle();
        } else {
          state.x = 0;
          state.y = 0;
          state.vx = 0;
          state.vy = 0;
          draw();
        }
      }

      function onPointerCancel(event) {
        if (state.pointerId !== event.pointerId) return;
        state.dragging = false;
        state.pointerId = null;
        button.classList.remove('is-pulling');
        settle();
      }

      button.addEventListener('pointerdown', onPointerDown);
      button.addEventListener('pointermove', onPointerMove, { passive: false });
      button.addEventListener('pointerup', finish);
      button.addEventListener('pointercancel', onPointerCancel);
      draw();
    });
  })();

  initPageWidgets(document);
  initBubbleHint();
  initSpaceTree();
  initHomeQuote();
  initHomeBrief();
  initComments();
  initRouter();
})();
