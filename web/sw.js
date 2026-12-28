// Never cache authenticated responses or member details.
self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate')
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response('Folio needs a connection. Reconnect and refresh the page.', {
            headers: { 'Content-Type': 'text/plain' },
          }),
      ),
    );
});
