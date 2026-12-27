/* Se carga antes que la página para que no parpadee al abrir */
(function () {
  var t = null; try { t = JSON.parse(localStorage.getItem('horizonte:pref:theme')); } catch (e) { }
  document.documentElement.dataset.theme = t || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
})();
