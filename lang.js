// The language button, shared by every page. Text pairs are data-en / data-zh elements; site.css shows one of them.
// The choice goes into the URL (?lang=), so a shared link opens in the language it was read in.
// https://dawnstudio.app/lib/dawn-lang/v1/dawn-lang.js reads the URL or the saved choice and presses this button.
(function () {
  'use strict';
  document.getElementById('langToggle').addEventListener('click', function () {
    var lang = document.body.classList.contains('en') ? 'zh' : 'en';
    document.body.classList.remove('en', 'zh');
    document.body.classList.add(lang);
    document.title = document.querySelector('title').getAttribute('data-' + lang);
    document.documentElement.lang = lang === 'zh' ? 'zh-Hant-HK' : 'en';
    var url = new URL(location.href);
    url.searchParams.set('lang', lang);
    history.replaceState(history.state, '', url.href);
  });
})();
