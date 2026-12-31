import Phaser from "phaser";
import { createOneShot } from "../../audio/effects";
import type { FeedingPose } from "../../characters/cat/feeding";

const volumes = {
  "food-select": 0.2,
  bite: 0.25,
  chew: 0.3,
  lick: 0.2,
  "eating-happy": 0.2,
  "eating-refuse": 0.25,
  "trash-lid": 0.2,
  "trash-drop": 0.25,
};

export function preloadKitchenSounds(scene: Phaser.Scene) {
  for (const key of ["fridge-open", "fridge-close", ...Object.keys(volumes)])
    scene.load.audio(key, `assets/audio/items/kitchen/${key}.mp3`);
}

export function createKitchenSounds(scene: Phaser.Scene) {
  const clips = new Map(
    Object.entries(volumes).map(
      ([key, volume]) => [key, createOneShot(scene, [key], volume)] as const,
    ),
  );
  let leaving = false;
  let interrupted = false;
  function play(key: keyof typeof volumes) {
    if (!leaving && document.hasFocus() && !document.hidden)
      clips.get(key)?.play();
  }
  function stop() {
    interrupted = true;
    for (const clip of clips.values()) clip.stop();
  }
  const events = scene.game.events;
  events.on(Phaser.Core.Events.BLUR, stop);
  events.on(Phaser.Core.Events.HIDDEN, stop);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_START, () => {
    leaving = true;
    stop();
  });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    events.off(Phaser.Core.Events.BLUR, stop);
    events.off(Phaser.Core.Events.HIDDEN, stop);
    for (const clip of clips.values()) clip.destroy();
  });
  return {
    play,
    startFeeding() {
      interrupted = false;
      return (stage: FeedingPose["stage"]) => {
        if (interrupted) return;
        play(
          stage === "happy" || stage === "refuse" ? `eating-${stage}` : stage,
        );
      };
    },
  };
}
