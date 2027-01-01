// WARASAJI — Webhook payment gateway (Midtrans)
// Menerima notifikasi pembayaran langganan, memverifikasi signature SHA-512,
// menandai tagihan lunas, lalu memperpanjang langganan warung terkait.
// Env: MIDTRANS_SERVER_KEY (wajib), SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY (otomatis dari platform).
import { createClient } from 'npm:@supabase/supabase-js@2';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function sha512Hex(teks: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(teks));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  const serverKey = Deno.env.get('MIDTRANS_SERVER_KEY') ?? '';
  if (!serverKey) {
    return json({ ok: false, error: 'MIDTRANS_SERVER_KEY belum dikonfigurasi' }, 503);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: 'body JSON tidak valid' }, 400);
  }

  const orderId = String(body.order_id ?? '');
  const statusCode = String(body.status_code ?? '');
  const grossAmount = String(body.gross_amount ?? '');
  const signatureKey = String(body.signature_key ?? '');
  const transactionStatus = String(body.transaction_status ?? '');

  const hitung = await sha512Hex(`${orderId}${statusCode}${grossAmount}${serverKey}`);
  if (!orderId || hitung !== signatureKey.toLowerCase()) {
    return json({ ok: false, error: 'signature tidak valid' }, 401);
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );

  const { data: tagihan } = await supabase
    .from('tagihan_langganan')
    .select('*')
    .eq('external_id', orderId)
    .maybeSingle();
  if (!tagihan) return json({ ok: false, error: 'tagihan tidak ditemukan' }, 404);
  if (tagihan.status === 'lunas') return json({ ok: true, sudah: true });

  const sukses = ['capture', 'settlement'].includes(transactionStatus);
  const gagal = ['deny', 'cancel', 'expire', 'failure'].includes(transactionStatus);
  if (!sukses && !gagal) return json({ ok: true, diabaikan: transactionStatus });

  if (gagal) {
    await supabase
      .from('tagihan_langganan')
      .update({ status: transactionStatus === 'expire' ? 'kedaluwarsa' : 'gagal', metode: String(body.payment_type ?? tagihan.metode) })
      .eq('id', tagihan.id);
    return json({ ok: true, status: 'gagal' });
  }

  // Sukses: cocokkan nominal (proteksi signature sudah lolos di atas).
  const dibayar = Math.round(parseFloat(grossAmount));
  if (dibayar !== Number(tagihan.jumlah)) {
    return json({ ok: false, error: 'nominal tidak sama dengan tagihan' }, 400);
  }

  await supabase
    .from('tagihan_langganan')
    .update({
      status: 'lunas',
      metode: String(body.payment_type ?? 'midtrans'),
      lunas_pada: new Date().toISOString(),
    })
    .eq('id', tagihan.id);

  // Perpanjang / aktifkan langganan warung.
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('warung_id', tagihan.warung_id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const sekarang = new Date();
  const akhirLama = sub?.periode_berakhir_pada ?? sub?.trial_berakhir_pada ?? null;
  const dasar = akhirLama && new Date(akhirLama) > sekarang ? new Date(akhirLama) : sekarang;
  const hari = tagihan.siklus === 'tahunan' ? 365 : 30;
  const akhirBaru = new Date(dasar.getTime() + hari * 86400000);

  if (sub) {
    await supabase
      .from('subscriptions')
      .update({
        plan_id: tagihan.plan_id ?? sub.plan_id,
        status: 'aktif',
        periode_berakhir_pada: akhirBaru.toISOString(),
        trial_berakhir_pada: null,
      })
      .eq('id', sub.id);
  } else {
    await supabase.from('subscriptions').insert({
      warung_id: tagihan.warung_id,
      plan_id: tagihan.plan_id,
      status: 'aktif',
      periode_berakhir_pada: akhirBaru.toISOString(),
      sumber: 'gateway',
      catatan: `Pembayaran gateway ${body.payment_type ?? ''} (${orderId})`,
    });
  }

  return json({ ok: true, status: 'lunas', warung_id: tagihan.warung_id });
});
