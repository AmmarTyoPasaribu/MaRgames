/* Typing Speed — fixes: WPM now uses the standard (correct characters ÷ 5 per minute) instead of words,
 * history colouring is kept as the text grows. Adds 15/30/60 s, Indonesian words, per-letter feedback,
 * line scrolling and an error summary. */
import { boot } from '../core/shell.js';

const EN = 'the be to of and a in that have it for not on with he as you do at this but his by from they we her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us great big high old right too long best keep word help line turn move live found city each play small end read hand run close open sure home next hard face both mark side game made still point kind name world head need much start place four group real part story space star planet orbit light night moon earth ship rocket fly far near fast slow sound water fire green blue river ocean dream music friend'.split(' ');
const ID = 'yang dan di ke dari ini itu dengan untuk tidak ada akan juga saya kamu kami mereka dia bisa sudah belum masih lagi hanya sangat lebih paling satu dua tiga empat lima baru lama besar kecil baik buruk benar salah hari malam pagi siang sore waktu tahun bulan bintang langit bumi laut gunung hutan sungai kota desa rumah jalan sekolah buku meja kursi pintu jendela makan minum tidur main kerja baca tulis lihat dengar bicara pergi datang pulang naik turun cepat lambat tinggi rendah panas dingin terang gelap merah biru hijau kuning putih hitam teman keluarga ibu ayah adik kakak anak orang dunia hidup cinta senang sedih takut berani mimpi harapan cahaya suara musik lagu angin hujan awan api air tanah batu kayu emas roket planet orbit galaksi'.split(' ');

