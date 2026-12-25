import Phaser from "phaser";

export class TestScene extends Phaser.Scene {
  create() {
    const { centerX, centerY } = this.cameras.main;
    this.add
      .text(centerX, centerY - 24, "Kiroo: My Cozy Pets", {
        fontFamily: "sans-serif",
        fontSize: "56px",
        fontStyle: "bold",
        color: "#51415d",
      })
      .setOrigin(0.5);
    this.add
      .text(
        centerX,
        centerY + 40,
        `Phaser ${Phaser.VERSION} · Тестовая сцена`,
        {
          fontFamily: "sans-serif",
          fontSize: "26px",
          color: "#386859",
        },
      )
      .setOrigin(0.5);
  }
}
