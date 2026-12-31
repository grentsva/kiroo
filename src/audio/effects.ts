import Phaser from "phaser";

const UNLOCK_WAIT_MS = 350;
type Clip = Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound;

function addClip(scene: Phaser.Scene, key: string) {
  if (!scene.cache.audio.exists(key)) return;
  const sound = scene.sound.add(key);
  if (
    sound instanceof Phaser.Sound.WebAudioSound ||
    sound instanceof Phaser.Sound.HTML5AudioSound
  )
    return sound;
  scene.sound.remove(sound);
}

function ready(scene: Phaser.Scene, sound: Clip) {
  if (
    scene.sound.locked ||
    scene.sound.gameLostFocus ||
    scene.game.isPaused ||
    document.hidden
  )
    return false;
  if (scene.sound instanceof Phaser.Sound.WebAudioSoundManager)
    return scene.sound.context.state === "running";
  // В HTML5 Audio отдельные файлы могут разблокироваться в разные кадры.
  return (
    sound instanceof Phaser.Sound.HTML5AudioSound &&
    sound.tags[0].dataset.locked !== "true"
  );
}

function stopOnBlur(scene: Phaser.Scene, stop: () => void) {
  const events = scene.game.events;
  events.on(Phaser.Core.Events.BLUR, stop);
  events.on(Phaser.Core.Events.HIDDEN, stop);
  return () => {
    events.off(Phaser.Core.Events.BLUR, stop);
    events.off(Phaser.Core.Events.HIDDEN, stop);
    stop();
  };
}

export function createOneShot(
  scene: Phaser.Scene,
  keys: string[],
  volume: number,
) {
  const clips = keys
    .map((key) => addClip(scene, key))
    .filter((clip) => clip !== undefined);
  let previous: Clip | undefined;
  let deadline = 0;

  function play() {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, play);
    if (performance.now() > deadline) return;
    const available = clips.filter(
      (clip) => (clips.length === 1 || clip !== previous) && ready(scene, clip),
    );
    if (!available.length) {
      scene.events.once(Phaser.Scenes.Events.POST_UPDATE, play);
      return;
    }
    const next = Phaser.Utils.Array.GetRandom(available);
    if (previous?.isPlaying) previous.stop();
    if (next.play({ volume })) previous = next;
  }
  function stop() {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, play);
    if (previous?.isPlaying || previous?.isPaused) previous.stop();
  }
  const cleanup = stopOnBlur(scene, stop);
  return {
    stop,
    play() {
      if (!clips.length) return;
      // Первый жест может предшествовать разблокировке Phaser на несколько кадров.
      deadline = performance.now() + UNLOCK_WAIT_MS;
      play();
    },
    destroy() {
      cleanup();
      for (const clip of clips) scene.sound.remove(clip);
    },
  };
}

export function createToggleSound(
  scene: Phaser.Scene,
  name: "chest" | "fridge",
  volume: number,
) {
  const opening = createOneShot(scene, [`${name}-open`], volume);
  const closing = createOneShot(scene, [`${name}-close`], volume);
  function stop() {
    opening.stop();
    closing.stop();
  }
  const camera = scene.cameras.main;
  camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_START, stop);
  return {
    play(open: boolean) {
      stop();
      (open ? opening : closing).play();
    },
    destroy() {
      camera.off(Phaser.Cameras.Scene2D.Events.FADE_OUT_START, stop);
      opening.destroy();
      closing.destroy();
    },
  };
}

export function createLoop(
  scene: Phaser.Scene,
  key: string,
  volume: number,
  fadeInMs = 0,
  fadeOutMs = 0,
) {
  const clip = addClip(scene, key);
  let level = 0;
  let goal = 0;
  let remainingMs = 0;

  function stop() {
    level = 0;
    goal = 0;
    remainingMs = 0;
    if (clip?.isPlaying || clip?.isPaused) clip.stop();
  }
  const cleanup = stopOnBlur(scene, stop);
  return {
    stop,
    update(target: number, delta: number) {
      if (!clip || (target === 0 && goal === 0 && level === 0)) return;
      if (!ready(scene, clip)) {
        stop();
        return;
      }
      // При смене цели начинаем переход с текущей громкости, не трогая позицию звука.
      if (target !== goal) {
        goal = target;
        remainingMs = goal > level ? fadeInMs : fadeOutMs;
      }
      if (level === goal && clip.isPlaying) return;
      level =
        delta >= remainingMs
          ? goal
          : Phaser.Math.Linear(level, goal, delta / remainingMs);
      remainingMs = Math.max(0, remainingMs - delta);
      if (level === 0) stop();
      else if (!clip.isPlaying)
        clip.play({ loop: true, volume: volume * level });
      else clip.setVolume(volume * level);
    },
    destroy() {
      cleanup();
      if (clip) scene.sound.remove(clip);
    },
  };
}
