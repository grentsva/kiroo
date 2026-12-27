import Phaser from "phaser";
import { createOneShot } from "../audio/effects";
import { MAX_MOOD, type PetState } from "../characters/shared/PetState";
import { createHeart } from "./graphics/Heart";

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

export function createMoodHud(
  scene: Phaser.Scene,
  pet: Pick<PetState, "mood">,
) {
  const base = scene.add.graphics();
  const fill = scene.add.graphics();
  const heart = createHeart(scene, 0xf47f98);
  const hud = scene.add.container(0, 0, [base, fill, heart]).setDepth(1);
  const maxSound = createOneShot(scene, ["mood-max"], MOOD_MAX_VOLUME);
  hud.once("destroy", () => {
    scene.tweens.killTweensOf(heart);
    maxSound.destroy();
  });

  base.fillStyle(0x784338, 0.035);
  for (let i = 0; i < 6; i++) base.fillCircle(0, 3, RADIUS + i);
  base.fillStyle(CREAM).fillCircle(0, 0, RADIUS);
  base.lineStyle(TRACK_WIDTH, TRACK).strokeCircle(0, 0, TRACK_RADIUS);

  function pulse() {
    scene.tweens.killTweensOf(heart);
    const scales = [1.17, 1, 1.1, 1];
    scene.tweens.chain({
      targets: heart,
      loop: -1,
      loopDelay: PULSE_CYCLE_MS - scales.length * HALF_BEAT_MS,
      tweens: scales.map((scale) => ({
        scale,
        duration: HALF_BEAT_MS,
        ease: "Sine.InOut",
      })),
    });
  }

  function draw(mood: number) {
    fill.clear();
    if (mood === 0) return;
    fill.lineStyle(TRACK_WIDTH, PINK);
    if (mood === MAX_MOOD) {
      fill.strokeCircle(0, 0, TRACK_RADIUS);
      return;
    }
    const end = START_ANGLE + (mood / MAX_MOOD) * 2 * Math.PI;
    fill.beginPath().arc(0, 0, TRACK_RADIUS, START_ANGLE, end).strokePath();
    fill.fillStyle(PINK).fillCircle(0, -TRACK_RADIUS, TRACK_WIDTH / 2);
    fill.fillCircle(
      Math.cos(end) * TRACK_RADIUS,
      Math.sin(end) * TRACK_RADIUS,
      TRACK_WIDTH / 2,
    );
  }

  let displayed = pet.mood;
  let from = displayed;
  let target = displayed;
  let elapsed = 0;
  draw(displayed);
  if (target === MAX_MOOD) pulse();

  return {
    setVisible(visible: boolean) {
      hud.setVisible(visible);
    },
    place(centerX: number, safeTop: number) {
      hud.setPosition(centerX, safeTop + TOP_MARGIN + RADIUS);
    },
    update(delta: number) {
      if (target !== pet.mood) {
        if (pet.mood === MAX_MOOD) {
          pulse();
          maxSound.play();
        } else if (target === MAX_MOOD) {
          scene.tweens.killTweensOf(heart);
          scene.tweens.add({
            targets: heart,
            scale: 1,
            duration: HALF_BEAT_MS,
            ease: "Sine.Out",
          });
        }
        from = displayed;
        target = pet.mood;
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
