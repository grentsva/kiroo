import Phaser from "phaser";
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
  onFinish: () => void;
  onStart: (mouse: Phaser.GameObjects.Container) => void;
  onStop: (mouse: Phaser.GameObjects.Container) => void;
};

// Остаток пути при постоянной скорости и линейном торможении в конце.
function distanceLeft(ms: number) {
  const braking = Math.min(ms, BRAKE_MS);
  return (SPEED / 1000) * (ms - braking + (braking * braking) / (2 * BRAKE_MS));
}

export function createMouse(
  scene: Phaser.Scene,
  startX: number,
  floorY: number,
  bounds: Phaser.Geom.Rectangle,
  events: MouseEvents,
) {
  const shadow = scene.add.graphics().setPosition(startX, floorY);
  shadow.fillStyle(0x693e40, 0.03);
  for (let layer = 0; layer < 8; layer++) {
    shadow.fillEllipse(0, 0, 92 - layer * 6, 16 - layer);
  }

  const body = scene.add.image(0, FLOOR_OFFSET, "mouse-body").setOrigin(0.5, 1);
  const scale = VISIBLE_WIDTH / BODY_SIZE.width;
  body.setDisplaySize(VISIBLE_WIDTH, BODY_SIZE.height * scale);
  const key = scene.add
    .image(
      (KEY_MOUNT.x - BODY_SIZE.width / 2) * scale,
      FLOOR_OFFSET + (KEY_MOUNT.y - BODY_SIZE.height) * scale,
      "mouse-key",
    )
    .setOrigin(0.5, 1)
    .setDisplaySize(KEY_SIZE.width * scale, KEY_SIZE.height * scale);
  const keyScaleX = key.scaleX;
  const mouse = scene.add
    .container(startX, floorY - FLOOR_OFFSET, [body, key])
    .setSize(HIT_WIDTH, HIT_HEIGHT)
    .setInteractive({ useHandCursor: true });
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
    const left = bounds.left + HIT_WIDTH / 2;
    const right = bounds.right - HIT_WIDTH / 2;
    mouse.y = Math.min(floorY - FLOOR_OFFSET, bounds.bottom - HIT_HEIGHT / 2);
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
      mouse.x += direction * (distanceLeft(before) - distanceLeft(remaining));
      while (direction > 0 ? mouse.x >= right : mouse.x <= left) {
        const edge = direction > 0 ? right : left;
        // Сохраняем часть пути, пройденную после касания границы.
        mouse.x = 2 * edge - mouse.x;
        direction *= -1;
        mouse.scaleX = direction;
      }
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
  return mouse;
}
