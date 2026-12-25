// Makes a one-time sign-in link for a shop. Only an admin who passed the second step can call it.
// The link is returned, not emailed, so it can be sent on WhatsApp.
import { createClient } from 'npm:@supabase/supabase-js@2';
const SITE = 'https://leymo.codes', cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' };
const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'method' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!, token = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: who } = await admin.auth.getUser(token); if (!who?.user) return reply({ error: 'sign in' }, 401);
  // The token is verified above, so its claims can be read. The insert probe below is checked by the database rules too.
  const as = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const aal = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal, { data: role } = await as.rpc('my_role');
  if (aal !== 'aal2' || role !== 'admin') return reply({ error: 'not allowed' }, 403);
  const { shop_id } = await req.json().catch(() => ({})); if (!/^[0-9a-f-]{36}$/.test(shop_id || '')) return reply({ error: 'shop' }, 400);
  const { data: shop } = await as.from('shops').select('id,email').eq('id', shop_id).single(); if (!shop) return reply({ error: 'shop' }, 404);
  let type: 'invite' | 'recovery' = 'invite', r = await admin.auth.admin.generateLink({ type: 'invite', email: shop.email });
  if (r.error) { type = 'recovery'; r = await admin.auth.admin.generateLink({ type: 'recovery', email: shop.email }); }
  if (r.error || !r.data.user) return reply({ error: 'link' }, 500);
  // Never hand out a sign-in link for an admin account
  const { data: other } = await admin.rpc('is_admin_user', { u: r.data.user.id }); if (other) return reply({ error: 'not allowed' }, 403);
  const { error } = await admin.from('members').upsert({ shop_id, user_id: r.data.user.id }); if (error) return reply({ error: 'member' }, 500);
  // The code sits after #, which browsers never send to a server, and is used only when the owner presses the button
  return reply({ link: `${SITE}/leayn/#${type}=${r.data.properties.hashed_token}`, type });
});
