'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const router = useRouter();
  const [modo, setModo] = useState('login');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [division, setDivision] = useState('');
  const [divisiones, setDivisiones] = useState([]);
  const [msg, setMsg] = useState('');
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    supabase.from('divisiones').select('*').order('orden')
      .then(({ data }) => setDivisiones(data || []));
  }, []);

  async function enviar(e) {
    e.preventDefault();
    setMsg('');
    setCargando(true);
    if (modo === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password: pass });
      if (error) setMsg(error.message);
      else router.push('/');
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: pass,
        options: { data: { nombre, division_id: division ? Number(division) : undefined } },
      });
      if (error) setMsg(error.message);
      else if (data.session) router.push('/');
      else setMsg('Cuenta creada. Si tu proyecto pide confirmar el correo, revisa tu bandeja.');
    }
    setCargando(false);
  }

  return (
    <main className="auth">
      <h1>Gastos Familia</h1>
      <p className="auth-sub">Control de gastos de la familia y sus negocios.</p>
      <form className="tarjeta auth-card" onSubmit={enviar}>
        {modo === 'registro' && (
          <label>Nombre
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={40} />
          </label>
        )}
        <label>Correo electrónico
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>Contraseña (mínimo 4)
          <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} minLength={4} required />
        </label>
        {modo === 'registro' && (
          <label>División
            <select value={division} onChange={(e) => setDivision(e.target.value)}>
              <option value="">Elegir…</option>
              {divisiones.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </select>
          </label>
        )}
        <button className="btn btn-primario" type="submit" disabled={cargando}>
          {cargando ? 'Procesando…' : modo === 'login' ? 'Entrar' : 'Crear cuenta'}
        </button>
        {msg && <p className="msg">{msg}</p>}
      </form>
      <p className="auth-alt">
        {modo === 'login' ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'}{' '}
        <button type="button" className="link" onClick={() => { setModo(modo === 'login' ? 'registro' : 'login'); setMsg(''); }}>
          {modo === 'login' ? 'Crear cuenta' : 'Iniciar sesión'}
        </button>
      </p>
    </main>
  );
}
