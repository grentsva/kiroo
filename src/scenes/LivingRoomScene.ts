import Phaser from "phaser";
import { createBall } from "../items/toys/Ball";
import { createCat } from "../characters/cat/Cat";
import { MEOW_KEYS } from "../characters/cat/CatSounds";
import {
  GAME_HEIGHT,
  GAME_WIDTH,
  BACKGROUND_WIDTH,
  RENDER_SCALE,
  renderWidth,
} from "../config/gameSize";
import { createMouse } from "../items/toys/Mouse";

const RUG_CENTER = { x: 506, y: 608 };
const REACTION_DISTANCE = 155;
const REACTION_COOLDOWN_MS = 1500;

export class LivingRoomScene extends Phaser.Scene {
  preload() {
    this.load.setBaseURL(import.meta.env.BASE_URL);
    for (const key of [...MEOW_KEYS, "purr"]) {
      this.load.audio(key, `assets/audio/characters/cat/${key}.mp3`);
    }
    this.load.audio("ball-roll", "assets/audio/items/toys/ball/roll.mp3");
    this.load.audio("mouse-wind", "assets/audio/items/toys/mouse/wind-up.mp3");
    this.load.audio("mouse-run", "assets/audio/items/toys/mouse/run.mp3");
    this.load.image("living-room", "assets/rooms/living-room/background.webp");
    this.load.image("cat", "assets/characters/cat/cat-base.webp");
    this.load.image("cat-tail", "assets/characters/cat/tail/cat-tail.webp");
    this.load.image("iris", "assets/characters/cat/eyes/cat-iris.webp");
    this.load.image("pupil", "assets/characters/cat/eyes/cat-pupil.webp");
    this.load.image(
      "highlight",
      "assets/characters/cat/eyes/cat-eye-highlight.webp",
    );
    this.load.image("cat-blink", "assets/characters/cat/cat-blink.webp");
    this.load.image(
      "cat-mouth-closed",
      "assets/characters/cat/mouth/cat-mouth-closed.webp",
    );
    this.load.image("ball", "assets/items/toys/ball/ball.webp");
    this.load.image("mouse-body", "assets/items/toys/mouse/mouse-body.webp");
    this.load.image("mouse-key", "assets/items/toys/mouse/mouse-key.webp");
  }

  create() {
    // HTML5 Audio иначе возобновит даже остановленные при потере фокуса эффекты.
    if (this.sound instanceof Phaser.Sound.HTML5AudioSoundManager) {
      const pauseOnBlur = this.sound.pauseOnBlur;
      this.sound.pauseOnBlur = false;
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.sound.pauseOnBlur = pauseOnBlur;
      });
    }
    const centerX = GAME_WIDTH / 2;
    const centerY = GAME_HEIGHT / 2;
    const camera = this.cameras.main.setZoom(RENDER_SCALE);
    const toyBounds = new Phaser.Geom.Rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT);
    const resize = () => {
      const { width, height } = this.scale.parentSize;
      if (!width || !height) return;

      const pixels = renderWidth(width, height);
      // setGameSize сам вызывает resize и обновляет размер полноэкранной камеры.
      if (pixels !== this.scale.width) {
        this.scale.setGameSize(pixels, GAME_HEIGHT * RENDER_SCALE);
        return;
      }
      camera.centerOn(centerX, centerY);

      // Учитываем только часть безопасных отступов, которая попадает внутрь canvas.
      const canvas = this.game.canvas;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const style = getComputedStyle(canvas);
      const inset = (side: string) =>
        parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0;
      const units = camera.displayWidth / rect.width;
      const left = Math.max(0, inset("left") - rect.left) * units;
      const right = Math.max(0, inset("right") - (width - rect.right)) * units;
      const bottom =
        Math.max(0, inset("bottom") - (height - rect.bottom)) * units;
      toyBounds.setTo(
        centerX - camera.displayWidth / 2 + left,
        0,
        camera.displayWidth - left - right,
        GAME_HEIGHT - bottom,
      );
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, resize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, resize);
    });
    resize();

    const room = this.add.image(centerX, centerY, "living-room");
    // Единый масштаб для всех экранов сохраняет положение мебели при повороте.
    room.setScale(
      Math.max(BACKGROUND_WIDTH / room.width, GAME_HEIGHT / room.height),
    );

    const { x, y } = RUG_CENTER;
    const cat = createCat(this, x, y);
    createMouse(this, 255, y + 128, toyBounds, {
      onStart: cat.lookAt,
      onStop: cat.clearLookTarget,
    });

    let nextReaction = 0;
    createBall(this, 750, y + 60, toyBounds, {
      onGrab: cat.lookAt,
      onStop: cat.clearLookTarget,
      onMove: (fromX, toX) => {
        const direction = Math.sign(toX - fromX);
        // Учитываем и быстрый жест, пересекающий всю зону за один кадр.
        if (
          direction * (x - fromX) > 0 &&
          direction * (x - toX) <= REACTION_DISTANCE &&
          this.time.now >= nextReaction
        ) {
          nextReaction = this.time.now + REACTION_COOLDOWN_MS;
          cat.react();
        }
      },
    });
  }
}
