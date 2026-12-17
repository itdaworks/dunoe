/* 두뇌운동 MVP - 공통 도구 */
(function () {
  'use strict';
  const DN = (window.DN = {});

  DN.config = {
    slotsPerDay: 5,
    extraPerDay: 3,
    idleHelpMs: 30000,
    levelWindow: 5, // 레벨 조절에 쓰는 최근 문항 수
    levelUp: 0.85,
    levelDown: 0.7,
  };

  /* ---------- 날짜 기반 난수 (같은 날 같은 문제) ---------- */
  function xmur3(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
  }
  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  DN.rng = (seed) => mulberry32(xmur3(String(seed))());
  DN.randInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  DN.pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  DN.shuffle = (r, arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  DN.sample = (r, arr, n) => DN.shuffle(r, arr).slice(0, n);
  DN.range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  /* ---------- 날짜 ---------- */
  DN.today = (d = new Date()) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  };
  DN.addDays = (iso, n) => {
    const [y, m, d] = iso.split('-').map(Number);
    return DN.today(new Date(y, m - 1, d + n));
  };
  DN.prettyDate = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    const w = '일월화수목금토'[new Date(y, m - 1, d).getDay()];
    return `${m}월 ${d}일 ${w}요일`;
  };

  /* ---------- 저장 (기기 안) ---------- */
  const PREFIX = 'dunoe:';
  const mem = {};
  DN.store = {
    get(k, def) {
      try {
        const v = localStorage.getItem(PREFIX + k);
        if (v != null) return JSON.parse(v);
      } catch (e) { /* 저장소를 못 쓰는 환경 */ }
      return k in mem ? mem[k] : def;
    },
    set(k, v) {
      mem[k] = v;
      try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { /* 메모리에만 */ }
    },
    clear() {
      try {
        Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
      } catch (e) { /* 무시 */ }
      Object.keys(mem).forEach((k) => delete mem[k]);
    },
  };

  /* ---------- 화면 요소 ---------- */
  DN.el = function (tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') e.className = v;
        else if (k === 'text') e.textContent = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'style') e.style.cssText = v;
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return e;
  };
  DN.svgEl = function (tag, attrs) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
    return e;
  };

  /* 틀렸을 때: 부드럽게 흔들기 */
  DN.shake = (node) => {
    if (!node) return;
    node.classList.remove('shake');
    void node.offsetWidth;
    node.classList.add('shake');
  };
  DN.wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- 음성 읽어주기 ---------- */
  DN.tts = {
    supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
    voice: null,
    init() {
      if (!this.supported) return;
      const choose = () => {
        const vs = speechSynthesis.getVoices();
        this.voice = vs.find((v) => /^ko/i.test(v.lang)) || null;
      };
      choose();
      try { speechSynthesis.onvoiceschanged = choose; } catch (e) { /* 무시 */ }
    },
    speak(text) {
      if (!this.supported || !text) return;
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'ko-KR';
        u.rate = 0.9;
        if (this.voice) u.voice = this.voice;
        speechSynthesis.speak(u);
      } catch (e) { /* 소리 없이 계속 */ }
    },
    stop() {
      if (this.supported) try { speechSynthesis.cancel(); } catch (e) { /* 무시 */ }
    },
  };
})();
