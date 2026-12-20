'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/StoreContext';
import { fmt, programarCredito } from '@/lib/aux';

export default function Creditos() {
  const { perfil } = useStore();
  const [creds, setCreds] = useState([]);
  const [form, setForm] = useState({
    deudor: '', monto: '', tasa_mensual: '', cuota: '', fecha_inicio: '', fecha_fin: '', cota: '',
  });
  const [msg, setMsg] = useState('');

  const cargar = async () => {
    if (!perfil?.division_id) return;
    const { data } = await supabase.from('creditos').select('*')
      .eq('division_id', perfil.division_id).order('id');
    setCreds(data || []);
  };

  useEffect(() => { cargar(); }, [perfil?.division_id]);

  async function agregar(e) {
    e.preventDefault();
    setMsg('');
    const monto = Number(form.monto);
    if (!form.deudor || !monto || monto <= 0 || !form.fecha_inicio || !form.fecha_fin)
      return setMsg('Completa deudor, monto y fechas.');
    const { error } = await supabase.from('creditos').insert({
      division_id: perfil.division_id,
      deudor: form.deudor,
      monto,
      tasa_mensual: Number(form.tasa_mensual || 0),
      cuota: form.cuota ? Number(form.cuota) : null,
      fecha_inicio: form.fecha_inicio,
      fecha_fin: form.fecha_fin,
      cota: form.cota ? Number(form.cota) : null,
    });
    if (error) setMsg(error.message);
    else {
      setMsg('Crédito agregado ✓');
      setForm({ deudor: '', monto: '', tasa_mensual: '', cuota: '', fecha_inicio: '', fecha_fin: '', cota: '' });
      cargar();
    }
  }

  async function eliminar(id) {
    if (!confirm('¿Eliminar este crédito? También se eliminarán sus pagos fijos incluidos.')) return;
    await supabase.from('gastos_fijos').delete().eq('credito_id', id);
    const { error } = await supabase.from('creditos').delete().eq('id', id);
    if (error) setMsg(error.message);
    else { setMsg('Crédito eliminado'); cargar(); }
  }

  return (
    <main className="contenedor">
      <h1>Créditos</h1>
      <form className="tarjeta form" onSubmit={agregar}>
        <label>Deudor / persona
          <input value={form.deudor} onChange={(e) => setForm({ ...form, deudor: e.target.value })} required maxLength={40} />
        </label>
        <label>Monto
          <input inputMode="decimal" value={form.monto} onChange={(e) => setForm({ ...form, monto: e.target.value })} required />
        </label>
        <label>Tasa interés mensual (%)
          <input inputMode="decimal" value={form.tasa_mensual} onChange={(e) => setForm({ ...form, tasa_mensual: e.target.value })} placeholder="1.5" />
        </label>
        <label>Cuota mensual (opcional)
          <input inputMode="decimal" value={form.cuota} onChange={(e) => setForm({ ...form, cuota: e.target.value })} placeholder="Vacío = automática" />
        </label>
        <label>Fecha inicio
          <input type="date" value={form.fecha_inicio} onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })} required />
        </label>
        <label>Fecha fin
          <input type="date" value={form.fecha_fin} onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })} required />
        </label>
        <label>Cota (opcional)
          <input inputMode="decimal" value={form.cota} onChange={(e) => setForm({ ...form, cota: e.target.value })} />
        </label>
        <button className="btn btn-primario" type="submit">Agregar crédito</button>
        {msg && <p className="msg">{msg}</p>}
      </form>

      <section className="tarjeta">
        <h2>Mis créditos</h2>
        {creds.length === 0
          ? <p className="nota">Sin créditos.</p>
          : <div className="lista">
              {creds.map((c) => {
                const p = programarCredito(c);
                return (
                  <div key={c.id} className="fila">
                    <div>
                      <b>{c.deudor}</b>
                      <div className="nota">
                        {fmt(c.monto)} · tasa {c.tasa_mensual}% · cuota {fmt(p.cuota)} · {c.fecha_inicio} al {c.fecha_fin}
                      </div>
                    </div>
                    <div>
                      <Link className="btn btn-pequeno" href={`/creditos/${c.id}`}>Detalle</Link>
                      <button className="btn btn-pequeno" onClick={() => eliminar(c.id)}>Eliminar</button>
                    </div>
                  </div>
                );
              })}
            </div>}
      </section>
    </main>
  );
}
