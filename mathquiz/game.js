/* Math Quiz — fixes: answer buttons lock after a choice (tapping repeatedly no longer scores many times),
 * division is included as advertised. Adds difficulty levels, survival mode, keyboard answers (1–4). */
import { boot } from '../core/shell.js';
import { randInt, shuffle } from '../core/util.js';

export function makeQuestion(level, r = Math.random) {
  const ops = level === 'easy' ? ['+', '−'] : level === 'medium' ? ['+', '−', '×', '÷'] : ['+', '−', '×', '÷'];
  const op = ops[Math.floor(r() * ops.length)];
  const big = level === 'hard' ? 3 : level === 'medium' ? 2 : 1;
  let a, b, ans;
  if (op === '+') { a = randInt(2, 20 * big * big, r); b = randInt(2, 20 * big * big, r); ans = a + b; }
  else if (op === '−') { a = randInt(5, 25 * big * big, r); b = randInt(1, a, r); ans = a - b; }
  else if (op === '×') { a = randInt(2, 6 + 3 * big, r); b = randInt(2, 6 + 3 * big, r); ans = a * b; }
  else { b = randInt(2, 5 + 3 * big, r); ans = randInt(2, 5 + 3 * big, r); a = b * ans; }
  const choices = new Set([ans]);
  const spread = Math.max(3, Math.round(Math.abs(ans) * 0.15));
  while (choices.size < 4) {
    const d = randInt(1, spread, r) * (r() < 0.5 ? -1 : 1);
    const c = op === '×' && r() < 0.4 ? ans + (r() < 0.5 ? a : -a) : ans + d;
    if (c >= 0 && c !== ans) choices.add(c);
  }
  return { text: `${a} ${op} ${b}`, ans, choices: shuffle([...choices], r) };
}

boot({
  id: 'mathquiz',
  strings: {
    en: {
      'mq.easySub': '60 s · addition & subtraction', 'mq.mediumSub': '60 s · all four operations', 'mq.hardSub': '60 s · bigger numbers',
      'mq.survival': 'Survival', 'mq.survivalSub': '3 lives · less time per question',
      'mq.correct': 'Correct', 'mq.h1': 'Pick the right answer as fast as you can.', 'mq.h2': 'Answer streaks give bonus points.',
      'mq.h3': 'Keyboard: press 1–4 to choose an answer.', 'mq.answered': 'Answered',
    },
    id: {
      'mq.easySub': '60 dtk · tambah & kurang', 'mq.mediumSub': '60 dtk · keempat operasi', 'mq.hardSub': '60 dtk · angka lebih besar',
      'mq.survival': 'Bertahan', 'mq.survivalSub': '3 nyawa · waktu per soal makin singkat',
      'mq.correct': 'Benar', 'mq.h1': 'Pilih jawaban yang benar secepat mungkin.', 'mq.h2': 'Jawaban benar beruntun memberi bonus poin.',
      'mq.h3': 'Keyboard: tekan 1–4 untuk memilih jawaban.', 'mq.answered': 'Dijawab',
    },
  },
  modes: [
    { id: 'easy', label: 'mode.easy', sub: 'mq.easySub' }, { id: 'medium', label: 'mode.medium', sub: 'mq.mediumSub' },
    { id: 'hard', label: 'mode.hard', sub: 'mq.hardSub' }, { id: 'survival', label: 'mq.survival', sub: 'mq.survivalSub' },
  ],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'time', label: 'hud.time' }, { id: 'streak', label: 'hud.streak' }],
  howTo: ['mq.h1', 'mq.h2', 'mq.h3'],
  create(api) {
    const survival = api.mode === 'survival';
    const level = survival ? 'medium' : api.mode;
    if (survival) api.hudLabel('time', 'hud.lives');
    let score = 0, streak = 0, right = 0, total = 0, lives = 3, timeLeft = 60, q = null, locked = false, over = false, qTime = 0, qLimit = 8;
    const wrap = api.el('div', 'mq-wrap');
    const bar = api.el('div', 'mq-bar', '<i></i>');
    const qEl = api.el('div', 'mq-q');
    const ans = api.el('div', 'mq-answers');
    wrap.append(bar, qEl, ans);
    api.stage.appendChild(wrap);
    const btns = [0, 1, 2, 3].map(k => {
      const b = api.el('button', 'mq-ans'); b.type = 'button';
      b.addEventListener('click', () => choose(k));
      ans.appendChild(b); return b;
    });
    function next() {
      q = makeQuestion(survival ? (right > 15 ? 'hard' : 'medium') : level);
      qEl.textContent = `${q.text} = ?`;
      qEl.className = 'mq-q';
      btns.forEach((b, k) => { b.innerHTML = `<small>${k + 1}</small>${api.fmt(q.choices[k])}`; b.className = 'mq-ans'; b.disabled = false; });
      locked = false; qTime = 0;
      qLimit = Math.max(3, 8 - right * 0.15);
    }
    function hud() {
      api.hud('score', score); api.hud('streak', streak);
      api.hud('time', survival ? lives : Math.ceil(timeLeft));
    }
    function choose(k) {
      if (locked || over || !api.isPlaying()) return;
      locked = true; total++;
      btns.forEach(b => { b.disabled = true; });
      const ok = q.choices[k] === q.ans;
      btns[q.choices.indexOf(q.ans)].classList.add('right');
      if (ok) {
        right++; streak++; score += 10 + Math.min(streak, 10) * 2 + (survival ? Math.round(Math.max(0, qLimit - qTime)) : 0);
        qEl.classList.add('ok'); api.sfx('correct'); api.haptic(8);
      } else {
        if (k >= 0) btns[k].classList.add('wrong');
        streak = 0; qEl.classList.add('bad'); api.sfx('wrong'); api.haptic(40);
        if (survival) { lives--; if (lives <= 0) { hud(); return finish(); } }
      }
      hud();
      api.after(ok ? 350 : 750, () => { if (!over) next(); });
    }
    function finish() {
      over = true; api.sfx('over');
      api.end({ score, stats: [['mq.correct', `${right}/${total}`], ['hud.streak', streak]] });
    }
    api.loop(dt => {
      if (over) return;
      if (survival) {
        if (!locked) { qTime += dt; bar.firstChild.style.width = `${Math.max(0, 1 - qTime / qLimit) * 100}%`; if (qTime >= qLimit) choose(-1); }
      } else {
        timeLeft -= dt;
        bar.firstChild.style.width = `${Math.max(0, timeLeft / 60) * 100}%`;
        if (timeLeft <= 5 && Math.ceil(timeLeft) !== Math.ceil(timeLeft + dt)) api.sfx('tick');
        if (Math.ceil(timeLeft) !== Math.ceil(timeLeft + dt)) hud();
        if (timeLeft <= 0) finish();
      }
    });
    api.onKey(e => { if (e.key >= '1' && e.key <= '4') choose(+e.key - 1); });
    next(); hud();
    return {};
  },
});
