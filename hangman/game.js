/* Rescue the Astronaut — word guessing. Each wrong letter costs oxygen; solve words in a row to build a score. */
import { boot } from '../core/shell.js';

const WORDS = {
  en: {
    space: 'planet galaxy comet meteor orbit rocket nebula gravity asteroid satellite eclipse telescope astronaut universe crater cosmos lunar solar spaceship starlight supernova quasar module capsule launch',
    animals: 'elephant giraffe dolphin penguin kangaroo octopus butterfly squirrel crocodile flamingo cheetah hedgehog panther gorilla tortoise peacock jellyfish rabbit koala zebra',
    food: 'pancake noodles avocado chocolate sandwich pineapple broccoli spaghetti blueberry pretzel omelette dumpling burrito cinnamon popcorn mushroom pumpkin yogurt',
    things: 'umbrella keyboard backpack lantern compass bicycle telephone magnet ladder blanket candle camera notebook pyramid volcano rainbow island thunder',
  },
  id: {
    space: 'planet galaksi komet meteor orbit roket nebula gravitasi asteroid satelit gerhana teleskop astronot semesta kawah bulan matahari bintang angkasa antariksa kosmos peluncuran',
    animals: 'gajah jerapah penguin kanguru gurita tupai buaya harimau landak kelinci merak komodo orangutan cendrawasih badak kambing elang kucing beruang singa',
    food: 'rendang sate bakso nasi goreng martabak pempek gudeg soto rawon klepon onde serabi lemper kerupuk tempe tahu durian rambutan mangga',
    things: 'payung keyboard ransel lentera kompas sepeda telepon magnet tangga selimut lilin kamera buku piramida gunung pelangi pulau petir',
  },
};
const CAT = { space: { en: 'Space', id: 'Antariksa' }, animals: { en: 'Animals', id: 'Hewan' }, food: { en: 'Food', id: 'Makanan' }, things: { en: 'Things & places', id: 'Benda & tempat' } };

