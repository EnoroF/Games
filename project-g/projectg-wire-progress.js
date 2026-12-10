(() => {
  const isWorker = typeof document === 'undefined';
  const root = new URL('./', isWorker ? self.registration.scope : location.href);

  // Resource Timing reports encoded response bodies after completion and identifies cache hits.
  function observeNetwork(onBytes) {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (entry.workerStart || !entry.transferSize || !entry.encodedBodySize || !entry.name.startsWith(root.href)) continue;
        onBytes(entry.encodedBodySize);
      }
    }).observe({ type: 'resource', buffered: true });
  }

  if (isWorker) {
    observeNetwork(bytes => {
      void self.clients.matchAll({ type: 'window' }).then(clients => {
        for (const client of clients) client.postMessage({ type: 'projectg-wire-bytes', bytes });
      });
    });
    return;
  }

  let bytes = 0;
  let stopped = false;
  function addBytes(count) {
    if (stopped) return;
    bytes += count;
    dispatchEvent(new Event('projectg-wire-progress'));
  }

  observeNetwork(addBytes);
  navigator.serviceWorker?.addEventListener('message', ({ data }) => {
    if (data?.type === 'projectg-wire-bytes') addBytes(data.bytes);
  });
  globalThis.projectGWireProgress = {
    get bytes() { return bytes; },
    get label() { return bytes ? `${(bytes / 1e6).toFixed(1)} MB downloaded` : ''; },
    stop() { stopped = true; },
  };
})();
