import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
import { watchUpdates } from "../src/pwa.ts";

const fiveMinutes = 300_000;

function browser(t, update) {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const registration = Object.assign(new EventTarget(), { active: {}, update });
  const workers = Object.assign(new EventTarget(), {
    controller: null,
    register: async () => registration,
  });
  const reload = t.mock.fn();
  const env = {
    window: Object.assign(new EventTarget(), { setTimeout, setInterval }),
    document: Object.assign(new EventTarget(), { hidden: false }),
    navigator: { serviceWorker: workers, onLine: true },
    location: { reload },
  };
  const before = Object.getOwnPropertyDescriptors(globalThis);
  for (const [key, value] of Object.entries(env))
    Object.defineProperty(globalThis, key, { configurable: true, value });
  let busy = false;
  const input = t.mock.fn();
  const dispose = watchUpdates("/kiroo/", () => !busy, input);
  t.after(() => {
    dispose();
    for (const key of Object.keys(env)) {
      if (before[key]) Object.defineProperty(globalThis, key, before[key]);
      else delete globalThis[key];
    }
  });
  return {
    workers,
    registration,
    reload,
    input,
    setBusy(value) {
      busy = value;
    },
  };
}

test("Проверки не пересекаются, переживают ошибку и возобновляются после фона и офлайна", async (t) => {
  const pending = Promise.withResolvers();
  const update = t.mock.fn(async () => {});
  update.mock.mockImplementationOnce(() => pending.promise);
  browser(t, update);
  await setImmediate();
  assert.equal(update.mock.callCount(), 1);
  t.mock.timers.tick(fiveMinutes);
  assert.equal(update.mock.callCount(), 1);
  pending.reject(new Error("offline"));
  await setImmediate();
  t.mock.timers.tick(fiveMinutes - 1);
  assert.equal(update.mock.callCount(), 1);
  t.mock.timers.tick(1);
  assert.equal(update.mock.callCount(), 2);
  await setImmediate();
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  t.mock.timers.tick(fiveMinutes * 2);
  assert.equal(update.mock.callCount(), 2);
  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("focus"));
  assert.equal(update.mock.callCount(), 3);
  await setImmediate();
  navigator.onLine = false;
  t.mock.timers.tick(fiveMinutes);
  assert.equal(update.mock.callCount(), 3);
  navigator.onLine = true;
  window.dispatchEvent(new Event("online"));
  assert.equal(update.mock.callCount(), 4);
});

test("Первый захват не перезагружает игру, обновление ждёт свободной комнаты и всех пальцев", async (t) => {
  const { workers, registration, reload, setBusy } = browser(t, async () => {});
  await setImmediate();
  workers.controller = Object.assign(new EventTarget(), { state: "activated" });
  workers.dispatchEvent(new Event("controllerchange"));
  assert.equal(reload.mock.callCount(), 0);
  const next = Object.assign(new EventTarget(), {
    state: "installed",
    postMessage: t.mock.fn(),
  });
  setBusy(true);
  registration.installing = next;
  workers.dispatchEvent(new Event("controllerchange"));
  registration.dispatchEvent(new Event("updatefound"));
  registration.installing = null;
  registration.waiting = next;
  next.dispatchEvent(new Event("statechange"));
  t.mock.timers.tick(2000);
  assert.equal(next.postMessage.mock.callCount(), 0);
  const touch = (type, pointerId) =>
    window.dispatchEvent(Object.assign(new Event(type), { pointerId }));
  touch("pointerdown", 1);
  touch("pointerdown", 2);
  touch("pointerup", 1);
  setBusy(false);
  t.mock.timers.tick(2000);
  assert.equal(next.postMessage.mock.callCount(), 0);
  touch("pointercancel", 2);
  t.mock.timers.tick(2000);
  assert.equal(next.postMessage.mock.callCount(), 1);
  registration.waiting = null;
  next.state = "activating";
  workers.controller = next;
  workers.dispatchEvent(new Event("controllerchange"));
  assert.equal(reload.mock.callCount(), 0);
  next.state = "activated";
  next.dispatchEvent(new Event("statechange"));
  workers.dispatchEvent(new Event("controllerchange"));
  t.mock.timers.tick(fiveMinutes);
  assert.equal(reload.mock.callCount(), 1);
});

test("Ввод восстанавливается, если другая вкладка занята или активация не завершилась", async (t) => {
  const { workers, registration, reload, input, setBusy } = browser(
    t,
    async () => {},
  );
  await setImmediate();
  const source = { state: "installed", postMessage: t.mock.fn() };
  registration.waiting = source;
  const reply = t.mock.fn();
  function request(data) {
    workers.dispatchEvent(
      Object.assign(new Event("message"), {
        source,
        data,
        ports: [{ postMessage: reply }],
      }),
    );
  }
  setBusy(true);
  request("kiroo:prepare");
  assert.equal(reply.mock.calls[0].arguments[0], false);
  assert.equal(input.mock.callCount(), 0);
  setBusy(false);
  request("kiroo:prepare");
  assert.equal(reply.mock.calls[1].arguments[0], true);
  request("kiroo:resume");
  request("kiroo:prepare");
  t.mock.timers.tick(6000);
  assert.deepEqual(
    input.mock.calls.map((call) => call.arguments[0]),
    [false, true, false, true],
  );
  assert.equal(reload.mock.callCount(), 0);
});
