'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { StoreContext } from '@/lib/StoreContext';

export default function Shell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [perfil, setPerfil] = useState(null);
  const [divisiones, setDivisiones] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;
    (async () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
      const { data: divs } = await supabase.from('divisiones').select('*').order('orden');
      if (activo) setDivisiones(divs || []);
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
        const { data: p } = await supabase.from('perfiles').select('*').eq('id', session.user.id).single();
        if (activo) setPerfil(p);
      } else if (pathname !== '/login') {
        router.replace('/login');
      }
      if (activo) setCargando(false);
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user || null);
      if (session?.user) {
        supabase.from('perfiles').select('*').eq('id', session.user.id).single()
          .then(({ data }) => { if (activo) setPerfil(data); });
      } else {
        setPerfil(null);
        if (pathname !== '/login') router.replace('/login');
      }
      if (activo) setCargando(false);
    });
    return () => { activo = false; sub.subscription.unsubscribe(); };
  }, [pathname, router]);

  const setDivision = async (id) => {
    if (!user) return;
    const valor = Number(id);
    setPerfil((p) => (p ? { ...p, division_id: valor } : p));
    await supabase.from('perfiles').update({ division_id: valor }).eq('id', user.id);
  };

  if (pathname === '/login') return <>{children}</>;
  if (cargando) return <div className="center">Cargando…</div>;
  if (!user) return <div className="center">Redirigiendo…</div>;

  return (
    <StoreContext.Provider value={{
      user, perfil, divisiones, setDivisiones, setDivision,
      recargarPerfil: () => supabase.from('perfiles').select('*').eq('id', user.id).single()
        .then(({ data }) => setPerfil(data)),
    }}>
      <header className="barra">
        <Link href="/" className="marca">Gastos Familia</Link>
        <div className="barra-der">
          <select className="sel-div" value={perfil?.division_id ?? ''}
            onChange={(e) => setDivision(e.target.value)}>
            {divisiones.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
          <button className="btn btn-pequeno" onClick={async () => {
            await supabase.auth.signOut(); router.replace('/login');
          }}>Salir</button>
        </div>
      </header>
      {children}
    </StoreContext.Provider>
  );
}
