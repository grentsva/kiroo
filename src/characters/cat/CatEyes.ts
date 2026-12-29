import type { AngerStage } from "./CatAnger";
import Phaser from "phaser";
import faceLayout from "../../../face-layout.json";
import { createFacePart } from "./CatExpression";
import type { GazeTarget, PetEyeState } from "../shared/PetState";

const REDRAW_THRESHOLD = 0.01;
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

function createEyeLayers(
  scene: Phaser.Scene,
  cat: Phaser.GameObjects.Container,
) {
  const showEyes = createFacePart(cat, "cat-eyes-open");
  const open = faceLayout.assets["cat-eye-mask-open"];
  const lids = faceLayout.assets["cat-eyelids-bored"];
  const texture = scene.textures.createCanvas(
    Phaser.Utils.String.UUID(),
    open.width,
    open.height,
  );
  if (!texture) throw new Error("Не удалось создать текстуру глаз");
  const gaze = scene.add
    .image(0, 0, texture)
    .setDisplayOrigin(open.displayOriginX, open.displayOriginY);
  const eyelids = scene.add
    .image(0, 0, "cat-eyelids-bored")
    .setDisplayOrigin(lids.displayOriginX, lids.displayOriginY);
  cat.add([gaze, eyelids]);

  function source(key: string) {
    const image = scene.textures.get(key).getSourceImage();
    if (image instanceof Phaser.GameObjects.RenderTexture)
      throw new Error(`Ожидалось изображение: ${key}`);
    return image;
  }
  const iris = source("iris");
  const pupil = source("pupil");
  const highlight = source("highlight");
  const masks = {
    open: source("cat-eye-mask-open"),
    bored: source("cat-eye-mask-bored"),
    angry: source("cat-eye-mask-angry"),
    furious: source("cat-eye-mask-furious"),
    sulking: source("cat-eye-mask-sulking"),
  };
  const ctx = texture.context;
  let drawnX = 0;
  let drawnY = 0;
  let drawnSize = 0;
  let previousShape: PetEyeState | AngerStage | undefined;

  // Маска неподвижна в координатах мордочки. Внутри неё движется только взгляд.
  gaze.once("destroy", () => scene.textures.remove(texture.key));
  return (
    shape: PetEyeState | AngerStage,
    offsetX: number,
    offsetY: number,
    pupilSize: number,
  ) => {
    if (shape !== previousShape) {
      showEyes(`cat-eyes-${shape}`);
      gaze.setVisible(shape !== "closed");
      eyelids.setVisible(shape === "bored");
      previousShape = shape;
    } else if (
      Math.abs(drawnX - offsetX) < REDRAW_THRESHOLD &&
      Math.abs(drawnY - offsetY) < REDRAW_THRESHOLD &&
      Math.abs(drawnSize - pupilSize) * IRIS_HEIGHT < REDRAW_THRESHOLD
    )
      return;
    if (shape === "closed") return;
    drawnX = offsetX;
    drawnY = offsetY;
    drawnSize = pupilSize;
    ctx.clearRect(0, 0, open.width, open.height);
    for (const centerX of [527, 833]) {
      const left = centerX < faceLayout.canvas.originX;
      ctx.save();
      ctx.translate(centerX - open.x + offsetX, EYE_Y - open.y + offsetY);
      if (left) ctx.scale(-1, 1);
      ctx.drawImage(
        iris,
        -IRIS_WIDTH / 2,
        -IRIS_HEIGHT / 2,
        IRIS_WIDTH,
        IRIS_HEIGHT,
      );
      if (left) ctx.scale(-1, 1);
      const w = IRIS_WIDTH * pupilSize;
      const h = IRIS_HEIGHT * pupilSize;
      ctx.drawImage(pupil, -w / 2, -h / 2, w, h);
      ctx.drawImage(
        highlight,
        (left ? 1 : -1) * HIGHLIGHT.x - HIGHLIGHT.size / 2,
        HIGHLIGHT.y - HIGHLIGHT.size / 2,
        HIGHLIGHT.size,
        HIGHLIGHT.size,
      );
      ctx.restore();
    }
    // destination-in одинаково работает для Canvas и WebGL через CanvasTexture.
    ctx.globalCompositeOperation = "destination-in";
    const mask = faceLayout.assets[`cat-eye-mask-${shape}`];
    ctx.drawImage(
      masks[shape],
      open.displayOriginX - mask.displayOriginX,
      open.displayOriginY - mask.displayOriginY,
    );
    ctx.globalCompositeOperation = "source-over";
    texture.refresh();
  };
}

export function createCatEyes(
  scene: Phaser.Scene,
  cat: Phaser.GameObjects.Container,
) {
  const { x, y } = cat;
  const drawEyes = createEyeLayers(scene, cat);
  let pupilSize = PUPIL_MIN;
  let offsetX = 0;
  let offsetY = 0;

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
  const restY = EYE_Y - faceLayout.canvas.originY;

  function update(
    time: number,
    delta: number,
    expression: PetEyeState | AngerStage,
    followingFood: boolean,
  ) {
    const shape = openTimer ? "closed" : expression;
    // Позиция лап в покое не зависит от дыхания и прыжка.
    const sulking = expression === "sulking" && !followingFood;
    const distance =
      target && !sulking ? Math.hypot(target.x - x, target.y - y) : PUPIL_FAR;
    const proximity =
      1 - Phaser.Math.SmoothStep(distance, PUPIL_NEAR, PUPIL_FAR);
    const desired = PUPIL_MIN + (PUPIL_MAX - PUPIL_MIN) * proximity;
    // За время перехода преодолеваем 95% разницы при любой частоте кадров.
    pupilSize =
      desired +
      (pupilSize - desired) * Math.pow(0.05, delta / PUPIL_TRANSITION_MS);
    if (sulking || target || time >= returnAt) {
      const dx = sulking ? -1 : target ? target.x - cat.x : 0;
      const dy = sulking
        ? 0
        : target
          ? target.y - (cat.y + restY * cat.scaleY)
          : 0;
      // Нормализованное направление ограничивает взгляд эллипсом внутри белков.
      const length = Math.max(1, Math.hypot(dx, dy));
      const targetX = (GAZE_RANGE_X * dx) / length;
      const targetY = (GAZE_RANGE_Y * dy) / length;
      const smoothing = 1 - Math.exp(-delta / (target || sulking ? 85 : 180));
      offsetX += (targetX - offsetX) * smoothing;
      offsetY += (targetY - offsetY) * smoothing;
    }
    drawEyes(shape, offsetX, offsetY, pupilSize);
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
