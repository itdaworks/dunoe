/* 두뇌운동 v0.2 - 화면 흐름
 * 홈(오늘의 계획) → [가입 안내] → 문제 소개 → 풀이(문항 n개) → 다음 문제 소개 … → 오늘의 기록
 */
(function () {
  'use strict';
  const { el, store, tts, config } = DN;
  const app = document.getElementById('app');
  const PRAISE = ['정답이에요!', '잘하셨어요!', '훌륭해요!', '맞았어요!'];
  const DOMAIN = {
    '언어': { cls: 'd-lang', ico: '가' },
    '시지각·주의': { cls: 'd-vis', ico: '◆' },
    '수리': { cls: 'd-num', ico: '+' },
    '기억': { cls: 'd-mem', ico: '⁘' },
    '실행': { cls: 'd-exe', ico: '↗' },
  };
  const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#1E6B5C"/><circle cx="15" cy="17" r="7" fill="none" stroke="#fff" stroke-width="3"/><circle cx="25" cy="23" r="7" fill="none" stroke="#F2B34B" stroke-width="3"/></svg>';

  /* ---------- 저장된 상태 ---------- */
  const S = {
    settings: () => store.get('settings', { fontStep: 0, autoTTS: true }),
    levels: () => store.get('levels', { jamo: 1, shapes: 1, symbol: 1, dots: 1, trail: 1 }),
    log: () => store.get('itemlog', {}),
    days: () => store.get('days', {}),
    profile: () => store.get('profile', { registered: false, name: '' }),
    progress: () => {
      const p = store.get('progress', null);
      return p && p.date === DN.today() ? p : { date: DN.today(), slot: 0 };
    },
    extra: () => {
      const e = store.get('extra', null);
      return e && e.date === DN.today() ? e : { date: DN.today(), count: 0 };
    },
  };

  function applySettings() {
    document.documentElement.style.setProperty('--fs', FONT_SIZES[S.settings().fontStep] + 'px');
  }
  const FONT_SIZES = [24, 28, 32];
  const FONT_LABELS = ['보통', '크게', '아주 크게'];
  const say = (text) => { if (S.settings().autoTTS) tts.speak(text); };

  function streak() {
    const days = S.days();
    let d = DN.today();
    if (!days[d] || !days[d].done) d = DN.addDays(d, -1);
    let n = 0;
    while (days[d] && days[d].done) { n++; d = DN.addDays(d, -1); }
    return n;
  }
  function needsSignup() {
    if (S.profile().registered) return false;
    const first = store.get('firstDay', null);
    return !!first && first < DN.today();
  }

  /* ---------- 공통 부품 ---------- */
  const brand = () => el('div', { class: 'brand' }, el('span', { class: 'brand-mark', html: LOGO }), el('span', null, '두뇌운동'));
  const tag = (pz) => el('span', { class: 'tag ' + DOMAIN[pz.domain].cls }, el('span', { class: 'tag-ico', 'aria-hidden': 'true' }, DOMAIN[pz.domain].ico), pz.domain);
  const todayOrder = () => DN.orderFor(DN.today());
  const totalMinutes = () => todayOrder().reduce((a, id) => a + DN.puzzles[id].minutes, 0);

  function weekStrip() {
    const days = S.days();
    const today = DN.today();
    const [y, m, d] = today.split('-').map(Number);
    const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // 월=0
    const monday = DN.addDays(today, -dow);
    return el('div', { class: 'week' }, '월화수목금토일'.split('').map((w, i) => {
      const iso = DN.addDays(monday, i);
      const done = days[iso] && days[iso].done;
      return el('div', { class: 'wday' + (done ? ' done' : '') + (iso === today ? ' today' : '') + (iso > today ? ' future' : '') },
        el('span', { class: 'wlabel' }, w),
        el('span', { class: 'wmark', 'aria-label': done ? '완료' : '' }, done ? '✓' : String(Number(iso.slice(8)))));
    }));
  }

  /* 화면 안에서 여는 확인 창 (alert/confirm 대신) */
  function modal({ title, text, buttons, body }) {
    const close = () => overlay.remove();
    const overlay = el('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' },
      el('div', { class: 'sheet' },
        el('h2', null, title),
        text ? el('p', null, text) : null,
        body || null,
        el('div', { class: 'sheet-actions' }, buttons.map((b) =>
          el('button', { class: b.kind === 'primary' ? 'btn btn-primary' : b.kind === 'danger' ? 'btn btn-danger' : 'btn btn-secondary', type: 'button', onclick: () => { close(); b.onClick && b.onClick(); } }, b.label)))));
    document.body.append(overlay);
    const first = overlay.querySelector('.btn-primary') || overlay.querySelector('button');
    if (first) first.focus();
    return close;
  }

  /* ---------- 홈 ---------- */
  function renderHome() {
    tts.stop();
    const prog = S.progress();
    const doneToday = prog.slot >= config.slotsPerDay;
    const prof = S.profile();
    const st = streak();
    const extraLeft = config.extraPerDay - S.extra().count;

    const startLabel = doneToday ? (extraLeft > 0 ? '추가 문제 하나 더 하기' : '오늘은 모두 마쳤어요') : prog.slot > 0 ? `이어서 하기 (${prog.slot + 1}번째 문제부터)` : '오늘의 두뇌 운동 시작하기';
    const startBtn = el('button', { class: 'btn btn-primary btn-xl', type: 'button', disabled: doneToday && extraLeft <= 0 ? true : null, onclick: () => {
      tts.speak(' '); // iOS: 첫 탭에서 음성을 깨움
      if (doneToday) startExtra();
      else if (needsSignup()) renderSignup();
      else startDaily();
    } }, startLabel);

    const plan = todayOrder().map((id, i) => {
      const pz = DN.puzzles[id];
      const state = i < prog.slot ? 'done' : i === prog.slot && !doneToday ? 'next' : '';
      return el('li', { class: 'plan-row ' + state },
        el('span', { class: 'plan-num' }, state === 'done' ? '✓' : String(i + 1)),
        el('div', { class: 'plan-main' }, el('div', { class: 'plan-name' }, pz.name), tag(pz)),
        el('span', { class: 'plan-min' }, `${pz.minutes}분`));
    });

    app.replaceChildren(el('div', { class: 'screen home' },
      el('header', { class: 'appbar' }, brand(), el('div', { class: 'appbar-actions' }, fontBtn(), el('button', { class: 'btn btn-ghost', type: 'button', onclick: openSettings }, '설정'))),
      el('div', { class: 'home-grid' },
        el('section', { class: 'card hero' },
          el('div', { class: 'muted' }, DN.prettyDate(DN.today())),
          el('h1', null, prof.name ? `${prof.name}님, 안녕하세요` : '안녕하세요'),
          el('p', { class: 'muted' }, doneToday ? '오늘의 두뇌 운동을 마치셨어요. 내일 또 만나요.' : '오늘도 머리를 가볍게 깨워 볼까요?'),
          el('div', { class: 'hero-stats' },
            el('div', { class: 'stat' }, el('strong', null, `${st}일`), el('span', null, '연속 참여')),
            el('div', { class: 'stat' }, el('strong', null, `${Math.min(prog.slot, config.slotsPerDay)}/${config.slotsPerDay}`), el('span', null, '오늘 진행'))),
          el('div', { class: 'hero-week' }, el('h2', { class: 'card-title' }, '이번 주 기록'), weekStrip())),
        el('section', { class: 'card plan' },
          el('div', { class: 'plan-head' }, el('h2', { class: 'card-title' }, '오늘의 두뇌 운동'), el('span', { class: 'muted' }, `${config.slotsPerDay}가지 · 약 ${totalMinutes()}분`)),
          el('ol', { class: 'plan-list' }, plan),
          startBtn,
          doneToday && extraLeft > 0 ? el('p', { class: 'muted center' }, `추가 문제는 오늘 ${extraLeft}번 더 할 수 있어요.`) : null),
        el('section', { class: 'card week-card' }, el('h2', { class: 'card-title' }, '이번 주 기록'), weekStrip())),
      el('p', { class: 'footnote' }, '두뇌운동은 매일의 두뇌 활동을 돕는 앱이며, 질병을 진단하거나 치료하지 않습니다.')));
  }

  /* 글자 크기: 어느 화면에서나 한 번에 바꾸기 */
  const fontBtn = () => el('button', { class: 'btn btn-font', type: 'button', 'aria-label': '글자 크기 바꾸기', onclick: openFontSheet },
    el('span', { class: 'font-ico', 'aria-hidden': 'true' }, el('small', null, '가'), '가'), el('span', { class: 'font-label' }, '글자 크기'));
  function openFontSheet() {
    const cur = S.settings().fontStep;
    modal({
      title: '글자 크기',
      text: '보기 편한 크기를 눌러 주세요.',
      body: el('div', { class: 'font-options' }, FONT_SIZES.map((px, i) =>
        el('button', { class: 'font-option' + (cur === i ? ' on' : ''), type: 'button', 'aria-pressed': String(cur === i), onclick: () => {
          store.set('settings', { ...S.settings(), fontStep: i });
          applySettings();
          document.querySelectorAll('.overlay').forEach((o) => o.remove());
          if (!run) renderHome();
        } }, el('span', { class: 'font-sample', style: `font-size:${px}px` }, '가나다 123'), el('span', { class: 'font-name' }, FONT_LABELS[i])))),
      buttons: [{ label: '닫기' }],
    });
  }

  function openSettings() {
    const s = S.settings();
    const seg = (label, opts, cur, key) => el('div', { class: 'setting' }, el('span', null, label),
      el('div', { class: 'seg' }, opts.map(([t, v]) => el('button', { class: 'seg-btn' + (cur === v ? ' on' : ''), type: 'button', 'aria-pressed': String(cur === v), onclick: (e) => {
        store.set('settings', { ...S.settings(), [key]: v });
        applySettings();
        e.currentTarget.parentNode.querySelectorAll('.seg-btn').forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-pressed', String(b === e.currentTarget)); });
      } }, t))));
    modal({
      title: '설정',
      body: el('div', { class: 'settings' },
        seg('글자 크기', FONT_LABELS.map((t, i) => [t, i]), s.fontStep, 'fontStep'),
        seg('문제 읽어주기', [['켜기', true], ['끄기', false]], s.autoTTS, 'autoTTS'),
        installRow(),
        el('div', { class: 'setting dev' }, el('span', null, '시험용'),
          el('div', { class: 'dev-btns' },
            el('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => modal({ title: '기록을 모두 지울까요?', text: '이 기기에 저장된 기록, 레벨, 가입 정보가 모두 지워지고 처음 상태로 돌아갑니다.', buttons: [{ label: '모두 지우기', kind: 'danger', onClick: () => { document.querySelectorAll('.overlay').forEach((o) => o.remove()); store.clear(); applySettings(); renderHome(); } }, { label: '취소' }] }) }, '기록 모두 지우기'),
            el('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => {
              const y = DN.addDays(DN.today(), -1);
              store.set('firstDay', y);
              const days = S.days(); days[y] = { done: true, results: [] }; store.set('days', days);
              const p = S.profile(); store.set('profile', { ...p, registered: false });
              document.querySelectorAll('.overlay').forEach((o) => o.remove());
              renderHome();
            } }, '둘째 날로 가정하기'))),
        el('div', { class: 'setting dev dev-col' }, el('span', null, '퍼즐 하나 골라 해 보기 (기록에 남지 않는 연습)'),
          el('div', { class: 'dev-puzzles' }, DN.ALL.map((id) => el('button', { class: 'btn btn-secondary btn-sm', type: 'button', onclick: () => {
            document.querySelectorAll('.overlay').forEach((o) => o.remove());
            run = { mode: 'extra', practice: true, order: [id], slot: 0 };
            renderIntro(null);
          } }, DN.puzzles[id].name))))),
      buttons: [{ label: '닫기', kind: 'primary', onClick: renderHome }],
    });
  }

  /* 앱 설치 안내: 기기와 브라우저에 따라 다르게 */
  function installRow() {
    const p = DN.pwa || {};
    let body;
    if (p.isStandalone && p.isStandalone()) {
      body = el('span', { class: 'install-ok' }, p.offlineReady ? '설치됨 · 인터넷 없이 사용 가능' : '설치됨');
    } else if (p.deferred) {
      body = el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: async (e) => {
        const ok = await p.install();
        e.currentTarget.replaceWith(el('span', { class: 'install-ok' }, ok ? '설치했어요' : '나중에 다시 설치할 수 있어요'));
      } }, '홈 화면에 설치');
    } else if (p.isIOS && p.isIOS() && p.supported) {
      body = el('span', { class: 'install-help' }, 'Safari 아래쪽 [공유] 버튼 → [홈 화면에 추가]');
    } else if (p.supported) {
      body = el('span', { class: 'install-help' }, '브라우저 메뉴(⋮)에서 [앱 설치] 또는 [홈 화면에 추가]');
    } else {
      body = el('span', { class: 'install-help' }, '이 주소에서는 설치할 수 없어요');
    }
    return el('div', { class: 'setting' }, el('span', null, '앱으로 설치'), body);
  }

  /* ---------- 가입 안내 (둘째 날부터) ---------- */
  function renderSignup() {
    const input = el('input', { class: 'name-input', type: 'text', maxlength: '10', placeholder: '예: 김순자', 'aria-label': '부르실 이름', autocomplete: 'off' });
    app.replaceChildren(el('div', { class: 'screen narrow' },
      el('header', { class: 'appbar' }, brand()),
      el('section', { class: 'card signup' },
        el('h1', null, '매일 이어서 하시려면 가입해 주세요'),
        el('ul', { class: 'benefits' },
          el('li', null, '매일의 기록이 끊기지 않고 이어져요'),
          el('li', null, '기기를 바꿔도 기록을 이어 갈 수 있어요 (정식 버전)'),
          el('li', null, '가족이 함께 볼 수 있어요 (준비 중)')),
        el('label', { class: 'field' }, el('span', null, '부르실 이름 (안 적으셔도 돼요)'), input),
        el('button', { class: 'btn btn-primary btn-xl', type: 'button', onclick: () => {
          store.set('profile', { registered: true, name: input.value.trim().slice(0, 10) });
          startDaily();
        } }, '가입하고 시작하기'),
        el('p', { class: 'footnote' }, '시험판에서는 이 기기에만 저장돼요. 정식 버전은 카카오 로그인 등으로 가입합니다.'),
        el('button', { class: 'btn btn-ghost', type: 'button', onclick: renderHome }, '처음으로 돌아가기'))));
    say('매일 이어서 하시려면 가입해 주세요.');
  }

  /* ---------- 진행 ---------- */
  let run = null;

  function startDaily() {
    if (!store.get('firstDay', null)) store.set('firstDay', DN.today());
    const prog = S.progress();
    store.set('progress', prog);
    run = { mode: 'daily', order: todayOrder(), slot: prog.slot };
    renderIntro(null);
  }
  function startExtra() {
    const e = S.extra();
    store.set('extra', { date: DN.today(), count: e.count + 1 });
    const id = DN.ALL[Math.floor(Math.random() * DN.ALL.length)];
    run = { mode: 'extra', order: [id], slot: 0 };
    renderIntro(null);
  }

  function stepper() {
    if (run.mode !== 'daily') return el('div', { class: 'stepper extra' }, '추가 문제');
    return el('ol', { class: 'stepper', 'aria-label': `${config.slotsPerDay}개 중 ${run.slot + 1}번째` },
      run.order.map((id, i) => el('li', { class: i < run.slot ? 'done' : i === run.slot ? 'now' : '' },
        el('span', { class: 'step-dot' }, i < run.slot ? '✓' : String(i + 1)),
        el('span', { class: 'step-label' }, DN.puzzles[id].name))));
  }

  /* 문제 소개: 무엇을, 어떻게, 몇 분 */
  function renderIntro(prevName) {
    tts.stop();
    const pz = DN.puzzles[run.order[run.slot]];
    const lv = S.levels()[pz.id] || 1;
    app.replaceChildren(el('div', { class: 'screen intro' },
      el('header', { class: 'play-top' },
        el('button', { class: 'btn btn-ghost', type: 'button', onclick: pause }, '잠시 멈춤'),
        stepper(),
        fontBtn(),
        el('span', { class: 'step-count' }, run.mode === 'daily' ? `${run.slot + 1} / ${config.slotsPerDay}` : '')),
      prevName ? el('div', { class: 'done-banner', role: 'status' }, el('span', { class: 'check' }, '✓'), `${prevName} 완료! 잘하셨어요.`) : null,
      el('section', { class: 'card intro-card' },
        el('div', { class: 'intro-meta' }, tag(pz), el('span', { class: 'muted' }, `${pz.itemsPerRound}문제 · 약 ${pz.minutes}분 · 레벨 ${lv}`)),
        el('h1', null, pz.name),
        el('p', { class: 'intro-how' }, pz.how),
        el('div', { class: 'example' }, el('span', { class: 'example-label' }, '예시'), el('div', { class: 'example-body', html: pz.example })),
        el('div', { class: 'intro-actions' },
          el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => tts.speak(pz.how) }, '설명 듣기'),
          el('button', { class: 'btn btn-primary btn-xl', type: 'button', onclick: startSlot }, '시작하기')))));
    say((prevName ? '잘하셨어요. ' : '') + `${run.mode === 'daily' ? `${run.slot + 1}번째 문제, ` : ''}${pz.name}입니다. ${pz.how}`);
  }

  function startSlot() {
    const id = run.order[run.slot];
    run.puzzle = DN.puzzles[id];
    run.level = S.levels()[id] || 1;
    run.item = 0;
    buildPlay();
    startItem();
  }

  function buildPlay() {
    const pz = run.puzzle;
    const ui = (run.ui = {});
    ui.instruction = el('p', { class: 'instruction', 'aria-live': 'polite' });
    ui.stage = el('div', { class: 'stage' });
    ui.feedback = el('div', { class: 'feedback', role: 'status' });
    ui.items = el('div', { class: 'item-progress' });
    ui.primary = el('button', { class: 'btn btn-primary btn-action', type: 'button', onclick: () => run.q && run.q.submit && run.q.submit() });
    ui.actionHint = el('span', { class: 'action-hint' });
    const root = el('div', { class: 'screen play' },
      el('header', { class: 'play-top' },
        el('button', { class: 'btn btn-ghost', type: 'button', onclick: pause }, '잠시 멈춤'),
        stepper(),
        fontBtn(),
        el('span', { class: 'step-count' }, run.mode === 'daily' ? `${run.slot + 1} / ${config.slotsPerDay}` : '')),
      el('div', { class: 'play-body' },
        el('aside', { class: 'card panel' },
          el('div', { class: 'panel-top' }, tag(pz), ui.items),
          el('h1', { class: 'panel-title' }, pz.name),
          ui.instruction,
          el('button', { class: 'btn btn-secondary btn-sm listen', type: 'button', onclick: () => tts.speak(ui.instruction.textContent) }, el('span', { class: 'l-full' }, '다시 '), '듣기'),
          ui.feedback),
        el('section', { class: 'card work' }, ui.stage)),
      el('footer', { class: 'actionbar' },
        el('button', { class: 'btn btn-help', type: 'button', onclick: askHelp }, el('span', { class: 'help-ico', 'aria-hidden': 'true' }, '?'), '도움말'),
        ui.actionHint, ui.primary));
    root.addEventListener('pointerdown', resetIdle);
    app.replaceChildren(root);
  }

  function setAction(label, enabled) {
    const { primary, actionHint } = run.ui;
    if (!label) {
      primary.hidden = true;
      actionHint.textContent = '모두 맞히면 자동으로 넘어가요';
      return;
    }
    primary.hidden = false;
    primary.textContent = label;
    primary.disabled = !enabled;
    actionHint.textContent = '';
  }

  /* 스마트폰: 퍼즐이 문제 칸보다 크면 칸에 맞게 줄여서 한 화면에 모두 보이게 함 */
  const phoneMQ = window.matchMedia ? window.matchMedia('(max-width: 600px)') : { matches: false };
  const FIT_MIN = 0.55;
  let fitRO = null, fitRaf = 0;
  function fitStage() {
    fitRaf = 0;
    if (!run || !run.ui || !run.q || !run.q.el || !run.q.el.style) return;
    const stage = run.ui.stage, q = run.q.el;
    q.style.transform = '';
    q.removeAttribute('data-fit');
    if (!phoneMQ.matches) return;
    const availH = stage.clientHeight, availW = stage.clientWidth;
    const nh = q.offsetHeight, nw = Math.max(q.offsetWidth, q.scrollWidth);
    if (!availH || !availW || !nh || !nw) return;
    const raw = Math.min(1, availH / nh, availW / nw);
    const s = Math.max(FIT_MIN, raw);
    if (s < 0.995) {
      // 더 줄일 수 없을 만큼 큰 경우: 위쪽에 맞추고 문제 칸 안에서 스크롤
      q.style.transformOrigin = raw < FIT_MIN ? 'top center' : 'center center';
      q.style.transform = `scale(${s.toFixed(3)})`;
      q.setAttribute('data-fit', s.toFixed(2));
    }
  }
  const scheduleFit = () => { if (!fitRaf) fitRaf = requestAnimationFrame(fitStage); };
  function watchFit() {
    if (fitRO) { fitRO.disconnect(); fitRO = null; }
    scheduleFit();
    if (!('ResizeObserver' in window) || !run || !run.ui) return;
    fitRO = new ResizeObserver(scheduleFit);
    fitRO.observe(run.ui.stage);
    fitRO.observe(run.q.el);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleFit);
  }

  function startItem() {
    if (run.q && run.q.destroy) run.q.destroy();
    Object.assign(run, { wrongs: 0, hinted: false, revealed: false, locked: false, t0: Date.now() });
    setAction(null);
    const seed = run.mode === 'daily' ? `${DN.today()}|${run.slot}|${run.item}|L${run.level}` : `${Date.now()}|${Math.random()}`;
    run.q = run.puzzle.create({ level: run.level, rnd: DN.rng(seed), correct: onCorrect, wrong: onWrong, setInstruction, setAction });
    run.ui.stage.classList.remove('correct');
    run.ui.stage.replaceChildren(run.q.el);
    watchFit();
    const n = run.puzzle.itemsPerRound;
    run.ui.items.replaceChildren(...(n > 1 ? [el('span', { class: 'muted' }, `문제 ${run.item + 1}/${n}`), el('span', { class: 'mini-dots' }, Array.from({ length: n }, (_, i) => el('i', { class: i < run.item ? 'done' : i === run.item ? 'now' : '' })))] : []));
    feedback('');
    setInstruction(run.q.instruction);
    resetIdle();
  }

  function setInstruction(text) {
    run.ui.instruction.textContent = text;
    say(text);
  }

  let fbTimer = null;
  function feedback(text, kind, ms) {
    const f = run.ui.feedback;
    clearTimeout(fbTimer);
    f.className = 'feedback' + (kind ? ' ' + kind : '') + (text ? ' show' : '');
    f.textContent = text;
    if (ms) fbTimer = setTimeout(() => feedback(''), ms);
  }

  let idleTimer = null;
  function resetIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (run && run.ui && !run.locked) feedback('도움이 필요하시면 아래 [도움말]을 눌러 주세요.', 'soft');
    }, config.idleHelpMs);
  }

  function askHelp() {
    if (!run || run.locked) return;
    run.hinted = true;
    run.q.hint();
    feedback('반짝이는 곳을 보세요.', 'hint', 4000);
  }

  function onWrong(msg) {
    if (run.locked) return;
    run.wrongs++;
    resetIdle();
    if (run.wrongs === 1) {
      feedback(msg || '한 번 더 볼까요?', 'soft', 4000);
    } else if (run.wrongs === 2) {
      run.hinted = true;
      run.q.hint();
      feedback('도움말을 켜 드렸어요. 반짝이는 곳을 보세요.', 'hint', 4000);
    } else if (!run.revealed) {
      run.revealed = true;
      run.q.reveal();
      if (run.q.endsOnReveal === false) {
        feedback('반짝이는 곳을 눌러 주세요.', 'hint');
      } else {
        run.locked = true;
        setAction(null);
        feedback('같이 해 봤어요. 다음으로 넘어갈게요.', 'hint');
        record(false);
        setTimeout(nextItem, 2400);
      }
    } else {
      run.q.hint();
    }
  }

  function onCorrect() {
    if (run.locked) return;
    run.locked = true;
    clearTimeout(idleTimer);
    // 카드 짝 맞추기처럼 몇 번 틀리는 게 자연스러운 퍼즐은 퍼즐이 스스로 판단
    record((run.q.selfOk ? run.q.selfOk() : run.wrongs === 0) && !run.hinted && !run.revealed);
    run.ui.stage.classList.add('correct');
    run.ui.primary.disabled = true;
    feedback(PRAISE[Math.floor(Math.random() * PRAISE.length)], 'good');
    setTimeout(nextItem, 1200);
  }

  function record(self) {
    if (run.practice) return; // 연습은 기록·레벨에 반영하지 않음
    const id = run.puzzle.id;
    const log = S.log();
    log[id] = [...(log[id] || []), self].slice(-12);
    store.set('itemlog', log);
    const days = S.days();
    const d = days[DN.today()] || { done: false, results: [] };
    d.results.push({ puzzle: id, level: run.level, self, wrongs: run.wrongs, hint: run.hinted, ms: Date.now() - run.t0, mode: run.mode });
    days[DN.today()] = d;
    store.set('days', days);
  }

  function adjustLevel(id) {
    const log = S.log();
    const recent = (log[id] || []).slice(-config.levelWindow);
    if (recent.length < config.levelWindow) return;
    const rate = recent.filter(Boolean).length / recent.length;
    const levels = S.levels();
    let lv = levels[id] || 1;
    if (rate > config.levelUp && lv < 3) lv++;
    else if (rate < config.levelDown && lv > 1) lv--;
    else return;
    levels[id] = lv;
    store.set('levels', levels);
    log[id] = [];
    store.set('itemlog', log);
  }

  function nextItem() {
    run.item++;
    if (run.item < run.puzzle.itemsPerRound) { startItem(); return; }
    finishSlot();
  }

  function finishSlot() {
    if (run.q && run.q.destroy) run.q.destroy();
    clearTimeout(idleTimer);
    if (run.practice) { run = null; renderHome(); return; }
    adjustLevel(run.puzzle.id);
    const doneName = run.puzzle.name;
    if (run.mode === 'extra') { renderComplete(true); return; }
    const slot = run.slot + 1;
    store.set('progress', { date: DN.today(), slot });
    if (slot >= config.slotsPerDay) {
      const days = S.days();
      days[DN.today()] = { ...(days[DN.today()] || { results: [] }), done: true };
      store.set('days', days);
      renderComplete(false);
      return;
    }
    run.slot = slot;
    renderIntro(doneName);
  }

  function pause() {
    clearTimeout(idleTimer);
    tts.stop();
    modal({
      title: '잠시 멈췄어요',
      text: '지금까지 푼 문제는 저장돼요. 언제든 이어서 하실 수 있어요.',
      buttons: [
        { label: '계속하기', kind: 'primary', onClick: resetIdle },
        { label: '처음 화면으로', onClick: quit },
      ],
    });
  }

  function quit() {
    if (run && run.q && run.q.destroy) run.q.destroy();
    clearTimeout(idleTimer);
    run = null;
    renderHome();
  }

  /* ---------- 오늘의 기록 ---------- */
  function renderComplete(extra) {
    tts.stop();
    const st = streak();
    const extraLeft = config.extraPerDay - S.extra().count;
    const res = (S.days()[DN.today()] || { results: [] }).results.filter((r) => r.mode === (extra ? 'extra' : 'daily'));
    const minutes = Math.max(1, Math.round(res.reduce((a, r) => a + r.ms, 0) / 60000));
    app.replaceChildren(el('div', { class: 'screen narrow complete' },
      el('header', { class: 'appbar' }, brand()),
      el('section', { class: 'card' },
        el('div', { class: 'stamp', 'aria-hidden': 'true' }, el('span', null, '참'), el('span', null, '잘했어요')),
        el('h1', { class: 'center' }, extra ? '추가 문제를 마쳤어요' : '오늘의 두뇌 운동을 마쳤어요'),
        el('div', { class: 'result-stats' },
          el('div', { class: 'stat' }, el('strong', null, `${minutes}분`), el('span', null, '운동한 시간')),
          el('div', { class: 'stat' }, el('strong', null, `${res.length}개`), el('span', null, '푼 문제')),
          el('div', { class: 'stat' }, el('strong', null, `${st}일`), el('span', null, '연속 참여'))),
        !extra ? el('ul', { class: 'done-list' }, todayOrder().map((id) => el('li', null, el('span', { class: 'check' }, '✓'), el('span', { class: 'done-name' }, DN.puzzles[id].name), tag(DN.puzzles[id])))) : null,
        !extra ? el('div', null, el('h2', { class: 'card-title' }, '이번 주 기록'), weekStrip()) : null,
        el('div', { class: 'complete-actions' },
          el('button', { class: 'btn btn-secondary', type: 'button', onclick: renderHome }, '처음 화면으로'),
          extraLeft > 0 ? el('button', { class: 'btn btn-primary', type: 'button', onclick: startExtra }, `하나 더 하기 (${extraLeft}번 남음)`) : null))));
    say(extra ? '잘하셨어요!' : `오늘의 두뇌 운동을 마쳤어요. ${st > 1 ? `${st}일째 이어 하고 계세요. ` : ''}잘하셨어요!`);
  }

  /* ---------- 시작 ---------- */
  function boot() {
    const qs = new URLSearchParams(location.search);
    if (qs.has('reset')) store.clear();
    if (qs.has('day2')) {
      const y = DN.addDays(DN.today(), -1);
      store.set('firstDay', y);
      const days = S.days();
      days[y] = { done: true, results: [] };
      store.set('days', days);
    }
    tts.init();
    applySettings();
    renderHome();
  }
  function practice(id) { run = { mode: 'extra', practice: true, order: [id], slot: 0 }; renderIntro(null); }
  DN.app = { renderHome, startDaily, startExtra, startSlot, practice, get run() { return run; } };
  boot();
})();
