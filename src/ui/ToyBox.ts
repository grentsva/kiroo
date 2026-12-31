import { bindCatalogRow, CARRY_DEPTH, placeCatalogPart } from "./CatalogRow";
import { createCarParts } from "../items/toys/Car";
import Phaser from "phaser";
import { createOneShot, createToggleSound } from "../audio/effects";
import { createMouseParts } from "../items/toys/Mouse";
import { catalogLayout, TILE_STEP, VIEW_WIDTH } from "./toyCatalog";

const TOYS = ["ball", "mouse", "car"] as const;
type ToyId = (typeof TOYS)[number];
type Toy = {
  readonly busy: boolean;
  view: Phaser.GameObjects.Image | Phaser.GameObjects.Container;
  shadow: Phaser.GameObjects.Graphics;
  stop(): void;
  cancelInteraction?(): void;
};
type Factories = Record<ToyId, () => Toy>;
const CLOSED = "toy-box-closed";
const OPEN = "toy-box-open";
const CHEST_ORIGIN = { x: 256, y: 501 };
const PANEL_MARGIN = 12;
const CHEST_WIDTH = 186;
const CHEST_X = 184;
const FLOOR_Y = 578;
const PANEL_WIDTH = 720;
const PANEL_HEIGHT = 336;
const VIEW_LEFT = 57;
const VIEW_RIGHT = VIEW_LEFT + VIEW_WIDTH;
const ROW_Y = 200;

const DOT_STEP = 22;
const EFFECT_VOLUME = 0.25;

export function preloadToyBox(scene: Phaser.Scene) {
  for (const key of ["chest-open", "chest-close", "toy-out", "toy-in"])
    scene.load.audio(key, `assets/audio/items/toy-box/${key}.mp3`);
  for (const key of [CLOSED, OPEN])
    scene.load.image(key, `assets/items/toy-box/${key}.webp`);
  for (const key of [
    "panel",
    "button-close",
    "button-return",
    "tile-normal",
    "tile-selected",
    "emphasis-rays",
    "page-dot",
    "page-dot-active",
  ]) {
    scene.load.image(key, `assets/ui/toy-box/${key}.webp`);
  }
}

