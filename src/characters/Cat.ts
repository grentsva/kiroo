import Phaser from "phaser";

const CAT_HEIGHT = 360;
const EYE_Y = 480;
const IRIS_WIDTH = 100;
const IRIS_HEIGHT = 125;
const HIGHLIGHT = { x: 20, y: -32, size: 24 };
const PUPIL_MIN = 0.65;
const PUPIL_MAX = 0.90;
const PUPIL_NEAR = 60;
const PUPIL_FAR = 300;
const PUPIL_TRANSITION_MS = 200;
const GAZE_RANGE_X = 12;
const GAZE_RANGE_Y = 8;
const GAZE_HOLD_MS = 100;
const BLINK_MIN_MS = 2500;
const BLINK_MAX_MS = 6000;
const BLINK_DURATION_MS = 120;
const JUMP_HEIGHT = 52;
const JUMP_HALF_MS = 290;
const HEARTS = [
  { offset: -72, size: 28, color: "#ff9eb5" },
  { offset: 0, size: 34, color: "#ffabb0" },
  { offset: 72, size: 26, color: "#d3acf0" },
];

export type GazeTarget = { readonly x: number; readonly y: number };

export function createCat(scene: Phaser.Scene, x: number, y: number) {
  const shadow = scene.add.graphics().setPosition(x, y - 8);
  shadow.fillStyle(0x693e40, 0.018);
  for (let layer = 0; layer < 16; layer++) {
    shadow.fillEllipse(0, 0, 320 - layer * 10, 76 - layer * 3);
  }

  // Опорная точка между лапами учитывает прозрачные поля и хвост слева.
  const body = scene.add.image(0, 0, "cat").setOrigin(0.525, 0.95);
  body.setInteractive({ pixelPerfect: true, useHandCursor: true });
  const scale = CAT_HEIGHT / body.height;
  const cat = scene.add.container(x, y, [body]).setScale(scale);

  // В покое взгляд слегка сведён к носу, как на исходном рисунке.
  const eyes = scene.add.container(
    -body.displayOriginX,
    EYE_Y - body.displayOriginY,
  );
  cat.add(eyes);
  const pupils: Phaser.GameObjects.Image[] = [];
  let pupilSize = PUPIL_MIN;
  for (const centerX of [531, 837]) {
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

  // Дыхание меняет только высоту относительно лап, прыжок — только координату Y.
  scene.tweens.add({
    targets: cat,
    scaleY: scale * 1.012,
    duration: 1700,
    ease: "Sine.InOut",
    yoyo: true,
    repeat: -1,
  });

  let blinkTimer: Phaser.Time.TimerEvent;
  let openTimer: Phaser.Time.TimerEvent | undefined;
  function scheduleBlink() {
    const delay = Phaser.Math.Between(BLINK_MIN_MS, BLINK_MAX_MS);
    // Таймеры принадлежат часам сцены и удаляются при её остановке.
    blinkTimer = scene.time.delayedCall(delay, () => {
      eyes.setVisible(false);
      body.setTexture("cat-blink");
      openTimer = scene.time.delayedCall(BLINK_DURATION_MS, () => {
        body.setTexture("cat");
        eyes.setVisible(true);
        openTimer = undefined;
      });
      scheduleBlink();
    });
  }
  scheduleBlink();

  let jumping = false;
  const react = () => {
    if (jumping) return;
    jumping = true;
    showHearts();
    scene.tweens.add({
      targets: cat,
      y: y - JUMP_HEIGHT,
      duration: JUMP_HALF_MS,
      ease: "Sine.InOut",
      yoyo: true,
      onComplete: () => {
        jumping = false;
      },
    });
  };
  body.on("pointerdown", react);

  let target: GazeTarget | undefined;
  let returnAt = 0;
  const restX = eyes.x;
  const restY = eyes.y;
  const look = (time: number, delta: number) => {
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
  };
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, look);
  cat.once("destroy", () => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, look);
    scene.tweens.killTweensOf(cat);
    blinkTimer.remove();
    openTimer?.remove();
    shadow.destroy();
    target = undefined;
  });

  function showHearts() {
    for (const { offset, size, color } of HEARTS) {
      const heart = scene.add
        .text(x + offset, y - CAT_HEIGHT, "♥", {
          fontFamily: "sans-serif",
          fontSize: `${size}px`,
          color,
        })
        .setOrigin(0.5);

      scene.tweens.add({
        targets: heart,
        x: x + offset * 1.4,
        y: heart.y - (offset === 0 ? 126 : 100),
        alpha: 0,
        duration: JUMP_HALF_MS * 2,
        ease: "Sine.Out",
        onComplete: () => heart.destroy(),
      });
    }
  }

  return {
    react,
    lookAt(next: GazeTarget) {
      target = next;
    },
    clearLookTarget(previous: GazeTarget) {
      if (target !== previous) return;
      target = undefined;
      returnAt = scene.time.now + GAZE_HOLD_MS;
    },
  };
}
