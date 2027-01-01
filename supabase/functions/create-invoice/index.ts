// WARASAJI — Buat tagihan langganan + transaksi Snap (Midtrans) bila kunci tersedia.
// Env opsional: MIDTRANS_SERVER_KEY, MIDTRANS_IS_PRODUCTION ('true' untuk production).
// Tanpa kunci gateway: tagihan tetap dibuat (status 'menunggu', metode 'manual')
// agar pilot manual-transfer bisa berjalan; super-admin menandai lunas dari konsol.
import { createClient } from 'npm:@supabase/supabase-js@2';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: userData } = await authClient.auth.getUser();
  const user = userData.user;
  if (!user) return json({ ok: false, error: 'belum login' }, 401);

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: profil } = await admin
    .from('profiles')
    .select('warung_id, peran')
    .eq('auth_id', user.id)
    .maybeSingle();
  if (!profil || !['owner', 'platform_admin'].includes(profil.peran)) {
    return json({ ok: false, error: 'hanya pemilik warung yang dapat membuat tagihan' }, 403);
  }

  let body: { plan_id?: string; siklus?: string; warung_id?: string } = {};
  try { body = await req.json(); } catch { /* body kosong boleh */ }

  const warungId = profil.peran === 'platform_admin' && body.warung_id
    ? body.warung_id
    : profil.warung_id;

  const { data: plan } = await admin.from('plans').select('*').eq('id', body.plan_id ?? '').maybeSingle();
  if (!plan) return json({ ok: false, error: 'paket tidak ditemukan' }, 400);

  const siklus = body.siklus === 'tahunan' ? 'tahunan' : 'bulanan';
  const jumlah = siklus === 'tahunan' ? Number(plan.harga_tahun) : Number(plan.harga_bulan);
  const serverKey = Deno.env.get('MIDTRANS_SERVER_KEY') ?? '';
  const externalId = `WSJ-${crypto.randomUUID().slice(0, 8).toUpperCase()}-${Date.now()}`;

  const { data: tagihan, error: tErr } = await admin
    .from('tagihan_langganan')
    .insert({
      warung_id: warungId,
      plan_id: plan.id,
      siklus,
      jumlah,
      status: 'menunggu',
      metode: serverKey ? 'midtrans' : 'manual',
      external_id: externalId,
      jatuh_tempo: new Date(Date.now() + 3 * 86400000).toISOString(),
      catatan: `Tagihan ${plan.nama} ${siklus} via aplikasi`,
    })
    .select('*')
    .single();
  if (tErr || !tagihan) return json({ ok: false, error: tErr?.message ?? 'gagal membuat tagihan' }, 500);

  if (!serverKey) {
    return json({
      ok: true,
      mode: 'manual',
      tagihan,
      pesan: 'Gateway belum dikonfigurasi — tagihan manual dibuat. Super-admin menandai lunas setelah transfer diterima.',
    });
  }

  const isProd = Deno.env.get('MIDTRANS_IS_PRODUCTION') === 'true';
  const endpoint = isProd
    ? 'https://app.midtrans.com/snap/v1/transactions'
    : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

  const snapRes = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Basic ${btoa(`${serverKey}:`)}`,
    },
    body: JSON.stringify({
      transaction_details: { order_id: externalId, gross_amount: jumlah },
      item_details: [{ id: plan.id, name: `WARASAJI ${plan.nama} (${siklus})`, price: jumlah, quantity: 1 }],
      customer_details: { email: user.email ?? '' },
      callbacks: { finish: Deno.env.get('SITE_URL') ?? '' },
    }),
  });

  const snap = await snapRes.json().catch(() => ({}));
  const redirectUrl = (snap as { redirect_url?: string }).redirect_url ?? '';
  if (!snapRes.ok || !redirectUrl) {
    return json({ ok: false, mode: 'manual', tagihan, error: 'gateway menolak transaksi — tagihan manual tetap dibuat' }, 502);
  }

  await admin.from('tagihan_langganan').update({ link_bayar: redirectUrl }).eq('id', tagihan.id);
  return json({ ok: true, mode: 'snap', redirect_url: redirectUrl, tagihan_id: tagihan.id });
});
