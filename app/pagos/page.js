'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/StoreContext';
import { fmt, mesActual, fechaPago } from '@/lib/aux';

export default function Pagos() {
  const { user, perfil } = useStore();
  const [mes, setMes] = useState(mesActual());
  const [fijos, setFijos] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState({ concepto: '', categoria_id: '', monto: '', dia_pago: '1' });
  const [msg, setMsg] = useState('');

  const cargar = async () => {
    if (!perfil?.division_id) return;
    const div = perfil.division_id;
    const [{ data: f }, { data: p }, { data: c }] = await Promise.all([
      supabase.from('gastos_fijos').select('*, categorias(nombre)').eq('division_id', div)
        .eq('activo', true).order('dia_pago'),
      supabase.from('pagos_programados').select('*').eq('mes', mes),
      supabase.from('categorias').select('*').eq('tipo', 'gasto').order('nombre'),
    ]);
    setFijos(f || []);
    setPagos(p || []);
    setCats(c || []);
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
    else { setMsg('Pago validado ✓'); cargar(); }
  }

  async function omitir(f) {
    const { error } = await supabase.from('pagos_programados')
      .upsert({ gasto_fijo_id: f.id, mes, omitido: true }, { onConflict: 'gasto_fijo_id, mes' });
    if (error) setMsg(error.message);
    else { setMsg('Pago omitido para este mes'); cargar(); }
  }

  async function agregar(e) {
    e.preventDefault();
    setMsg('');
    const m = Number(String(form.monto).replace(',', '.'));
    if (!form.concepto || !m || m <= 0 || !form.categoria_id || !form.dia_pago)
      return setMsg('Completa concepto, categoría, monto y día (1-31).');
    const { error } = await supabase.from('gastos_fijos').insert({
      division_id: perfil.division_id, concepto: form.concepto,
      categoria_id: Number(form.categoria_id), monto: m, dia_pago: Number(form.dia_pago),
    });
    if (error) setMsg(error.message);
    else { setMsg('Pago fijo agregado ✓'); setForm({ concepto: '', categoria_id: '', monto: '', dia_pago: '1' }); cargar(); }
  }

  async function eliminar(f) {
    if (!confirm('¿Eliminar este pago fijo?')) return;
    const { error } = await supabase.from('gastos_fijos').delete().eq('id', f.id);
    if (error) setMsg(error.message);
    else { setMsg('Pago fijo eliminado'); cargar(); }
  }

  const mapa = new Map(pagos.map((p) => [p.gasto_fijo_id, p]));

  return (
    <main className="contenedor">
      <div className="barra-sup">
        <h1>Pagos fijos</h1>
        <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
      </div>
      {msg && <p className="msg">{msg}</p>}

      <section className="tarjeta">
        <h2>Agregar pago fijo</h2>
        <form className="form" onSubmit={agregar}>
          <label>Concepto
            <input value={form.concepto} onChange={(e) => setForm({ ...form, concepto: e.target.value })} maxLength={40} required />
          </label>
          <label>Categoría
            <select value={form.categoria_id} onChange={(e) => setForm({ ...form, categoria_id: e.target.value })} required>
              <option value="">Elegir…</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <label>Monto
            <input inputMode="decimal" value={form.monto} onChange={(e) => setForm({ ...form, monto: e.target.value })} required />
          </label>
          <label>Día de pago
            <input type="number" min="1" max="31" value={form.dia_pago}
              onChange={(e) => setForm({ ...form, dia_pago: e.target.value })} required />
          </label>
          <button className="btn btn-primario" type="submit">Agregar</button>
        </form>
      </section>

      <section className="tarjeta">
        <h2>Estado del mes</h2>
        <div className="lista">
          {fijos.length === 0
            ? <p className="nota">Sin pagos fijos.</p>
            : fijos.map((f) => {
                const p = mapa.get(f.id);
                const estado = p ? (p.omitido ? 'omitido' : 'pagado') : 'pendiente';
                return (
                  <div key={f.id} className="fila">
                    <div>
                      <b>{f.concepto}</b>
                      <div className="nota">{f.categorias?.nombre} · día {f.dia_pago} · {fmt(f.monto)}</div>
                      <span className={`badge badge-${estado}`}>
                        {estado === 'pendiente' ? 'Pendiente' : estado === 'omitido' ? 'Omitido' : 'Pagado'}
                      </span>
                    </div>
                    <div>
                      {estado === 'pendiente' && (
                        <>
                          <button className="btn btn-pequeno" onClick={() => validar(f)}>Ya pagué</button>
                          <button className="btn btn-pequeno" onClick={() => omitir(f)}>Omitir</button>
                        </>
                      )}
                      <button className="btn btn-pequeno" onClick={() => eliminar(f)}>Eliminar</button>
                    </div>
                  </div>
                );
              })}
        </div>
      </section>

      <Link className="btn" href="/">Volver al resumen</Link>
    </main>
  );
}