boot({
  id: 'hangman',
  captureLetters: true,
  strings: {
    en: {
      'hm.normalSub': '6 oxygen tanks per word', 'hm.hardSub': '4 tanks, longer words',
      'hm.lang': 'Word language', 'hm.auto': 'Same as site', 'hm.cat': 'Category: {c}', 'hm.saved': 'Rescued! Next astronaut…', 'hm.lost': 'Out of oxygen. The word was {w}',
      'hm.words': 'Rescued', 'hm.hintCost': 'Hint (costs 1 oxygen)',
      'hm.h1': 'Guess the hidden word one letter at a time.', 'hm.h2': 'Each wrong letter uses up one oxygen tank. Run out and the astronaut drifts away.',
      'hm.h3': 'Keep rescuing astronauts — your score grows with every word.',
    },
    id: {
      'hm.normalSub': '6 tabung oksigen per kata', 'hm.hardSub': '4 tabung, kata lebih panjang',
      'hm.lang': 'Bahasa kata', 'hm.auto': 'Ikuti bahasa situs', 'hm.cat': 'Kategori: {c}', 'hm.saved': 'Selamat! Astronot berikutnya…', 'hm.lost': 'Oksigen habis. Katanya {w}',
      'hm.words': 'Diselamatkan', 'hm.hintCost': 'Petunjuk (memakai 1 oksigen)',
      'hm.h1': 'Tebak kata tersembunyi satu huruf demi satu huruf.', 'hm.h2': 'Setiap huruf salah memakai satu tabung oksigen. Jika habis, astronot hanyut.',
      'hm.h3': 'Terus selamatkan astronot — skormu bertambah setiap kata.',
    },
  },
  modes: [{ id: 'normal', label: 'mode.normal', sub: 'hm.normalSub' }, { id: 'hard', label: 'mode.hard', sub: 'hm.hardSub' }],
  options: [{ id: 'lang', type: 'select', label: 'hm.lang', def: 'auto', choices: [{ id: 'auto', label: 'hm.auto' }, { id: 'en', label: { en: 'English', id: 'Inggris' } }, { id: 'id', label: { en: 'Indonesian', id: 'Indonesia' } }] }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'o2', label: 'hud.oxygen' }, { id: 'n', label: 'hm.words' }],
  howTo: ['hm.h1', 'hm.h2', 'hm.h3'],
  pausable: false,
  create(api) {
    const hard = api.mode === 'hard';
    const lang = api.options.lang === 'auto' ? api.lang() : api.options.lang;
    const MAX = hard ? 4 : 6;
    let score = 0, solved = 0, word = '', cat = '', guessed = new Set(), wrong = 0, busy = false, over = false;
    const used = new Set();
    const wrap = api.el('div', 'hm-wrap');
    const scene = api.el('div', 'hm-scene', `<svg viewBox="0 0 300 160" class="hm-svg" aria-hidden="true">
      <g class="hm-ship"><rect x="10" y="50" width="70" height="60" rx="14" fill="#2a2f66" stroke="#7c5cff" stroke-width="2"/><circle cx="45" cy="80" r="14" fill="#0b0e22" stroke="#22d3ee" stroke-width="2"/><rect x="78" y="70" width="10" height="20" rx="3" fill="#7c5cff"/></g>
      <path class="hm-rope" d="M88 80 Q 150 120 190 80" fill="none" stroke="#fbbf24" stroke-width="2.5" stroke-dasharray="4 4"/>
      <g class="hm-astro"><circle cx="0" cy="-12" r="13" fill="#e8ebff"/><rect x="-9" y="-19" width="18" height="11" rx="5" fill="#22d3ee"/><rect x="-11" y="0" width="22" height="24" rx="8" fill="#e8ebff"/><rect x="-6" y="5" width="12" height="7" rx="2" fill="#7c5cff"/><rect x="-19" y="2" width="9" height="16" rx="4" fill="#cbd5e1"/><rect x="10" y="2" width="9" height="16" rx="4" fill="#cbd5e1"/><rect x="-10" y="22" width="8" height="14" rx="3" fill="#cbd5e1"/><rect x="2" y="22" width="8" height="14" rx="3" fill="#cbd5e1"/></g>
    </svg><div class="hm-tanks"></div>`);
    const catEl = api.el('div', 'hm-cat');
    const wordEl = api.el('div', 'hm-word');
    const kb = api.el('div', 'hm-kb');
    wrap.append(scene, catEl, wordEl);
    api.stage.appendChild(wrap);
    const keys = {};
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') { const b = api.el('button', 'hm-key', ch); b.type = 'button'; b.addEventListener('click', () => guess(ch)); kb.appendChild(b); keys[ch] = b; }
    const hintB = api.button('bulb', 'hm.hintCost', hint, 'hm-hint');
    api.controls.classList.add('hm-controls');
    api.controls.append(kb, hintB);
    const astro = scene.querySelector('.hm-astro'), rope = scene.querySelector('.hm-rope'), tanks = scene.querySelector('.hm-tanks');

    function pickWord() {
      const cats = Object.keys(WORDS[lang]);
      for (let tries = 0; tries < 50; tries++) {
        const c = cats[Math.floor(Math.random() * cats.length)];
        const list = WORDS[lang][c].split(' ').filter(w => !used.has(w) && (!hard || w.length >= 6));
        if (!list.length) continue;
        const w = list[Math.floor(Math.random() * list.length)];
        used.add(w); return [w.toUpperCase(), c];
      }
      used.clear(); return pickWord();
    }
    function newWord() {
      [word, cat] = pickWord(); guessed = new Set(); wrong = 0; busy = false;
      Object.values(keys).forEach(k => { k.className = 'hm-key'; k.disabled = false; });
      catEl.textContent = api.t('hm.cat', { c: api.L(CAT[cat]) });
      draw();
    }
    function draw() {
      wordEl.innerHTML = [...word].map(ch => `<span class="${guessed.has(ch) ? 'shown' : ''}">${guessed.has(ch) || over ? ch : ''}</span>`).join('');
      const k = wrong / MAX;
      astro.setAttribute('transform', `translate(${210 + k * 70},${82 - k * 40}) rotate(${k * 60})`);
      rope.setAttribute('d', `M88 80 Q ${150 + k * 20} ${120 - k * 50} ${200 + k * 70} ${82 - k * 40}`);
      rope.style.opacity = wrong >= MAX ? 0 : 1 - k * 0.5;
      tanks.innerHTML = Array.from({ length: MAX }, (_, i) => `<i class="${i < MAX - wrong ? 'full' : ''}"></i>`).join('');
      api.hud('score', score); api.hud('o2', `${MAX - wrong}/${MAX}`); api.hud('n', solved);
      hintB.disabled = busy || MAX - wrong <= 1;
    }
    function guess(ch) {
      if (busy || over || guessed.has(ch) || !api.isPlaying()) return;
      guessed.add(ch);
      const hit = word.includes(ch);
      keys[ch].classList.add(hit ? 'hit' : 'miss'); keys[ch].disabled = true;
      if (hit) api.sfx('correct'); else { wrong++; api.sfx('wrong'); api.haptic(30); }
      draw(); check();
    }
    function hint() {
      if (busy || over || MAX - wrong <= 1) return;
      const missing = [...new Set(word)].filter(c => !guessed.has(c));
      if (!missing.length) return;
      wrong++; const c = missing[Math.floor(Math.random() * missing.length)];
      guessed.add(c); keys[c].classList.add('hit'); keys[c].disabled = true;
      api.sfx('coin'); draw(); check();
    }
    function check() {
      if ([...word].every(c => guessed.has(c))) {
        busy = true; solved++;
        const pts = (MAX - wrong) * 10 + word.length * 5;
        score += pts; draw();
        api.sfx('win'); api.status(api.t('hm.saved') + ` +${pts}`);
        api.after(1300, () => { api.status(''); newWord(); });
      } else if (wrong >= MAX) {
        over = true; draw(); api.sfx('lose');
        api.status(api.t('hm.lost', { w: word }));
        api.end({ score, message: api.t('hm.lost', { w: word }), stats: [['hm.words', solved]], delay: 1400 });
      }
    }
    api.onKey(e => { if (/^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey) guess(e.key.toUpperCase()); });
    newWord();
    return {};
  },
});
