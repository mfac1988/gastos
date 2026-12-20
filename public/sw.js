// Service worker para avisos (Web Push)
self.addEventListener('push', (event) => {
  let data = { titulo: 'Pago pendiente', texto: '', url: '/pagos', acciones: [] };
  try {
    if (event.data) data = Object.assign(data, event.data.json());
  } catch (e) {}
  const options = {
    body: data.texto || '',
    data: { url: data.url || '/pagos', token: data.token || '', gasto_fijo_id: data.gasto_fijo_id },
  };
  if (Array.isArray(data.acciones) && data.acciones.length) {
    options.actions = data.acciones.map((a) => ({ action: a.id, title: a.titulo }));
  }
  event.waitUntil(self.registration.showNotification(data.titulo || 'Pago pendiente', options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};

  if (event.action === 'pagar' || event.action === 'omitir') {
    const qs = 'token=' + encodeURIComponent(data.token || '') +
               '&id=' + encodeURIComponent(data.gasto_fijo_id || '') +
               '&accion=' + encodeURIComponent(event.action);
    event.waitUntil(
      fetch('/api/avisos/rapido?' + qs, { method: 'GET' })
        .then(() => self.registration.showNotification('Pago registrado', {
          body: 'Gracias. Ya queda como pagado en la app.',
        }))
        .catch(() => {})
    );
    return;
  }

  const target = new URL((data.url || '/pagos'), self.registration.scope).href;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
      for (const c of lista) {
        if (c.url === target) return c.focus();
      }
      return clients.openWindow(target);
    })
  );
});
