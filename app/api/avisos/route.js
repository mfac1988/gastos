import webpush from 'web-push';
import { admin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('No autorizado', { status: 401 });
  }

  const ahora = new Date();
  const mes = `${ahora.getUTCFullYear()}-${String(ahora.getUTCMonth() + 1).padStart(2, '0')}`;
  const hoy = ahora.getUTCDate();

  const { data: fijos } = await admin.from('gastos_fijos')
    .select('id, concepto, monto, dia_pago, categorias(nombre), divisiones(nombre)')
    .eq('activo', true).lte('dia_pago', hoy);

  const [{ data: pagos }, { data: enviados }] = await Promise.all([
    admin.from('pagos_programados').select('gasto_fijo_id').eq('mes', mes),
    admin.from('avisos_enviados').select('gasto_fijo_id').eq('mes', mes),
  ]);

  const hechos = new Set([...(pagos || []), ...(enviados || [])].map((r) => r.gasto_fijo_id));
  const pendientes = (fijos || []).filter((f) => !hechos.has(f.id) && f.dia_pago <= hoy);

  const { data: subs } = await admin.from('suscripciones')
    .select('id, endpoint, p256dh, auth, token');

  let enviadosCount = 0;
  for (const s of subs || []) {
    for (const f of pendientes) {
      const payload = JSON.stringify({
        titulo: `Pago pendiente: ${f.concepto}`,
        texto: `${Number(f.monto).toLocaleString('es-EC', { style: 'currency', currency: 'USD' })} · día ${f.dia_pago}`,
        url: '/pagos',
        token: s.token,
        gasto_fijo_id: f.id,
        acciones: [
          { id: 'pagar', titulo: 'Ya pagué' },
          { id: 'omitir', titulo: 'Omitir' },
        ],
      });
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          {
            vapidPrivateKey: process.env.VAPID_PRIVATE_KEY,
            vapidSubject: process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
          }
        );
        enviadosCount += 1;
        await admin.from('avisos_enviados').upsert(
          { gasto_fijo_id: f.id, mes },
          { onConflict: 'gasto_fijo_id, mes' }
        );
      } catch (e) {
        const status = e?.statusCode || e?.response?.statusCode;
        if (status === 404 || status === 410) {
          await admin.from('suscripciones').delete().eq('id', s.id);
        } else {
          console.error('Error push', status || e.message);
        }
      }
    }
  }

  return Response.json({
    enviados: enviadosCount,
    pendientes: pendientes.length,
    suscripciones: (subs || []).length,
    mes,
  });
}
