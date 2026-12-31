import type { CatAnger } from "../characters/cat/CatAnger";
import Phaser from "phaser";
import type { PetState } from "../characters/shared/PetState";
import { BACKGROUND_WIDTH, GAME_HEIGHT, GAME_WIDTH } from "../config/gameSize";
import { createRoom, preloadRoom } from "./room";
import { fridgePosition, kitchenLayers } from "./kitchenLayout";
import { createFridge, preloadFridge } from "../items/kitchen/Fridge";
import { createFeedingTable } from "../items/kitchen/FeedingTable";
import { createTrashBin } from "../items/kitchen/TrashBin";
import {
  createKitchenSounds,
  preloadKitchenSounds,
} from "../items/kitchen/KitchenSounds";

export class KitchenScene extends Phaser.Scene {
  canReload = () => false;
  constructor(
    private readonly pet: PetState,
    private readonly anger: CatAnger,
  ) {
    super("kitchen");
  }
  preload() {
    preloadRoom(this);
    for (const name of [
      "wall",
      "floor",
      "baseboard",
      "trash-bin-closed",
      "trash-bin-open",
      ...Object.keys(kitchenLayers),
    ]) {
      this.load.image("kitchen-" + name, `assets/rooms/kitchen/${name}.webp`);
    }
    preloadFridge(this);
    preloadKitchenSounds(this);
  }
  create() {
    const center = GAME_WIDTH / 2;
    const floorY = 534;
    this.add
      .image(center, 0, "kitchen-wall")
      .setOrigin(0.5, 0)
      .setDisplaySize(BACKGROUND_WIDTH, floorY);
    this.add
      .image(center, GAME_HEIGHT, "kitchen-floor")
      .setOrigin(0.5, 1)
      .setDisplaySize(BACKGROUND_WIDTH, GAME_HEIGHT - floorY);
    this.add
      .image(center, floorY, "kitchen-baseboard")
      .setDisplaySize(BACKGROUND_WIDTH, 38);
    for (const [name, { x, y, width }] of Object.entries(kitchenLayers)) {
      const image = this.add.image(x, y, "kitchen-" + name).setOrigin(0.5, 1);
      image.setScale(width / image.width);
    }
    const pawsY = 608;
    const { cat, hud, layout, roomIdle } = createRoom(
      this,
      this.pet,
      this.anger,
      center,
      pawsY,
    );
    const sounds = createKitchenSounds(this);
    const bin = createTrashBin(this, () => sounds.play("trash-lid"));
    const table = createFeedingTable(
      this,
      center,
      pawsY - 32,
      this.pet,
      cat,
      bin,
      sounds,
    );
    const fridge = createFridge(
      this,
      fridgePosition.x,
      fridgePosition.y,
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
      bin.place(safe);
      fridge.place(safe);
    });
    this.canReload = () => roomIdle() && !fridge.busy && !table.busy;
  }
}
