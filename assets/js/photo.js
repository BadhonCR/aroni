/* সদস্যের ছবি: বাছাই → মুখ খুঁজে ৩০০×৩০০ ক্রপ → ৬০ KB-র মধ্যে JPEG
   মুখ শনাক্তকরণ ফোনেই হয় (assets/vendor/face), ছবি অন্য কোনো সার্ভারে যায় না। */
const Photo = (() => {
  const OUT = 300, MAX_BYTES = 60000, DIR = 'assets/vendor/face/';
  const FACE_RATIO = 0.72;   // কপাল থেকে থুতনি ফ্রেমের ৭২% (চাহিদা ৬০–৮০%)
  let lib = null;
  const loadDetector = () => lib || (lib = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = DIR + 'face-api.js';
    s.onload = () => faceapi.nets.tinyFaceDetector.loadFromUri(DIR).then(res, rej);
    s.onerror = rej; document.head.append(s);
  }).catch(e => { lib = null; throw e; }));

  function mount(form, current) {
    const box = document.createElement('div'); box.className = 'php';
    box.innerHTML = `<div class="php-frame"><canvas width="${OUT}" height="${OUT}" aria-label="ছবির প্রিভিউ"></canvas>
        <span class="php-empty">${photoOk(current) ? `<img src="${esc(current)}" alt="বর্তমান ছবি" referrerpolicy="no-referrer">` : 'ছবি নেই'}</span><i class="php-guide" hidden></i></div>
      <div class="php-btns"><button type="button" class="btn ghost" data-s="cam">📷 ক্যামেরা</button><button type="button" class="btn ghost" data-s="gal">🖼️ গ্যালারি</button></div>
      <input type="file" accept="image/*" capture="environment" data-i="cam" hidden><input type="file" accept="image/*" data-i="gal" hidden>
      <div class="php-adj" hidden><label>জুম<input type="range" min="0" max="100" data-z></label>
        <div class="php-btns"><button type="button" class="btn ghost sm" data-auto>মুখ অনুযায়ী সাজান</button><button type="button" class="btn ghost sm" data-clear>ছবি বাদ দিন</button></div></div>
      <p class="php-st" role="status">ছবি ঐচ্ছিক। মুখ স্পষ্ট দেখা যায় এমন ছবি দিন।</p>`;
    form.querySelector('h2').after(box);
    const q = s => box.querySelector(s), cv = q('canvas'), ctx = cv.getContext('2d'), zoom = q('[data-z]'), st = q('.php-st');
    let src = null, c = { x: 0, y: 0, s: 1 }, face = null, seq = 0, data = null, timer = 0;

    const say = (t, warn) => { st.textContent = t; st.classList.toggle('warn-t', !!warn); };
    const maxS = () => Math.min(src.width, src.height), minS = () => Math.min(maxS(), 90);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    function draw() {
      c.s = clamp(c.s, minS(), maxS());
      c.x = clamp(c.x, c.s / 2, src.width - c.s / 2); c.y = clamp(c.y, c.s / 2, src.height - c.s / 2);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, OUT, OUT); ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, c.x - c.s / 2, c.y - c.s / 2, c.s, c.s, 0, 0, OUT, OUT);
      zoom.value = maxS() === minS() ? 0 : Math.round(100 * Math.log(maxS() / c.s) / Math.log(maxS() / minS()));
      data = null; clearTimeout(timer); timer = setTimeout(report, 250);
    }
    function encode() {
      if (!src) return null;
      if (data) return data;
      for (let quality = 0.92; ; quality -= 0.07) {
        data = cv.toDataURL('image/jpeg', quality);
        if (bytes(data) <= MAX_BYTES || quality < 0.3) return data;
      }
    }
    const bytes = d => Math.ceil((d.length - d.indexOf(',') - 1) * 3 / 4);
    function report() {
      if (!src) return;
      let t = `৩০০×৩০০, ${bn(bytes(encode()) / 1000, 1)} KB`, warn = false;
      if (face) {
        const pct = Math.round(100 * face.h / c.s);
        warn = pct < 60 || pct > 80;
        t += `। মুখ ফ্রেমের প্রায় ${bn(pct)}%` + (warn ? ' (৬০–৮০% হওয়া ভালো, জুম ঠিক করুন)' : ' ✓');
      } else t += '। টেনে ও জুম করে মুখটি ডিম্বাকৃতির ভিতরে রাখুন।';
      say(t, warn);
    }
    function fit() {
      if (face) { c.s = face.h / FACE_RATIO; c.x = face.x; c.y = face.y - c.s * 0.03; }
      else { c.s = maxS(); c.x = src.width / 2; c.y = src.height > src.width ? c.s / 2 + (src.height - c.s) * 0.2 : src.height / 2; }
      draw();
    }
    async function pick(file) {
      if (!file) return;
      const n = ++seq, url = URL.createObjectURL(file), img = new Image();
      try { img.src = url; await img.decode(); }
      catch (e) { say('এই ফাইলটি খোলা যায়নি। JPG বা PNG ছবি দিন।', true); return; }
      finally { URL.revokeObjectURL(url); }
      if (n !== seq) return;
      const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));   // বড় ছবি ছোট করে নেওয়া (ফোনের মেমোরি বাঁচে)
      src = document.createElement('canvas'); src.width = Math.round(img.naturalWidth * k); src.height = Math.round(img.naturalHeight * k);
      src.getContext('2d').drawImage(img, 0, 0, src.width, src.height);
      face = null; fit();
      q('.php-empty').hidden = true; q('.php-adj').hidden = false; q('.php-guide').hidden = false;
      clearTimeout(timer); say('মুখ খোঁজা হচ্ছে…');
      let touched = false; const before = JSON.stringify(c);
      try {
        await loadDetector();
        const found = await faceapi.detectAllFaces(src, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 }));
        if (n !== seq) return;
        touched = before !== JSON.stringify(c);
        const b = found.map(f => f.box).sort((a, z) => z.width * z.height - a.width * a.height)[0];
        // ডিটেক্টরের বাক্স প্রায় ভ্রু-থুতনি; কপাল ধরতে উপরে একটু বাড়ানো
        if (b) face = { x: b.x + b.width / 2, y: b.y + b.height * 0.425, h: b.height * 1.15 };
      } catch (e) { if (n !== seq) return; }
      if (face && !touched) fit(); else report();
    }

    box.querySelectorAll('[data-s]').forEach(b => b.onclick = () => q(`[data-i="${b.dataset.s}"]`).click());
    box.querySelectorAll('[data-i]').forEach(i => i.onchange = () => { pick(i.files[0]); i.value = ''; });
    zoom.oninput = () => { c.s = maxS() * Math.pow(minS() / maxS(), zoom.value / 100); draw(); };
    q('[data-auto]').onclick = fit;
    q('[data-clear]').onclick = () => { seq++; src = null; data = null; face = null; clearTimeout(timer); ctx.clearRect(0, 0, OUT, OUT); q('.php-empty').hidden = false; q('.php-adj').hidden = true; q('.php-guide').hidden = true; say('নতুন ছবি বাদ দেওয়া হয়েছে।'); };
    // এক আঙুলে সরানো, দুই আঙুলে জুম
    const pts = new Map();
    cv.onpointerdown = e => { if (!src) return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); };
    cv.onpointermove = e => {
      const old = pts.get(e.pointerId); if (!old || !src) return;
      const other = [...pts.entries()].find(([id]) => id !== e.pointerId);
      pts.set(e.pointerId, e);
      if (other) {
        const o = other[1], d0 = Math.hypot(old.clientX - o.clientX, old.clientY - o.clientY), d1 = Math.hypot(e.clientX - o.clientX, e.clientY - o.clientY);
        if (d1 > 0) c.s *= d0 / d1;
      } else { const k = c.s / cv.clientWidth; c.x -= (e.clientX - old.clientX) * k; c.y -= (e.clientY - old.clientY) * k; }
      draw();
    };
    cv.onpointerup = cv.onpointercancel = e => pts.delete(e.pointerId);
    return { get: encode };
  }
  return { mount };
})();
