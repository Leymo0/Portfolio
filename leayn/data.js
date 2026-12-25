// Two ways to get data with the same functions: the real database, or a preview kept in memory.
const iso = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const monthOf = d => iso(d).slice(0, 8) + '01';
// Monthly bills to add for shops that are live and not billed yet this month
const monthlyRows = (shops, invoices) => shops.filter(s => s.active && s.live_on && s.live_on <= iso() && !invoices.some(i => i.shop_id === s.id && i.period === monthOf())).map(s => {
  const n = new Date(), last = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate(), day = Math.min(+s.live_on.slice(8), last);
  return { shop_id: s.id, kind: 'monthly', period: monthOf(), amount: s.monthly, due_on: monthOf().slice(0, 8) + String(day).padStart(2, '0') };
});

function realData() {
  const db = supabase.createClient(LEAYN.url, LEAYN.key, { auth: { detectSessionInUrl: false } });
  const ok = r => { if (r.error) throw r.error; return r.data; };
  return {
    async who() {
      const { data: { session } } = await db.auth.getSession(); if (!session) return null;
      const { data, error } = await db.auth.getUser(); if (error || !data.user) { await db.auth.signOut({ scope: 'local' }); return null; }
      const role = ok(await db.rpc('my_role')), lv = ok(await db.auth.mfa.getAuthenticatorAssuranceLevel());
      return { email: data.user.email, admin: role === 'admin', step: role === 'admin' && lv.currentLevel !== 'aal2' ? (lv.nextLevel === 'aal2' ? 'code' : 'enroll') : '' };
    },
    signIn: async (email, password) => ok(await db.auth.signInWithPassword({ email, password })),
    signOut: () => db.auth.signOut({ scope: 'local' }),
    useLink: async (type, token_hash) => ok(await db.auth.verifyOtp({ type, token_hash })),
    setPassword: async password => { ok(await db.auth.updateUser({ password })); await db.auth.signOut({ scope: 'others' }); },
    async enroll() { for (const f of ok(await db.auth.mfa.listFactors()).all.filter(f => f.status !== 'verified')) await db.auth.mfa.unenroll({ factorId: f.id }); const d = ok(await db.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'LeAYN ' + Date.now() })); return { id: d.id, qr: d.totp.qr_code, secret: d.totp.secret }; },
    async code(code, id) { id ??= ok(await db.auth.mfa.listFactors()).totp[0].id; ok(await db.auth.mfa.challengeAndVerify({ factorId: id, code })); },
    shops: async () => ok(await db.from('shops').select('*').order('created_at')),
    saveShop: async s => { const { id, ...v } = s; return ok(await (id ? db.from('shops').update(v).eq('id', id) : db.from('shops').insert(v)).select().single()); },
    invoices: async () => ok(await db.from('invoices').select('*').order('due_on', { ascending: false }).order('no', { ascending: false }).limit(1000)),
    saveInvoice: async i => { const { id, ...v } = i; return ok(await (id ? db.from('invoices').update(v).eq('id', id) : db.from('invoices').insert(v)).select().single()); },
    async makeMonthly(shops, inv) { const rows = monthlyRows(shops, inv); if (rows.length) ok(await db.from('invoices').upsert(rows, { onConflict: 'shop_id,period', ignoreDuplicates: true })); return rows.length; },
    tickets: async () => ok(await db.from('tickets').select('*').order('updated_at', { ascending: false }).limit(300)),
    addTicket: async (shop_id, kind, subject, body) => { const t = ok(await db.from('tickets').insert({ shop_id, kind, subject }).select().single()); ok(await db.from('messages').insert({ ticket_id: t.id, body })); return t; },
    closeTicket: async id => ok(await db.from('tickets').update({ status: 'closed' }).eq('id', id)),
    messages: async id => ok(await db.from('messages').select('id,staff,body,created_at').eq('ticket_id', id).order('created_at')),
    say: async (ticket_id, body) => ok(await db.from('messages').insert({ ticket_id, body })),
    invite: async shop_id => ok(await db.functions.invoke('invite', { body: { shop_id } })).link
  };
}

