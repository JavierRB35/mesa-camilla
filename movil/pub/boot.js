/* Vigía de arranque, en JavaScript antiguo a propósito: si el programa de la mesa no llega a
   arrancar (navegador demasiado viejo o un fallo), en vez de quedarse la portada verde se explica
   qué pasa. */
(function () {
  var last = '';
  window.addEventListener('error', function (e) {
    last = (e && e.message) || last;
  });
  setTimeout(function () {
    if (window.__mcOk) return;
    var app = document.getElementById('app');
    if (!app) return;
    var ua = navigator.userAgent || '';
    app.innerHTML =
      '<section class="paper center" style="margin-top:20vh">' +
      '<h1>No se puede abrir la mesa aquí</h1>' +
      '<p class="lead">El navegador de este aparato no ha podido cargar el juego. Prueba a recargar la página; si sigue igual, actualiza el navegador o usa otro móvil o tableta.</p>' +
      '<p class="muted" style="font-size:13px;word-break:break-word"></p>' +
      '<button class="btn ok" type="button">Recargar</button>' +
      '</section>';
    app.querySelector('.muted').textContent = (last ? last + ' · ' : '') + ua;
    app.querySelector('button').onclick = function () {
      location.reload();
    };
  }, 12000);
})();
