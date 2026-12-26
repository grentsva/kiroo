import type { AngerStage } from "./CatAnger";
import type Phaser from "phaser";
import faceLayout from "../../../face-layout.json";
import type {
  PetActivity,
  PetEyeState,
  PetMouthState,
  PetState,
} from "../shared/PetState";

export function createFacePart(
  cat: Phaser.GameObjects.Container,
  initial: keyof typeof faceLayout.assets,
) {
  const image = cat.scene.add.image(0, 0, initial);
  cat.add(image);
  function show(key: keyof typeof faceLayout.assets) {
    const { displayOriginX, displayOriginY } = faceLayout.assets[key];
    image.setTexture(key).setDisplayOrigin(displayOriginX, displayOriginY);
  }
  show(initial);
  return (key: keyof typeof faceLayout.assets) => {
    if (image.texture.key !== key) show(key);
  };
}

export function createCatExpression(cat: Phaser.GameObjects.Container) {
  const brows = createFacePart(cat, "cat-brows-neutral");
  const mouth = createFacePart(cat, "cat-mouth-closed");

  return function update(
    emotion: PetState["emotion"],
    activity: PetActivity,
    watching: boolean,
    angry: AngerStage | undefined,
  ): PetEyeState | AngerStage {
    if (angry) {
      brows(`cat-brows-${angry}`);
      mouth(`cat-mouth-${angry}`);
      return angry;
    }
    const atRest = activity === "idle" && !watching;
    const bored = atRest && emotion === "bored";
    const petting = activity === "petting";
    const smile: PetMouthState = bored
      ? "bored"
      : petting || (atRest && emotion === "content")
        ? "closed"
        : "open";
    brows(bored ? "cat-brows-bored" : "cat-brows-neutral");
    mouth(`cat-mouth-${smile}`);
    return petting ? "closed" : bored ? "bored" : "open";
  };
}
