/* Serein Blog 页面级交互 — 首页加号小球的占位提示 */
(function () {
  'use strict';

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
