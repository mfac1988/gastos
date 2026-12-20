export const fmt = (n) =>
  new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(Number(n || 0));

export function mesActual(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function rangoMes(mes) {
  const [y, m] = mes.split('-').map(Number);
  const inicio = new Date(y, m - 1, 1);
  const fin = new Date(y, m, 0);
  return {
    inicio: `${y}-${String(m).padStart(2, '0')}-01`,
    fin: `${fin.getFullYear()}-${String(fin.getMonth() + 1).padStart(2, '0')}-${String(fin.getDate()).padStart(2, '0')}`,
  };
}

export function mesOpciones(cantidad = 12) {
  const out = [];
  const d = new Date();
  for (let i = 0; i < cantidad; i++) {
    out.push(mesActual(new Date(d.getFullYear(), d.getMonth() - i, 1)));
  }
  return out;
}

export function fechaPago(mes, dia) {
  const [y, m] = mes.split('-').map(Number);
  const ultimo = new Date(y, m, 0).getDate();
  const d = Math.min(Math.max(Number(dia) || 1, 1), ultimo);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function programarCredito(c) {
  const tasa = Number(c.tasa_mensual || 0) / 100;
  const monto = Number(c.monto || 0);
  const cuotaManual = c.cuota ? Number(c.cuota) : 0;
  const start = new Date(c.fecha_inicio + 'T00:00:00');
  const end = new Date(c.fecha_fin + 'T00:00:00');
  const meses = [];
  for (let d = new Date(start.getFullYear(), start.getMonth(), 1);
       d <= new Date(end.getFullYear(), end.getMonth(), 1);
       d.setMonth(d.getMonth() + 1)) {
    meses.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const n = meses.length;
  let cuotaAuto = 0;
  if (!cuotaManual) {
    if (n === 0) cuotaAuto = 0;
    else if (tasa === 0) cuotaAuto = monto / n;
    else {
      const factor = Math.pow(1 + tasa, n);
      cuotaAuto = (monto * tasa * factor) / (factor - 1);
    }
  }
  const pago = cuotaManual || cuotaAuto;
  let saldo = monto;
  let interesTotal = 0;
  let totalPagado = 0;
  let insuficiente = false;
  const detalle = meses.map((mes) => {
    const interes = saldo * tasa;
    if (cuotaManual && pago < interes && !insuficiente) insuficiente = true;
    const pagoReal = Math.min(pago, saldo + interes);
    const capital = Math.max(0, pagoReal - interes);
    saldo = Math.max(0, saldo + interes - pagoReal);
    interesTotal += interes;
    totalPagado += pagoReal;
    return {
      mes,
      pago: Math.round(pagoReal * 100) / 100,
      interes: Math.round(interes * 100) / 100,
      capital: Math.round(capital * 100) / 100,
      saldo: Math.round(saldo * 100) / 100,
    };
  });
  return {
    meses: detalle,
    cuota: Math.round(pago * 100) / 100,
    interesTotal: Math.round(interesTotal * 100) / 100,
    totalPagado: Math.round(totalPagado * 100) / 100,
    saldoFinal: Math.round(saldo * 100) / 100,
    insuficiente,
  };
}
