import Phaser from "phaser";
import { createToyShadow } from "./shadow";
import {
  chargedPull,
  launch,
  MAX_SPEED,
  travel,
  wallFacing,
  windingDistance,
} from "./carMotion";
import { createLoop } from "../../audio/effects";

const WIDTH = 130;
const BODY_WIDTH = 1180;
const AXLE_Y = 505;
const RADIUS = 149;
const HEIGHT = ((AXLE_Y + RADIUS) * WIDTH) / BODY_WIDTH;
const MAX_TILT = 3;
const WIND_VOLUME = 0.15;
const RUN_VOLUME = 0.18;
const WIND_FULL_SPEED = 600;
const WIND_ATTACK_MS = 40;
const WIND_RELEASE_MS = 120;

export function createCarParts(
  scene: Phaser.Scene,
  width: number,
  bottom: number,
) {
  const scale = width / BODY_WIDTH;
  const y = bottom - RADIUS * scale;
  const body = scene.add
    .image(0, y, "car-body")
    .setOrigin(0.5, AXLE_Y / 536)
    .setScale(scale);
  const diameter = 2 * RADIUS * scale;
  const wheels = [299, 923].map((x) =>
    scene.add
      .image((x - BODY_WIDTH / 2) * scale, y, "car-wheel")
      .setDisplaySize(diameter, diameter),
  );
  return { body, wheels };
}

type CarEvents = {
  onGrab: (car: Phaser.GameObjects.Container) => void;
  onStop: (car: Phaser.GameObjects.Container) => void;
  onMove: (from: number, to: number) => void;
};

export function createCar(
  scene: Phaser.Scene,
  startX: number,
  bounds: Phaser.Geom.Rectangle,
  events: CarEvents,
) {
  const shadow = createToyShadow(scene, startX, bounds.bottom, WIDTH, 15);
  const { body, wheels } = createCarParts(scene, WIDTH, HEIGHT / 2);
  const car = scene.add
    .container(startX, bounds.bottom - HEIGHT / 2, [body, ...wheels])
    .setSize(WIDTH, HEIGHT)
    .setDepth(2)
    .setInteractive({ draggable: true, useHandCursor: true });
  const radius = (RADIUS * WIDTH) / BODY_WIDTH;
  const left = () => bounds.left + WIDTH / 2;
  const right = () => bounds.right - WIDTH / 2;
  const clamp = (x: number) => Phaser.Math.Clamp(x, left(), right());
  let held: Phaser.Input.Pointer | undefined;
  let origin = startX;
  let pull = 0;
  let run: ReturnType<typeof launch>;
  let elapsed = 0;
  let tilt = 0;
  let woundDistance = 0;
  const wind = createLoop(
    scene,
    "car-wind",
    WIND_VOLUME,
    WIND_ATTACK_MS,
    WIND_RELEASE_MS,
  );
  const motor = createLoop(scene, "car-run", RUN_VOLUME);

  function face(sign: number) {
    if (!sign || sign === car.scaleX) return;
    car.scaleX = sign;
    for (const wheel of wheels) wheel.rotation *= -1;
  }
  function move(x: number) {
    const dx = x - car.x;
    car.x = shadow.x = x;
    for (const wheel of wheels) wheel.rotation += dx / (radius * car.scaleX);
  }
  function stopMotion() {
    if (run) face(wallFacing(car.x, left(), right()));
    pull = 0;
    woundDistance = 0;
    wind.stop();
    motor.stop();
    if (held) {
      scene.input.setDragState(held, 0);
      // Старое касание не должно завершить следующий захват машинки.
      car.disableInteractive().setInteractive();
      held = undefined;
    }
    run = undefined;
    elapsed = 0;
    origin = car.x;
    tilt = 0;
    events.onStop(car);
  }
  function cancelInteraction() {
    if (held) stopMotion();
  }
  car.on("dragstart", (pointer: Phaser.Input.Pointer) => {
    if (held) return;
    motor.stop();
    held = pointer;
    origin = car.x;
    pull = 0;
    run = undefined;
    tilt = 0;
    events.onGrab(car);
  });
  car.on("drag", (pointer: Phaser.Input.Pointer, x: number) => {
    if (pointer !== held) return;
    const next = chargedPull(origin, x, left(), right());
    woundDistance += windingDistance(pull, next);
    pull = next;
    if (Math.abs(pull) > 2) face(Math.sign(pull));
    tilt = -MAX_TILT * Math.min(1, Math.abs(pull) / 90);
    move(clamp(x));
  });
  car.on("dragend", (pointer: Phaser.Input.Pointer) => {
    if (pointer !== held) return;
    held = undefined;
    wind.stop();
    woundDistance = 0;
    elapsed = 0;
    run = pointer.wasCanceled
      ? undefined
      : launch(car.x, pull, left(), right());
    if (!run) stopMotion();
  });
  function update(_time: number, delta: number) {
    if (!car.active) return;
    if (held && delta > 0) {
      const speed = (woundDistance * 1000) / delta;
      wind.update(Phaser.Math.SmoothStep(speed, 0, WIND_FULL_SPEED), delta);
      woundDistance = 0;
    }
    shadow.y = bounds.bottom;
    car.y = shadow.y - HEIGHT / 2;
    const x = clamp(car.x);
    if (x !== car.x) {
      origin += x - car.x;
      car.x = shadow.x = x;
      if (run) stopMotion();
    }
    if (run) {
      elapsed += delta;
      const t = Math.min(1, elapsed / run.duration);
      const from = car.x;
      move(clamp(Phaser.Math.Linear(run.start, run.end, travel(t))));
      if (delta > 0) {
        const speed = (Math.abs(car.x - from) * 1000) / delta;
        motor.update(Phaser.Math.SmoothStep(speed, 0, MAX_SPEED), delta);
      }
      if (car.x !== from) events.onMove(from, car.x);
      tilt = MAX_TILT * (1 - t) * (1 - 3 * t);
      if (t === 1 || (run.end < run.start ? car.x <= left() : car.x >= right()))
        stopMotion();
    }
    body.angle += (tilt - body.angle) * (1 - Math.exp(-delta / 80));
  }
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.game.events.on(Phaser.Core.Events.BLUR, cancelInteraction);
  scene.game.events.on(Phaser.Core.Events.HIDDEN, cancelInteraction);
  car.once("destroy", () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    scene.game.events.off(Phaser.Core.Events.BLUR, cancelInteraction);
    scene.game.events.off(Phaser.Core.Events.HIDDEN, cancelInteraction);
    if (held) scene.input.setDragState(held, 0);
    wind.destroy();
    motor.destroy();
    events.onStop(car);
    shadow.destroy();
  });
  return {
    view: car,
    get busy() {
      // Наклон затухает экспоненциально и может не достичь точного нуля.
      return !!held || !!run || Math.abs(body.angle) > 0.1;
    },
    shadow,
    stop() {
      stopMotion();
      body.angle = 0;
    },
    cancelInteraction,
  };
}