boot({
  id: 'typingspeed',
  captureLetters: true,
  strings: {
    en: {
      'ty.s15': '15 seconds', 'ty.s30': '30 seconds', 'ty.s60': '60 seconds', 'ty.sub': 'Type as many words as you can',
      'ty.lang': 'Word language', 'ty.auto': 'Same as site', 'ty.start': 'Start typing to begin the timer', 'ty.ph': 'Type here…',
      'ty.words': 'Correct words', 'ty.chars': 'Characters',
      'ty.h1': 'Type the highlighted word, then press Space.', 'ty.h2': 'The timer starts with your first key.',
      'ty.h3': 'WPM = correctly typed characters ÷ 5 per minute (the standard measure).',
    },
    id: {
      'ty.s15': '15 detik', 'ty.s30': '30 detik', 'ty.s60': '60 detik', 'ty.sub': 'Ketik sebanyak mungkin kata',
      'ty.lang': 'Bahasa kata', 'ty.auto': 'Ikuti bahasa situs', 'ty.start': 'Mulai mengetik untuk menjalankan waktu', 'ty.ph': 'Ketik di sini…',
      'ty.words': 'Kata benar', 'ty.chars': 'Karakter',
      'ty.h1': 'Ketik kata yang disorot, lalu tekan Spasi.', 'ty.h2': 'Waktu mulai berjalan saat tombol pertama ditekan.',
      'ty.h3': 'WPM = karakter benar ÷ 5 per menit (ukuran standar).',
    },
  },
  modes: [{ id: '15', label: 'ty.s15', sub: 'ty.sub' }, { id: '30', label: 'ty.s30', sub: 'ty.sub' }, { id: '60', label: 'ty.s60', sub: 'ty.sub' }],
  options: [{ id: 'lang', type: 'select', label: 'ty.lang', def: 'auto', choices: [{ id: 'auto', label: 'ty.auto' }, { id: 'en', label: { en: 'English', id: 'Inggris' } }, { id: 'id', label: { en: 'Indonesian', id: 'Indonesia' } }] }],
  hud: [{ id: 'time', label: 'hud.time' }, { id: 'wpm', label: 'hud.wpm' }, { id: 'acc', label: 'hud.accuracy' }],
  howTo: ['ty.h1', 'ty.h2', 'ty.h3'],
  create(api) {
    const DUR = +api.mode;
    const list = (api.options.lang === 'auto' ? api.lang() : api.options.lang) === 'id' ? ID : EN;
    const words = [];
    const more = n => { for (let i = 0; i < n; i++) words.push(list[Math.floor(Math.random() * list.length)]); };
    more(120);
    let idx = 0, started = false, over = false, left = DUR;
    let goodChars = 0, typedChars = 0, okWords = 0, errors = 0;
    const box = api.el('div', 'ty-box');
    const inner = api.el('div', 'ty-words');
    box.appendChild(inner);
    const input = api.el('input', 'ty-input');
    Object.assign(input, { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: api.t('ty.ph') });
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('aria-label', api.t('ty.ph'));
    const wrap = api.el('div', 'ty-wrap');
    wrap.append(box, input);
    api.stage.appendChild(wrap);
    api.status(api.t('ty.start'));
    const spans = [];
    function renderWords(from = 0) {
      for (let i = from; i < words.length; i++) {
        const s = api.el('span', 'ty-word');
        s.innerHTML = [...words[i]].map(ch => `<i>${ch}</i>`).join('');
        inner.appendChild(s); spans.push(s);
      }
    }
    renderWords();
    function paintCurrent() {
      const s = spans[idx], w = words[idx], v = input.value;
      s.classList.add('cur');
      s.querySelectorAll('.x').forEach(e => e.remove());
      [...s.querySelectorAll('i')].forEach((el, k) => { el.className = k < v.length ? (v[k] === w[k] ? 'ok' : 'bad') : ''; });
      if (v.length > w.length) { const x = api.el('b', 'x', v.slice(w.length).replace(/</g, '&lt;')); s.appendChild(x); }
      // scroll: keep current word on the first or second line
      const top = s.offsetTop, lh = s.offsetHeight + 8;
      inner.style.transform = `translateY(${-Math.max(0, top - lh)}px)`;
    }
    function stats() {
      const mins = Math.max(1 / 60, (DUR - left) / 60);
      const wpm = Math.round(goodChars / 5 / mins);
      const acc = typedChars ? Math.round(goodChars / typedChars * 100) : 100;
      return { wpm, acc };
    }
    function hud() { const s = stats(); api.hud('wpm', started ? s.wpm : 0); api.hud('acc', s.acc + '%'); api.hud('time', Math.ceil(left)); }
    function submit() {
      const v = input.value.trim();
      if (!v) { input.value = ''; return; }
      const w = words[idx], s = spans[idx];
      s.classList.remove('cur');
      typedChars += Math.max(v.length, w.length) + 1;
      if (v === w) { goodChars += w.length + 1; okWords++; s.classList.add('done-ok'); api.sfx('tap'); }
      else {
        for (let k = 0; k < Math.min(v.length, w.length); k++) if (v[k] === w[k]) goodChars++;
        errors++; s.classList.add('done-bad'); api.sfx('wrong');
      }
      idx++; input.value = '';
      if (idx > words.length - 30) { const n = words.length; more(60); renderWords(n); }
      paintCurrent(); hud();
    }
    input.addEventListener('input', () => {
      if (over) { input.value = ''; return; }
      if (!started) { started = true; api.status(''); }
      if (input.value.includes(' ')) { input.value = input.value.replace(/\s+/g, ' '); if (input.value.trim()) { input.value = input.value.trim(); submit(); } else input.value = ''; return; }
      paintCurrent();
    });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    box.addEventListener('click', () => input.focus());
    api.loop(dt => {
      if (!started || over) return;
      left -= dt;
      if (Math.ceil(left) !== Math.ceil(left + dt)) hud();
      if (left <= 0) {
        left = 0; over = true; input.disabled = true;
        const s = stats();
        api.sfx('over');
        api.end({ score: s.wpm, stats: [['hud.accuracy', s.acc + '%'], ['ty.words', okWords], ['hud.errors', errors], ['ty.chars', goodChars]] });
      }
    });
    paintCurrent(); hud();
    setTimeout(() => input.focus(), 60);
    return { resume: () => input.focus() };
  },
});
