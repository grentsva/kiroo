import { createApple } from "./graphics/Apple";
import Phaser from "phaser";
import { createOneShot } from "../audio/effects";
import {
  MAX_MOOD,
  MAX_SATIETY,
  type PetState,
} from "../characters/shared/PetState";
import { createHeart } from "./graphics/Heart";

const BUTTON_SPACING = 92;
const FADE_MS = 160;
const RADIUS = 36;
const TOP_MARGIN = 16;
const TRACK_RADIUS = 28;
const TRACK_WIDTH = 6;
const START_ANGLE = -Math.PI / 2;
const MOOD_MAX_VOLUME = 0.25;
const TRANSITION_MS = 360;
const HALF_BEAT_MS = 180;
const PULSE_CYCLE_MS = 1800;
const CREAM = 0xfff7e6;
const TRACK = 0xefdfd4;
const PINK = 0xf58ca1;

const GREEN = 0x91cb79;
function createRing(
  scene: Phaser.Scene,
  x: number,
  initial: number,
  maximum: number,
  color: number,
) {
  const fill = scene.add.graphics().setX(x);
  function draw(value: number) {
    fill.clear();
    if (value === 0) return;
    fill.lineStyle(TRACK_WIDTH, color);
    if (value === maximum) {
      fill.strokeCircle(0, 0, TRACK_RADIUS);
      return;
    }
    const end = START_ANGLE + (value / maximum) * 2 * Math.PI;
    fill.beginPath().arc(0, 0, TRACK_RADIUS, START_ANGLE, end).strokePath();
    fill.fillStyle(color).fillCircle(0, -TRACK_RADIUS, TRACK_WIDTH / 2);
    fill.fillCircle(
      Math.cos(end) * TRACK_RADIUS,
      Math.sin(end) * TRACK_RADIUS,
      TRACK_WIDTH / 2,
    );
  }

  let displayed = initial;
  let from = displayed;
  let target = displayed;
  let elapsed = 0;
  draw(displayed);

  return {
    fill,
    update(value: number, delta: number) {
      if (target !== value) {
        from = displayed;
        target = value;
        elapsed = 0;
      }
      if (displayed === target) return;
      elapsed += delta;
      displayed =
        elapsed >= TRANSITION_MS
          ? target
          : Phaser.Math.Linear(
              from,
              target,
              Phaser.Math.Easing.Sine.Out(elapsed / TRANSITION_MS),
            );
      draw(displayed);
    },
  };
}
export function createNeedsHud(
  scene: Phaser.Scene,
  pet: Pick<PetState, "mood" | "satiety">,
) {
  const base = scene.add.graphics();
  const mood = createRing(scene, 0, pet.mood, MAX_MOOD, PINK);
  const satiety = createRing(
    scene,
    BUTTON_SPACING,
    pet.satiety,
    MAX_SATIETY,
    GREEN,
  );
  const heart = createHeart(scene, 0xf47f98);

  const apple = createApple(scene).setX(BUTTON_SPACING);
  const hud = scene.add
    .container(0, 0, [base, mood.fill, satiety.fill, heart, apple])
    .setDepth(6);
  const camera = scene.cameras.main;
  scene.input.enabled = false;
  camera.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
    scene.input.enabled = true;
  });
  camera.fadeIn(FADE_MS, 255, 248, 235);
  for (const [x, key] of [
    [0, "living-room"],
    [BUTTON_SPACING, "kitchen"],
  ] as const) {
    base.fillStyle(0x784338, 0.035);
    for (let i = 0; i < 6; i++) base.fillCircle(x, 3, RADIUS + i);
    base.fillStyle(CREAM).fillCircle(x, 0, RADIUS);
    base.lineStyle(TRACK_WIDTH, TRACK).strokeCircle(x, 0, TRACK_RADIUS);
    if (scene.scene.key === key) {
      base.lineStyle(4, 0xf3c56a, 0.85).strokeCircle(x, 0, RADIUS + 1);
      continue;
    }
    const button = scene.add
      .zone(x, 0, RADIUS * 2, RADIUS * 2)
      .setInteractive(
        new Phaser.Geom.Circle(RADIUS, RADIUS, RADIUS),
        Phaser.Geom.Circle.Contains,
      );
    hud.add(button);
    button.on("pointerdown", () => {
      if (!hud.visible || !scene.input.enabled) return;
      scene.input.enabled = false;
      camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
        scene.scene.start(key),
      );
      camera.fadeOut(FADE_MS, 255, 248, 235);
    });
  }

  const maxSound = createOneShot(scene, ["mood-max"], MOOD_MAX_VOLUME);
  hud.once("destroy", () => {
    scene.tweens.killTweensOf([heart, apple]);
    maxSound.destroy();
  });

  function pulse(icon: Phaser.GameObjects.Graphics, active: boolean) {
    scene.tweens.killTweensOf(icon);
    if (!active) {
      scene.tweens.add({
        targets: icon,
        scale: 1,
        duration: HALF_BEAT_MS,
        ease: "Sine.Out",
      });
      return;
    }
    const scales = [1.17, 1, 1.1, 1];
    scene.tweens.chain({
      targets: icon,
      loop: -1,
      loopDelay: PULSE_CYCLE_MS - scales.length * HALF_BEAT_MS,
      tweens: scales.map((scale) => ({
        scale,
        duration: HALF_BEAT_MS,
        ease: "Sine.InOut",
      })),
    });
  }

  let happy = pet.mood === MAX_MOOD;
  let full = pet.satiety === MAX_SATIETY;
  if (happy) pulse(heart, true);
  if (full) pulse(apple, true);
  return {
    get visible() {
      return hud.visible;
    },
    setVisible(visible: boolean) {
      scene.tweens.killTweensOf(hud);
      hud.setVisible(visible).setAlpha(0);
      if (visible)
        scene.tweens.add({ targets: hud, alpha: 1, duration: FADE_MS });
    },
    place(centerX: number, safeTop: number) {
      hud.setPosition(
        centerX - BUTTON_SPACING / 2,
        safeTop + TOP_MARGIN + RADIUS,
      );
    },
    update(delta: number) {
      if (happy !== (pet.mood === MAX_MOOD)) {
        happy = pet.mood === MAX_MOOD;
        pulse(heart, happy);
        if (happy) maxSound.play();
      }
      if (full !== (pet.satiety === MAX_SATIETY)) {
        full = pet.satiety === MAX_SATIETY;
        pulse(apple, full);
      }
      mood.update(pet.mood, delta);
      satiety.update(pet.satiety, delta);
    },
  };
}
