import type { AngerStage } from "./CatAnger";
import Phaser from "phaser";
import type { PetActivity } from "../shared/PetState";

const TAIL_MOUNT = { x: 426, y: 1030 };
const TAIL_PIVOT = { x: 750 - 360, y: 870 - 232 };
const TAIL_SCALE = 0.61;
const TAIL_ANGLE = -34;
const TAIL_IDLE = { amplitude: 6, periodMs: 3600 };
const TAIL_WATCH = { amplitude: 8, periodMs: 2300 };
const TAIL_PETTING = { amplitude: 8, periodMs: 2800 };
const TAIL_JUMP = { amplitude: 12, periodMs: 850 };
const TAIL_ANGER = {
  angry: { amplitude: 9, periodMs: 1800 },
  furious: { amplitude: 14, periodMs: 950 },
  sulking: { amplitude: 4, periodMs: 4200 },
};
const TAIL_BLEND_MS = 180;

export function createCatTail(
  scene: Phaser.Scene,
  body: Phaser.GameObjects.Image,
) {
  // Координаты крепления заданы в PNG тела, ось вращения — в PNG хвоста.
  const tail = scene.add
    .image(
      TAIL_MOUNT.x - body.displayOriginX,
      TAIL_MOUNT.y - body.displayOriginY,
      "cat-tail",
    )
    .setDisplayOrigin(TAIL_PIVOT.x, TAIL_PIVOT.y)
    .setScale(TAIL_SCALE)
    .setAngle(TAIL_ANGLE);

  let tailPhase = 0;
  let amplitude = TAIL_IDLE.amplitude;
  let speed = (2 * Math.PI) / TAIL_IDLE.periodMs;
  function update(
    delta: number,
    activity: PetActivity,
    watching: boolean,
    angry: AngerStage | undefined,
  ) {
    const motion = angry
      ? TAIL_ANGER[angry]
      : activity === "petting"
        ? TAIL_PETTING
        : activity === "jumping"
          ? TAIL_JUMP
          : watching
            ? TAIL_WATCH
            : TAIL_IDLE;
    const blend = 1 - Math.exp(-delta / TAIL_BLEND_MS);
    amplitude += (motion.amplitude - amplitude) * blend;
    const nextSpeed = (2 * Math.PI) / motion.periodMs;
    // Интеграл плавно меняющейся скорости сохраняет фазу при разном FPS.
    tailPhase +=
      nextSpeed * delta + (speed - nextSpeed) * TAIL_BLEND_MS * blend;
    speed += (nextSpeed - speed) * blend;
    tail.angle = TAIL_ANGLE + amplitude * Math.sin(tailPhase);
  }
  return { tail, update };
}
