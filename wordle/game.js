/* Wordle — bilingual. Fixes: guesses are checked against a real dictionary; the Indonesian list no longer
 * contains 6-letter or invalid words; typing during the flip animation can't corrupt the guess; keys on the
 * intro screen no longer throw. Adds daily + unlimited modes, hard mode, statistics, share grid. */
import { boot } from '../core/shell.js';
import { rng, hashString, dateKey } from '../core/util.js';

const ROWS = 6, LEN = 5;

boot({
  id: 'wordle',
  captureLetters: true,
  strings: {
    en: {
      'wo.daily': 'Daily word', 'wo.dailySub': 'Same word for everyone today', 'wo.free': 'Unlimited', 'wo.freeSub': 'New word every round',
      'wo.lang': 'Word language', 'wo.langAuto': 'Same as site', 'wo.hard': 'Hard mode (revealed hints must be used)',
      'wo.notWord': 'Not in the word list', 'wo.short': 'Need 5 letters', 'wo.hardMiss': 'Hard mode: use the hint {x}',
      'wo.was': 'The word was {w}', 'wo.played': "You've already played today's word. Come back tomorrow or try Unlimited!",
      'wo.streak': 'Streak', 'wo.max': 'Max streak', 'wo.winPct': 'Win %', 'wo.guesses': 'Guesses',
      'wo.great': ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great!', 'Phew!'].join('|'),
      'wo.h1': 'Guess the hidden 5-letter word in 6 tries.', 'wo.h2': 'Green = right letter, right spot. Yellow = in the word, wrong spot. Grey = not in the word.',
      'wo.h3': 'Only real words are accepted. Type on your keyboard or tap the keys.',
    },
    id: {
      'wo.daily': 'Kata harian', 'wo.dailySub': 'Kata yang sama untuk semua hari ini', 'wo.free': 'Tanpa batas', 'wo.freeSub': 'Kata baru setiap ronde',
      'wo.lang': 'Bahasa kata', 'wo.langAuto': 'Ikuti bahasa situs', 'wo.hard': 'Mode sulit (petunjuk yang terbuka wajib dipakai)',
      'wo.notWord': 'Tidak ada di daftar kata', 'wo.short': 'Butuh 5 huruf', 'wo.hardMiss': 'Mode sulit: pakai petunjuk {x}',
      'wo.was': 'Jawabannya {w}', 'wo.played': 'Kamu sudah memainkan kata hari ini. Kembali besok atau coba mode Tanpa batas!',
      'wo.streak': 'Beruntun', 'wo.max': 'Beruntun maks', 'wo.winPct': '% Menang', 'wo.guesses': 'Tebakan',
      'wo.great': ['Jenius!', 'Luar biasa!', 'Mengesankan!', 'Hebat!', 'Bagus!', 'Nyaris!'].join('|'),
      'wo.h1': 'Tebak kata 5 huruf dalam 6 percobaan.', 'wo.h2': 'Hijau = huruf dan posisi benar. Kuning = ada di kata, posisi salah. Abu-abu = tidak ada.',
      'wo.h3': 'Hanya kata yang benar-benar ada yang diterima. Ketik di keyboard atau tap tombol.',
    },
  },
  modes: [{ id: 'daily', label: 'wo.daily', sub: 'wo.dailySub' }, { id: 'free', label: 'wo.free', sub: 'wo.freeSub' }],
  options: [
    { id: 'lang', type: 'select', label: 'wo.lang', def: 'auto', choices: [{ id: 'auto', label: 'wo.langAuto' }, { id: 'en', label: { en: 'English', id: 'Inggris' } }, { id: 'id', label: { en: 'Indonesian', id: 'Indonesia' } }] },
    { id: 'hard', type: 'toggle', label: 'wo.hard', def: false },
  ],
  hud: [{ id: 'streak', label: 'wo.streak' }],
  howTo: ['wo.h1', 'wo.h2', 'wo.h3'],
  pausable: false,
  create(api) {
    const wl = api.options.lang === 'auto' ? api.lang() : api.options.lang;
    const hard = !!api.options.hard;
    const st = { streak: 0, maxStreak: 0, played: 0, won: 0, dist: [0, 0, 0, 0, 0, 0], daily: {}, ...api.data().extra };
    api.hud('streak', st.streak);
    const wrap = api.el('div', 'wo-wrap');
    const grid = api.el('div', 'wo-grid');
    const kb = api.el('div', 'wo-kb');
    wrap.append(grid);
    api.stage.appendChild(wrap);
    api.controls.appendChild(kb);
    const rows = [];
    for (let r = 0; r < ROWS; r++) {
      const row = api.el('div', 'wo-row');
      for (let c = 0; c < LEN; c++) row.appendChild(api.el('div', 'wo-tile'));
      grid.appendChild(row); rows.push(row);
    }
    const keyEls = {};
    const layout = ['QWERTYUIOP', 'ASDFGHJKL', '>ZXCVBNM<'];
    for (const line of layout) {
      const r = api.el('div', 'wo-kbrow');
      for (const ch of line) {
        const b = api.el('button', 'wo-key');
        b.type = 'button';
        if (ch === '>') { b.textContent = 'Enter'; b.classList.add('wide'); b.addEventListener('click', submit); }
        else if (ch === '<') { b.innerHTML = api.icon('back'); b.classList.add('wide'); b.setAttribute('aria-label', 'Backspace'); b.addEventListener('click', back); }
        else { b.textContent = ch; b.addEventListener('click', () => type(ch)); keyEls[ch] = b; }
        r.appendChild(b);
      }
      kb.appendChild(r);
    }

    let answer = '', VALID = null, guesses = [], cur = '', busy = true, done = false;
    const today = dateKey();
    import(`./words-${wl}.js`).then(mod => {
      VALID = mod.VALID;
      if (api.mode === 'daily') {
        const r = rng(hashString(`wordle-${wl}-${today}`));
        answer = mod.ANSWERS[Math.floor(r() * mod.ANSWERS.length)].toUpperCase();
        const prev = st.daily[`${wl}:${today}`];
        if (prev) {
          prev.guesses.forEach((g, i) => paint(i, g, evaluate(g, answer), false));
          done = true; api.status(api.t('wo.played')); busy = false; return;
        }
      } else {
        answer = mod.ANSWERS[Math.floor(Math.random() * mod.ANSWERS.length)].toUpperCase();
      }
      busy = false;
    });

    function evaluate(g, ans) {
      const res = Array(LEN).fill('absent'), pool = ans.split('');
      for (let i = 0; i < LEN; i++) if (g[i] === ans[i]) { res[i] = 'correct'; pool[i] = null; }
      for (let i = 0; i < LEN; i++) {
        if (res[i] === 'correct') continue;
        const k = pool.indexOf(g[i]);
        if (k >= 0) { res[i] = 'present'; pool[k] = null; }
      }
      return res;
    }
    const rank = { absent: 1, present: 2, correct: 3 };
    function paint(r, word, res, animate) {
      const row = rows[r];
      for (let i = 0; i < LEN; i++) {
        const tile = row.children[i];
        tile.textContent = word[i];
        tile.classList.add('filled');
        const apply = () => {
          tile.classList.add(res[i], 'rev');
          const k = keyEls[word[i]];
          if (k && (rank[res[i]] > (rank[k.dataset.s] || 0))) { k.dataset.s = res[i]; k.className = 'wo-key ' + res[i]; }
        };
        if (animate) { tile.style.animationDelay = `${i * 0.28}s`; tile.classList.add('flip'); setTimeout(apply, i * 280 + 140); }
        else apply();
      }
    }
    function drawCur() {
      const row = rows[guesses.length];
      if (!row) return;
      for (let i = 0; i < LEN; i++) { const t = row.children[i]; t.textContent = cur[i] || ''; t.classList.toggle('filled', !!cur[i]); }
    }
    function type(ch) { if (busy || done || cur.length >= LEN) return; cur += ch; api.sfx('tap'); drawCur(); }
    function back() { if (busy || done || !cur) return; cur = cur.slice(0, -1); api.sfx('move'); drawCur(); }
    function shake(msg) {
      const row = rows[guesses.length];
      row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake');
      api.toast(msg, { duration: 1400 }); api.sfx('wrong');
    }
    function hardCheck(g) {
      for (let r = 0; r < guesses.length; r++) {
        const res = evaluate(guesses[r], answer);
        for (let i = 0; i < LEN; i++) {
          if (res[i] === 'correct' && g[i] !== guesses[r][i]) return `${guesses[r][i]} (${i + 1})`;
          if (res[i] === 'present' && !g.includes(guesses[r][i])) return guesses[r][i];
        }
      }
      return null;
    }
    function submit() {
      if (busy || done) return;
      if (cur.length < LEN) return shake(api.t('wo.short'));
      if (!VALID.has(cur.toLowerCase())) return shake(api.t('wo.notWord'));
      if (hard) { const miss = hardCheck(cur); if (miss) return shake(api.t('wo.hardMiss', { x: miss })); }
      busy = true;
      const g = cur, res = evaluate(g, answer), r = guesses.length;
      paint(r, g, res, true);
      guesses.push(g); cur = '';
      api.sfx('flip');
      setTimeout(() => {
        busy = false;
        const won = g === answer;
        if (won || guesses.length === ROWS) finish(won);
        else api.sfx('tap');
      }, LEN * 280 + 300);
    }
    function finish(won) {
      done = true;
      st.played++;
      if (won) { st.won++; st.streak++; st.maxStreak = Math.max(st.maxStreak, st.streak); st.dist[guesses.length - 1]++; }
      else st.streak = 0;
      if (api.mode === 'daily') st.daily[`${wl}:${today}`] = { guesses: guesses.slice(), won };
      const keys = Object.keys(st.daily);
      if (keys.length > 60) keys.sort().slice(0, keys.length - 60).forEach(k => delete st.daily[k]);
      api.saveExtra(st);
      api.hud('streak', st.streak);
      const art = guesses.map(g => evaluate(g, answer).map(s => s === 'correct' ? '🟩' : s === 'present' ? '🟨' : '⬛').join('')).join('\n');
      const head = `MaRgames Wordle ${wl.toUpperCase()} ${api.mode === 'daily' ? today : ''} ${won ? guesses.length : 'X'}/6${hard ? '*' : ''}`;
      if (won) { api.sfx('win'); rows[guesses.length - 1].classList.add('bounce'); }
      else api.sfx('lose');
      api.end({
        won, title: won ? api.t('wo.great').split('|')[guesses.length - 1] : null,
        message: won ? null : api.t('wo.was', { w: answer }), art, shareText: `${head}\n${art}`,
        stats: [['wo.guesses', won ? `${guesses.length}/6` : 'X/6'], ['wo.streak', st.streak], ['wo.max', st.maxStreak], ['wo.winPct', Math.round(st.won / st.played * 100) + '%']],
        delay: won ? 1200 : 900,
      });
    }

    api.onKey(e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
      else if (e.key === 'Backspace') { e.preventDefault(); back(); }
      else if (/^[a-zA-Z]$/.test(e.key)) type(e.key.toUpperCase());
    });
    return {};
  },
});
