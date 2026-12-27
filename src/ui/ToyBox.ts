import { createCarParts } from "../items/toys/Car";
import Phaser from "phaser";
import { createOneShot } from "../audio/effects";
import { createMouseParts } from "../items/toys/Mouse";
import { catalogLayout, TILE_STEP, VIEW_WIDTH } from "./toyCatalog";

const TOYS = ["ball", "mouse", "car"] as const;
type ToyId = (typeof TOYS)[number];
type Toy = {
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
const TAP_SLOP = 10;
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
  const openSound = createOneShot(scene, ["chest-open"], EFFECT_VOLUME);
  const closeSound = createOneShot(scene, ["chest-close"], EFFECT_VOLUME);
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
  let offset = 0;

  function scroll(value: number) {
    offset = value;
    const page = layout.page(offset);
    dots.forEach((dot, i) =>
      dot.setTexture(i === page ? "page-dot-active" : "page-dot"),
    );
    tiles.forEach(({ parts }, i) => {
      const center = VIEW_LEFT + layout.margin + (i + 0.5) * TILE_STEP - offset;
      for (const { part, dx } of parts) {
        part.x = center + dx;
        // Обрезаем каждый слой в координатах его текстуры, включая ключ мышки.
        const left = part.x - part.displayOriginX * part.scaleX;
        const start = Math.max(0, (VIEW_LEFT - left) / part.scaleX);
        const end = Math.min(part.width, (VIEW_RIGHT - left) / part.scaleX);
        part.setVisible(end > start);
        if (end > start) part.setCrop(start, 0, end - start, part.height);
      }
    });
  }

  let press:
    | {
        pointer: Phaser.Input.Pointer;
        x: number;
        y: number;
        start: number;
        swiped: boolean;
      }
    | undefined;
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
    (open ? openSound : closeSound).play();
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
  chest.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
    if (!pointer.leftButtonDown() || overlay.visible) return;
    active?.object.cancelInteraction?.();
    onToggle(true);
    lid(true);
    overlay.setVisible(true);
    panel.setVisible(true);
    for (const { id, tile } of tiles)
      tile.setTexture(active?.id === id ? "tile-selected" : "tile-normal");
    scroll(offset);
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

  function choose(id?: ToyId) {
    catalogReady = false;
    press = undefined;
    const change = active?.id !== id;
    if (change && active) {
      active.object.view.setActive(false);
      active.object.stop();
    }
    function finish() {
      lid(false);
      overlay.setVisible(false);
      onToggle(false);
    }
    function take() {
      if (!id) {
        finish();
        return;
      }
      active = { id, object: toys[id]() };
      fly(active.object, true, finish);
    }
    scene.tweens.killTweensOf(reveal);
    scene.tweens.add({
      targets: reveal,
      value: 0,
      duration: 150,
      ease: "Sine.In",
      onUpdate: drawPanel,
      onComplete: () => {
        panel.setVisible(false);
        if (!change) finish();
        else if (active) {
          const previous = active.object;
          active = undefined;
          fly(previous, false, take);
        } else take();
      },
    });
  }
  function local(pointer: Phaser.Input.Pointer) {
    return {
      x: (pointer.worldX - panel.x) / panel.scaleX,
      y: (pointer.worldY - panel.y) / panel.scaleY,
    };
  }
  function inRow(x: number, y: number) {
    return (
      x >= VIEW_LEFT && x < VIEW_RIGHT && Math.abs(y - ROW_Y) <= TILE_STEP / 2
    );
  }
  overlay.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
    if (!catalogReady || press || !pointer.leftButtonDown()) return;
    press = { pointer, ...local(pointer), start: offset, swiped: false };
  });
  function move(pointer: Phaser.Input.Pointer) {
    if (press?.pointer !== pointer) return;
    const { x, y } = local(pointer);
    if (Math.hypot(x - press.x, y - press.y) > TAP_SLOP) press.swiped = true;
    if (press.swiped && inRow(press.x, press.y)) {
      const next = layout.clamp(press.start + press.x - x);
      if (next !== offset) scroll(next);
    }
  }
  overlay.on("pointermove", move);
  overlay.on("pointerup", (pointer: Phaser.Input.Pointer) => {
    if (press?.pointer !== pointer) return;
    move(pointer);
    const { x, y, swiped } = press;
    press = undefined;
    if (swiped || pointer.wasCanceled) return;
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
    else if (inRow(x, y)) {
      const index = layout.indexAt(x - VIEW_LEFT, offset);
      if (index !== undefined) choose(TOYS[index]);
    }
  });
  function cancel(pointer?: Phaser.Input.Pointer) {
    if (!pointer || pointer === press?.pointer) press = undefined;
  }
  const reset = () => cancel();
  scene.input.on("pointerupoutside", cancel);
  scene.game.events.on(Phaser.Core.Events.BLUR, reset);
  scene.game.events.on(Phaser.Core.Events.HIDDEN, reset);
  overlay.once("destroy", () => {
    openSound.destroy();
    closeSound.destroy();
    outSound.destroy();
    inSound.destroy();
    scene.input.off("pointerupoutside", cancel);
    scene.game.events.off(Phaser.Core.Events.BLUR, reset);
    scene.game.events.off(Phaser.Core.Events.HIDDEN, reset);
  });

  return {
    place(safe: Phaser.Geom.Rectangle) {
      reset();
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
