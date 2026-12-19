/* Nairbo Calls: botões da notificação (mutar, parar de compartilhar, sair) falam com a página aberta. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (e) => {
  const action = e.action || 'open';
  if (action === 'leave') e.notification.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) c.postMessage({ type: 'nb-call-action', action });
    if (action === 'open') {
      const win = list.find((c) => 'focus' in c);
      if (win) await win.focus(); else if (self.clients.openWindow) await self.clients.openWindow('/app');
    }
  })());
});
