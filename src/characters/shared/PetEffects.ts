import Phaser from "phaser";
import { createHeart } from "../../ui/graphics/Heart";

const PET_HEART_INTERVAL_MS = 1300;
const HEARTS = [
  { offset: -72, size: 28, color: 0xff9eb5 },
  { offset: 0, size: 34, color: 0xffabb0 },
  { offset: 72, size: 26, color: 0xd3acf0 },
];

export function createPetEffects(scene: Phaser.Scene, x: number, y: number) {
  const active = new Set<Phaser.GameObjects.Graphics>();
  let nextHeart = 0;
  function showHeart({ offset, size, color }: (typeof HEARTS)[number]) {
    const heart = createHeart(scene, color, size).setPosition(x + offset, y);

    active.add(heart);
    scene.tweens.add({
      targets: heart,
      x: x + offset * 1.4,
      y: heart.y - (offset === 0 ? 90 : 70),
      alpha: 0,
      duration: 1200,
      ease: "Sine.Out",
      onComplete: () => {
        active.delete(heart);
        heart.destroy();
      },
    });
  }
  return {
    update(time: number, petting: boolean) {
      if (!petting) {
        return;
      }
      if (time >= nextHeart) {
        HEARTS.forEach(showHeart);
        nextHeart = time + PET_HEART_INTERVAL_MS;
      }
    },
    destroy() {
      for (const heart of active) {
        scene.tweens.killTweensOf(heart);
        heart.destroy();
      }
      active.clear();
    },
  };
}
