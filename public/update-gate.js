// Workbox уже установил новую версию. Не меняем кеш под другой открытой комнатой.
let preparing = false;

function ask(client, type) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => finish(false), 1500);
    function finish(ready) {
      clearTimeout(timer);
      channel.port1.close();
      resolve(ready);
    }
    channel.port1.onmessage = (event) => finish(event.data === true);
    client.postMessage(type, [channel.port2]);
  });
}

async function activateWhenReady() {
  const windows = (
    await self.clients.matchAll({ includeUncontrolled: true, type: "window" })
  ).filter((client) => client.url.startsWith(self.registration.scope));
  const allReady = async (type) =>
    (await Promise.all(windows.map((client) => ask(client, type)))).every(
      Boolean,
    );
  if (windows.length > 1 && !(await allReady("kiroo:idle"))) return;
  if (await allReady("kiroo:prepare")) {
    await self.skipWaiting();
  } else {
    for (const client of windows) client.postMessage("kiroo:resume");
  }
}

self.addEventListener("message", (event) => {
  if (event.data !== "kiroo:activate" || preparing) return;
  preparing = true;
  event.waitUntil(
    activateWhenReady().finally(() => {
      preparing = false;
    }),
  );
});
