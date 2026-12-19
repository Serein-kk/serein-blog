/* Serein Studio (MIT) · © 2026 Serein_kk */
(function () {
  'use strict';

  var root = document.documentElement;
  var themeKey = 'serein-theme';

  // 尽早标记 js，供样式区分渐进增强状态。
  root.classList.add('js');

  // 先应用已保存的主题，避免页面先闪一下亮色再切到暗色。
  try {
    var savedTheme = window.localStorage.getItem(themeKey);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      root.setAttribute('data-theme', savedTheme);
    }
  } catch (error) {}

  function onReady(callback) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', callback);
    } else {
      callback();
    }
  }

  function syncTheme(theme) {
    var dark = theme === 'dark';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta && document.body) {
      meta.setAttribute('content', window.getComputedStyle(document.body).backgroundColor);
    }
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    Array.prototype.forEach.call(buttons, function (button) {
      button.hidden = false;
      button.setAttribute('aria-pressed', dark ? 'true' : 'false');
      button.setAttribute('aria-label', dark ? '切换到亮色主题' : '切换到暗色主题');
      button.setAttribute('title', dark ? '切换到亮色主题' : '切换到暗色主题');
    });
  }

  function setTheme(theme) {
    root.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(themeKey, theme);
    } catch (error) {}
    syncTheme(theme);
    document.dispatchEvent(new CustomEvent('serein:themechange', { detail: { theme: theme } }));
  }

  function initTheme() {
    var current = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    syncTheme(current);
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    Array.prototype.forEach.call(buttons, function (button) {
      button.addEventListener('click', function () {
        setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
      });
    });
  }

  function initNav() {
    var toggles = document.querySelectorAll('[data-nav-toggle]');
    Array.prototype.forEach.call(toggles, function (toggle) {
      var navId = toggle.getAttribute('aria-controls');
      var nav = navId ? document.getElementById(navId) : null;
      if (!nav) return;
      var label = toggle.querySelector('[data-nav-label]');
      function setOpen(open) {
        nav.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        toggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
        if (label) label.textContent = open ? '关闭' : '菜单';
      }
      toggle.hidden = false;
      setOpen(false);
      toggle.addEventListener('click', function () {
        setOpen(!nav.classList.contains('is-open'));
      });
      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && nav.classList.contains('is-open')) {
          setOpen(false);
          toggle.focus();
        }
      });
      nav.addEventListener('click', function (event) {
        if (event.target.closest && event.target.closest('a')) setOpen(false);
      });
      document.addEventListener('click', function (event) {
        if (!nav.classList.contains('is-open')) return;
        if (toggle.contains(event.target) || nav.contains(event.target)) return;
        setOpen(false);
      });
      if (window.matchMedia) {
        var desktop = window.matchMedia('(min-width: 641px)');
        var onChange = function (event) {
          if (event.matches) setOpen(false);
        };
        if (desktop.addEventListener) desktop.addEventListener('change', onChange);
        else if (desktop.addListener) desktop.addListener(onChange);
      }
    });
  }

  function legacyCopy(text) {
    var textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    var copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (error) {
      copied = false;
    }
    document.body.removeChild(textarea);
    return copied;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function initCopy() {
    var figures = document.querySelectorAll('.code');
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
      function showStatus(text, copied) {
        button.textContent = text;
        button.classList.toggle('is-copied', !!copied);
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(function () {
          button.textContent = '复制';
          button.classList.remove('is-copied');
        }, 1600);
      }
      button.addEventListener('click', function () {
        var text = code.textContent || '';
        copyText(text).then(function (copied) {
          showStatus(copied ? '已复制' : '复制失败', copied);
        });
      });
    });
  }

  function initToc() {
    var tocs = document.querySelectorAll('.toc');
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
      window.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(sync);
      }, { passive: true });
      window.addEventListener('resize', sync);
      sync();
    });
  }

  function initDialogs() {
    var triggers = document.querySelectorAll('[data-dialog-open]');
    Array.prototype.forEach.call(triggers, function (trigger) {
      var id = trigger.getAttribute('data-dialog-open');
      var dialog = id ? document.getElementById(id) : null;
      if (!dialog || !dialog.classList.contains('dialog')) return;
      trigger.hidden = false;
      trigger.setAttribute('aria-haspopup', 'dialog');
      if (!trigger.hasAttribute('aria-controls')) trigger.setAttribute('aria-controls', id);
      trigger.addEventListener('click', function (event) {
        event.preventDefault();
        if (typeof dialog.showModal === 'function') {
          if (!dialog.open) dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      });
    });

    var closers = document.querySelectorAll('[data-dialog-close]');
    Array.prototype.forEach.call(closers, function (closer) {
      closer.addEventListener('click', function (event) {
        var dialog = closer.closest ? closer.closest('dialog') : null;
        if (!dialog) return;
        event.preventDefault();
        if (typeof dialog.close === 'function' && dialog.open) dialog.close();
        else dialog.removeAttribute('open');
      });
    });

    var dialogs = document.querySelectorAll('dialog.dialog');
    Array.prototype.forEach.call(dialogs, function (dialog) {
      dialog.addEventListener('click', function (event) {
        if (event.target !== dialog) return;
        if (typeof dialog.close === 'function' && dialog.open) dialog.close();
        else dialog.removeAttribute('open');
      });
    });
  }

  function initTabs() {
    var groups = document.querySelectorAll('[data-tabs]');
    Array.prototype.forEach.call(groups, function (group) {
      var list = group.querySelector('[role="tablist"]');
      var tabs = Array.prototype.slice.call(group.querySelectorAll('[role="tab"]'));
      if (!list || !tabs.length) return;
      var panels = tabs.map(function (tab) {
        var id = tab.getAttribute('aria-controls');
        return id ? document.getElementById(id) : null;
      });
      function select(index, focus) {
        tabs.forEach(function (tab, i) {
          var selected = i === index;
          tab.setAttribute('aria-selected', selected ? 'true' : 'false');
          tab.setAttribute('tabindex', selected ? '0' : '-1');
          if (panels[i]) panels[i].hidden = !selected;
        });
        if (focus) tabs[index].focus();
      }
      var start = 0;
      tabs.forEach(function (tab, i) {
        if (tab.getAttribute('aria-selected') === 'true') start = i;
      });
      select(start, false);
      tabs.forEach(function (tab, i) {
        tab.addEventListener('click', function (event) {
          if (tab.hasAttribute('href')) event.preventDefault();
          select(i, false);
        });
        tab.addEventListener('keydown', function (event) {
          var next = null;
          if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
          else if (event.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
          else if (event.key === 'Home') next = 0;
          else if (event.key === 'End') next = tabs.length - 1;
          else if (event.key === ' ') next = i;
          if (next === null) return;
          event.preventDefault();
          select(next, true);
        });
      });
    });
  }

  onReady(function () {
    initTheme();
    initNav();
    initCopy();
    initToc();
    initDialogs();
    initTabs();
  });
})();
