import assert from "node:assert/strict";
import test from "node:test";
import { CatAnger } from "../src/characters/cat/CatAnger.ts";

test("Завершение серии при смене комнаты сохраняет стадию и остаток времени", () => {
  const anger = sulkingCat();
  for (const [stage, duration] of [
    ["sulking", 6000],
    ["furious", 3000],
    ["angry", 2000],
  ]) {
    anger.update(700, false);
    anger.endSeries();
    assert.equal(anger.stage, stage);
    anger.update(duration - 701, false);
    assert.equal(anger.stage, stage);
    anger.update(1, false);
    assert.notEqual(anger.stage, stage);
  }
});

test("Кулдаун ворчания продолжается после выхода из комнаты", () => {
  const anger = sulkingCat();
  assert.equal(anger.tryGrumble(), true);
  anger.update(750, false);
  anger.endSeries();
  assert.equal(anger.tryGrumble(), false);
  anger.update(1249, false);
  assert.equal(anger.tryGrumble(), false);
  anger.update(1, false);
  assert.equal(anger.tryGrumble(), true);
  anger.update(4000, false);
  assert.equal(anger.tryGrumble(), false);
});

function sulkingCat(interval = 3000) {
  const anger = new CatAnger();
  assert.equal(anger.hit(false), "angry");
  anger.update(interval, false);
  assert.equal(anger.stage, undefined);
  assert.equal(anger.hit(true), "furious");
  anger.update(interval, false);
  assert.equal(anger.stage, "angry");
  assert.equal(anger.hit(true), "sulking");
  return anger;
}

test("Непрерывная струя усиливает реакцию до границы допуска и продлевает обиду без звука", () => {
  for (const interval of [3000, 3200, 3400]) {
    const anger = sulkingCat(interval);
    anger.update(interval, false);
    assert.equal(anger.hit(true), undefined);
    anger.update(5999, false);
    assert.equal(anger.stage, "sulking");
    anger.update(1, false);
    assert.equal(anger.stage, "furious");
  }
});

test("Просроченная или прерванная серия не усиливает завершившуюся реакцию", () => {
  for (const [ms, continuous] of [
    [3401, true],
    [3000, false],
    [100000, true],
  ]) {
    const anger = new CatAnger();
    anger.hit(false);
    anger.update(ms, false);
    assert.equal(anger.hit(continuous), "angry");
  }
  const anger = new CatAnger();
  anger.hit(false);
  anger.hit(false);
  anger.update(3401, false);
  assert.equal(anger.hit(true), "furious");
});

test("Поглаживание прерывает серию и втрое ускоряет Angry", () => {
  const anger = new CatAnger();
  anger.hit(false);
  anger.update(666, true);
  assert.equal(anger.stage, "angry");
  anger.update(1, true);
  assert.equal(anger.stage, undefined);
  anger.update(2333, false);
  assert.equal(anger.hit(true), "angry");
});

test("Полное естественное успокоение занимает 11000 мс", () => {
  const anger = sulkingCat();
  for (const [ms, stage] of [
    [6000, "sulking"],
    [3000, "furious"],
    [2000, "angry"],
  ]) {
    anger.update(ms - 1, false);
    assert.equal(anger.stage, stage);
    anger.update(1, false);
  }
  assert.equal(anger.stage, undefined);
});

test("Поглаживание ускоряет успокоение только после окончания обиды", () => {
  const anger = sulkingCat();
  anger.update(5999, true);
  assert.equal(anger.stage, "sulking");
  anger.update(1000, true);
  assert.equal(anger.stage, "furious");
  anger.update(1, true);
  assert.equal(anger.stage, "angry");
});

test("Длинный кадр учитывает несколько стадий и смену скорости", () => {
  const anger = sulkingCat();
  anger.update(7500, true);
  assert.equal(anger.stage, "angry");
  anger.update(499, false);
  assert.equal(anger.stage, "angry");
  anger.update(1, false);
  assert.equal(anger.stage, undefined);
  const other = sulkingCat();
  other.update(11000, false);
  assert.equal(other.stage, undefined);
});

test("Попадания между усилениями сохраняют Angry и Furious без отката и звука", () => {
  const anger = new CatAnger();
  assert.equal(anger.hit(false), "angry");
  for (const [stage, next] of [
    ["angry", "furious"],
    ["furious", "sulking"],
  ]) {
    for (let elapsed = 400; elapsed < 3000; elapsed += 400) {
      anger.update(400, false);
      assert.equal(anger.stage, stage);
      assert.equal(anger.hit(true, false), undefined);
      assert.equal(anger.stage, stage);
    }
    anger.update(199, false);
    assert.equal(anger.hit(true, false), undefined);
    assert.equal(anger.stage, stage);
    anger.update(401, false);
    assert.equal(anger.stage, stage);
    assert.equal(anger.hit(true), next);
  }
});

test("Одиночное попадание и дальнейшее распыление мимо не удерживают Angry", () => {
  const anger = new CatAnger();
  anger.hit(false);
  // При промахах время идёт без новых контактов с силуэтом.
  anger.update(1999, false);
  assert.equal(anger.stage, "angry");
  anger.update(1, false);
  assert.equal(anger.stage, undefined);
  assert.equal(anger.hit(true, false), undefined);
  assert.equal(anger.stage, undefined);
});

test("После прекращения попаданий Furious успокаивается от последнего контакта", () => {
  const anger = new CatAnger();
  anger.hit(false);
  anger.update(3000, false);
  anger.hit(true);
  anger.update(1200, false);
  anger.hit(true, false);
  anger.update(2999, false);
  assert.equal(anger.stage, "furious");
  anger.update(1, false);
  assert.equal(anger.stage, "angry");
  anger.update(2000, false);
  assert.equal(anger.stage, undefined);
});

test("Поглаживание прерывает поддержку реакции до следующего разрешённого попадания", () => {
  const anger = new CatAnger();
  anger.hit(false);
  anger.update(400, false);
  anger.hit(true, false);
  anger.update(500, true);
  anger.hit(true, false);
  anger.update(500, false);
  assert.equal(anger.stage, undefined);
  anger.update(1600, false);
  assert.equal(anger.hit(true), "angry");
});
