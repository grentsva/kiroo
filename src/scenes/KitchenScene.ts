import type { CatAnger } from "../characters/cat/CatAnger";
import Phaser from "phaser";
import type { PetState } from "../characters/shared/PetState";
import { GAME_HEIGHT, GAME_WIDTH } from "../config/gameSize";
import { createRoom, preloadRoom } from "./room";
import { createFridge, preloadFridge } from "../items/kitchen/Fridge";
import { createFeedingTable } from "../items/kitchen/FeedingTable";

export class KitchenScene extends Phaser.Scene {
  constructor(
    private readonly pet: PetState,
    private readonly anger: CatAnger,
  ) {
    super("kitchen");
  }
  preload() {
    preloadRoom(this);
    this.load.image("kitchen", "assets/rooms/kitchen/background.webp");
    preloadFridge(this);
    this.load.image("stove", "assets/items/kitchen/stove.webp");
  }
  create() {
    const center = GAME_WIDTH / 2;
    const background = this.add.image(center, GAME_HEIGHT / 2, "kitchen");
    background.setScale(GAME_HEIGHT / background.height);
    const floorY = 608;
    // Пока что закомментировал пока не реализовано
    // const stove = this.add
    //   .image(GAME_WIDTH + 1, floorY, "stove")
    //   .setOrigin(1, 1);
    // stove.setScale(244 / stove.width);
    const pawsY = 608;
    const { cat, hud, layout } = createRoom(
      this,
      this.pet,
      this.anger,
      center,
      pawsY,
    );
    const table = createFeedingTable(this, center, pawsY - 32, this.pet, cat);
    const fridge = createFridge(
      this,
      -120,
      floorY,
      (open) => {
        hud.setVisible(!open);
        if (open) {
          cat.cancelPress();
          table.cancel();
        }
      },
      table.select,
    );
    layout((safe) => {
      table.cancel();
      fridge.place(safe);
    });
  }
}
