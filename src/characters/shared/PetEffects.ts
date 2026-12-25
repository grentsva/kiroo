import Phaser from "phaser";

const PET_HEART_INTERVAL_MS = 1300;
const HEARTS = [
  { offset: -72, size: 28, color: "#ff9eb5" },
  { offset: 0, size: 34, color: "#ffabb0" },
  { offset: 72, size: 26, color: "#d3acf0" },
];

export function createPetEffects(scene: Phaser.Scene, x: number, y: number) {
  const active = new Set<Phaser.GameObjects.Text>();
  let nextHeart = 0;
  function showHeart({ offset, size, color }: (typeof HEARTS)[number]) {
    const heart = scene.add
      .text(x + offset, y, "\u2665\uFE0E", {
        fontFamily: "sans-serif",
        fontSize: `${size}px`,
        color,
      })
      .setOrigin(0.5);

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
        nextHeart = 0;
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
