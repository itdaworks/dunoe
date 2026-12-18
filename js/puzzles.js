/* 두뇌운동 MVP - 퍼즐 5종
 * 각 퍼즐: create(ctx) → { el, instruction, hint(), reveal(), endsOnReveal, destroy() }
 * ctx: { level, rnd, correct(), wrong(msg), setInstruction(text) }
 */
(function () {
  'use strict';
  const { el, svgEl, pick, shuffle, sample, randInt, range, shake } = DN;
  const P = (DN.puzzles = {});

  /* ================= 1. 자모 나누기 (언어) ================= */
  const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  const JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
  const JONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  const SYLLABLES = {
    1: '산달별집밥옷공밤숲책문손발물불강곰감눈말'.split(''),
    2: '꽃떡빵쌀꿈뺨쑥왕원귤괜뭘꽉쌍딸'.split(''),
    3: '닭값삶앉읽넓젊몫흙밟굶없많끓핥'.split(''),
  };
  function decompose(ch) {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c < 0 || c > 11171) return null;
    const parts = [CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)]];
    const jong = c % 28;
    if (jong) parts.push(JONG[jong]);
    return parts;
  }
  DN.decompose = decompose;

  P.jamo = {
    id: 'jamo', domain: '언어', name: '자모 나누기', itemsPerRound: 5, minutes: 2,
    how: '글자 하나를 자음, 모음, 받침으로 나눕니다. 아래 조각을 순서대로 누르면 빈칸이 채워져요.',
    example: '<span class="ex-box">달</span><span class="ex-op">→</span><span class="ex-box">ㄷ</span><span class="ex-op">+</span><span class="ex-box">ㅏ</span><span class="ex-op">+</span><span class="ex-box">ㄹ</span>',
    create(ctx) {
      const r = ctx.rnd, lv = ctx.level;
      const ch = pick(r, SYLLABLES[lv]);
      const parts = decompose(ch);
      const tileCount = { 1: 6, 2: 8, 3: 9 }[lv];
      const consonants = [...new Set([...CHO, ...JONG.filter(Boolean)])];
      const pool = [...consonants, ...JUNG].filter((j) => !parts.includes(j));
      const tiles = shuffle(r, [...parts, ...sample(r, pool, tileCount - parts.length)]);

      let pos = 0;
      const slots = parts.map(() => el('div', { class: 'slot' }));
      const tileEls = tiles.map((t) => {
        const b = el('button', { class: 'tile', type: 'button', onclick: () => tap(b, t) }, t);
        return b;
      });
      function clearHint() { tileEls.forEach((b) => b.classList.remove('pulse')); }
      function tap(b, t) {
        if (pos >= parts.length) return;
        if (t === parts[pos]) {
          slots[pos].textContent = t;
          slots[pos].classList.add('filled');
          b.classList.add('used');
          b.disabled = true;
          pos++;
          clearHint();
          if (pos === parts.length) ctx.correct();
        } else {
          shake(b);
          shake(slots[pos]);
          ctx.wrong();
        }
      }
      const labels = parts.length > 2 ? '자음, 모음, 받침' : '자음과 모음';
      return {
        instruction: `‘${ch}’를 ${labels}으로 나눠 보세요.`,
        el: el('div', { class: 'jamo' },
          el('div', { class: 'jamo-row' },
            el('div', { class: 'syllable' }, ch),
            el('div', { class: 'arrow', 'aria-hidden': 'true' }, '→'),
            slots.flatMap((s, i) => (i ? [el('span', { class: 'plus' }, '+'), s] : [s]))),
          el('div', { class: 'tiles' }, tileEls)),
        hint() {
          clearHint();
          const b = tileEls.find((x) => !x.disabled && x.textContent === parts[pos]);
          if (b) b.classList.add('pulse');
        },
        reveal() {
          clearHint();
          for (; pos < parts.length; pos++) {
            slots[pos].textContent = parts[pos];
            slots[pos].classList.add('filled', 'revealed');
          }
          tileEls.forEach((b) => (b.disabled = true));
        },
      };
    },
  };

  /* ================= 2. 도형 찾아 칠하고 세기 (시지각·주의) ================= */
  const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star'];
  const SHAPE_NAME = { circle: '동그라미', square: '네모', triangle: '세모', diamond: '마름모', star: '별' };
  function starPoints() {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = ((-90 + i * 36) * Math.PI) / 180;
      const rr = i % 2 ? 19 : 44;
      pts.push(`${(50 + rr * Math.cos(a)).toFixed(1)},${(53 + rr * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(' ');
  }
  const SHAPE_MARKUP = {
    circle: '<circle cx="50" cy="50" r="38"/>',
    square: '<rect x="15" y="15" width="70" height="70"/>',
    triangle: '<polygon points="50,12 91,86 9,86"/>',
    diamond: '<polygon points="50,7 93,50 50,93 7,50"/>',
    star: `<polygon points="${starPoints()}"/>`,
    pentagon: `<polygon points="${polyPoints(5, 42, -90)}"/>`,
    hexagon: `<polygon points="${polyPoints(6, 42, 0)}"/>`,
    cross: '<polygon points="37,10 63,10 63,37 90,37 90,63 63,63 63,90 37,90 37,63 10,63 10,37 37,37"/>',
    trapezoid: '<polygon points="30,20 70,20 92,82 8,82"/>',
  };
  Object.assign(SHAPE_NAME, { pentagon: '오각형', hexagon: '육각형', cross: '십자', trapezoid: '사다리꼴' });
  function polyPoints(n, rr, startDeg) {
    return range(0, n - 1).map((i) => {
      const a = ((startDeg + (360 / n) * i) * Math.PI) / 180;
      return `${(50 + rr * Math.cos(a)).toFixed(1)},${(52 + rr * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
  }
  const shapeSvg = (kind) =>
    `<svg viewBox="0 0 100 100" aria-hidden="true" class="shape-svg">${SHAPE_MARKUP[kind]}</svg>`;

  P.shapes = {
    id: 'shapes', domain: '시지각·주의', name: '도형 찾아 칠하고 세기', itemsPerRound: 5, minutes: 4,
    how: '보기와 같은 모양을 모두 찾아 누르면 색이 칠해져요. 다 찾으면 모두 몇 개인지 고릅니다.',
    get example() { return ['star', 'circle', 'star', 'square'].map((k, i) => `<span class="ex-shape${i % 2 ? '' : ' on'}">${shapeSvg(k)}</span>`).join(''); },
    create(ctx) {
      const r = ctx.rnd, lv = ctx.level;
      const cfg = { 1: { kinds: 2, total: 12, cols: 4, t: [3, 5] }, 2: { kinds: 3, total: 20, cols: 5, t: [4, 7] }, 3: { kinds: 4, total: 28, cols: 7, t: [5, 9] } }[lv];
      const kinds = sample(r, SHAPES, cfg.kinds);
      const target = kinds[0];
      const n = randInt(r, cfg.t[0], cfg.t[1]);
      const others = range(1, cfg.total - n).map(() => pick(r, kinds.slice(1)));
      const items = shuffle(r, [...Array(n).fill(target), ...others]);

      let found = 0, phase = 1;
      const cells = items.map((kind) => {
        const b = el('button', { class: 'shape-cell', type: 'button', 'aria-label': SHAPE_NAME[kind], html: shapeSvg(kind) });
        b.dataset.kind = kind;
        b.addEventListener('click', () => tap(b));
        return b;
      });
      const grid = el('div', { class: 'shape-grid', style: `--cols:${cfg.cols};--rows:${Math.ceil(cfg.total / cfg.cols)}` }, cells);
      const options = el('div', { class: 'count-options', hidden: true });
      const answers = shuffle(r, n > 1 ? [n - 1, n, n + 1] : [n, n + 1, n + 2]);
      const optBtns = answers.map((v) =>
        el('button', { class: 'option-btn', type: 'button', onclick: (e) => choose(e.currentTarget, v) }, `${v}개`));
      options.append(...optBtns);

      function clearHint() { cells.forEach((c) => c.classList.remove('pulse')); }
      function tap(b) {
        if (phase !== 1 || b.classList.contains('on')) return;
        if (b.dataset.kind === target) {
          b.classList.add('on');
          found++;
          clearHint();
          if (found === n) toCount();
        } else {
          shake(b);
          ctx.wrong(`그건 ${SHAPE_NAME[b.dataset.kind]}예요. ${SHAPE_NAME[target]}를 찾아 주세요.`);
        }
      }
      function toCount() {
        phase = 2;
        options.hidden = false;
        ctx.setInstruction(`잘 찾으셨어요. 색칠한 ${SHAPE_NAME[target]}는 모두 몇 개인가요?`);
      }
      function choose(btn, v) {
        if (phase !== 2) return;
        if (v === n) { btn.classList.add('right'); phase = 3; ctx.correct(); }
        else { shake(btn); ctx.wrong('한 번 더 세어 볼까요?'); }
      }
      return {
        instruction: `${SHAPE_NAME[target]}를 모두 찾아 눌러 주세요.`,
        el: el('div', { class: 'shapes' },
          el('div', { class: 'target-card' }, el('span', { class: 'target-label' }, '찾을 모양'), el('span', { class: 'target-shape', html: shapeSvg(target) })),
          grid, options),
        hint() {
          clearHint();
          if (phase === 1) {
            const c = cells.find((x) => x.dataset.kind === target && !x.classList.contains('on'));
            if (c) c.classList.add('pulse');
          } else if (phase === 2) {
            let k = 0;
            cells.forEach((c) => { if (c.classList.contains('on')) c.append(el('span', { class: 'badge' }, String(++k))); });
          }
        },
        reveal() {
          clearHint();
          cells.forEach((c) => { if (c.dataset.kind === target) c.classList.add('on'); });
          if (phase === 1) toCount();
          optBtns.forEach((b, i) => { if (answers[i] === n) b.classList.add('right'); b.disabled = true; });
          phase = 3;
        },
      };
    },
  };

  /* ================= 3. 기호 계산 (수리) ================= */
  const SYMBOLS = ['★', '●', '▲', '■', '◆', '♥︎', '♣︎', '♠︎', '♪︎'];

  P.symbol = {
    id: 'symbol', domain: '수리', name: '기호 계산', itemsPerRound: 5, minutes: 3,
    how: '표에서 기호가 어떤 숫자인지 보고 계산합니다. 답을 누른 뒤 [확인]을 눌러요.',
    example: '<span class="ex-box">★=3</span><span class="ex-box">●=5</span><span class="ex-op">→</span><span class="ex-box">★ + ●</span><span class="ex-op">=</span><span class="ex-box ex-ans">8</span>',
    create(ctx) {
      const r = ctx.rnd, lv = ctx.level;
      const cfg = { 1: { n: 5, max: 9, terms: 2, minus: false }, 2: { n: 7, max: 15, terms: 2, minus: true }, 3: { n: 9, max: 20, terms: 3, minus: true } }[lv];
      const syms = sample(r, SYMBOLS, cfg.n);
      const vals = sample(r, range(1, cfg.max), cfg.n);
      let idx, ops, answer;
      for (let tries = 0; tries < 100; tries++) {
        idx = sample(r, range(0, cfg.n - 1), cfg.terms);
        ops = range(2, cfg.terms).map(() => (cfg.minus && r() < 0.5 ? '−' : '+'));
        let total = vals[idx[0]], ok = true;
        ops.forEach((op, i) => {
          total = op === '+' ? total + vals[idx[i + 1]] : total - vals[idx[i + 1]];
          if (total < 0) ok = false;
        });
        answer = total;
        if (ok) break;
      }

      const legend = el('div', { class: 'legend' },
        syms.map((s, i) => el('div', { class: 'legend-cell' }, el('span', { class: 'sym' }, s), el('span', { class: 'val' }, String(vals[i])))));
      const termEls = idx.map((i) => el('span', { class: 'term' }, el('span', { class: 'sym' }, syms[i]), el('span', { class: 'term-val' }, String(vals[i]))));
      const display = el('span', { class: 'answer-box' }, '?');
      const eq = el('div', { class: 'equation' },
        el('div', { class: 'eq-terms' }, termEls.map((t, i) => el('div', { class: 'eq-row' }, el('span', { class: 'op' }, i ? ops[i - 1] : ''), t))),
        el('div', { class: 'eq-result' }, el('span', { class: 'op' }, '='), display));

      let input = '', done = false;
      const show = () => { display.textContent = input || '?'; display.classList.toggle('empty', !input); };
      const keys = ['1','2','3','4','5','6','7','8','9','지우기','0','모두 지우기'].map((k) =>
        el('button', { class: 'key' + (k.length > 1 ? ' key-del' : ''), type: 'button', onclick: () => press(k) }, k));
      ctx.setAction('확인', true);
      function press(k) {
        if (done) return;
        if (k === '지우기') input = input.slice(0, -1);
        else if (k === '모두 지우기') input = '';
        else if (k === '확인') {
          if (!input) return;
          if (Number(input) === answer) { done = true; display.classList.add('right'); ctx.correct(); return; }
          shake(display); input = ''; ctx.wrong('계산을 한 번 더 볼까요?');
        } else if (input.length < 3) input += k;
        show();
      }
      show();
      return {
        instruction: '표를 보고 기호를 숫자로 바꿔 계산하세요.',
        el: el('div', { class: 'symbol' }, legend, eq, el('div', { class: 'keypad' }, keys)),
        submit() { press('확인'); },
        hint() { termEls.forEach((t) => t.classList.add('show-val')); },
        reveal() { done = true; input = String(answer); show(); display.classList.add('revealed'); termEls.forEach((t) => t.classList.add('show-val')); },
      };
    },
  };

  /* ================= 4. 점 위치 (보고 찍기 / 기억해서 찍기) ================= */
  P.dots = {
    id: 'dots', domain: '기억', name: '점 위치 기억하기', itemsPerRound: 5, minutes: 3,
    how: '점이 찍힌 자리를 보고 똑같은 자리에 점을 찍습니다. 익숙해지면 잠깐 보고 기억해서 찍어요.',
    example: '<span class="ex-grid">' + [1,0,0,1,0,1,0,0,0,0,1,0].map((v) => `<i class="${v ? 'on' : ''}"></i>`).join('') + '</span>',
    create(ctx) {
      const r = ctx.rnd, lv = ctx.level;
      const cfg = { 1: { size: 4, k: [3, 4], mode: 'copy' }, 2: { size: 4, k: [5, 6], mode: 'memory', show: 4 }, 3: { size: 5, k: [7, 8], mode: 'memory', show: 3 } }[lv];
      const N = cfg.size * cfg.size;
      const answer = new Set(sample(r, range(0, N - 1), randInt(r, cfg.k[0], cfg.k[1])));
      const picked = new Set();
      const timers = [];
      let enabled = cfg.mode === 'copy', done = false;

      const makeGrid = (interactive) => {
        const cells = range(0, N - 1).map((i) => {
          const c = el(interactive ? 'button' : 'div', { class: 'dot-cell', type: interactive ? 'button' : null, 'aria-label': `${Math.floor(i / cfg.size) + 1}번째 줄 ${(i % cfg.size) + 1}번째 칸` });
          if (interactive) c.addEventListener('click', () => toggle(i));
          return c;
        });
        return { cells, node: el('div', { class: 'dot-grid' + (interactive ? '' : ' ref'), style: `--size:${cfg.size}` }, cells) };
      };
      const input = makeGrid(true);
      const status = el('div', { class: 'dot-status' });

      function toggle(i) {
        if (!enabled || done) return;
        if (picked.has(i)) picked.delete(i); else picked.add(i);
        input.cells[i].classList.toggle('on', picked.has(i));
        input.cells[i].classList.remove('pulse');
      }
      function check() {
        if (!enabled || done) return;
        const wrong = [...picked].filter((i) => !answer.has(i));
        const missing = [...answer].filter((i) => !picked.has(i));
        if (!wrong.length && !missing.length) { done = true; ctx.correct(); return; }
        wrong.forEach((i) => { picked.delete(i); input.cells[i].classList.remove('on'); shake(input.cells[i]); });
        ctx.wrong(missing.length && !wrong.length ? `거의 다 됐어요. ${missing.length}개가 더 있어요.` : '조금 달라요. 다시 볼까요?');
      }
      function showAnswerOn(cells, cls) { answer.forEach((i) => cells[i].classList.add(cls)); }
      function hideAnswerOn(cells, cls) { answer.forEach((i) => cells[i].classList.remove(cls)); }

      ctx.setAction('다 했어요', cfg.mode === 'copy');
      let body;
      if (cfg.mode === 'copy') {
        const ref = makeGrid(false);
        showAnswerOn(ref.cells, 'on');
        body = el('div', { class: 'dots-pair' },
          el('div', { class: 'grid-wrap' }, el('div', { class: 'grid-caption' }, '보기'), ref.node),
          el('div', { class: 'grid-wrap' }, el('div', { class: 'grid-caption' }, '여기에 찍기'), input.node));
      } else {
        showAnswerOn(input.cells, 'on');
        let left = cfg.show;
        status.textContent = `잘 기억하세요… ${left}`;
        const tick = () => {
          left--;
          if (left > 0) { status.textContent = `잘 기억하세요… ${left}`; timers.push(setTimeout(tick, 1000)); return; }
          hideAnswerOn(input.cells, 'on');
          enabled = true;
          status.textContent = '';
          ctx.setAction('다 했어요', true);
          ctx.setInstruction('기억한 자리에 점을 찍고 [다 했어요]를 눌러 주세요.');
        };
        timers.push(setTimeout(tick, 1000));
        body = el('div', { class: 'grid-wrap single' }, input.node);
      }
      /* 문제 칸의 크기를 재서, 점판이 더 크게 나오는 배치(좌우 / 위아래)를 고름 */
      const root = el('div', { class: 'dots' }, cfg.mode === 'memory' ? status : null, body);
      let ro = null;
      function layout() {
        const work = root.closest('.work');
        if (!work) return;
        const cs = getComputedStyle(work);
        const W = work.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        // 높이는 화면 기준으로 계산 (내용 크기에 끌려가지 않게)
        const bar = document.querySelector('.actionbar');
        const top = work.getBoundingClientRect().top + window.scrollY;
        const fitted = cs.containerType === 'size'; // 태블릿 가로: 문제 칸 높이가 고정됨
        const room = fitted ? work.clientHeight : window.innerHeight - top - (bar ? bar.offsetHeight : 0);
        const H = room - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 12 - (cfg.mode === 'memory' ? status.offsetHeight + 12 : 0);
        let size;
        if (cfg.mode === 'copy') {
          const capEl = root.querySelector('.grid-caption');
          const cap = (capEl ? capEl.offsetHeight : 30) + 6, gap = 20;
          const side = Math.min((W - gap) / 2, H - cap);
          const stack = Math.min(W, (H - 2 * cap - gap) / 2);
          // 둘 다 너무 작으면 위아래로 (가로 폭을 넘지 않고 세로로 조금 스크롤)
          const vertical = stack > side || side < cfg.size * 52;
          body.classList.toggle('vertical', vertical);
          size = vertical ? stack : side;
        } else {
          size = Math.min(W, H);
        }
        // 어르신 손가락 기준: 4×4면 칸이 44px 이상 되도록 최소 크기 보장
        const minSize = Math.min(W, cfg.size * 52);
        root.style.setProperty('--gsize', Math.floor(Math.max(minSize, Math.min(size, 480))) + 'px');
      }
      requestAnimationFrame(() => {
        layout();
        const work = root.closest('.work');
        if (work && 'ResizeObserver' in window) { ro = new ResizeObserver(() => layout()); ro.observe(work); }
      });
      return {
        instruction: cfg.mode === 'copy'
          ? '보기와 똑같은 자리에 점을 찍고 [다 했어요]를 눌러 주세요.'
          : `점의 자리를 ${cfg.show}초 동안 잘 기억해 주세요.`,
        el: root,
        submit: check,
        hint() {
          if (!enabled) return;
          if (cfg.mode === 'memory') {
            showAnswerOn(input.cells, 'flash');
            timers.push(setTimeout(() => hideAnswerOn(input.cells, 'flash'), 1500));
          } else {
            const m = [...answer].find((i) => !picked.has(i));
            if (m != null) input.cells[m].classList.add('pulse');
          }
        },
        reveal() {
          done = true;
          picked.forEach((i) => { if (!answer.has(i)) input.cells[i].classList.remove('on'); });
          showAnswerOn(input.cells, 'revealed');
        },
        destroy() { timers.forEach(clearTimeout); if (ro) ro.disconnect(); },
      };
    },
  };

  /* ================= 5. 숫자 순서대로 잇기 (실행) ================= */
  P.trail = {
    id: 'trail', domain: '실행', name: '숫자 순서대로 잇기', itemsPerRound: 5, minutes: 4,
    how: '흩어진 숫자를 작은 수부터 차례대로 누르면 선으로 이어져요.',
    example: '<span class="ex-circle">1</span><span class="ex-op">→</span><span class="ex-circle">2</span><span class="ex-op">→</span><span class="ex-circle">3</span><span class="ex-op">→ …</span>',
    create(ctx) {
      const r = ctx.rnd, lv = ctx.level;
      const cfg = { 1: [1, 10], 2: [1, 15], 3: [50, 70] }[lv];
      const nums = range(cfg[0], cfg[1]);
      const N = nums.length;
      // 겹치지 않게 무작위 배치 (0~1 좌표)
      let minD = 0.62 / Math.sqrt(N), pts = [];
      for (let attempt = 0; attempt < 60 && pts.length < N; attempt++) {
        pts = [];
        for (let t = 0; t < 4000 && pts.length < N; t++) {
          const p = { x: 0.07 + r() * 0.86, y: 0.07 + r() * 0.86 };
          if (pts.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= minD)) pts.push(p);
        }
        if (pts.length < N) minD *= 0.94;
      }
      const svg = svgEl('svg', { class: 'trail-lines', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
      let next = 0, keepPulse = false;
      const btns = nums.map((v, i) => {
        const b = el('button', { class: 'trail-num', type: 'button', style: `left:${(pts[i].x * 100).toFixed(2)}%;top:${(pts[i].y * 100).toFixed(2)}%` }, String(v));
        b.addEventListener('click', () => tap(i, b));
        return b;
      });
      function clearHint() { btns.forEach((b) => b.classList.remove('pulse')); }
      function pulseNext() { clearHint(); if (btns[next]) btns[next].classList.add('pulse'); }
      function tap(i, b) {
        if (next >= N || b.classList.contains('on')) return;
        if (i === next) {
          b.classList.add('on');
          if (i > 0) svg.append(svgEl('line', { x1: pts[i - 1].x * 100, y1: pts[i - 1].y * 100, x2: pts[i].x * 100, y2: pts[i].y * 100, 'vector-effect': 'non-scaling-stroke' }));
          next++;
          if (keepPulse) pulseNext(); else clearHint();
          if (next === N) ctx.correct();
        } else {
          shake(b);
          ctx.wrong(`${nums[next]}을(를) 찾아 주세요.`);
        }
      }
      return {
        instruction: `${cfg[0]}부터 ${cfg[1]}까지 차례대로 숫자를 눌러 이어 주세요.`,
        el: el('div', { class: 'trail' }, el('div', { class: 'trail-stage' }, svg, btns)),
        hint: pulseNext,
        reveal() { keepPulse = true; pulseNext(); },
        endsOnReveal: false,
      };
    },
  };

  /* ================= 6. 거꾸로 쓴 낱말 바로 읽기 (언어) ================= */
  const WORDS = {
    1: '바나나 자동차 냉장고 할머니 무지개 고구마 비행기 운동화 선풍기 우체국 시금치 호랑이 진달래 소나무 미역국 지하철 돋보기 주전자 손수건 도시락'.split(' '),
    2: '할아버지 텔레비전 김치찌개 된장찌개 전기밥솥 해바라기 비빔국수 대한민국 노래자랑 무궁화꽃 고무장갑 횡단보도 전화번호 손톱깎이 동물병원 수박화채'.split(' '),
    3: '아이스크림 엘리베이터 버스정류장 크리스마스 빨래건조대 생일케이크 오이소박이 할아버지안경 노인복지관 김치냉장고'.split(' '),
  };
  const FILLER = '가나다라마바사아자차카타파하고노도로모보소오조추'.split('');

  P.reverse = {
    id: 'reverse', domain: '언어', name: '거꾸로 쓴 낱말 바로 읽기', itemsPerRound: 5, minutes: 3,
    how: '낱말이 거꾸로 적혀 있어요. 원래 낱말이 되도록 아래 글자를 앞에서부터 차례대로 눌러 주세요.',
    example: '<span class="ex-box">차 동 자</span><span class="ex-op">→</span><span class="ex-box">자</span><span class="ex-box">동</span><span class="ex-box">차</span>',
    create(ctx) {
      const r = ctx.rnd, lv = ctx.level;
      const word = pick(r, WORDS[lv]);
      const chars = [...word];
      const extra = { 1: 0, 2: 1, 3: 2 }[lv];
      const tiles = shuffle(r, [...chars, ...sample(r, FILLER.filter((c) => !chars.includes(c)), extra)]);
      let pos = 0;
      const slots = chars.map(() => el('div', { class: 'slot' }));
      const tileEls = tiles.map((t) => {
        const b = el('button', { class: 'tile', type: 'button', onclick: () => tap(b, t) }, t);
        return b;
      });
      const clearHint = () => tileEls.forEach((b) => b.classList.remove('pulse'));
      function tap(b, t) {
        if (pos >= chars.length) return;
        if (t === chars[pos]) {
          slots[pos].textContent = t;
          slots[pos].classList.add('filled');
          b.classList.add('used');
          b.disabled = true;
          pos++;
          clearHint();
          if (pos === chars.length) ctx.correct();
        } else {
          shake(b); shake(slots[pos]);
          ctx.wrong('거꾸로 적힌 낱말을 맨 뒤 글자부터 읽어 보세요.');
        }
      }
      return {
        instruction: '거꾸로 적힌 낱말을 바로 읽어, 아래 글자를 순서대로 눌러 주세요.',
        el: el('div', { class: 'jamo reverse', style: `--n:${chars.length}` },
          el('div', { class: 'rev-word', 'aria-label': '거꾸로 적힌 낱말' }, [...chars].reverse().map((c) => el('span', { class: 'rev-ch' }, c))),
          el('div', { class: 'jamo-row rev-slots' }, slots),
          el('div', { class: 'tiles' }, tileEls)),
        hint() { clearHint(); const b = tileEls.find((x) => !x.disabled && x.textContent === chars[pos]); if (b) b.classList.add('pulse'); },
        reveal() {
          clearHint();
          for (; pos < chars.length; pos++) { slots[pos].textContent = chars[pos]; slots[pos].classList.add('filled', 'revealed'); }
          tileEls.forEach((b) => (b.disabled = true));
        },
        _solve() { chars.forEach((c) => { const b = tileEls.find((x) => !x.disabled && x.textContent === c); b.click(); }); },
      };
    },
  };

  /* ================= 7. 겹친 도형 찾기 (시지각·주의) ================= */
  const ALL_SHAPES = ['circle', 'square', 'triangle', 'diamond', 'star', 'pentagon', 'hexagon', 'cross', 'trapezoid'];

  P.overlap = {
    id: 'overlap', domain: '시지각·주의', name: '겹친 도형 찾기', itemsPerRound: 5, minutes: 3,
    how: '여러 도형이 겹쳐 그려져 있어요. 그림 속에 들어 있는 도형을 아래 보기에서 모두 찾아 눌러 주세요.',
    get example() {
      return `<span class="ex-overlap">${overlapSvg([['circle', 42, 50, 0.62], ['square', 58, 50, 0.6]])}</span><span class="ex-op">→</span>`
        + ['circle', 'square'].map((k) => `<span class="ex-shape on">${shapeSvg(k)}</span>`).join('');
    },
    create(ctx) {
      const r = ctx.rnd, lv = ctx.level;
      const cfg = { 1: { n: 2, opts: 6 }, 2: { n: 3, opts: 6 }, 3: { n: 4, opts: 8 } }[lv];
      const present = sample(r, ALL_SHAPES, cfg.n);
      const others = sample(r, ALL_SHAPES.filter((k) => !present.includes(k)), cfg.opts - cfg.n);
      const options = shuffle(r, [...present, ...others]);
      // 가운데를 중심으로 조금씩 어긋나게 겹쳐 그림
      const placed = present.map((k, i) => {
        const a = (i / cfg.n) * Math.PI * 2 + r() * 0.8;
        const d = 10 + r() * 8;
        return [k, 50 + Math.cos(a) * d, 50 + Math.sin(a) * d, 0.52 + r() * 0.16];
      });
      let found = 0, done = false;
      const cells = options.map((k) => {
        const b = el('button', { class: 'shape-cell', type: 'button', 'aria-label': SHAPE_NAME[k], html: shapeSvg(k) });
        b.dataset.kind = k;
        b.addEventListener('click', () => tap(b));
        return b;
      });
      const clearHint = () => cells.forEach((c) => c.classList.remove('pulse'));
      function tap(b) {
        if (done || b.classList.contains('on')) return;
        if (present.includes(b.dataset.kind)) {
          b.classList.add('on'); found++; clearHint();
          if (found === cfg.n) { done = true; ctx.correct(); }
        } else {
          shake(b);
          ctx.wrong(`${SHAPE_NAME[b.dataset.kind]}은(는) 그림에 없어요.`);
        }
      }
      return {
        instruction: `그림 속에 들어 있는 도형 ${cfg.n}개를 모두 찾아 눌러 주세요.`,
        el: el('div', { class: 'overlap', style: `--ocols:${cfg.opts / 2}` },
          el('div', { class: 'overlap-card', html: overlapSvg(placed) }),
          el('div', { class: 'overlap-options' }, cells)),
        hint() { clearHint(); const c = cells.find((x) => present.includes(x.dataset.kind) && !x.classList.contains('on')); if (c) c.classList.add('pulse'); },
        reveal() { clearHint(); done = true; cells.forEach((c) => { if (present.includes(c.dataset.kind)) c.classList.add('on'); }); },
        _solve() { cells.filter((c) => present.includes(c.dataset.kind)).forEach((c) => c.click()); },
      };
    },
  };
  function overlapSvg(placed) {
    return `<svg viewBox="0 0 100 100" aria-hidden="true" class="overlap-svg">${placed.map(([k, x, y, s]) =>
      `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)}) translate(-50 -50)">${SHAPE_MARKUP[k]}</g>`).join('')}</svg>`;
  }

  /* ================= 8. 숫자를 기호로 바꾸기 (수리) ================= */
  const UNITS = [{ sym: '■', val: 100, name: '백' }, { sym: '●', val: 10, name: '십' }, { sym: '△', val: 1, name: '일' }];

  P.numsym = {
    id: 'numsym', domain: '수리', name: '숫자를 기호로 바꾸기', itemsPerRound: 5, minutes: 3,
    how: '약속대로 숫자를 기호로 바꿉니다. ●는 10, △는 1이에요. 기호 버튼을 눌러 숫자를 만들고 [확인]을 눌러 주세요.',
    example: '<span class="ex-box">24</span><span class="ex-op">→</span><span class="ex-box">●● △△△△</span>',
    create(ctx) {
      const r = ctx.rnd, lv = ctx.level;
      const units = lv === 3 ? UNITS : UNITS.slice(1);
      const n = lv === 1 ? randInt(r, 11, 39) : lv === 2 ? randInt(r, 41, 99) : randInt(r, 101, 299);
      const need = units.map((u) => Math.floor((n % (u.val * 10 || 1000)) / u.val));
      if (lv === 3) need[0] = Math.floor(n / 100);
      const have = units.map(() => 0);
      const history = [];
      let done = false;
      const display = el('div', { class: 'ns-display', 'aria-live': 'polite' });
      const hintEl = el('div', { class: 'ns-hint' });
      const show = () => {
        display.replaceChildren(...(history.length ? units.flatMap((u, i) => Array.from({ length: have[i] }, () => el('span', { class: 'ns-sym' }, u.sym))) : [el('span', { class: 'ns-empty' }, '여기에 기호가 놓여요')]));
      };
      const addBtns = units.map((u, i) => el('button', { class: 'key ns-key', type: 'button', onclick: () => { if (done) return; have[i]++; history.push(i); show(); } },
        el('span', { class: 'ns-big' }, u.sym), el('span', { class: 'ns-val' }, `= ${u.val}`)));
      const delBtn = el('button', { class: 'key key-del', type: 'button', onclick: () => { if (done || !history.length) return; have[history.pop()]--; show(); } }, '하나 지우기');
      const clrBtn = el('button', { class: 'key key-del', type: 'button', onclick: () => { if (done) return; have.fill(0); history.length = 0; show(); } }, '모두 지우기');
      function check() {
        if (done || !history.length) return;
        if (have.every((v, i) => v === need[i])) { done = true; display.classList.add('right'); ctx.correct(); return; }
        shake(display);
        ctx.wrong('개수를 한 번 더 세어 볼까요?');
      }
      ctx.setAction('확인', true);
      show();
      return {
        instruction: `${n}을(를) 기호로 바꿔 보세요.`,
        el: el('div', { class: 'numsym' },
          el('div', { class: 'ns-target' }, el('span', { class: 'ns-num' }, String(n)), hintEl),
          display,
          el('div', { class: 'ns-pad', style: `--k:${units.length}` }, addBtns, delBtn, clrBtn)),
        submit: check,
        hint() { hintEl.textContent = units.map((u, i) => `${u.sym} ${need[i]}개`).join(' · '); },
        reveal() { done = true; units.forEach((u, i) => { have[i] = need[i]; }); history.push(0); show(); display.classList.add('revealed'); },
        _solve() { units.forEach((u, i) => { for (let k = 0; k < need[i]; k++) addBtns[i].click(); }); check(); },
      };
    },
  };

  /* ================= 9. 카드 짝 맞추기 (기억) ================= */
  const CARD_COLORS = ['#E9A23B', '#2E66C7', '#B23A55', '#1E6B5C', '#7B4FB8', '#C2611F'];

  P.cards = {
    id: 'cards', domain: '기억', name: '카드 짝 맞추기', itemsPerRound: 5, minutes: 4,
    how: '처음에 카드 그림을 잠깐 보여 드려요. 잘 기억했다가, 같은 그림 카드 두 장을 차례로 눌러 짝을 맞춰 주세요.',
    get example() {
      return ['star', 'circle', 'star'].map((k, i) => `<span class="ex-card${i === 1 ? ' back' : ''}" style="--c:${CARD_COLORS[i === 1 ? 1 : 0]}">${i === 1 ? '' : shapeSvg(k)}</span>`).join('');
    },
    create(ctx) {
      const r = ctx.rnd, lv = ctx.level;
      const cfg = { 1: { pairs: 3, cols: 3, preview: 5 }, 2: { pairs: 4, cols: 4, preview: 4 }, 3: { pairs: 6, cols: 4, preview: 3 } }[lv];
      const kinds = sample(r, ALL_SHAPES, cfg.pairs);
      const colors = sample(r, CARD_COLORS, cfg.pairs);
      const faces = shuffle(r, [...range(0, cfg.pairs - 1), ...range(0, cfg.pairs - 1)]);
      const timers = [];
      let enabled = false, first = null, lock = false, matched = 0, misses = 0;
      const status = el('div', { class: 'dot-status' });
      const cards = faces.map((f) => {
        const c = el('button', { class: 'mcard open', type: 'button', 'aria-label': '카드' },
          el('span', { class: 'card-face', style: `--c:${colors[f]}`, html: shapeSvg(kinds[f]) }));
        c.dataset.face = f;
        c.addEventListener('click', () => flip(c));
        return c;
      });
      function flip(c) {
        if (!enabled || lock || c.classList.contains('open')) return;
        c.classList.add('open');
        if (!first) { first = c; return; }
        if (first.dataset.face === c.dataset.face) {
          first.classList.add('matched'); c.classList.add('matched');
          first = null; matched++;
          if (matched === cfg.pairs) ctx.correct();
        } else {
          misses++;
          lock = true;
          const a = first; first = null;
          timers.push(setTimeout(() => { a.classList.remove('open'); c.classList.remove('open'); lock = false; }, 1000));
        }
      }
      let left = cfg.preview;
      status.textContent = `잘 보세요… ${left}`;
      const tick = () => {
        left--;
        if (left > 0) { status.textContent = `잘 보세요… ${left}`; timers.push(setTimeout(tick, 1000)); return; }
        cards.forEach((c) => c.classList.remove('open'));
        status.textContent = '';
        enabled = true;
        ctx.setInstruction('같은 그림 카드 두 장을 차례로 눌러 짝을 맞춰 주세요.');
      };
      timers.push(setTimeout(tick, 1000));
      return {
        instruction: '카드 그림을 잘 보고 기억해 주세요.',
        el: el('div', { class: 'cards' }, status, el('div', { class: 'card-grid', style: `--cols:${cfg.cols};--rows:${Math.ceil((cfg.pairs * 2) / cfg.cols)}` }, cards)),
        // 몇 번 틀리는 건 자연스러운 과정: 짝 수만큼까지는 혼자 해낸 것으로 봄
        selfOk: () => misses <= cfg.pairs,
        hint() {
          if (!enabled || lock) return;
          const hidden = cards.filter((c) => !c.classList.contains('matched') && !c.classList.contains('open'));
          hidden.forEach((c) => c.classList.add('peek'));
          timers.push(setTimeout(() => hidden.forEach((c) => c.classList.remove('peek')), 1300));
        },
        reveal() { cards.forEach((c) => c.classList.add('open', 'matched')); },
        destroy() { timers.forEach(clearTimeout); },
        _solve() {
          timers.forEach(clearTimeout); enabled = true; lock = false;
          cards.forEach((c) => c.classList.remove('open'));
          range(0, cfg.pairs - 1).forEach((f) => cards.filter((c) => c.dataset.face === String(f)).forEach((c) => flip(c)));
        },
      };
    },
  };

  /* ================= 10. 규칙 찾아 빈칸 채우기 (실행) ================= */
  P.pattern = {
    id: 'pattern', domain: '실행', name: '규칙 찾아 빈칸 채우기', itemsPerRound: 5, minutes: 2,
    how: '늘어선 숫자나 모양에는 규칙이 있어요. 규칙을 찾아 빈칸(?)에 들어갈 것을 아래에서 골라 주세요.',
    example: '<span class="ex-box">2</span><span class="ex-box">4</span><span class="ex-box">6</span><span class="ex-box ex-ans">?</span><span class="ex-op">→ 8</span>',
    create(ctx) {
      const r = ctx.rnd, lv = ctx.level;
      const useShape = r() < 0.5;
      let seq, kind;
      if (!useShape) {
        kind = 'num';
        if (lv === 1) { const s = randInt(r, 1, 9), k = randInt(r, 1, 3); seq = range(0, 4).map((i) => s + k * i); }
        else if (lv === 2) {
          const k = randInt(r, 2, 10);
          if (r() < 0.5) { const s = randInt(r, 1, 20); seq = range(0, 4).map((i) => s + k * i); }
          else { const s = randInt(r, 5 * k, 5 * k + 30); seq = range(0, 4).map((i) => s - k * i); }
        } else if (r() < 0.5) { const s = randInt(r, 1, 5); seq = range(0, 4).map((i) => s * 2 ** i); }
        else { const s = randInt(r, 1, 10), a = randInt(r, 1, 4), b = randInt(r, 5, 9); seq = [s]; for (let i = 1; i < 6; i++) seq.push(seq[i - 1] + (i % 2 ? a : b)); }
      } else {
        kind = 'shape';
        const motif = lv === 1 ? sample(r, SHAPES, 2) : lv === 2 ? sample(r, SHAPES, 3) : (() => { const [x, y] = sample(r, ALL_SHAPES, 2); return r() < 0.5 ? [x, x, y] : [x, y, y]; })();
        const len = lv === 1 ? 6 : lv === 2 ? 6 : 7;
        seq = range(0, len - 1).map((i) => motif[i % motif.length]);
      }
      const miss = lv === 1 ? seq.length - 1 : randInt(r, 1, seq.length - 1);
      const answer = seq[miss];
      let opts;
      if (kind === 'num') {
        const diff = Math.abs(seq[1] - seq[0]) || 1;
        const cand = [...new Set([answer + 1, answer - 1, answer + diff, answer - diff, answer + 2, answer + 10].filter((v) => v > 0 && v !== answer))];
        opts = shuffle(r, [answer, ...sample(r, cand, lv === 1 ? 2 : 3)]);
      } else {
        const pool = [...new Set([...seq, ...ALL_SHAPES])].filter((k) => k !== answer);
        opts = shuffle(r, [answer, ...sample(r, pool.slice(0, 5), lv === 1 ? 2 : 3)]);
      }
      const show = (v) => (kind === 'num' ? String(v) : shapeSvg(v));
      const qBox = el('span', { class: 'seq-box q' }, '?');
      const boxes = seq.map((v, i) => (i === miss ? qBox : el('span', { class: 'seq-box', html: show(v) })));
      let done = false;
      const optBtns = opts.map((v) => {
        const b = el('button', { class: 'option-btn seq-opt' + (kind === 'shape' ? ' shape-opt' : ''), type: 'button', html: show(v) });
        b.addEventListener('click', () => choose(b, v));
        return b;
      });
      function choose(b, v) {
        if (done || b.disabled) return;
        if (v === answer) { done = true; qBox.innerHTML = show(answer); qBox.classList.add('filled'); b.classList.add('right'); ctx.correct(); }
        else { shake(b); ctx.wrong('규칙을 다시 살펴볼까요? 앞뒤가 어떻게 바뀌는지 보세요.'); }
      }
      return {
        instruction: '규칙을 찾아 빈칸(?)에 들어갈 것을 골라 주세요.',
        el: el('div', { class: 'pattern', style: `--n:${seq.length}` }, el('div', { class: 'seq' }, boxes), el('div', { class: 'count-options' }, optBtns)),
        hint() { const w = optBtns.find((b, i) => opts[i] !== answer && !b.disabled); if (w) { w.disabled = true; w.classList.add('dim'); } },
        reveal() { done = true; qBox.innerHTML = show(answer); qBox.classList.add('filled', 'revealed'); optBtns.forEach((b, i) => { if (opts[i] === answer) b.classList.add('right'); b.disabled = true; }); },
        _solve() { optBtns[opts.indexOf(answer)].click(); },
      };
    },
  };

  /* ================= 영역과 순환 ================= */
  // 영역마다 퍼즐 2종. 날짜에 따라 번갈아 하루 5문제를 구성
  DN.DOMAINS = [
    ['언어', ['jamo', 'reverse']],
    ['시지각·주의', ['shapes', 'overlap']],
    ['수리', ['symbol', 'numsym']],
    ['기억', ['dots', 'cards']],
    ['실행', ['trail', 'pattern']],
  ];
  DN.ALL = DN.DOMAINS.flatMap(([, ids]) => ids);
  DN.dayIndex = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5); };
  DN.orderFor = (iso) => DN.DOMAINS.map(([, ids], i) => ids[(DN.dayIndex(iso) + i) % ids.length]);
})();
