'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/StoreContext';

const hoy = new Date();
const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;

export default function Agregar() {
  const { user, perfil } = useStore();
  const router = useRouter();
  const [tipo, setTipo] = useState('gasto');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(hoyStr);
  const [catId, setCatId] = useState('');
  const [nota, setNota] = useState('');
  const [cats, setCats] = useState([]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    supabase.from('categorias').select('*').eq('tipo', tipo).order('nombre')
      .then(({ data }) => {
        setCats(data || []);
        if (data?.length && !catId) setCatId(String(data[0].id));
      });
  }, [tipo]);

  async function guardar(e) {
    e.preventDefault();
    setMsg('');
    const m = Number(String(monto).replace(',', '.'));
    if (!perfil?.division_id) return setMsg('Sin división operativa.');
    if (!m || m <= 0) return setMsg('Ingresa un monto válido.');
    if (!catId) return setMsg('Elige una categoría.');
    const { error } = await supabase.from('transacciones').insert({
      tipo, monto: m, categoria_id: Number(catId), division_id: perfil.division_id,
      fecha, nota: nota || null, creado_por: user.id,
    });
    if (error) setMsg(error.message);
    else router.push('/');
  }

  return (
    <main className="contenedor">
      <h1>Agregar</h1>
      <form className="tarjeta form" onSubmit={guardar}>
        <label>Tipo
          <select value={tipo} onChange={(e) => { setTipo(e.target.value); setCatId(''); }}>
            <option value="gasto">Gasto</option>
            <option value="ingreso">Ingreso</option>
          </select>
        </label>
        <label>Monto
          <input inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="0.00" required />
        </label>
        <label>Fecha
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label>Categoría
          <select value={catId} onChange={(e) => setCatId(e.target.value)} required>
            <option value="">Elegir…</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        <label>Nota (opcional)
          <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={120} />
        </label>
        <button className="btn btn-primario" type="submit">Guardar</button>
        {msg && <p className="msg">{msg}</p>}
      </form>
    </main>
  );
}
