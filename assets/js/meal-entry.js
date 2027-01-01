/* মিল এন্ট্রি: (১) দিন অনুযায়ী সবার মিল (২) সদস্য অনুযায়ী মাসের যোগ ও সংশোধন */
const mealNum = v => { const n = parseFloat(v); return isFinite(n) ? Math.min(20, Math.max(0, Math.round(n * 2) / 2)) : 0; };
const mealFmt = n => Number(n || 0).toLocaleString('bn-BD', { maximumFractionDigits: 1 });
const mealStepper = (key, val, label) => `<div class="stp"><button type="button" data-s="-1" aria-label="${esc(label)}: কমান">−</button><input type="number" inputmode="decimal" step="0.5" min="0" max="20" data-k="${esc(key)}" value="${val}" placeholder="–" aria-label="${esc(label)}: মিল"><button type="button" data-s="1" aria-label="${esc(label)}: বাড়ান">＋</button></div>`;

// পুরো পর্দার ফর্ম। #app-এর বাইরে থাকে, তাই পেছনে ডেটা রিফ্রেশ হলেও লেখা মুছে যায় না।
function mealPanel(title) {
  const el = document.createElement('div'); el.className = 'sheet me';
  el.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <header class="me-h"><h2>${title}</h2><button type="button" class="me-x" aria-label="বন্ধ করুন">✕</button></header>
    <div class="me-top"></div><div class="me-body"></div>
    <footer class="me-f"><div class="me-sum" aria-live="polite"></div><button type="button" class="btn me-save">সংরক্ষণ</button></footer></div>`;
  document.body.append(el); document.body.style.overflow = 'hidden';
  const q = s => el.querySelector(s);
  const p = { el, top: q('.me-top'), body: q('.me-body'), sum: q('.me-sum'), save: q('.me-save'), dirty: () => false };
  p.leaveOk = async () => !p.dirty() || await askOk('সংরক্ষণ না করা পরিবর্তন আছে। বাদ দেবেন?');
  p.close = () => { el.remove(); document.body.style.overflow = ''; };
  q('.me-x').onclick = async () => { if (await p.leaveOk()) p.close(); };
  // ভিতরের ট্যাপ যেন নাম ধরে প্রোফাইলে না নিয়ে যায়
  el.addEventListener('click', e => e.stopPropagation());
  p.busy = async job => {
    const t = p.save.textContent; p.save.disabled = true; p.save.textContent = 'সংরক্ষণ হচ্ছে…';
    if (await job()) p.close(); else { p.save.disabled = false; p.save.textContent = t; }
  };
  return p;
}
function bindSteppers(root, onChange) {
  root.querySelectorAll('.stp').forEach(s => {
    const i = s.querySelector('input');
    s.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { i.value = mealNum(mealNum(i.value) + Number(b.dataset.s)); onChange(i); });
    i.oninput = () => onChange(i);
    i.onchange = () => { if (i.value !== '') i.value = mealNum(i.value); onChange(i); };
    i.onfocus = () => i.select();
  });
}

// ---------- দৈনিক মিল এন্ট্রি ----------
function openDayEntry(date) {
  const p = mealPanel('দৈনিক মিল এন্ট্রি');
  let day, list, orig, vals, saved;
  const countsOf = d => Object.fromEntries(DATA.meals.filter(r => r.date === d && r.uid !== '_others').map(r => [r.uid || r.name, r.count]));
  p.dirty = () => list.some(m => vals[m.uid] !== orig[m.uid]);
  const summary = () => {
    const total = list.reduce((s, m) => s + vals[m.uid], 0), ate = list.filter(m => vals[m.uid] > 0).length;
    p.sum.innerHTML = `<b>মোট ${mealFmt(total)} মিল</b><small>${bn(ate)} জন খেয়েছেন, ${bn(list.length - ate)} জনের শূন্য</small>`;
    p.body.querySelectorAll('li[data-u]').forEach(li => { const u = li.dataset.u; li.classList.toggle('chg', vals[u] !== orig[u]); li.classList.toggle('zero', !vals[u]); });
    p.save.disabled = !list.length || (saved && !p.dirty());
  };
  const rows = () => {
    p.body.innerHTML = list.length ? `<ul>${list.map(m => `<li class="me-row" data-u="${esc(m.uid)}" data-n="${esc((m.name + ' ' + m.room).toLowerCase())}"><span class="av">${avHtml(m.uid, m.name)}</span><span class="me-n"><b>${esc(m.name)}</b><small>রুম ${bn(m.room)}</small></span>${mealStepper(m.uid, vals[m.uid], m.name)}</li>`).join('')}</ul>` : '<div class="msg">এই তারিখে কোনো সক্রিয় সদস্য নেই</div>';
    bindSteppers(p.body, i => { vals[i.dataset.k] = mealNum(i.value); summary(); });
    filter(); summary();
  };
  const filter = () => { const s = $('meq').value.trim().toLowerCase(); p.body.querySelectorAll('li[data-u]').forEach(li => li.hidden = !li.dataset.n.includes(s)); };
  const load = d => {
    day = d;
    const have = countsOf(d); saved = Object.keys(have).length > 0;
    list = DATA.members.filter(m => m.uid && (activeIn(m, ymOf(d)) || have[m.uid] !== undefined));
    orig = Object.fromEntries(list.map(m => [m.uid, mealNum(have[m.uid])])); vals = { ...orig };
    const prev = DATA.meals.map(r => r.date).filter(x => x < d).sort().pop();
    p.top.innerHTML = `<div class="me-date"><button type="button" data-go="-1" aria-label="আগের দিন">‹</button><input type="date" id="med" value="${d}" aria-label="তারিখ"><button type="button" data-go="1" aria-label="পরের দিন">›</button></div>
      <p class="me-info"><span>${longDate(d)}</span><span class="pill ${saved ? 'pos' : 'warnp'}">${saved ? 'সংরক্ষিত, সংশোধন করুন' : 'নতুন এন্ট্রি'}</span></p>
      <div class="me-chips"><span>সবার</span>${[0, 2, 4].map(n => `<button type="button" data-all="${n}">${bn(n)}</button>`).join('')}${prev ? `<button type="button" id="mecopy">${shortDate(prev)}-এর মতো</button>` : ''}</div>
      <input type="search" id="meq" placeholder="নাম বা রুম দিয়ে খুঁজুন" aria-label="সদস্য খুঁজুন">`;
    p.save.textContent = saved ? 'সংশোধন সংরক্ষণ' : 'মিল সংরক্ষণ';
    const go = async x => { if (x && x !== day && await p.leaveOk()) load(x); else $('med').value = day; };
    $('med').onchange = e => go(e.target.value);
    p.top.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(addDays(day, Number(b.dataset.go))));
    // শুধু দেখানো (খোঁজা) সদস্যদের ওপর কাজ করে
    const fill = f => { p.body.querySelectorAll('li[data-u]:not([hidden])').forEach(li => { const u = li.dataset.u; vals[u] = mealNum(f(u)); li.querySelector('input').value = vals[u]; }); summary(); };
    p.top.querySelectorAll('[data-all]').forEach(b => b.onclick = () => fill(() => b.dataset.all));
    if (prev) $('mecopy').onclick = () => { const c = countsOf(prev); fill(u => c[u]); };
    $('meq').oninput = filter;
    rows(); p.body.scrollTop = 0;
  };
  p.save.onclick = () => p.busy(() => send({ sheet: 'Meals', date: day, records: list.map(m => ({ uid: m.uid, member: m.name, count: vals[m.uid] })) }));
  load(date || todayStr());
}

// ---------- সদস্য অনুযায়ী মিল যোগ ও সংশোধন (নির্বাচিত মাস) ----------
function openMemberEntry(uid, month) {
  const p = mealPanel('সদস্যের মিল যোগ ও সংশোধন');
  let id, orig, vals;
  const members = DATA.members.filter(m => m.uid && (activeIn(m, month) || DATA.meals.some(r => r.uid === m.uid && ymOf(r.date) === month)));
  const changed = () => Object.keys(vals).filter(d => vals[d] !== orig[d]);
  p.dirty = () => changed().length > 0;
  const summary = () => {
    const all = { ...orig, ...vals }, total = Object.values(all).reduce((s, v) => s + (v || 0), 0), n = changed().length;
    p.sum.innerHTML = id ? `<b>মাসে ${mealFmt(total)} মিল</b><small>${n ? bn(n) + ' দিনের পরিবর্তন' : 'কোনো পরিবর্তন নেই'}</small>` : '<small>প্রথমে সদস্য বেছে নিন</small>';
    p.body.querySelectorAll('li[data-d]').forEach(li => li.classList.toggle('chg', vals[li.dataset.d] !== orig[li.dataset.d]));
    p.save.disabled = !n;
  };
  const load = u => {
    id = u; orig = {}; vals = {};
    const have = Object.fromEntries(DATA.meals.filter(r => r.uid === u && ymOf(r.date) === month).map(r => [r.date, r.count]));
    const [y, m] = month.split('-').map(Number), today = todayStr();
    const days = Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => month + '-' + String(i + 1).padStart(2, '0'))
      .filter(d => d <= today || have[d] !== undefined).reverse();
    if (u) days.forEach(d => orig[d] = vals[d] = have[d] === undefined ? null : mealNum(have[d]));
    p.body.innerHTML = !u ? '<div class="msg">উপরের তালিকা থেকে সদস্য বেছে নিন</div>' : !days.length ? '<div class="msg">এই মাসের কোনো দিন এখনো আসেনি</div>'
      : `<ul>${days.map(d => `<li class="me-row" data-d="${d}"><span class="me-n"><b>${shortDate(d)}</b><small>${have[d] === undefined ? 'এন্ট্রি নেই' : 'আগে ছিল ' + mealFmt(have[d])}</small></span>${mealStepper(d, vals[d] ?? '', shortDate(d))}</li>`).join('')}</ul>`;
    bindSteppers(p.body, i => { const d = i.dataset.k; vals[d] = i.value === '' ? orig[d] : mealNum(i.value); summary(); });
    summary(); p.body.scrollTop = 0;
  };
  p.top.innerHTML = `<select id="mem" aria-label="সদস্য"><option value="">সদস্য নির্বাচন করুন</option>${members.map(m => `<option value="${esc(m.uid)}"${m.uid === uid ? ' selected' : ''}>${esc(m.name)} (রুম ${bn(m.room)})</option>`).join('')}</select><p class="me-info"><span>${monthLabel(month)}</span></p>`;
  $('mem').onchange = async e => { const t = e.target; if (await p.leaveOk()) load(t.value); else t.value = id; };
  p.save.textContent = 'পরিবর্তন সংরক্ষণ';
  p.save.onclick = () => p.busy(() => send({ sheet: 'MemberMeals', uid: id, member: memName(id), entries: changed().map(d => ({ date: d, count: vals[d] })) }));
  load(uid || '');
}
