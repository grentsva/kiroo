import assert from "node:assert/strict";
import test from "node:test";
import { PetState } from "../src/characters/shared/PetState.ts";

test("Сытость начинается с 60 и снижается за полные минуты активной игры", () => {
  const pet = new PetState();
  assert.equal(pet.satiety, 60);
  pet.update(59_999, false);
  assert.equal(pet.satiety, 60);
  pet.update(1, false);
  assert.equal(pet.satiety, 59);
  pet.update(7 * 60_000 + 42_000, false);
  assert.equal(pet.satiety, 52);
  pet.update(18_000, false);
  assert.equal(pet.satiety, 51);
});

test("Длинный кадр не снижает сытость ниже 30 и не создаёт долг после пополнения", () => {
  const pet = new PetState();
  pet.update(1000 * 60_000 + 500, false);
  assert.equal(pet.satiety, 30);
  pet.addSatiety(10);
  pet.update(59_499, false);
  assert.equal(pet.satiety, 40);
  pet.update(1, false);
  assert.equal(pet.satiety, 39);
});

test("Пополнение ограничено сотней и не меняет настроение или выражение", () => {
  const pet = new PetState();
  pet.addSatiety(15);
  assert.equal(pet.satiety, 75);
  for (const amount of [-1, NaN, Infinity]) pet.addSatiety(amount);
  assert.equal(pet.satiety, 75);
  pet.addSatiety(50);
  assert.equal(pet.satiety, 100);
  assert.equal(pet.mood, 33);
  assert.equal(pet.emotion, "bored");
  pet.onMouseFinish();
  pet.update(1000, true);
  assert.equal(pet.mood, 41);
  assert.equal(pet.satiety, 100);
});

test("Пороги эмоций и границы настроения", () => {
  const pet = new PetState();

  function check(mood, emotion) {
    assert.equal(pet.mood, mood);
    assert.equal(pet.emotion, emotion);
  }

  check(33, "bored");

  for (let i = 0; i < 8; i++) pet.onMouseFinish();
  check(81, "happy");

  pet.update(60_000, false);
  check(80, "happy");

  pet.update(60_000, false);
  check(79, "content");

  pet.update(39 * 60_000, false);
  check(40, "content");

  pet.update(60_000, false);
  check(39, "bored");

  pet.update(40 * 60_000, false);
  check(0, "bored");

  for (let i = 0; i < 17; i++) pet.onMouseFinish();
  check(100, "happy");

  pet.update(60_000, false);
  check(99, "happy");

  pet.onTap();
  check(100, "happy");

  pet.update(60_000, false);
  check(99, "happy");

  pet.onBallReaction();
  pet.onMouseFinish();
  pet.update(1000, true);
  check(100, "happy");
});

test("Награды за отдельные взаимодействия", () => {
  const pet = new PetState();

  pet.onTap();
  assert.equal(pet.mood, 35);

  pet.onBallReaction();
  assert.equal(pet.mood, 39);

  pet.onMouseFinish();
  assert.equal(pet.mood, 45);
});

test("Секунды поглаживания и минуты игры учитываются независимо", () => {
  const pet = new PetState();

  pet.update(700, true);
  pet.update(57_000, false);
  pet.update(299, true);
  assert.equal(pet.mood, 33);

  pet.update(1, true);
  assert.equal(pet.mood, 35);

  pet.update(1999, true);
  assert.equal(pet.mood, 37);

  pet.update(1, false);
  assert.equal(pet.mood, 36);

  pet.update(2001, true);
  assert.equal(pet.mood, 42);
});
