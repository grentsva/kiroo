import Phaser from "phaser";

const RUN_MS = 4000;
const SPEED = 230;
const ROCK_PERIOD_MS = 280;
const ROCK_ANGLE = 2;
const VISIBLE_WIDTH = 100;
const TEXTURE_VISIBLE_WIDTH = 1365;

type MouseEvents = {
  onStart: (mouse: Phaser.GameObjects.Image) => void;
  onStop: (mouse: Phaser.GameObjects.Image) => void;
};

export function createMouse(
  scene: Phaser.Scene,
  startX: number,
  floorY: number,
  events: MouseEvents,
) {
  const shadow = scene.add.graphics().setPosition(startX, floorY);
  shadow.fillStyle(0x693e40, 0.03);
  for (let layer = 0; layer < 8; layer++) {
    shadow.fillEllipse(0, 0, 92 - layer * 6, 16 - layer);
  }

  const scale = VISIBLE_WIDTH / TEXTURE_VISIBLE_WIDTH;
  // Лапки находятся на высоте 928 пикселей от верха исходного PNG.
  const mouse = scene.add.image(startX, floorY, "mouse");
  mouse.setScale(scale).setInteractive({ useHandCursor: true });
  mouse.y -= (928 - mouse.height / 2) * scale;
  const left = mouse.displayWidth / 2;
  const right = scene.scale.width - left;
  let direction = 1;
  let remaining = 0;
  let phase = 0;

  mouse.on("pointerdown", () => {
    remaining = RUN_MS;
    events.onStart(mouse);
  });

  const run = (_time: number, delta: number) => {
    if (remaining === 0) return;
    const step = Math.min(delta, remaining);
    remaining -= step;
    mouse.x += (direction * SPEED * step) / 1000;
    while (direction > 0 ? mouse.x >= right : mouse.x <= left) {
      const edge = direction > 0 ? right : left;
      // Сохраняем часть пути, пройденную после касания границы.
      mouse.x = 2 * edge - mouse.x;
      direction *= -1;
      mouse.setFlipX(direction < 0);
    }
    shadow.x = mouse.x;
    phase = (phase + step) % ROCK_PERIOD_MS;
    mouse.angle = ROCK_ANGLE * Math.sin((2 * Math.PI * phase) / ROCK_PERIOD_MS);
    if (remaining === 0) {
      phase = 0;
      mouse.angle = 0;
      events.onStop(mouse);
    }
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, run);
  mouse.once("destroy", () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, run);
    events.onStop(mouse);
    shadow.destroy();
  });
  return mouse;
}
