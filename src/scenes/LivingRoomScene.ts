import type { CatAnger } from "../characters/cat/CatAnger";
import { createCar } from "../items/toys/Car";
import { createToyBox, preloadToyBox } from "../ui/ToyBox";
import Phaser from "phaser";
import type { GazeTarget, PetState } from "../characters/shared/PetState";
import { createBall } from "../items/toys/Ball";
import { createSpray } from "../items/spray/Spray";
import { GAME_HEIGHT, GAME_WIDTH, BACKGROUND_WIDTH } from "../config/gameSize";
import { createMouse } from "../items/toys/Mouse";
import { createRoom, preloadRoom } from "./room";

const RUG_CENTER = { x: 506, y: 608 };
const TOY_LINE = RUG_CENTER.y + 60;
const WINDOW_SILL = { x: 480, y: 288 };
const MOUSE_REACTION_DISTANCE = 68;
const REACTION_DISTANCE = 155;
const REACTION_COOLDOWN_MS = 1500;

export class LivingRoomScene extends Phaser.Scene {
  canReload = () => false;
  constructor(
    private readonly pet: PetState,
    private readonly anger: CatAnger,
  ) {
    super("living-room");
  }

  preload() {
    preloadRoom(this);
    this.load.audio("ball-roll", "assets/audio/items/toys/ball/roll.mp3");
    this.load.audio("spray", "assets/audio/items/spray/spray.mp3");
    this.load.audio("mouse-wind", "assets/audio/items/toys/mouse/wind-up.mp3");
    this.load.audio("mouse-run", "assets/audio/items/toys/mouse/run.mp3");
    for (const key of ["car-wind", "car-run"])
      this.load.audio(key, `assets/audio/items/toys/car/${key}.mp3`);
    this.load.image("living-room", "assets/rooms/living-room/background.webp");
    preloadToyBox(this);
    for (const key of ["car-body", "car-wheel"])
      this.load.image(key, `assets/items/toys/car/${key}.webp`);
    this.load.image("ball", "assets/items/toys/ball/ball.webp");
    this.load.image("spray", "assets/items/spray/spray.webp");
    this.load.image("mouse-body", "assets/items/toys/mouse/mouse-body.webp");
    this.load.image("mouse-key", "assets/items/toys/mouse/mouse-key.webp");
  }

  create() {
    const centerX = GAME_WIDTH / 2;
    const centerY = GAME_HEIGHT / 2;
    const toyBounds = new Phaser.Geom.Rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT);
    const room = this.add.image(centerX, centerY, "living-room");
    // Единый масштаб для всех экранов сохраняет положение мебели при повороте.
    room.setScale(
      Math.max(BACKGROUND_WIDTH / room.width, GAME_HEIGHT / room.height),
    );

    const { x, y } = RUG_CENTER;
    const { cat, hud, safeBounds, layout, roomIdle } = createRoom(
      this,
      this.pet,
      this.anger,
      x,
      y,
    );
    const spray = createSpray(
      this,
      WINDOW_SILL,
      safeBounds,
      (px, py) => cat.containsPoint(px, py),
      cat.anger,
    );
    let nextReaction = 0;
    let attemptedDirection = 0;
    function track(target: GazeTarget) {
      attemptedDirection = 0;
      cat.lookAt(target);
    }
    const approach = (
      fromX: number,
      toX: number,
      distance = REACTION_DISTANCE,
    ) => {
      const direction = Math.sign(toX - fromX);
      // Учитываем и быстрый жест, пересекающий всю зону за один кадр.
      const approaching =
        direction * (x - fromX) > 0 && direction * (x - toX) <= distance;
      if (!approaching) {
        attemptedDirection = 0;
        return;
      }
      if (attemptedDirection === direction || this.time.now < nextReaction)
        return;
      attemptedDirection = direction;
      if (cat.react()) {
        nextReaction = this.time.now + REACTION_COOLDOWN_MS;
        return true;
      }
    };
    const movement = {
      onGrab: track,
      onStop: cat.clearLookTarget,
      onMove: (from: number, to: number) => {
        if (approach(from, to)) this.pet.onBallReaction();
      },
    };
    const toys = {
      ball: () => createBall(this, 750, toyBounds, movement),
      car: () => createCar(this, 750, toyBounds, movement),
      mouse: () =>
        createMouse(this, 255, toyBounds, {
          onStart: track,
          onStop: cat.clearLookTarget,
          onMove: (from, to) => approach(from, to, MOUSE_REACTION_DISTANCE),
          onFinish: () => {
            if (!cat.sulking) this.pet.onMouseFinish();
          },
        }),
    };
    const box = createToyBox(this, toys, toyBounds, (open) => {
      hud.setVisible(!open);
      if (open) {
        cat.cancelPress();
        spray.release();
      }
    });
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_START,
      spray.release,
    );
    layout(() => {
      toyBounds.setTo(
        safeBounds.left,
        0,
        safeBounds.width,
        Math.min(safeBounds.bottom, TOY_LINE),
      );
      box.place(safeBounds);
    });
    this.canReload = () => roomIdle() && !box.busy && !spray.busy;
  }
}
