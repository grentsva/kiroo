const CHECK_MS = 5 * 60_000;
const RETRY_MS = 2000;
const ACTIVATION_TIMEOUT_MS = 5000;

export function watchUpdates(
  base: string,
  canReload: () => boolean,
  setInput: (enabled: boolean) => void,
) {
  const workers = navigator.serviceWorker;
  const listeners = new AbortController();
  const { signal } = listeners;
  let controller = workers.controller;
  let registration: ServiceWorkerRegistration | undefined;
  let checking = false;
  let changed = false;
  let reloading = false;
  let retry: number | undefined;
  let timeout: number | undefined;
  let interval: number | undefined;
  const pointers = new Set<number>();

  function idle() {
    return pointers.size === 0 && canReload();
  }
  function resume() {
    if (timeout === undefined) return;
    clearTimeout(timeout);
    timeout = undefined;
    setInput(true);
  }
  function apply() {
    clearTimeout(retry);
    if (signal.aborted || document.hidden || reloading) return;
    const waiting = registration?.waiting;
    if (!changed && (!waiting || !navigator.onLine)) return;
    if (idle()) {
      if (changed && controller?.state === "activated") {
        reloading = true;
        location.reload();
        return;
      }
      if (!changed && waiting?.state === "installed" && timeout === undefined)
        waiting.postMessage("kiroo:activate");
    }
    retry = window.setTimeout(apply, RETRY_MS);
  }
  workers.addEventListener(
    "message",
    (event) => {
      if (!event.source || event.source !== registration?.waiting) return;
      if (event.data === "kiroo:resume") return resume();
      if (event.data !== "kiroo:idle" && event.data !== "kiroo:prepare") return;
      const ready = navigator.onLine && idle();
      if (ready && event.data === "kiroo:prepare" && timeout === undefined) {
        // Между подтверждением и controllerchange не начинаем жест или загрузку комнаты.
        setInput(false);
        timeout = window.setTimeout(resume, ACTIVATION_TIMEOUT_MS);
      }
      event.ports[0]?.postMessage(ready);
    },
    { signal },
  );
  workers.addEventListener(
    "controllerchange",
    () => {
      const next = workers.controller;
      if (!next || next === controller) return;
      // Первый захват страницы после установки не является обновлением.
      changed = controller !== null;
      controller = next;
      if (changed) {
        next.addEventListener("statechange", apply, { signal });
        apply();
      }
    },
    { signal },
  );

  async function check() {
    if (checking || document.hidden || changed || !navigator.onLine) return;
    checking = true;
    try {
      if (!registration) {
        registration = await workers.register(`${base}sw.js`, {
          scope: base,
          updateViaCache: "none",
        });
        if (signal.aborted) return;
        function installing() {
          registration?.installing?.addEventListener("statechange", apply, {
            signal,
          });
        }
        registration.addEventListener("updatefound", installing, { signal });
        installing();
      }
      if (
        registration.active &&
        !registration.installing &&
        !registration.waiting
      )
        await registration.update();
    } catch {
      // Сеть или установка недоступны. Продолжаем с текущей версией.
    } finally {
      checking = false;
      apply();
    }
  }
  function pause() {
    clearInterval(interval);
    interval = undefined;
    pointers.clear();
  }
  function start() {
    if (document.hidden || interval !== undefined) return;
    if (changed || registration?.waiting) apply();
    else void check();
    interval = window.setInterval(check, CHECK_MS);
  }
  function visibility() {
    if (document.hidden) {
      pause();
      return;
    }
    start();
  }
  window.addEventListener(
    "pointerdown",
    (event) => pointers.add(event.pointerId),
    { capture: true, signal },
  );
  for (const type of ["pointerup", "pointercancel"] as const)
    window.addEventListener(type, (event) => pointers.delete(event.pointerId), {
      capture: true,
      signal,
    });
  window.addEventListener("blur", pause, { signal });
  window.addEventListener("focus", start, { signal });
  window.addEventListener("pagehide", pause, { signal });
  document.addEventListener("visibilitychange", visibility, { signal });
  window.addEventListener("online", check, { signal });
  window.addEventListener(
    "pageshow",
    (event) => {
      if (event.persisted) visibility();
    },
    { signal },
  );
  visibility();
  return () => {
    listeners.abort();
    clearInterval(interval);
    clearTimeout(retry);
    resume();
  };
}
