import Phaser from "phaser";
import { createBall } from "./Ball";
import { createCat } from "./Cat";
import { createMouse } from "./Mouse";

const RUG_CENTER = { x: 506, y: 608 };
const REACTION_DISTANCE = 155;
const REACTION_COOLDOWN_MS = 1500;

export class LivingRoomScene extends Phaser.Scene {
  preload() {
    this.load.image("living-room", "/assets/rooms/living-room/background.png");
    this.load.image("cat", "/assets/characters/cat/cat-base.png");
    this.load.image("iris", "/assets/characters/cat/cat-iris.png");
    this.load.image("cat-blink", "/assets/characters/cat/cat-blink.png");
    this.load.image("ball", "/assets/items/toys/ball.png");
    this.load.image("mouse", "/assets/items/toys/mouse.png");
  }

  create() {
    const { width, height } = this.scale;
    const room = this.add.image(width / 2, height / 2, "living-room");
    room.setScale(Math.max(width / room.width, height / room.height));

    const { x, y } = RUG_CENTER;
    const cat = createCat(this, x, y);
    createMouse(this, 255, y + 138, {
      onStart: cat.lookAt,
      onStop: cat.clearLookTarget,
    });

    let nextReaction = 0;
    createBall(this, 750, y + 60, {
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
