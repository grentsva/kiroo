import type { CatAnger } from "../characters/cat/CatAnger";
import Phaser from "phaser";
import faceLayout from "../../face-layout.json";
import type { PetState } from "../characters/shared/PetState";
import { createCat } from "../characters/cat/Cat";
import { MEOW_KEYS } from "../characters/cat/CatSounds";
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  RENDER_SCALE,
  renderWidth,
} from "../config/gameSize";
import { createNeedsHud } from "../ui/NeedsHud";

export function preloadRoom(scene: Phaser.Scene) {
  scene.load.setBaseURL(import.meta.env.BASE_URL);
  for (const key of [
    ...MEOW_KEYS,
    "meow-angry",
    "meow-furious",
    "meow-sulking",
    "purr",
  ]) {
    scene.load.audio(key, `assets/audio/characters/cat/${key}.mp3`);
  }
  scene.load.image("cat", "assets/characters/cat/cat-base.webp");
  scene.load.image("cat-tail", "assets/characters/cat/tail/cat-tail.webp");
  scene.load.image("iris", "assets/characters/cat/eyes/cat-iris.webp");
  scene.load.image("pupil", "assets/characters/cat/eyes/cat-pupil.webp");
  scene.load.image(
    "highlight",
    "assets/characters/cat/eyes/cat-eye-highlight.webp",
  );
  for (const [key, { path }] of Object.entries(faceLayout.assets)) {
    scene.load.image(key, `assets/${path.replace(/\.png$/, ".webp")}`);
  }
  scene.load.audio("mood-max", "assets/audio/ui/mood-max.mp3");
}
export function createRoom(
  scene: Phaser.Scene & { canReload: () => boolean },
  pet: PetState,
  anger: CatAnger,
  x: number,
  y: number,
) {
  // HTML5 Audio иначе возобновит даже остановленные при потере фокуса эффекты.
  if (scene.sound instanceof Phaser.Sound.HTML5AudioSoundManager) {
    const pauseOnBlur = scene.sound.pauseOnBlur;
    scene.sound.pauseOnBlur = false;
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.sound.pauseOnBlur = pauseOnBlur;
    });
  }

  const camera = scene.cameras.main.setZoom(RENDER_SCALE);
  const hud = createNeedsHud(scene, pet);
  const cat = createCat(scene, x, y, pet, anger, () => pet.onTap());
  camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_START, cat.cancelPress);
  const updateMood = (_time: number, delta: number) => {
    if (!document.hidden && document.hasFocus()) {
      pet.update(delta, cat.petting);
    }
    hud.update(delta);
  };
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, updateMood);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, updateMood);
    scene.canReload = () => false;
  });

  const safeBounds = new Phaser.Geom.Rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT);
  function layout(place?: (bounds: Phaser.Geom.Rectangle) => void) {
    const centerX = GAME_WIDTH / 2,
      centerY = GAME_HEIGHT / 2;
    const resize = () => {
      const { width, height } = scene.scale.parentSize;
      if (!width || !height) return;

      const pixels = renderWidth(width, height);
      // setGameSize сам вызывает resize и обновляет размер полноэкранной камеры.
      if (pixels !== scene.scale.width) {
        scene.scale.setGameSize(pixels, GAME_HEIGHT * RENDER_SCALE);
        return;
      }
      camera.centerOn(centerX, centerY);

      // Учитываем только часть безопасных отступов, которая попадает внутрь canvas.
      const canvas = scene.game.canvas;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const style = getComputedStyle(canvas);
      const inset = (side: string) =>
        parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0;
      const units = camera.displayWidth / rect.width;
      const top = Math.max(0, inset("top") - rect.top) * units;
      const left = Math.max(0, inset("left") - rect.left) * units;
      const right = Math.max(0, inset("right") - (width - rect.right)) * units;
      const bottom =
        Math.max(0, inset("bottom") - (height - rect.bottom)) * units;
      hud.place(centerX + (left - right) / 2, top);
      safeBounds.setTo(
        centerX - camera.displayWidth / 2 + left,
        top,
        camera.displayWidth - left - right,
        GAME_HEIGHT - bottom - top,
      );

      place?.(safeBounds);
    };
    scene.scale.on(Phaser.Scale.Events.RESIZE, resize);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, resize);
    });

    resize();
  }
  const roomIdle = () =>
    scene.sys.isActive() &&
    scene.load.isReady() &&
    scene.input.enabled &&
    !camera.fadeEffect.isRunning &&
    hud.visible &&
    !cat.busy;
  return { cat, hud, safeBounds, layout, roomIdle };
}
