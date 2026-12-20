'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/StoreContext';
import { fmt, mesActual, rangoMes, fechaPago } from '@/lib/aux';

export default function Home() {
  const { user, perfil } = useStore();
  const [mes, setMes] = useState(mesActual());
  const [datos, setDatos] = useState(null);
  const [msg, setMsg] = useState('');

  const cargar = async () => {
    if (!perfil?.division_id) return;
    const div = perfil.division_id;
    const { inicio, fin } = rangoMes(mes);
    const [{ data: tr }, { data: pres }, { data: fijos }, { data: pagos }, { data: creds }] = await Promise.all([
      supabase.from('transacciones')
        .select('id, tipo, monto, fecha, nota, categorias(nombre)')
        .eq('division_id', div).gte('fecha', inicio).lte('fecha', fin),
      supabase.from('presupuestos').select('*, categorias(nombre)').eq('division_id', div).eq('mes', mes),
      supabase.from('gastos_fijos').select('*, categorias(nombre)').eq('division_id', div).eq('activo', true),
      supabase.from('pagos_programados').select('*').eq('mes', mes),
      supabase.from('creditos').select('*').eq('division_id', div),
    ]);
    const ingresos = (tr || []).filter((t) => t.tipo === 'ingreso').reduce((a, t) => a + Number(t.monto), 0);
    const gastos = (tr || []).filter((t) => t.tipo === 'gasto').reduce((a, t) => a + Number(t.monto), 0);
    const realPorCat = {};
    (tr || []).filter((t) => t.tipo === 'gasto').forEach((t) => {
      const c = t.categorias?.nombre || 'Otros';
      realPorCat[c] = (realPorCat[c] || 0) + Number(t.monto);
    });
    const pagosMap = new Map((pagos || []).map((p) => [p.gasto_fijo_id, p]));
    const pendientes = (fijos || []).filter((f) => !pagosMap.has(f.id));
    setDatos({ ingresos, gastos, saldo: ingresos - gastos, pres: pres || [], realPorCat, pendientes, creds: creds || [] });
  };

  useEffect(() => { cargar(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfil?.division_id, mes]);

  async function validar(f) {
    const fecha = fechaPago(mes, f.dia_pago);
    const { data: t, error } = await supabase.from('transacciones')
      .insert({ tipo: 'gasto', monto: f.monto, categoria_id: f.categoria_id,
        division_id: perfil.division_id, fecha, nota: `Pago: ${f.concepto}`, creado_por: user.id })
      .select('id').single();
    if (error) return setMsg(error.message);
    const { error: e2 } = await supabase.from('pagos_programados')
      .insert({ gasto_fijo_id: f.id, mes, transaccion_id: t.id });
    if (e2) setMsg(e2.message);
    setMsg('Pago validado ✓');
    cargar();
  }

  async function omitir(f) {
    const { error } = await supabase.from('pagos_programados')
      .upsert({ gasto_fijo_id: f.id, mes, omitido: true }, { onConflict: 'gasto_fijo_id, mes' });
    if (error) setMsg(error.message);
    else { setMsg('Pago omitido para este mes'); cargar(); }
  }

  if (!datos) return <div className="center">Cargando…</div>;

  return (
    <main className="contenedor">
      <div className="barra-sup">
        <h1>Resumen · {mes}</h1>
        <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
      </div>
      {msg && <p className="msg">{msg}</p>}

      <section className="grid-stats">
        <div className="tarjeta"><span className="etiqueta">Ingresos</span><b>{fmt(datos.ingresos)}</b></div>
        <div className="tarjeta"><span className="etiqueta">Gastos</span><b>{fmt(datos.gastos)}</b></div>
        <div className="tarjeta"><span className="etiqueta">Saldo</span><b>{fmt(datos.saldo)}</b></div>
      </section>

      <section className="tarjeta">
        <h2>Presupuesto del mes</h2>
        {datos.pres.length === 0
          ? <p className="nota">Aún no hay presupuestos. <Link href="/presupuesto">Crear presupuesto</Link></p>
          : <div className="lista">
              {datos.pres.map((p) => {
                const cat = p.categorias?.nombre || 'Categoría';
                const real = datos.realPorCat[cat] || 0;
                const pct = Number(p.monto) > 0 ? Math.min(100, Math.round((real / Number(p.monto)) * 100)) : 0;
                return (
                  <div key={p.categoria_id} className="fila">
                    <div><b>{cat}</b> <span className="nota">{fmt(real)} de {fmt(p.monto)}</span></div>
                    <div className="barra"><span style={{
                      width: pct + '%', height: '100%', display: 'block',
                      background: real > p.monto ? '#c0392b' : '#2b7a78',
                    }} /></div>
                  </div>
                );
              })}
            </div>}
      </section>

      <section className="tarjeta">
        <h2>Pagos pendientes ({datos.pendientes.length})</h2>
        {datos.pendientes.length === 0
          ? <p className="nota">No hay pagos fijos pendientes para este mes.</p>
          : <div className="lista">
              {datos.pendientes.map((f) => (
                <div key={f.id} className="fila">
                  <div><b>{f.concepto}</b> <span className="nota">{f.categorias?.nombre} · día {f.dia_pago}</span></div>
                  <div><b>{fmt(f.monto)}</b>
                    <button className="btn btn-pequeno" onClick={() => validar(f)}>Ya pagué</button>
                    <button className="btn btn-pequeno" onClick={() => omitir(f)}>Omitir</button>
                  </div>
                </div>
              ))}
            </div>}
      </section>

      {datos.creds.length > 0 && (
        <section className="tarjeta">
          <h2>Créditos</h2>
          <div className="lista">
            {datos.creds.map((c) => (
              <div key={c.id} className="fila">
                <div><b>{c.deudor}</b> <span className="nota">{fmt(c.monto)} · {c.fecha_inicio} al {c.fecha_fin}</span></div>
                <Link className="btn btn-pequeno" href={`/creditos/${c.id}`}>Detalle</Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="acciones">
        <Link className="btn btn-primario" href="/agregar">Agregar gasto/ingreso</Link>
        <Link className="btn" href="/pagos">Pagos fijos</Link>
        <Link className="btn" href="/presupuesto">Presupuesto</Link>
      </div>
    </main>
  );
}
