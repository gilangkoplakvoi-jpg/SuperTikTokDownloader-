const API = 'https://www.tikwm.com';
const $ = (id) => document.getElementById(id);
const field = $('field'), input = $('urlInput'), msg = $('msg');
const mainBtn = $('mainBtn'), pasteBtn = $('pasteBtn'), result = $('result');

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const abs = (u) => (u && u.startsWith('/') ? API + u : u);
const proxy = (u) => 'https://images.weserv.nl/?url=' + encodeURIComponent(u);
const icon = (name, size = 20) => `<img src="icons/${name}.svg" alt="" width="${size}" height="${size}">`;

function fmtSize(b) {
  if (!b) return '';
  const mb = b / 1048576;
  return mb >= 1 ? mb.toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';
}
function fmtDur(s) {
  if (!s) return '';
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function stamp() {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function showError(text) {
  msg.textContent = text; msg.hidden = false; field.classList.add('bad');
}
function clearError() { msg.hidden = true; field.classList.remove('bad'); }

/* Tempel dari clipboard */
pasteBtn.addEventListener('click', async () => {
  const label = pasteBtn.querySelector('span');
  try {
    input.value = (await navigator.clipboard.readText()).trim();
    clearError();
    label.textContent = 'Tertempel';
    setTimeout(() => (label.textContent = 'Tempel'), 1500);
    if (input.value) input.focus();
  } catch {
    showError('Browser belum diberi izin membaca clipboard. Tempel manual dengan menahan kolom link.');
  }
});
input.addEventListener('input', clearError);
input.addEventListener('keydown', (e) => { if (e.key === 'Enter') processData(); });
mainBtn.addEventListener('click', processData);

/* Simpan file ke perangkat */
async function save(btn, url, name) {
  const small = btn.querySelector('small'), old = small ? small.textContent : null;
  const setNote = (t) => { if (small) small.textContent = t; };
  btn.disabled = true; setNote('Menyimpan...');
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error();
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    btn.classList.add('done'); setNote('Tersimpan');
  } catch {
    window.open(url, '_blank', 'noopener');
    btn.classList.add('fail'); setNote('Dibuka di tab baru, tahan lalu simpan');
  }
  setTimeout(() => { btn.disabled = false; btn.classList.remove('done', 'fail'); if (old !== null) setNote(old); }, 3000);
}

function option({ cls = '', ico, title, note, url, file }) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'opt ' + cls;
  const light = cls.includes('hd') ? '-d' : '-v';
  b.innerHTML = `<span class="ico">${icon(ico + light, 22)}</span>
    <span class="t"><b>${esc(title)}</b><small>${esc(note)}</small></span>
    <span class="go-ico">${icon('download' + (cls.includes('hd') ? '-d' : ''), 20)}</span>`;
  if (url) b.addEventListener('click', () => save(b, url, file));
  else b.disabled = true;
  return b;
}

async function processData() {
  const url = input.value.trim();
  clearError();
  if (!/^https?:\/\/([\w-]+\.)*tiktok\.com\//i.test(url)) {
    return showError('Link tidak valid. Pastikan link berasal dari tiktok.com atau vt.tiktok.com.');
  }

  mainBtn.disabled = true;
  mainBtn.innerHTML = '<span class="spin"></span><span>Mengambil data...</span>';
  result.hidden = true;

  try {
    const res = await fetch(`${API}/api/?url=${encodeURIComponent(url)}&hd=1`);
    const json = await res.json();
    const d = json && json.data;
    if (!d) throw new Error();
    render(d);
  } catch {
    showError('Gagal mengambil video. Cek apakah videonya publik, lalu coba lagi.');
  } finally {
    mainBtn.disabled = false;
    mainBtn.innerHTML = icon('download-d') + '<span>Ambil video</span>';
  }
}

function render(d) {
  const id = stamp();
  const media = $('mediaArea'), actions = $('actionArea');
  media.innerHTML = ''; actions.innerHTML = '';

  const au = d.author || {};
  $('authorArea').innerHTML = `
    ${au.avatar ? `<img src="${esc(proxy(abs(au.avatar)))}" alt="">` : ''}
    <div><b>${esc(au.nickname || 'TikTok')}</b><small>${au.unique_id ? '@' + esc(au.unique_id) : ''}${d.duration ? ' · ' + fmtDur(d.duration) : ''}</small></div>`;
  $('captionArea').textContent = d.title || '';

  const isPhotos = Array.isArray(d.images) && d.images.length > 0;
  result.classList.toggle('is-photos', isPhotos);

  if (isPhotos) {
    const grid = document.createElement('div');
    grid.className = 'photos';
    d.images.forEach((src, i) => {
      const u = document.createElement('div');
      u.className = 'photo';
      u.innerHTML = `<img src="${esc(proxy(src))}" alt="Foto ${i + 1}" loading="lazy"><button type="button">${icon('download', 16)}Foto ${i + 1}</button>`;
      u.querySelector('button').addEventListener('click', (e) => save(e.currentTarget, src, `SuperTikTok_${id}_${i + 1}.jpg`));
      grid.appendChild(u);
    });
    media.appendChild(grid);
  } else {
    const hd = abs(d.hdplay), sd = abs(d.play);
    const v = document.createElement('video');
    v.controls = true; v.playsInline = true; v.preload = 'metadata';
    if (d.cover) v.poster = proxy(abs(d.cover));
    v.src = sd || hd;
    media.appendChild(v);

    if (hd && hd !== sd) {
      actions.appendChild(option({ cls: 'hd', ico: 'hd', title: 'Video HD', note: 'Tanpa watermark' + (d.hd_size ? ' · ' + fmtSize(d.hd_size) : ''), url: hd, file: `SuperTikTok_HD_${id}.mp4` }));
    } else if (!hd) {
      actions.appendChild(option({ ico: 'hd', title: 'Video HD', note: 'Tidak tersedia untuk video ini' }));
    }
    actions.appendChild(option({ ico: 'video', title: hd && hd !== sd ? 'Video standar' : 'Video', note: 'Tanpa watermark' + (d.size ? ' · ' + fmtSize(d.size) : ''), url: sd, file: `SuperTikTok_${id}.mp4` }));
  }

  if (d.music) actions.appendChild(option({ ico: 'music', title: 'Audio MP3', note: (d.music_info && d.music_info.title) || 'Suara asli video', url: abs(d.music), file: `SuperTikTok_Audio_${id}.mp3` }));

  result.hidden = false;
  result.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
