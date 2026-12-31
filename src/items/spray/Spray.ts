import timing from "./timing.json";
import Phaser from "phaser";
import { createOneShot } from "../../audio/effects";

const SPRAY_VOLUME = 0.25;
const BOTTLE_WIDTH = 52;
const NOZZLE = { x: -25, y: -82 };
const { COOLDOWN_MS, INTERVAL_MS } = timing;
const RETURN_MS = 300;
const FLIGHT_MS = 570;
const FADE_MS = 160;
const RANGE = 215;
const FALL = 22;
const DROP_COUNT = 18;

type Point = { x: number; y: number };

export function createSpray(
  scene: Phaser.Scene,
  base: Point,
  bounds: Phaser.Geom.Rectangle,
  hitsCat: (x: number, y: number) => boolean,
  onHit: (continuous: boolean, canEscalate: boolean) => void,
) {
  const shadow = scene.add.graphics().setPosition(base.x, base.y);
  shadow.fillStyle(0x77402f, 0.08);
  for (let i = 0; i < 4; i++) shadow.fillEllipse(0, 0, 48 - i * 4, 10 - i);

  const bottle = scene.add.image(base.x, base.y, "spray").setOrigin(0.54, 1);
  bottle.setScale(BOTTLE_WIDTH / bottle.width);
  bottle.setInteractive({
    pixelPerfect: true,
    alphaTolerance: 32,
    useHandCursor: true,
  });

  const mist = scene.add.graphics().setDepth(2);
  const spraySound = createOneShot(scene, ["spray"], SPRAY_VOLUME);
  const drops = Array.from({ length: DROP_COUNT }, () => ({
    radius: Phaser.Math.FloatBetween(2, 4),
    range: RANGE * Phaser.Math.FloatBetween(0.65, 1),
    spread: Phaser.Math.FloatBetween(-40, 40),
  }));
  const bursts: { x: number; y: number; started: number }[] = [];
  let held: Phaser.Input.Pointer | undefined;
  const offset = new Phaser.Math.Vector2();
  const world = new Phaser.Math.Vector2();
  let elapsed = 0;
  let nextSpray = 0;
  let nextHit = 0;
  let hitDuringHold = false;

  function emit() {
    spraySound.play();
    // Выпущенная вода больше не перемещается вместе с бутылочкой.
    bursts.push({
      x: bottle.x + NOZZLE.x,
      y: bottle.y + NOZZLE.y,
      started: elapsed,
    });
  }

  function follow(pointer: Phaser.Input.Pointer) {
    scene.cameras.main.getWorldPoint(pointer.x, pointer.y, world);
    const left = bottle.originX * bottle.displayWidth;
    bottle.x = Phaser.Math.Clamp(
      world.x + offset.x,
      bounds.left + left,
      bounds.right - bottle.displayWidth + left,
    );
    bottle.y = Phaser.Math.Clamp(
      world.y + offset.y,
      bounds.top + bottle.displayHeight,
      bounds.bottom,
    );
  }

  bottle.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
    if (held || !pointer.leftButtonDown()) return;
    scene.tweens.killTweensOf(bottle);
    held = pointer;
    hitDuringHold = false;
    offset.set(bottle.x - pointer.worldX, bottle.y - pointer.worldY);
    bottle.setDepth(3);
    shadow.setVisible(false);
    emit();
    nextSpray = elapsed + INTERVAL_MS;
  });

  function release() {
    if (!held) return;
    held = undefined;
    scene.tweens.add({
      targets: bottle,
      x: base.x,
      y: base.y,
      duration: RETURN_MS,
      ease: "Sine.Out",
      onComplete: () => {
        bottle.setDepth(0);
        shadow.setVisible(true);
      },
    });
  }

  function pointerUp(pointer: Phaser.Input.Pointer) {
    if (pointer === held) release();
  }

  function update(_time: number, delta: number) {
    elapsed += delta;
    if (held) {
      if (!held.leftButtonDown()) release();
      else {
        follow(held);
        if (elapsed >= nextSpray) {
          emit();
          nextSpray += INTERVAL_MS;
          if (nextSpray <= elapsed) nextSpray = elapsed + INTERVAL_MS;
        }
      }
    }
    if (!bursts.length) return;
    mist.clear();
    let touching = false;
    for (let i = bursts.length - 1; i >= 0; i--) {
      const burst = bursts[i];
      const age = elapsed - burst.started;
      if (age >= FLIGHT_MS) {
        bursts.splice(i, 1);
        continue;
      }
      const t = age / FLIGHT_MS;
      const alpha = Math.min(1, (FLIGHT_MS - age) / FADE_MS);
      for (const drop of drops) {
        const x = burst.x - drop.range * t;
        const y = burst.y + drop.spread * t + FALL * t * t;
        touching ||= hitsCat(x, y);
        const r = drop.radius;
        mist.fillStyle(0x68c4ef, 0.68 * alpha).fillCircle(x, y, r);
        mist
          .fillStyle(0xedfcff, 0.85 * alpha)
          .fillCircle(x - r * 0.28, y - r * 0.32, r * 0.42);
      }
    }
    if (!touching) return;
    const continuous =
      !!held && hitDuringHold && elapsed <= nextHit + INTERVAL_MS;
    const canEscalate = elapsed >= nextHit;
    onHit(continuous, canEscalate);
    if (canEscalate) {
      hitDuringHold = !!held;
      nextHit = elapsed + COOLDOWN_MS;
    }
  }

  scene.input.on("pointerup", pointerUp);
  scene.input.on("pointerupoutside", pointerUp);
  scene.game.events.on(Phaser.Core.Events.BLUR, release);
  scene.game.events.on(Phaser.Core.Events.HIDDEN, release);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  bottle.once("destroy", () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    scene.input.off("pointerup", pointerUp);
    scene.input.off("pointerupoutside", pointerUp);
    scene.game.events.off(Phaser.Core.Events.BLUR, release);
    scene.game.events.off(Phaser.Core.Events.HIDDEN, release);
    spraySound.destroy();
    scene.tweens.killTweensOf(bottle);
    shadow.destroy();
    mist.destroy();
  });
  return {
    release,
    get busy() {
      return !!held || bursts.length > 0 || scene.tweens.isTweening(bottle);
    },
  };
}