function previewData(role) {
  let n = 5; const id = () => 'p' + n++, at = h => new Date(Date.now() - h * 36e5).toISOString(), wait = x => new Promise(r => setTimeout(() => r(structuredClone(x)), 90)), me = role === 'admin';
  const S = [{ id: 's1', name: 'صالون موس', owner_name: 'مساعد', phone: '0551234567', email: 'moos@example.com', plan: 1, setup: 750, monthly: 230, live_on: inDays(-158), renew_on: inDays(22), site: 'https://leymo.codes/professional/shops/index.html#barber', active: true },
    { id: 's2', name: 'قهوة سدرة', owner_name: 'ريم', phone: '0559876543', email: 'sidra@example.com', plan: 2, setup: 1500, monthly: 180, live_on: inDays(-64), renew_on: null, site: 'https://leymo.codes/professional/shops/index.html#cafe', active: true }];
  const prev = k => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); return monthOf(d); };
  const I = [{ id: 'i4', no: 1008, shop_id: 's1', kind: 'monthly', period: monthOf(), label: '', amount: 230, due_on: inDays(3), status: 'due', pay_url: 'https://example.com/pay', method: '' },
    { id: 'i5', no: 1007, shop_id: 's2', kind: 'monthly', period: prev(1), label: '', amount: 180, due_on: inDays(-4), status: 'due', pay_url: '', method: '' },
    { id: 'i3', no: 1006, shop_id: 's1', kind: 'monthly', period: prev(1), label: '', amount: 230, due_on: inDays(-28), status: 'paid', pay_url: '', method: 'مدى', paid_at: at(660) },
    { id: 'i2', no: 1005, shop_id: 's1', kind: 'setup', period: null, label: '', amount: 375, due_on: inDays(-158), status: 'paid', pay_url: '', method: 'مدى', paid_at: at(3792) }];
  const T = [{ id: 't1', no: 104, shop_id: 's1', kind: 'change', subject: 'تغيير سعر قص الأطفال', status: 'answered', updated_at: at(20) }, { id: 't2', no: 105, shop_id: 's2', kind: 'broken', subject: 'الصوت ما يشتغل على الآيباد', status: 'open', updated_at: at(1) }];
  const M = [{ id: 'm1', ticket_id: 't1', staff: false, body: 'أبغى سعر قص الأطفال يصير 35', created_at: at(26) }, { id: 'm2', ticket_id: 't1', staff: true, body: 'تم، السعر الجديد ظاهر الآن في صفحتك.', created_at: at(20) }, { id: 'm3', ticket_id: 't2', staff: false, body: 'الطلب يوصل بس بدون صوت', created_at: at(1) }];
  const mine = a => me ? a : a.filter(x => (x.shop_id || x.id) === 's1'), put = (A, x, d) => { const o = A.find(y => y.id === x.id); if (o) return Object.assign(o, x); const v = { id: id(), ...d, ...x }; A.unshift(v); return v; };
  return {
    preview: true, who: () => wait({ email: me ? 'admin' : 'moos@example.com', admin: me, step: '' }), signOut: () => wait(0),
    shops: () => wait(mine(S)), saveShop: s => wait(put(S, s, { active: true })), invoices: () => wait(mine(I)), saveInvoice: i => wait(put(I, i, { no: 1004 + n, status: 'due', label: '', pay_url: '', method: '', period: null })),
    makeMonthly: (s, i) => { const r = monthlyRows(s, i); r.forEach(x => put(I, x, { no: 1004 + n, status: 'due', label: '', pay_url: '', method: '' })); return wait(r.length); },
    tickets: () => wait(mine(T).sort((a, b) => a.updated_at < b.updated_at ? 1 : -1)), messages: t => wait(M.filter(m => m.ticket_id === t)),
    addTicket: (shop_id, kind, subject, body) => { const t = put(T, { shop_id, kind, subject }, { no: 100 + n, status: 'open', updated_at: at(0) }); M.push({ id: id(), ticket_id: t.id, staff: me, body, created_at: at(0) }); return wait(t); },
    closeTicket: t => { T.find(x => x.id === t).status = 'closed'; return wait(0); }, say: (t, body) => { M.push({ id: id(), ticket_id: t, staff: me, body, created_at: at(0) }); Object.assign(T.find(x => x.id === t), { status: me ? 'answered' : 'open', updated_at: at(0) }); return wait(0); },
    invite: () => wait('https://leymo.codes/leayn/#invite=preview')
  };
}
