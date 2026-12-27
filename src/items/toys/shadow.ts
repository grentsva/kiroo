import type Phaser from "phaser";

export function createToyShadow(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const shadow = scene.add.graphics().setPosition(x, y);
  shadow.fillStyle(0x693e40, 0.03);
  for (let layer = 0; layer < 8; layer++) {
    shadow.fillEllipse(0, 0, width - layer * 6, height - layer);
  }
  return shadow;
}
