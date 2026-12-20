'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/StoreContext';
import { fmt, mesActual, rangoMes } from '@/lib/aux';

export default function Presupuesto() {
  const { perfil } = useStore();
  const [mes, setMes] = useState(mesActual());
  const [cats, setCats] = useState([]);
  const [filas, setFilas] = useState([]);
  const [msg, setMsg] = useState('');

  const cargar = async () => {
    if (!perfil?.division_id) return;
    const div = perfil.division_id;
    const { inicio, fin } = rangoMes(mes);
    const [{ data: c }, { data: p }, { data: tr }] = await Promise.all([
      supabase.from('categorias').select('*').eq('tipo', 'gasto').order('nombre'),
      supabase.from('presupuestos').select('*').eq('division_id', div).eq('mes', mes),
      supabase.from('transacciones').select('categoria_id, monto').eq('division_id', div)
        .eq('tipo', 'gasto').gte('fecha', inicio).lte('fecha', fin),
    ]);
    const mapaPres = {};
    (p || []).forEach((x) => { mapaPres[x.categoria_id] = Number(x.monto); });
    const reales = {};
    (tr || []).forEach((t) => { reales[t.categoria_id] = (reales[t.categoria_id] || 0) + Number(t.monto); });
    setCats(c || []);
    setFilas((c || []).map((cat) => ({
      categoria_id: cat.id,
      monto: mapaPres[cat.id] ?? 0,
      real: reales[cat.id] || 0,
      nombre: cat.nombre,
    })));
  };

  useEffect(() => { cargar(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfil?.division_id, mes]);

  async function guardar(e) {
    e.preventDefault();
    setMsg('');
    const filasGuardar = filas.filter((f) => Number(f.monto) > 0).map((f) => ({
      division_id: perfil.division_id, categoria_id: f.categoria_id, mes, monto: Number(f.monto),
    }));
    const { error } = await supabase.from('presupuestos').upsert(filasGuardar, {
      onConflict: 'division_id,categoria_id,mes',
    });
    if (error) setMsg(error.message);
    else { setMsg('Presupuesto guardado ✓'); cargar(); }
  }

  return (
    <main className="contenedor">
      <h1>Presupuesto</h1>
      <div className="barra-sup">
        <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
      </div>
      {msg && <p className="msg">{msg}</p>}
      <form className="tarjeta form" onSubmit={guardar}>
        {filas.length === 0
          ? <p className="nota">No hay categorías de gasto.</p>
          : filas.map((f) => (
              <label key={f.categoria_id}>
                {f.nombre}
                <div className="fila-pres">
                  <input inputMode="decimal" value={f.monto || ''}
                    onChange={(e) => {
                      const v = e.target.value;
                      setFilas((prev) => prev.map((x) => x.categoria_id === f.categoria_id
                        ? { ...x, monto: v } : x));
                    }} />
                  <span className="nota">Gastado: {fmt(f.real)}</span>
                </div>
              </label>
            ))}
        <button className="btn btn-primario" type="submit">Guardar presupuesto</button>
      </form>
      <Link className="btn" href="/">Volver al resumen</Link>
    </main>
  );
}
