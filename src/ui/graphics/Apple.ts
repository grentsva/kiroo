import Phaser from "phaser";

const outline = new Phaser.Curves.Path(0, -8)
  .cubicBezierTo(-15, 0, -8, -12, -15, -8)
  .cubicBezierTo(-5, 15, -15, 7, -10, 15)
  .cubicBezierTo(5, 15, -2, 15, 2, 13)
  .cubicBezierTo(15, 0, 10, 15, 15, 7)
  .cubicBezierTo(0, -8, 15, -8, 8, -12)
  .getPoints(16);
const leaf = new Phaser.Curves.Path(1, -10)
  .cubicBezierTo(11, -16, 2, -15, 6, -17)
  .cubicBezierTo(1, -10, 10, -11, 6, -9)
  .getPoints(10);

export function createApple(scene: Phaser.Scene) {
  const apple = scene.add.graphics();
  apple.lineStyle(2.5, 0x659c55).lineBetween(0, -7, -2, -14);
  apple.fillStyle(0x70b95c).fillPoints(leaf, true);
  apple.fillStyle(0x91cb79).fillPoints(outline, true);
  apple.fillStyle(0xffffff, 0.55).fillEllipse(-8, -3, 5, 3);
  return apple;
}
