/* 두뇌운동 서비스 워커: 한 번 열면 인터넷 없이도 동작
 * - 앱 파일은 설치 때 미리 저장(precache)
 * - 글꼴 등 외부 파일은 처음 받을 때 저장해 두고 이후엔 저장본 사용
 * 앱 파일을 고치면 아래 VERSION 숫자를 올려 주세요. 그래야 새 버전으로 바뀝니다.
 */
const VERSION = 'dunoe-v0.4.3';
const APP_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/core.js',
  './js/puzzles.js',
  './js/app.js',
  './js/pwa.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon.png',
  './fonts/PretendardVariable.woff2',
];
const RUNTIME = 'dunoe-runtime';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== RUNTIME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 앱 화면 열기: 저장본 우선, 없으면 네트워크
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then((hit) => hit || fetch(req))
    );
    return;
  }

  // 우리 앱 파일: 저장본 우선
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
        return res;
      }))
    );
    return;
  }

  // 외부 파일(글꼴): 저장본 우선, 없으면 받아서 저장. 인터넷이 없으면 기본 글꼴로 표시됨
  event.respondWith(
    caches.open(RUNTIME).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
      return res;
    }).catch(() => new Response('', { status: 504 }))))
  );
});
