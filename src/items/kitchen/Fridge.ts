import Phaser from "phaser";
import { createToggleSound } from "../../audio/effects";
import { FOODS, type Food } from "./food";
import { bindCatalogRow, placeCatalogPart } from "../../ui/CatalogRow";
import { catalogLayout, TILE_STEP, VIEW_WIDTH } from "../../ui/toyCatalog";

const WIDTH = 720;
const LEFT = (WIDTH - VIEW_WIDTH) / 2;
const ROW = 183;
const MARGIN = 12;

export function preloadFridge(scene: Phaser.Scene) {
  for (const key of ["fridge-closed", "fridge-open", "table"])
    scene.load.image(key, "assets/items/kitchen/" + key + ".webp");
  for (const { id } of FOODS)
    scene.load.image(id, "assets/items/food/" + id + ".webp");
  for (const key of [
    "button-close",
    "panel",
    "tile-normal",
    "page-dot",
    "page-dot-active",
  ])
    scene.load.image("fridge-" + key, "assets/ui/fridge/" + key + ".webp");
}

export function createFridge(
  scene: Phaser.Scene,
  x: number,
  y: number,
  onToggle: (open: boolean) => void,
  select: (food: Food, pointer?: Phaser.Input.Pointer) => void,
) {
  const toggleSound = createToggleSound(scene, "fridge", 0.2);
  const closed = scene.add
    .image(x, y, "fridge-closed")
    .setOrigin(0, 1)
    .setInteractive({
      pixelPerfect: true,
      alphaTolerance: 32,
      useHandCursor: true,
    });
  closed.setScale(440 / closed.height);
  const opened = scene.add
    .image(x + 4, y, "fridge-open")
    .setOrigin(0, 1)
    .setScale(closed.scaleX)
    .setAlpha(0);
  const overlay = scene.add
    .rectangle(0, 0, 1, 1, 0x472337, 0.16)
    .setDepth(4)
    .setInteractive()
    .setVisible(false);
  const panel = scene.add.container(0, 0).setDepth(5).setVisible(false);
  overlay.once("destroy", toggleSound.destroy);
  function image(key: string, x: number, y: number, size: number) {
    const part = scene.add.image(x, y, key);
    part.setScale(size / Math.max(part.width, part.height));
    panel.add(part);
    return part;
  }
  const background = image("fridge-panel", 0, 0, WIDTH).setOrigin(0);
  const close = image("fridge-button-close", WIDTH - 55, 55, 78);
  const layout = catalogLayout(FOODS.length);
  const tiles = FOODS.map(({ id }) => [
    image("fridge-tile-normal", 0, ROW, 138),
    image(id, 0, ROW, 94),
  ]);
  const dots = Array.from({ length: layout.pages }, (_, i) =>
    image(
      "fridge-page-dot",
      WIDTH / 2 + (i - (layout.pages - 1) / 2) * 23,
      278,
      16,
    ),
  );
  let ready = false;
  const row = bindCatalogRow(
    scene,
    overlay,
    panel,
    LEFT,
    ROW,
    layout,
    () => ready,
    (offset) => {
      tiles.forEach((parts, i) => {
        const center = LEFT + layout.margin + (i + 0.5) * TILE_STEP - offset;
        for (const part of parts) placeCatalogPart(part, center, LEFT);
      });
      const page = layout.page(offset);
      dots.forEach((dot, i) =>
        dot.setTexture(
          i === page ? "fridge-page-dot-active" : "fridge-page-dot",
        ),
      );
    },
    (px, py, index) => {
      if (
        Math.hypot(px - close.x, py - close.y) <= close.displayWidth / 2 ||
        !scene.textures.getPixelAlpha(
          px / background.scaleX,
          py / background.scaleY,
          "fridge-panel",
        )
      )
        transition(false);
      else if (index !== undefined) transition(false, FOODS[index]);
    },
    (index, pointer) => {
      select(FOODS[index], pointer);
      transition(false);
    },
  );
  function transition(open: boolean, food?: Food) {
    ready = false;
    toggleSound.play(open);
    if (open) {
      onToggle(true);
      overlay.setVisible(true);
      row.refresh();
      panel.setVisible(true).setAlpha(0);
    }
    scene.tweens.add({
      targets: panel,
      alpha: open ? 1 : 0,
      duration: open ? 220 : 160,
      ease: "Sine.InOut",
      onUpdate: () => {
        opened.setAlpha(panel.alpha);
        closed.setAlpha(1 - panel.alpha);
        overlay.fillAlpha = 0.16 * panel.alpha;
      },
      onComplete: () => {
        ready = open;
        if (!open) {
          panel.setVisible(false);
          row.close();
          if (food) select(food);
          onToggle(false);
        }
      },
    });
  }
  closed.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
    if (pointer.leftButtonDown() && !overlay.visible) transition(true);
  });
  return {
    get busy() {
      return overlay.visible;
    },
    place(safe: Phaser.Geom.Rectangle) {
      row.reset();
      const camera = scene.cameras.main;
      overlay
        .setPosition(
          camera.scrollX + camera.width / 2,
          camera.scrollY + camera.height / 2,
        )
        .setSize(camera.displayWidth, camera.displayHeight);
      const scale = Math.min(
        1.04,
        (safe.width - 2 * MARGIN) / WIDTH,
        (safe.height - 2 * MARGIN) / background.displayHeight,
      );
      panel
        .setScale(scale)
        .setPosition(safe.centerX - (WIDTH * scale) / 2, safe.top + MARGIN);
    },
  };
}
