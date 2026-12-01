/* Runs before first paint (classic, blocking) so the saved theme/language never flash. */
(function () {
  try {
    var s = JSON.parse(localStorage.getItem('mg2:settings') || '{}');
    var d = document.documentElement;
    d.setAttribute('data-theme', s.theme === 'light' ? 'light' : 'dark');
    d.lang = s.lang === 'id' ? 'id' : 'en';
    if (s.reduceMotion) d.classList.add('reduce-motion');
  } catch (e) { /* ignore */ }
})();
