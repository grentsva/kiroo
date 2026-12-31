import { CatAnger } from "./characters/cat/CatAnger";
import { KitchenScene } from "./scenes/KitchenScene";
import Phaser from "phaser";
import { PetState } from "./characters/shared/PetState";
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE } from "./config/gameSize";
import { LivingRoomScene } from "./scenes/LivingRoomScene";
import { watchUpdates } from "./pwa";

const pet = new PetState();
const anger = new CatAnger();
const rooms = [new LivingRoomScene(pet, anger), new KitchenScene(pet, anger)];
const game = new Phaser.Game({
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
  scene: rooms,
  render: {
    antialias: true,
    antialiasGL: true,
    pixelArt: false,
    roundPixels: false,
  },
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const dispose = watchUpdates(
    import.meta.env.BASE_URL,
    () => rooms.some((room) => room.canReload()),
    (enabled) => {
      game.input.enabled = enabled;
    },
  );
  game.events.once(Phaser.Core.Events.DESTROY, dispose);
}
