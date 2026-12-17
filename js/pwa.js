/* 두뇌운동 - 설치(PWA)와 오프라인 준비 */
(function () {
  'use strict';
  const pwa = (DN.pwa = {
    deferred: null,     // 안드로이드·PC 크롬의 설치 요청
    offlineReady: false,
    supported: false,
    isStandalone: () =>
      (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true,
    isIOS: () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    async install() {
      if (!pwa.deferred) return false;
      pwa.deferred.prompt();
      const { outcome } = await pwa.deferred.userChoice;
      pwa.deferred = null;
      return outcome === 'accepted';
    },
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pwa.deferred = e;
  });
  window.addEventListener('appinstalled', () => { pwa.deferred = null; });

  // 서비스 워커는 https 또는 localhost에서만 동작 (claude.ai 미리보기에서는 막혀 있음)
  try {
    if ('serviceWorker' in navigator && window.isSecureContext && window.top === window.self) {
      pwa.supported = true;
      navigator.serviceWorker.register('sw.js').then((reg) => {
        const mark = () => { pwa.offlineReady = !!(reg.active || navigator.serviceWorker.controller); };
        mark();
        navigator.serviceWorker.ready.then(mark);
      }).catch(() => { pwa.supported = false; });
    }
  } catch (e) { pwa.supported = false; }
})();
