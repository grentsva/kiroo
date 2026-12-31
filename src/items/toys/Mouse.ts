import Phaser from "phaser";
import { createToyShadow } from "./shadow";
import { createLoop, createOneShot } from "../../audio/effects";

const RUN_MS = 4000;
const WIND_VOLUME = 0.25;
const RUN_VOLUME = 0.15;
const SPEED = 230;
const BRAKE_MS = 800;
const KEY_TURNS_PER_SECOND = 2;
const KEY_MIN_WIDTH = 0.18;
const KEY_SETTLE_MS = 280;
// Геометрия в пикселях оригиналов сохраняет пропорции при округлении размеров WebP.
const BODY_SIZE = { width: 877, height: 483 };
const KEY_SIZE = { width: 316, height: 161 };
const KEY_MOUNT = { x: 427, y: 53 };
const ROCK_PERIOD_MS = 280;
const ROCK_ANGLE = 2;
const VISIBLE_WIDTH = 100;
// Геометрия прежней области касания с учётом прозрачных полей.
const HIT_WIDTH = (VISIBLE_WIDTH * 1536) / 1365;
const HIT_HEIGHT = (VISIBLE_WIDTH * 1024) / 1365;
const FLOOR_OFFSET = (VISIBLE_WIDTH * 416) / 1365;

type MouseEvents = {
  onMove: (from: number, to: number) => void;
  onFinish: () => void;
  onStart: (mouse: Phaser.GameObjects.Container) => void;
  onStop: (mouse: Phaser.GameObjects.Container) => void;
};

// Остаток пути при постоянной скорости и линейном торможении в конце.
function distanceLeft(ms: number) {
  const braking = Math.min(ms, BRAKE_MS);
  return (SPEED / 1000) * (ms - braking + (braking * braking) / (2 * BRAKE_MS));
}

export function createMouseParts(
  scene: Phaser.Scene,
  width: number,
  bottom: number,
) {
  const body = scene.add.image(0, bottom, "mouse-body").setOrigin(0.5, 1);
  const scale = width / BODY_SIZE.width;
  body.setDisplaySize(width, BODY_SIZE.height * scale);
  const key = scene.add
    .image(
      (KEY_MOUNT.x - BODY_SIZE.width / 2) * scale,
      bottom + (KEY_MOUNT.y - BODY_SIZE.height) * scale,
      "mouse-key",
    )
    .setOrigin(0.5, 1)
    .setDisplaySize(KEY_SIZE.width * scale, KEY_SIZE.height * scale);
  return { body, key };
}

export function createMouse(
  scene: Phaser.Scene,
  startX: number,
  bounds: Phaser.Geom.Rectangle,
  events: MouseEvents,
) {
  const shadow = createToyShadow(scene, startX, bounds.bottom, 92, 16);

  const { body, key } = createMouseParts(scene, VISIBLE_WIDTH, FLOOR_OFFSET);
  const keyScaleX = key.scaleX;
  const mouse = scene.add
    .container(startX, bounds.bottom - FLOOR_OFFSET, [body, key])
    .setDepth(2)
    .setSize(HIT_WIDTH, FLOOR_OFFSET * 2)
    .setInteractive({
      hitArea: new Phaser.Geom.Rectangle(
        0,
        FLOOR_OFFSET * 2 - HIT_HEIGHT,
        HIT_WIDTH,
        HIT_HEIGHT,
      ),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    });
  let direction = 1;
  let remaining = 0;
  let phase = 0;
  let keyAngle = 0;
  let settleFrom = 0;
  let settleRemaining = 0;
  const wind = createOneShot(scene, ["mouse-wind"], WIND_VOLUME);
  const running = createLoop(scene, "mouse-run", RUN_VOLUME);

  function updateKeyWidth() {
    key.scaleX =
      keyScaleX *
      Math.hypot(Math.cos(keyAngle), KEY_MIN_WIDTH * Math.sin(keyAngle));
  }

  mouse.on("pointerdown", () => {
    settleRemaining = 0;
    remaining = RUN_MS;
    events.onStart(mouse);
    wind.play();
  });

  const run = (_time: number, delta: number) => {
    if (!mouse.active) return;
    const left = bounds.left + HIT_WIDTH / 2;
    const right = bounds.right - HIT_WIDTH / 2;
    mouse.y = bounds.bottom - FLOOR_OFFSET;
    shadow.y = mouse.y + FLOOR_OFFSET;
    mouse.x = shadow.x = Phaser.Math.Clamp(mouse.x, left, right);
    if (remaining === 0) {
      running.update(0, delta);

      if (settleRemaining === 0) return;

      settleRemaining = Math.max(0, settleRemaining - delta);
      keyAngle =
        settleFrom * Phaser.Math.SmoothStep(settleRemaining, 0, KEY_SETTLE_MS);

      updateKeyWidth();
      return;
    }
    const step = Math.min(delta, remaining);
    const before = remaining;
    remaining -= step;
    if (right > left) {
      let from = mouse.x;
      mouse.x += direction * (distanceLeft(before) - distanceLeft(remaining));
      while (direction > 0 ? mouse.x >= right : mouse.x <= left) {
        const edge = direction > 0 ? right : left;
        // Сохраняем часть пути, пройденную после касания границы.
        events.onMove(from, edge);
        from = edge;
        mouse.x = 2 * edge - mouse.x;
        direction *= -1;
        mouse.scaleX = direction;
      }
      if (from !== mouse.x) events.onMove(from, mouse.x);
    }
    shadow.x = mouse.x;
    phase = (phase + step) % ROCK_PERIOD_MS;
    const strength = Math.min(1, remaining / BRAKE_MS);
    running.update(strength, delta);
    mouse.angle =
      strength * ROCK_ANGLE * Math.sin((2 * Math.PI * phase) / ROCK_PERIOD_MS);

    // Средняя скорость за кадр сохраняет фазу при повторном заводе.
    const turns = (KEY_TURNS_PER_SECOND * (before + remaining)) / (2 * RUN_MS);
    keyAngle = (keyAngle + (2 * Math.PI * turns * step) / 1000) % (2 * Math.PI);
    updateKeyWidth();
    if (remaining === 0) {
      // Полная ширина повторяется через π. Оставляем угол до ближайшей такой фазы.
      settleFrom = keyAngle - Math.round(keyAngle / Math.PI) * Math.PI;
      settleRemaining = KEY_SETTLE_MS;
      phase = 0;
      mouse.angle = 0;
      events.onStop(mouse);
      events.onFinish();
    }
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, run);
  mouse.once("destroy", () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, run);
    wind.destroy();
    running.destroy();
    events.onStop(mouse);
    shadow.destroy();
  });
  return {
    view: mouse,
    get busy() {
      return remaining > 0 || settleRemaining > 0;
    },
    shadow,
    stop() {
      remaining = 0;
      phase = 0;
      mouse.angle = 0;
      settleRemaining = 0;
      settleFrom = 0;
      keyAngle = 0;
      updateKeyWidth();
      wind.stop();
      running.stop();
      events.onStop(mouse);
    },
  };
}
