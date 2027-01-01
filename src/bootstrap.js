// Load classic scripts in dependency order and stop on the first startup failure.
(function bootstrap() {
  const overlay = document.getElementById('bootOv');
  const title = document.getElementById('bootTitle');
  const detail = document.getElementById('bootDetail');
  const retry = document.getElementById('bootRetry');
  let english = false;
  try { english = localStorage.getItem('oldone-lang') === 'en-US'; } catch (_) {}
  const label = (pt, en) => english ? en : pt;
  let current = 'manifest';
  retry.onclick = () => location.reload();
  retry.textContent = label('Recarregar', 'Reload');
  title.textContent = label('Inicializando o jogo…', 'Starting game…');
  // Block keyboard interaction with partially initialized menu controls too.
  document.getElementById('ov').inert = true;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      let settled = false;
      const finish = error => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener('error', onRuntimeError);
        script.onload = script.onerror = null;
        if (error) reject(error); else resolve();
      };
      const onRuntimeError = event => {
        if (typeof event.message === 'string') finish(new Error(event.message));
      };
      const timer = setTimeout(() => {
        script.remove();
        finish(new Error('Script load timeout'));
      }, 30000);
      window.addEventListener('error', onRuntimeError);
      script.onload = () => finish();
      script.onerror = () => finish(new Error('Script could not be downloaded'));
      document.head.appendChild(script);
    });
  }
  function preloadScripts(manifest) {
    if (typeof HTMLLinkElement !== 'function' || !document.head) return;
    for (const entry of manifest) {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'script';
      link.href = entry.src;
      document.head.appendChild(link);
    }
  }
  async function run() {
    try {
      const manifest = JSON.parse(document.getElementById('game-script-manifest').textContent);
      preloadScripts(manifest);
      for (const entry of manifest) {
        current = entry.src;
        detail.textContent = current;
        await loadScript(current);
      }
      current = 'initializeGame';
      initializeGame();
      document.getElementById('ov').inert = false;
      overlay.hidden = true;
      document.documentElement.dataset.gameReady = 'true';
    } catch (error) {
      console.error('[OldOneHunts][bootstrap]', current, error);
      document.documentElement.dataset.gameReady = 'false';
      title.textContent = label('Não foi possível iniciar o jogo.', 'The game could not start.');
      detail.textContent = label('Verifique sua conexão e o suporte a WebGL. Etapa: ', 'Check your connection and WebGL support. Stage: ') + current;
      retry.hidden = false;
    }
  }
  run();
})();
