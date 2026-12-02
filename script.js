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
async function fetchSave(urls, name) {
  let lastErr;
  for (const u of [].concat(urls)) {
    try {
      const res = await fetch(u);
      if (!res.ok) throw new Error('bad status');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return;
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

async function save(btn, urls, name) {
  const small = btn.querySelector('small'), old = small ? small.textContent : null;
  const img = btn.classList.contains('dl') ? btn.querySelector('img') : null;
  const oldSrc = img ? img.getAttribute('src') : null;
  const setNote = (t) => { if (small) small.textContent = t; };
  btn.disabled = true; btn.classList.add('busy'); setNote('Menyimpan...');
  try {
    await fetchSave(urls, name);
    btn.classList.add('done'); setNote('Tersimpan');
    if (img) img.src = 'icons/check-d.svg';
  } catch {
    window.open([].concat(urls).pop(), '_blank', 'noopener');
    btn.classList.add('fail'); setNote('Dibuka di tab baru, tahan lalu simpan');
  }
  btn.classList.remove('busy');
  setTimeout(() => {
    btn.disabled = false; btn.classList.remove('done', 'fail');
    if (old !== null) setNote(old);
    if (img) img.src = oldSrc;
  }, 2800);
}

async function saveAll(btn, list, id) {
  const label = btn.querySelector('span');
  btn.disabled = true; let fail = 0;
  for (let i = 0; i < list.length; i++) {
    label.textContent = `Menyimpan ${i + 1} dari ${list.length}`;
    try { await fetchSave(photoUrls(list[i]), `SuperTikTok_${id}_${i + 1}.jpg`); } catch { fail++; }
    await new Promise((r) => setTimeout(r, 450));
  }
  label.textContent = fail ? `${fail} foto gagal, simpan satu per satu` : 'Semua foto tersimpan';
  setTimeout(() => { btn.disabled = false; label.textContent = 'Simpan semua'; }, 3500);
}
const photoUrls = (src) => [proxy(src) + '&output=jpg&q=95', src];

/* Cek resolusi asli video supaya pilihan HD bisa dibandingkan */
function probe(url) {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    const done = (r) => { clearTimeout(t); v.removeAttribute('src'); v.load(); resolve(r); };
    const t = setTimeout(() => done(null), 8000);
    v.preload = 'metadata'; v.muted = true;
    v.onloadedmetadata = () => done(v.videoWidth ? Math.min(v.videoWidth, v.videoHeight) + 'p' : null);
    v.onerror = () => done(null);
    v.src = url;
  });
}
async function annotate(btn, url, bytes) {
  const small = btn.querySelector('small');
  const res = await probe(url);
  if (res && small) small.textContent = ['Tanpa watermark', res, fmtSize(bytes)].filter(Boolean).join(' · ');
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
    const total = d.images.length;
    const head = document.createElement('div');
    head.className = 'gallery-head';
    head.innerHTML = `<div><b>${total} foto</b><small>Ketuk ikon unduh di foto</small></div>`;
    const all = document.createElement('button');
    all.type = 'button'; all.className = 'all-btn';
    all.innerHTML = `${icon('download-d', 18)}<span>Simpan semua</span>`;
    all.addEventListener('click', () => saveAll(all, d.images, id));
    head.appendChild(all);
    media.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'photos';
    d.images.forEach((src, i) => {
      const u = document.createElement('div');
      u.className = 'photo';
      u.innerHTML = `<img src="${esc(proxy(src))}" alt="Foto ${i + 1}" loading="lazy">
        <span class="num">${i + 1}</span>
        <button type="button" class="dl" aria-label="Simpan foto ${i + 1}">${icon('download-d', 20)}</button>`;
      u.querySelector('button').addEventListener('click', (e) => save(e.currentTarget, photoUrls(src), `SuperTikTok_${id}_${i + 1}.jpg`));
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

    // Jika versi standar dan HD ternyata file yang sama, cukup tampilkan HD saja.
    const same = !!(hd && sd && (hd === sd || (d.size && d.hd_size && d.size === d.hd_size)));
    if (hd) {
      const hdBtn = option({ cls: 'hd', ico: 'hd', title: 'Video HD', note: 'Tanpa watermark' + (d.hd_size || d.size ? ' · ' + fmtSize(d.hd_size || d.size) : ''), url: hd, file: `SuperTikTok_HD_${id}.mp4` });
      actions.appendChild(hdBtn);
      annotate(hdBtn, hd, d.hd_size || d.size);
    } else {
      actions.appendChild(option({ ico: 'hd', title: 'Video HD', note: 'Tidak tersedia untuk video ini' }));
    }
    if (!same && sd) {
      const sdBtn = option({ ico: 'video', title: hd ? 'Video standar' : 'Video', note: 'Tanpa watermark' + (d.size ? ' · ' + fmtSize(d.size) : ''), url: sd, file: `SuperTikTok_${id}.mp4` });
      actions.appendChild(sdBtn);
      annotate(sdBtn, sd, d.size);
    }
  }

  if (d.music) actions.appendChild(option({ ico: 'music', title: 'Audio MP3', note: (d.music_info && d.music_info.title) || 'Suara asli video', url: abs(d.music), file: `SuperTikTok_Audio_${id}.mp3` }));

  result.hidden = false;
  result.scrollIntoView({ behavior: 'smooth', block: 'start' });
}


/* Riak halus saat tombol disentuh */
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.go, .opt, .dl, .all-btn, .paste, .ga-btn, .top-btn');
  if (!b || b.disabled) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
  const s = document.createElement('span');
  s.className = 'ripple';
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.appendChild(s);
  setTimeout(() => s.remove(), 700);
});

/* Aktifkan mode aplikasi (PWA) */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}


/* Menu "Unduh app": toolbar di bawah header */
(() => {
  const toggle = $('appToggle'), panel = $('appPanel'), dl = $('apkDl');
  const set = (open) => { panel.classList.toggle('open', open); toggle.setAttribute('aria-expanded', open); };
  toggle.addEventListener('click', (e) => { e.stopPropagation(); set(!panel.classList.contains('open')); });
  $('appClose').addEventListener('click', () => set(false));
  document.addEventListener('click', (e) => { if (e.isTrusted && !panel.contains(e.target)) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });

  // Cek dulu apakah file APK benar-benar ada di server, supaya tidak mengunduh file kosong.
  dl.addEventListener('click', async (e) => {
    e.preventDefault();
    const url = dl.getAttribute('href'), small = dl.querySelector('small'), old = small.textContent;
    small.textContent = 'Memeriksa file...';
    try {
      const r = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (!r.ok || /text\/html/i.test(r.headers.get('content-type') || '')) throw new Error('missing');
      const a = document.createElement('a');
      a.href = url; a.download = 'SuperTikTokDownloader.apk';
      document.body.appendChild(a); a.click(); a.remove();
      small.textContent = 'Unduhan dimulai, cek notifikasi';
    } catch (err) {
      dl.classList.add('fail');
      small.textContent = err.message === 'missing' ? 'File APK belum ada di server' : 'Gagal, periksa koneksi internet';
    }
    setTimeout(() => { small.textContent = old; dl.classList.remove('fail'); }, 4000);
  });
})();
