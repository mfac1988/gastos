'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/StoreContext';
import { fmt, programarCredito } from '@/lib/aux';

export default function DetalleCredito() {
  const { id } = useParams();
  const { perfil } = useStore();
  const router = useRouter();
  const [c, setC] = useState(null);
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState({ categoria_id: '', dia_pago: '1' });
  const [incluido, setIncluido] = useState(false);
  const [msg, setMsg] = useState('');

  const cargar = async () => {
    const { data: credito } = await supabase.from('creditos').select('*').eq('id', Number(id)).single();
    setC(credito);
    if (credito) {
      const [{ data: cs }, { data: gf }] = await Promise.all([
        supabase.from('categorias').select('*').eq('tipo', 'gasto').order('nombre'),
        supabase.from('gastos_fijos').select('id').eq('credito_id', credito.id),
      ]);
      setCats(cs || []);
      setIncluido(!!gf?.length);
      if (cs?.length && !form.categoria_id) setForm((f) => ({ ...f, categoria_id: String(cs[0].id) }));
    }
  };

  useEffect(() => { cargar(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!c) return <div className="center">Cargando…</div>;
  const p = programarCredito(c);

  async function incluir(e) {
    e.preventDefault();
    setMsg('');
    const monto = Number(c.cuota && c.cuota > 0 ? c.cuota : p.cuota);
    const { error } = await supabase.from('gastos_fijos').insert({
      division_id: c.division_id,
      concepto: `Cuota crédito - ${c.deudor}`,
      categoria_id: Number(form.categoria_id),
      monto,
      dia_pago: Number(form.dia_pago) || 1,
      credito_id: c.id,
    });
    if (error) setMsg(error.message);
    else { setMsg('Cuota incluida en los pagos mensuales ✓'); cargar(); }
  }

  async function eliminar() {
    if (!confirm('¿Eliminar este crédito y sus pagos fijos?')) return;
    await supabase.from('gastos_fijos').delete().eq('credito_id', c.id);
    const { error } = await supabase.from('creditos').delete().eq('id', c.id);
    if (error) setMsg(error.message);
    else { setMsg('Crédito eliminado'); router.push('/creditos'); }
  }

  return (
    <main className="contenedor">
      <Link href="/creditos">← Créditos</Link>
      <h1>{c.deudor}</h1>
      <div className="grid-stats">
        <div className="tarjeta"><span className="etiqueta">Monto</span><b>{fmt(c.monto)}</b></div>
        <div className="tarjeta"><span className="etiqueta">Cuota</span><b>{fmt(p.cuota)}</b></div>
        <div className="tarjeta"><span className="etiqueta">Interés total</span><b>{fmt(p.interesTotal)}</b></div>
        <div className="tarjeta"><span className="etiqueta">Saldo final</span><b>{fmt(p.saldoFinal)}</b></div>
      </div>
      <div className="tarjeta">
        <p className="nota">
          {c.fecha_inicio} al {c.fecha_fin} · tasa {c.tasa_mensual}% mensual
          {c.cota ? ` · cota ${fmt(c.cota)}` : ''} · pagado total estimado {fmt(p.totalPagado)}
        </p>
        {p.insuficiente && <p className="msg">La cuota no cubre el interés del primer mes: revisa la cuota o la tasa.</p>}
      </div>

      <section className="tarjeta">
        <h2>Amortización</h2>
        <div className="tabla-scroll">
          <table className="tabla">
            <thead><tr><th>Mes</th><th>Pago</th><th>Interés</th><th>Capital</th><th>Saldo</th></tr></thead>
            <tbody>
              {p.meses.map((m) => (
                <tr key={m.mes}>
                  <td>{m.mes}</td>
                  <td>{fmt(m.pago)}</td>
                  <td>{fmt(m.interes)}</td>
                  <td>{fmt(m.capital)}</td>
                  <td>{fmt(m.saldo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tarjeta">
        <h2>Incluir en pagos mensuales</h2>
        {incluido
          ? <p className="nota">Este crédito ya está incluido como pago fijo.</p>
          : <form className="form" onSubmit={incluir}>
              <label>Categoría
                <select value={form.categoria_id} onChange={(e) => setForm({ ...form, categoria_id: e.target.value })} required>
                  <option value="">Elegir…</option>
                  {cats.map((c2) => <option key={c2.id} value={c2.id}>{c2.nombre}</option>)}
                </select>
              </label>
              <label>Día de pago
                <input type="number" min="1" max="31" value={form.dia_pago}
                  onChange={(e) => setForm({ ...form, dia_pago: e.target.value })} required />
              </label>
              <button className="btn btn-primario" type="submit">Incluir cuota</button>
            </form>}
        {msg && <p className="msg">{msg}</p>}
      </section>

      <button className="btn btn-peligro" onClick={eliminar}>Eliminar crédito</button>
    </main>
  );
}
