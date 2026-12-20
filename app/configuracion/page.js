'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useStore } from '@/lib/StoreContext';

function b64ToArray(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(b64 + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export default function Configuracion() {
  const { user, perfil, divisiones, setDivisiones, setDivision } = useStore();
  const [nueva, setNueva] = useState({ nombre: '', tipo: 'familia' });
  const [msg, setMsg] = useState('');
  const [push, setPush] = useState('revisa…');
  const [vapid, setVapid] = useState('');

  useEffect(() => { setVapid(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''); }, []);

  async function estadoPush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window))
      return setPush('Este navegador no soporta avisos.');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return setPush('Avisos desactivados.');
    const { data } = await supabase.from('suscripciones').select('id')
      .eq('endpoint', sub.endpoint).eq('usuario_id', user.id).maybeSingle();
    setPush(data ? 'Avisos activados en este navegador.' : 'Suscripción sin registrar; activa otra vez.');
  }

  useEffect(() => { estadoPush(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function crearDivision(e) {
    e.preventDefault();
    setMsg('');
    if (!nueva.nombre.trim()) return setMsg('Escribe un nombre.');
    const { data, error } = await supabase.from('divisiones')
      .insert({ nombre: nueva.nombre.trim(), tipo: nueva.tipo, orden: (divisiones.length || 0) + 1 })
      .select('*').single();
    if (error) setMsg(error.message);
    else {
      setMsg('División creada ✓');
      setDivisiones([...divisiones, data]);
      setNueva({ nombre: '', tipo: 'familia' });
    }
  }

  async function activarPush() {
    setMsg('');
    if (!vapid) return setMsg('Falta NEXT_PUBLIC_VAPID_PUBLIC_KEY en el entorno.');
    if (!('serviceWorker' in navigator) || !('PushManager' in window))
      return setPush('Este navegador no soporta avisos.');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return setPush('Permiso de notificaciones no concedido.');
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: b64ToArray(vapid),
      });
      const p = sub.toJSON();
      const { error } = await supabase.from('suscripciones').insert({
        usuario_id: user.id,
        endpoint: sub.endpoint,
        p256dh: p.keys.p256dh,
        auth: p.keys.auth,
        token: crypto.randomUUID(),
      });
      if (error) setMsg(error.message);
      else { setMsg('Avisos activados ✓'); estadoPush(); }
    } catch (e) {
      setMsg('No se pudo activar: ' + e.message);
    }
  }

  async function desactivarPush() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await supabase.from('suscripciones').delete().eq('endpoint', sub.endpoint).eq('usuario_id', user.id);
      await sub.unsubscribe();
    }
    setPush('Avisos desactivados.');
  }

  return (
    <main className="contenedor">
      <h1>Configuración</h1>

      <section className="tarjeta">
        <h2>División operativa</h2>
        <p className="nota">Los movimientos, presupuestos y pagos se separan por división.</p>
        <select value={perfil?.division_id ?? ''} onChange={(e) => setDivision(e.target.value)}>
          {divisiones.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
        </select>
      </section>

      <section className="tarjeta">
        <h2>Nueva división</h2>
        <form className="form" onSubmit={crearDivision}>
          <label>Nombre
            <input value={nueva.nombre} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} maxLength={40} required />
          </label>
          <label>Tipo
            <select value={nueva.tipo} onChange={(e) => setNueva({ ...nueva, tipo: e.target.value })}>
              <option value="familia">Familia</option>
              <option value="negocio">Negocio</option>
              <option value="otro">Otro</option>
            </select>
          </label>
          <button className="btn btn-primario" type="submit">Crear división</button>
        </form>
        <ul className="lista">
          {divisiones.map((d) => <li key={d.id}>{d.nombre} <span className="nota">({d.tipo})</span></li>)}
        </ul>
        {msg && <p className="msg">{msg}</p>}
      </section>

      <section className="tarjeta">
        <h2>Avisos del celular (pop-ups)</h2>
        <p className="nota">Recibe un aviso por pago pendiente. En Android los avisos traen botones «Ya pagué» y «Omitir»; en iPhone toca el aviso para abrir la app.</p>
        <p className="nota">Estado: {push}</p>
        <button className="btn" onClick={activarPush}>Activar avisos</button>
        <button className="btn" onClick={desactivarPush}>Desactivar</button>
      </section>
    </main>
  );
}
