import Phaser from "phaser";
import faceLayout from "../../face-layout.json";
import type { PetState } from "../characters/shared/PetState";
import { createBall } from "../items/toys/Ball";
import { createSpray } from "../items/spray/Spray";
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
import { createMoodHud } from "../ui/MoodHud";

const RUG_CENTER = { x: 506, y: 608 };
const WINDOW_SILL = { x: 480, y: 288 };
const REACTION_DISTANCE = 155;
const REACTION_COOLDOWN_MS = 1500;

export class LivingRoomScene extends Phaser.Scene {
  constructor(private readonly pet: PetState) {
    super();
  }

  preload() {
    this.load.setBaseURL(import.meta.env.BASE_URL);
    for (const key of [
      ...MEOW_KEYS,
      "meow-angry",
      "meow-furious",
      "meow-sulking",
      "purr",
    ]) {
      this.load.audio(key, `assets/audio/characters/cat/${key}.mp3`);
    }
    this.load.audio("ball-roll", "assets/audio/items/toys/ball/roll.mp3");
    this.load.audio("spray", "assets/audio/items/spray/spray.mp3");
    this.load.audio("mouse-wind", "assets/audio/items/toys/mouse/wind-up.mp3");
    this.load.audio("mouse-run", "assets/audio/items/toys/mouse/run.mp3");
    this.load.audio("mood-max", "assets/audio/ui/mood-max.mp3");
    this.load.image("living-room", "assets/rooms/living-room/background.webp");
    this.load.image("cat", "assets/characters/cat/cat-base.webp");
    this.load.image("cat-tail", "assets/characters/cat/tail/cat-tail.webp");
    this.load.image("iris", "assets/characters/cat/eyes/cat-iris.webp");
    this.load.image("pupil", "assets/characters/cat/eyes/cat-pupil.webp");
    this.load.image(
      "highlight",
      "assets/characters/cat/eyes/cat-eye-highlight.webp",
    );
    for (const [key, { path }] of Object.entries(faceLayout.assets)) {
      this.load.image(key, `assets/${path.replace(/\.png$/, ".webp")}`);
    }
    this.load.image("ball", "assets/items/toys/ball/ball.webp");
    this.load.image("spray", "assets/items/spray/spray.webp");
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
    const moodHud = createMoodHud(this, this.pet);
    const toyBounds = new Phaser.Geom.Rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT);
    const sprayBounds = Phaser.Geom.Rectangle.Clone(toyBounds);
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
      const top = Math.max(0, inset("top") - rect.top) * units;
      const left = Math.max(0, inset("left") - rect.left) * units;
      const right = Math.max(0, inset("right") - (width - rect.right)) * units;
      const bottom =
        Math.max(0, inset("bottom") - (height - rect.bottom)) * units;
      moodHud.place(centerX + (left - right) / 2, top);
      toyBounds.setTo(
        centerX - camera.displayWidth / 2 + left,
        0,
        camera.displayWidth - left - right,
        GAME_HEIGHT - bottom,
      );
      sprayBounds.setTo(
        toyBounds.left,
        top,
        toyBounds.width,
        toyBounds.bottom - top,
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
    const cat = createCat(this, x, y, this.pet, () => this.pet.onTap());
    createSpray(
      this,
      WINDOW_SILL,
      sprayBounds,
      (px, py) => cat.containsPoint(px, py),
      (continuous) => cat.anger(continuous),
    );
    const updateMood = (_time: number, delta: number) => {
      if (!document.hidden && document.hasFocus()) {
        this.pet.update(delta, cat.petting);
      }
      moodHud.update(delta);
    };
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, updateMood);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, updateMood);
    });
    createMouse(this, 255, y + 128, toyBounds, {
      onFinish: () => {
        if (!cat.sulking) this.pet.onMouseFinish();
      },
      onStart: cat.lookAt,
      onStop: cat.clearLookTarget,
    });

    let nextReaction = 0;
    let attemptedDirection = 0;
    createBall(this, 750, y + 60, toyBounds, {
      onGrab: (ball) => {
        attemptedDirection = 0;
        cat.lookAt(ball);
      },
      onStop: cat.clearLookTarget,
      onMove: (fromX, toX) => {
        const direction = Math.sign(toX - fromX);
        // Учитываем и быстрый жест, пересекающий всю зону за один кадр.
        const approaching =
          direction * (x - fromX) > 0 &&
          direction * (x - toX) <= REACTION_DISTANCE;
        if (!approaching) {
          attemptedDirection = 0;
          return;
        }
        if (attemptedDirection === direction || this.time.now < nextReaction)
          return;
        attemptedDirection = direction;
        if (cat.react()) {
          nextReaction = this.time.now + REACTION_COOLDOWN_MS;
          this.pet.onBallReaction();
        }
      },
    });
  }
}
