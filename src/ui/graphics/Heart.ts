import Phaser from "phaser";

const HEART_WIDTH = 32;
const outline = new Phaser.Curves.Path(0, -9)
  .cubicBezierTo(-16, -5, -6, -17, -16, -14)
  .cubicBezierTo(0, 15, -16, 4, -5, 13)
  .cubicBezierTo(16, -5, 5, 13, 16, 4)
  .cubicBezierTo(0, -9, 16, -14, 6, -17)
  .getPoints(16);

export function createHeart(
  scene: Phaser.Scene,
  color: number,
  size = HEART_WIDTH,
) {
  const heart = scene.add.graphics();
  heart.fillStyle(color).fillPoints(outline, true);
  heart.fillStyle(0xffffff, 0.55).fillEllipse(-8, -7, 5, 3);
  return heart.setScale(size / HEART_WIDTH);
}
