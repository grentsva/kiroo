import Phaser from "phaser";
import { createToyShadow } from "./shadow";
import { createLoop } from "../../audio/effects";

const BALL_RADIUS = 35;
const BALL_TEXTURE_RADIUS = (460 * 200) / 960;
const MAX_SPEED = 1250;
const ROLL_FRICTION = 3.5;
const RELEASE_PAUSE_MS = 100;
const ROLL_VOLUME = 0.12;
const ROLL_FADE_IN_MS = 100;
const ROLL_FADE_OUT_MS = 180;
const ROLL_START_SPEED = 35;
const ROLL_FULL_SPEED = 700;
const SPEED_FILTER_MS = 70;

type BallEvents = {
  onGrab: (ball: Phaser.GameObjects.Image) => void;
  onStop: (ball: Phaser.GameObjects.Image) => void;
  onMove: (fromX: number, toX: number) => void;
};

export function createBall(
  scene: Phaser.Scene,
  startX: number,
  bounds: Phaser.Geom.Rectangle,
  events: BallEvents,
) {
  const shadow = createToyShadow(scene, startX, bounds.bottom, 78, 17);

  // Обрезка центрирована на оси вращения исходного мяча.
  const ball = scene.add.image(shadow.x, bounds.bottom - BALL_RADIUS, "ball");
  ball
    .setOrigin(0.5)
    .setScale(BALL_RADIUS / BALL_TEXTURE_RADIUS)
    .setDepth(2)
    .setInteractive({
      hitArea: new Phaser.Geom.Circle(
        ball.width / 2,
        ball.height / 2,
        BALL_TEXTURE_RADIUS,
      ),
      hitAreaCallback: Phaser.Geom.Circle.Contains,
      draggable: true,
      useHandCursor: true,
    });

  let speed = 0;
  let dragging: Phaser.Input.Pointer | undefined;
  let lastMove = 0;
  const rolling = createLoop(
    scene,
    "ball-roll",
    ROLL_VOLUME,
    ROLL_FADE_IN_MS,
    ROLL_FADE_OUT_MS,
  );
  let travelled = 0;
  let audibleSpeed = 0;

  function clampX(x: number) {
    return Phaser.Math.Clamp(
      x,
      bounds.left + BALL_RADIUS,
      bounds.right - BALL_RADIUS,
    );
  }

  const move = (target: number) => {
    const x = clampX(target);
    const distance = x - ball.x;
    const fromX = ball.x;
    ball.x = shadow.x = x;
    ball.rotation += distance / BALL_RADIUS;
    travelled += Math.abs(distance);
    if (x !== target) speed = 0;
    if (distance !== 0) events.onMove(fromX, x);
  };

  ball.on("dragstart", (pointer: Phaser.Input.Pointer) => {
    if (dragging) return;
    dragging = pointer;
    events.onGrab(ball);
    speed = 0;
    lastMove = performance.now();
  });
  ball.on("drag", (pointer: Phaser.Input.Pointer, x: number) => {
    if (pointer !== dragging) return;
    const now = performance.now();
    const seconds = Math.max(now - lastMove, 8) / 1000;
    speed = Phaser.Math.Clamp((x - ball.x) / seconds, -MAX_SPEED, MAX_SPEED);
    lastMove = now;
    move(x);
  });
  ball.on("dragend", (pointer: Phaser.Input.Pointer) => {
    if (pointer !== dragging) return;
    dragging = undefined;
    if (performance.now() - lastMove > RELEASE_PAUSE_MS) speed = 0;
    if (speed === 0) events.onStop(ball);
  });

  function cancelDrag() {
    if (dragging) stop();
  }

  function stop() {
    if (dragging) {
      scene.input.setDragState(dragging, 0);
      // Убираем мяч из списка перетаскивания до отпускания старого указателя.
      ball.disableInteractive().setInteractive();
      dragging = undefined;
    }
    speed = 0;
    lastMove = 0;
    travelled = 0;
    audibleSpeed = 0;
    rolling.stop();
    events.onStop(ball);
  }

  const roll = (delta: number) => {
    if (dragging || speed === 0) return;
    // Интегрируем экспоненциальное замедление независимо от частоты кадров.
    const decay = Math.exp((-ROLL_FRICTION * delta) / 1000);
    const distance = (speed * (1 - decay)) / ROLL_FRICTION;
    speed *= decay;
    if (Math.abs(speed) < 1) speed = 0;
    move(ball.x + distance);
    if (speed === 0) events.onStop(ball);
  };
  function update(_time: number, delta: number) {
    if (!ball.active) return;
    // Возврат в сузившуюся область не считается движением игрушки.
    ball.x = shadow.x = clampX(ball.x);
    shadow.y = bounds.bottom;
    ball.y = shadow.y - BALL_RADIUS;
    roll(delta);
    // Скорость ввода может сохраняться при удержании. Звучит только пройденный путь.
    if (delta <= 0) return;
    const speedSample = (travelled * 1000) / delta;
    travelled = 0;
    audibleSpeed +=
      (speedSample - audibleSpeed) * (1 - Math.exp(-delta / SPEED_FILTER_MS));
    rolling.update(
      Phaser.Math.SmoothStep(audibleSpeed, ROLL_START_SPEED, ROLL_FULL_SPEED),
      delta,
    );
  }
  scene.game.events.on(Phaser.Core.Events.BLUR, cancelDrag);
  scene.game.events.on(Phaser.Core.Events.HIDDEN, cancelDrag);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  ball.once("destroy", () => {
    scene.game.events.off(Phaser.Core.Events.BLUR, cancelDrag);
    scene.game.events.off(Phaser.Core.Events.HIDDEN, cancelDrag);
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    if (dragging) scene.input.setDragState(dragging, 0);
    rolling.destroy();
    events.onStop(ball);
    shadow.destroy();
  });
  return {
    view: ball,
    get busy() {
      return !!dragging || speed !== 0;
    },
    shadow,
    cancelInteraction: cancelDrag,
    stop,
  };
}
