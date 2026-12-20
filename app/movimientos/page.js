'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/StoreContext';
import { fmt, mesActual, rangoMes, mesOpciones } from '@/lib/aux';

export default function Movimientos() {
  const { perfil } = useStore();
  const [mes, setMes] = useState(mesActual());
  const [items, setItems] = useState([]);
  const [msg, setMsg] = useState('');

  const cargar = async () => {
    if (!perfil?.division_id) return;
    const { inicio, fin } = rangoMes(mes);
    const { data, error } = await supabase.from('transacciones')
      .select('id, tipo, monto, fecha, nota, categorias(nombre)')
      .eq('division_id', perfil.division_id)
      .gte('fecha', inicio).lte('fecha', fin)
      .order('fecha', { ascending: false }).order('id', { ascending: false });
    if (error) setMsg(error.message);
    else setItems(data || []);
  };

  useEffect(() => { cargar(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfil?.division_id, mes]);

  async function borrar(id) {
    if (!confirm('¿Eliminar este movimiento?')) return;
    const { error } = await supabase.from('transacciones').delete().eq('id', id);
    if (error) setMsg(error.message);
    else { setMsg('Movimiento eliminado'); cargar(); }
  }

  return (
    <main className="contenedor">
      <div className="barra-sup">
        <h1>Movimientos</h1>
        <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
      </div>
      {msg && <p className="msg">{msg}</p>}
      <div className="tarjeta">
        {items.length === 0
          ? <p className="nota">Sin movimientos para este mes.</p>
          : <div className="lista">
              {items.map((t) => (
                <div key={t.id} className="fila">
                  <div>
                    <b>{t.categorias?.nombre || 'Categoría'}</b>
                    <div className="nota">{t.fecha}{t.nota ? ` · ${t.nota}` : ''}</div>
                  </div>
                  <div>
                    <b className={t.tipo === 'ingreso' ? 'positivo' : 'negativo'}>
                      {t.tipo === 'ingreso' ? '+ ' : '- '}{fmt(t.monto)}
                    </b>
                    <button className="btn btn-pequeno" onClick={() => borrar(t.id)}>Borrar</button>
                  </div>
                </div>
              ))}
            </div>}
      </div>
      <Link className="btn" href="/agregar">Agregar movimiento</Link>
      <p className="nota">{mesOpciones(24).includes(mes) ? '' : 'Mes fuera del rango disponible.'}</p>
    </main>
  );
}
