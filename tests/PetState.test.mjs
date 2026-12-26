import assert from "node:assert/strict";
import test from "node:test";
import { PetState } from "../src/characters/shared/PetState.ts";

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
