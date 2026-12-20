import { admin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const token = (searchParams.get('token') || '').trim();
  const id = Number(searchParams.get('id') || 0);
  const accion = (searchParams.get('accion') || '').trim();

  if (!token || !id || !['pagar', 'omitir'].includes(accion)) {
    return Response.json({ ok: false, error: 'datos incompletos' }, { status: 400 });
  }

  const { data: sub } = await admin.from('suscripciones')
    .select('id, usuario_id').eq('token', token).maybeSingle();
  if (!sub) return Response.json({ ok: false, error: 'suscripción' }, { status: 404 });

  const { data: f } = await admin.from('gastos_fijos')
    .select('*').eq('id', id).eq('activo', true).maybeSingle();
  if (!f) return Response.json({ ok: false, error: 'pago' }, { status: 404 });

  const ahora = new Date();
  const mes = `${ahora.getUTCFullYear()}-${String(ahora.getUTCMonth() + 1).padStart(2, '0')}`;
  const [y, m] = mes.split('-').map(Number);
  const ultimo = new Date(y, m, 0).getDate();
  const dia = Math.min(Math.max(Number(f.dia_pago) || 1, 1), ultimo);
  const fecha = `${mes}-${String(dia).padStart(2, '0')}`;

  if (accion === 'omitir') {
    const { error } = await admin.from('pagos_programados').upsert(
      { gasto_fijo_id: f.id, mes, omitido: true },
      { onConflict: 'gasto_fijo_id, mes' }
    );
    if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
    return Response.json({ ok: true, estado: 'omitido' });
  }

  const { data: exist } = await admin.from('pagos_programados')
    .select('transaccion_id').eq('gasto_fijo_id', f.id).eq('mes', mes).maybeSingle();
  if (exist?.transaccion_id) return Response.json({ ok: true, estado: 'pagado' });

  const { data: t, error: e1 } = await admin.from('transacciones').insert({
    tipo: 'gasto',
    monto: f.monto,
    categoria_id: f.categoria_id,
    division_id: f.division_id,
    fecha,
    nota: `Pago: ${f.concepto}`,
    creado_por: sub.usuario_id,
  }).select('id').single();
  if (e1) return Response.json({ ok: false, error: e1.message }, { status: 500 });

  const { error: e2 } = await admin.from('pagos_programados').upsert(
    { gasto_fijo_id: f.id, mes, transaccion_id: t.id, omitido: false },
    { onConflict: 'gasto_fijo_id, mes' }
  );
  if (e2) return Response.json({ ok: false, error: e2.message }, { status: 500 });

  return Response.json({ ok: true, estado: 'pagado' });
}
