import Phaser from "phaser";
import { PetState } from "./characters/shared/PetState";
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE } from "./config/gameSize";
import { LivingRoomScene } from "./scenes/LivingRoomScene";

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  input: { activePointers: 2 },
  backgroundColor: "#fff8eb",
  scale: {
    width: GAME_WIDTH * RENDER_SCALE,
    height: GAME_HEIGHT * RENDER_SCALE,
    mode: Phaser.Scale.FIT,
    expandParent: false,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: new LivingRoomScene(new PetState()),
  render: {
    antialias: true,
    antialiasGL: true,
    pixelArt: false,
    roundPixels: false,
  },
});