export function createToyBox(
  scene: Phaser.Scene,
  toys: Factories,
  bounds: Phaser.Geom.Rectangle,
  onToggle: (open: boolean) => void,
) {
  let active: { id: ToyId; object: Toy } | undefined;
  const toggleSound = createToggleSound(scene, "chest", EFFECT_VOLUME);
  const outSound = createOneShot(scene, ["toy-out"], EFFECT_VOLUME);
  const inSound = createOneShot(scene, ["toy-in"], EFFECT_VOLUME);
  const shadow = scene.add.ellipse(
    0,
    0,
    CHEST_WIDTH * 0.93,
    24,
    0x693e40,
    0.16,
  );
  const chest = scene.add
    .image(CHEST_X, FLOOR_Y, CLOSED)
    .setScale(CHEST_WIDTH / 512)
    .setDisplayOrigin(CHEST_ORIGIN.x, CHEST_ORIGIN.y)
    .setInteractive({
      pixelPerfect: true,
      alphaTolerance: 32,
      useHandCursor: true,
    });
  const overlay = scene.add
    .rectangle(0, 0, 1, 1, 0x472337, 0.16)
    .setDepth(4)
    .setInteractive()
    .setVisible(false);
  const panel = scene.add.container(0, 0).setDepth(5).setVisible(false);
  function image(x: number, y: number, key: string, width: number) {
    const part = scene.add.image(x, y, key);
    part.setScale(width / part.width);
    panel.add(part);
    return part;
  }
  const background = image(
    PANEL_WIDTH / 2,
    PANEL_HEIGHT / 2,
    "panel",
    PANEL_WIDTH,
  );
  const close = image(678, 78, "button-close", 82);
  const putAway = image(623, ROW_Y, "button-return", 122);
  const layout = catalogLayout(TOYS.length);
  const tiles = TOYS.map((id) => {
    const tile = image(0, ROW_Y, "tile-normal", 138);
    const parts = [tile];
    if (id === "ball") parts.push(image(0, ROW_Y, "ball", 86));
    else if (id === "car") {
      const { body, wheels } = createCarParts(scene, 104, ROW_Y + 29);
      panel.add([body, ...wheels]);
      parts.push(body, ...wheels);
    } else {
      const { body, key } = createMouseParts(scene, 96, ROW_Y + 31);
      panel.add([body, key]);
      parts.push(body, key);
    }
    return { id, tile, parts: parts.map((part) => ({ part, dx: part.x })) };
  });
  const dots = Array.from({ length: layout.pages }, (_, i) =>
    image(
      (VIEW_LEFT + VIEW_RIGHT) / 2 + (i - (layout.pages - 1) / 2) * DOT_STEP,
      284,
      "page-dot",
      16,
    ),
  );
  const rays = scene.add
    .image(0, 0, "emphasis-rays")
    .setScale(0.24)
    .setDepth(5)
    .setVisible(false);

  function scroll(offset: number) {
    const page = layout.page(offset);
    dots.forEach((dot, i) =>
      dot.setTexture(i === page ? "page-dot-active" : "page-dot"),
    );
    tiles.forEach(({ parts }, i) => {
      const center = VIEW_LEFT + layout.margin + (i + 0.5) * TILE_STEP - offset;
      for (const { part, dx } of parts) {
        placeCatalogPart(part, center + dx, VIEW_LEFT);
      }
    });
  }

  const chestScale = CHEST_WIDTH / 512;
  let catalogReady = false;
  let panelScale = 1;
  let panelCenter = 0;
  let panelTop = 0;
  const reveal = { value: 0 };
  function drawPanel() {
    const scale = panelScale * (0.9 + 0.1 * reveal.value);
    panel
      .setAlpha(reveal.value)
      .setScale(scale)
      .setPosition(
        panelCenter - (PANEL_WIDTH * scale) / 2,
        panelTop + (PANEL_HEIGHT * (panelScale - scale)) / 2,
      );
    // Нулевая alpha самого объекта отключила бы перехват ввода во время полёта.
    overlay.fillAlpha = 0.16 * reveal.value;
  }
  function lid(open: boolean) {
    toggleSound.play(open);
    scene.tweens.killTweensOf(chest);
    chest
      .setTexture(open ? OPEN : CLOSED)
      .setDisplayOrigin(CHEST_ORIGIN.x, CHEST_ORIGIN.y)
      .setScale(chestScale, chestScale * (open ? 0.88 : 1.06));
    rays.setVisible(open);
    scene.tweens.add({
      targets: chest,
      scaleY: chestScale,
      duration: open ? 180 : 130,
      ease: open ? "Back.Out" : "Sine.Out",
    });
  }
  function cancelInteraction() {
    active?.object.cancelInteraction?.();
  }
  scene.cameras.main.once(
    Phaser.Cameras.Scene2D.Events.FADE_OUT_START,
    cancelInteraction,
  );
  chest.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
    if (!pointer.leftButtonDown() || overlay.visible) return;
    cancelInteraction();
    onToggle(true);
    lid(true);
    overlay.setVisible(true);
    panel.setVisible(true);
    for (const { id, tile } of tiles)
      tile.setTexture(active?.id === id ? "tile-selected" : "tile-normal");
    row.refresh();
    drawPanel();
    scene.tweens.add({
      targets: reveal,
      value: 1,
      duration: 220,
      ease: "Sine.Out",
      onUpdate: drawPanel,
      onComplete: () => {
        catalogReady = true;
      },
    });
  });

  function fly(toy: Toy, out: boolean, done: () => void) {
    (out ? outSound : inSound).play();
    const { view, shadow } = toy;
    const { x, scaleX, scaleY } = view;
    const halfWidth = Math.abs(view.displayWidth) / 2;
    const bottom = shadow.y - view.y;

    view.setActive(false);
    shadow.setVisible(false);
    function position(t: number) {
      const endX = Phaser.Math.Clamp(
        x,
        bounds.left + halfWidth,
        bounds.right - halfWidth,
      );
      const scale = 0.32 + 0.68 * t;
      view
        .setScale(scaleX * scale, scaleY * scale)
        .setPosition(
          Phaser.Math.Linear(chest.x, endX, t),
          Phaser.Math.Linear(chest.y - 70, bounds.bottom - bottom, t) -
            440 * t * (1 - t),
        );
    }
    position(out ? 0 : 1);
    scene.tweens.addCounter({
      from: out ? 0 : 1,
      to: out ? 1 : 0,
      duration: out ? 500 : 400,
      ease: "Sine.InOut",
      onUpdate: (tween) => position(tween.getValue() ?? 0),
      onComplete: () => {
        if (out) {
          position(1);
          view.setActive(true);
          shadow.setPosition(view.x, bounds.bottom).setVisible(true);
        } else view.destroy();
        done();
      },
    });
  }

  function hidePanel(done: () => void) {
    catalogReady = false;
    scene.tweens.killTweensOf(reveal);
    scene.tweens.add({
      targets: reveal,
      value: 0,
      duration: 150,
      ease: "Sine.In",
      onUpdate: drawPanel,
      onComplete: () => {
        panel.setVisible(false);
        done();
      },
    });
  }
  function putBack(done: () => void) {
    if (!active) return done();
    const previous = active.object;
    active = undefined;
    fly(previous, false, done);
  }
  function finish() {
    lid(false);
    row.close();
    onToggle(false);
  }
  function choose(id?: ToyId) {
    const change = active?.id !== id;
    if (change && active) {
      active.object.view.setActive(false);
      active.object.stop();
    }
    function take() {
      if (!id) {
        finish();
        return;
      }
      active = { id, object: toys[id]() };
      fly(active.object, true, finish);
    }
    hidePanel(() => {
      if (!change) finish();
      else putBack(take);
    });
  }
  function pull(index: number, pointer: Phaser.Input.Pointer) {
    const id = TOYS[index];
    active?.object.stop();
    const replacing = active && active.id !== id;
    if (replacing) putBack(finish);
    hidePanel(() => {
      if (!replacing) finish();
    });
    if (!active) {
      active = { id, object: toys[id]() };
      outSound.play();
    }
    const { view, shadow } = active.object;
    const bottom = shadow.y - view.y;
    const depth = view.depth;
    view.setActive(false).disableInteractive().setDepth(CARRY_DEPTH);
    shadow.setVisible(false);
    function move(owner: Phaser.Input.Pointer) {
      view.setPosition(owner.worldX, owner.worldY);
    }
    move(pointer);
    return {
      move,
      end() {
        const half = Math.abs(view.displayWidth) / 2;
        const x = Phaser.Math.Clamp(
          view.x,
          bounds.left + half,
          bounds.right - half,
        );
        view
          .setPosition(x, bounds.bottom - bottom)
          .setDepth(depth)
          .setActive(true)
          .setInteractive();
        shadow.setPosition(x, bounds.bottom).setVisible(true);
      },
    };
  }
  const row = bindCatalogRow(
    scene,
    overlay,
    panel,
    VIEW_LEFT,
    ROW_Y,
    layout,
    () => catalogReady,
    scroll,
    (x, y, index) => {
      if (
        Math.hypot(x - close.x, y - close.y) <= close.displayWidth / 2 ||
        !scene.textures.getPixelAlpha(
          x / background.scaleX,
          y / background.scaleY,
          "panel",
        )
      )
        choose(active?.id);
      else if (
        Math.max(Math.abs(x - putAway.x), Math.abs(y - putAway.y)) <=
        putAway.displayWidth / 2
      )
        choose();
      else if (index !== undefined) choose(TOYS[index]);
    },
    pull,
  );
  overlay.once("destroy", () => {
    toggleSound.destroy();
    outSound.destroy();
    inSound.destroy();
  });

  return {
    get busy() {
      return (
        overlay.visible ||
        scene.tweens.isTweening(chest) ||
        !!active?.object.busy
      );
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
      chest.setPosition(
        Math.max(CHEST_X, safe.left + CHEST_WIDTH / 2),
        Math.min(FLOOR_Y, safe.bottom),
      );
      panelScale = Math.min(
        1.04,
        (safe.width - 2 * PANEL_MARGIN) / PANEL_WIDTH,
        (safe.height - 2 * PANEL_MARGIN) / PANEL_HEIGHT,
      );
      panelCenter = safe.centerX;
      panelTop = safe.top + PANEL_MARGIN;
      drawPanel();
      shadow.setPosition(chest.x, chest.y - 4);
      rays.setPosition(chest.x + 95, chest.y - 158);
    },
  };
}
