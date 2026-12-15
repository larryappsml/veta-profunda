(() => {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const register = () => navigator.serviceWorker.register('./sw.js').catch(() => {
    // The game still works if browser policy disallows offline installation.
  });
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
})();
