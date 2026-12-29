import assert from "node:assert/strict";
import test from "node:test";
import { PetState } from "../src/characters/shared/PetState.ts";
import { FOODS } from "../src/items/kitchen/food.ts";
import { catalogLayout, VIEW_WIDTH } from "../src/ui/toyCatalog.ts";

test("Каталог холодильника даёт доступ ко всем продуктам в заданном порядке", () => {
  const layout = catalogLayout(FOODS.length);
  const seen = new Set();
  for (const offset of [0, layout.clamp(350), layout.clamp(Infinity)]) {
    for (let x = 0; x < VIEW_WIDTH; x++) {
      seen.add(FOODS[layout.indexAt(x, offset)].id);
    }
  }
  assert.deepEqual(
    [...seen],
    [
      "strawberry",
      "carrot",
      "apple",
      "banana",
      "cheese",
      "cupcake",
      "fish",
      "chicken",
    ],
  );
  assert.equal(seen.size, FOODS.length);
});

test("Каждый продукт пополняет только сытость на величину из баланса", () => {
  const gains = [5, 8, 10, 12, 12, 15, 20, 20];
  FOODS.forEach((food, index) => {
    const pet = new PetState();
    const before = pet.satiety;
    const mood = pet.mood;
    assert.equal(pet.addSatiety(food.satiety), true);
    assert.equal(pet.satiety, before + gains[index]);
    assert.equal(pet.mood, mood);
  });
});

test("Последняя порция может заполнить шкалу частично, следующая отклоняется", () => {
  const pet = new PetState();
  pet.addSatiety(39);
  assert.equal(pet.addSatiety(FOODS[0].satiety), true);
  assert.equal(pet.satiety, 100);
  assert.equal(pet.addSatiety(FOODS[0].satiety), false);
  assert.equal(pet.satiety, 100);
});
