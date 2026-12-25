import Phaser from "phaser";
import type { GazeTarget, PetEyeState } from "../shared/PetState";

const EYE_Y = 480;
const IRIS_WIDTH = 100;
const IRIS_HEIGHT = 125;
const HIGHLIGHT = { x: 20, y: -32, size: 24 };
const PUPIL_MIN = 0.65;
const PUPIL_MAX = 0.9;
const PUPIL_NEAR = 60;
const PUPIL_FAR = 300;
const PUPIL_TRANSITION_MS = 200;
const GAZE_RANGE_X = 12;
const GAZE_RANGE_Y = 8;
const GAZE_HOLD_MS = 100;
const BLINK_MIN_MS = 2500;
const BLINK_MAX_MS = 6000;
const BLINK_DURATION_MS = 120;

export function createCatEyes(
  scene: Phaser.Scene,
  cat: Phaser.GameObjects.Container,
  body: Phaser.GameObjects.Image,
) {
  const { x, y } = cat;
  // Контуры кадров немного различаются, поэтому меняем только область глаз.
  const blink = scene.add
    .image(0, 0, "cat-blink")
    .setDisplayOrigin(body.displayOriginX + 1, body.displayOriginY)
    .setCrop(400, 365, 560, 205)
    .setVisible(false);
  cat.add(blink);

  // В покое взгляд слегка сведён к носу, как на исходном рисунке.
  const eyes = scene.add.container(
    -body.displayOriginX,
    EYE_Y - body.displayOriginY,
  );
  cat.add(eyes);
  const pupils: Phaser.GameObjects.Image[] = [];
  let pupilSize = PUPIL_MIN;
  for (const centerX of [527, 833]) {
    const left = centerX < body.displayOriginX;
    const iris = scene.add
      .image(centerX, 0, "iris")
      .setDisplaySize(IRIS_WIDTH, IRIS_HEIGHT)
      .setFlipX(left);
    const pupil = scene.add
      .image(centerX, 0, "pupil")
      .setDisplaySize(IRIS_WIDTH * pupilSize, IRIS_HEIGHT * pupilSize);
    const highlight = scene.add
      .image(
        centerX + (left ? HIGHLIGHT.x : -HIGHLIGHT.x),
        HIGHLIGHT.y,
        "highlight",
      )
      .setDisplaySize(HIGHLIGHT.size, HIGHLIGHT.size);
    eyes.add([iris, pupil, highlight]);
    pupils.push(pupil);
  }

  let blinkTimer: Phaser.Time.TimerEvent;
  let openTimer: Phaser.Time.TimerEvent | undefined;
  function scheduleBlink() {
    const delay = Phaser.Math.Between(BLINK_MIN_MS, BLINK_MAX_MS);
    // Таймеры принадлежат часам сцены и удаляются при её остановке.
    blinkTimer = scene.time.delayedCall(delay, () => {
      scheduleBlink();

      openTimer = scene.time.delayedCall(BLINK_DURATION_MS, () => {
        openTimer = undefined;
      });
    });
  }
  scheduleBlink();

  let target: GazeTarget | undefined;
  let returnAt = 0;
  const restX = eyes.x;
  const restY = eyes.y;

  function update(time: number, delta: number, petting: boolean) {
    const state: PetEyeState = petting || openTimer ? "closed" : "open";

    eyes.setVisible(state === "open");
    blink.setVisible(state === "closed");
    // Позиция лап в покое не зависит от дыхания и прыжка.
    const distance = target
      ? Math.hypot(target.x - x, target.y - y)
      : PUPIL_FAR;
    const proximity =
      1 - Phaser.Math.SmoothStep(distance, PUPIL_NEAR, PUPIL_FAR);
    const desired = PUPIL_MIN + (PUPIL_MAX - PUPIL_MIN) * proximity;
    // За время перехода преодолеваем 95% разницы при любой частоте кадров.
    pupilSize =
      desired +
      (pupilSize - desired) * Math.pow(0.05, delta / PUPIL_TRANSITION_MS);
    for (const pupil of pupils) {
      pupil.setDisplaySize(IRIS_WIDTH * pupilSize, IRIS_HEIGHT * pupilSize);
    }

    if (!target && time < returnAt) return;
    const dx = target ? target.x - cat.x : 0;
    const dy = target ? target.y - (cat.y + restY * cat.scaleY) : 0;
    // Нормализованное направление ограничивает взгляд эллипсом внутри белков.
    const length = Math.max(1, Math.hypot(dx, dy));
    const targetX = restX + (GAZE_RANGE_X * dx) / length;
    const targetY = restY + (GAZE_RANGE_Y * dy) / length;
    const smoothing = 1 - Math.exp(-delta / (target ? 85 : 180));
    eyes.x += (targetX - eyes.x) * smoothing;
    eyes.y += (targetY - eyes.y) * smoothing;
  }

  return {
    update,
    get watching() {
      return target !== undefined;
    },
    lookAt(next: GazeTarget) {
      target = next;
    },
    clearLookTarget(previous: GazeTarget) {
      if (target !== previous) return;
      target = undefined;
      returnAt = scene.time.now + GAZE_HOLD_MS;
    },
    destroy() {
      blinkTimer.remove();
      openTimer?.remove();
      target = undefined;
    },
  };
}
