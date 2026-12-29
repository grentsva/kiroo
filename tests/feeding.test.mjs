import assert from "node:assert/strict";
import test from "node:test";
import { feedingPose } from "../src/characters/cat/feeding.ts";

test("После укуса идут три жевательных цикла, облизывание и улыбка", () => {
  const mouth = (ms) => feedingPose(true, ms)?.mouth;

  assert.equal(mouth(249), "eating");

  for (const start of [250, 850, 1450]) {
    assert.equal(mouth(start), "closed");
    assert.equal(mouth(start + 299), "closed");
    assert.equal(mouth(start + 300), "chewing");
    assert.equal(mouth(start + 599), "chewing");

    assert.ok(feedingPose(true, start + 150).mouthY > 0);
    assert.ok(feedingPose(true, start + 450).mouthY < 0);
  }

  assert.equal(mouth(2050), "licking");
  assert.equal(mouth(2699), "licking");
  assert.equal(mouth(2700), "closed");
  assert.equal(mouth(3299), "closed");

  assert.equal(feedingPose(true, 3300), undefined);
  assert.equal(feedingPose(true, 9000), undefined);
});

test("При отказе котик качается в обе стороны и заканчивает через 800 мс", () => {
  assert.equal(feedingPose(false, 0).sway, 0);
  assert.ok(feedingPose(false, 160).sway > 0);
  assert.ok(feedingPose(false, 320).sway < 0);
  assert.equal(feedingPose(false, 799).mouth, "closed");
  assert.equal(feedingPose(false, 800), undefined);
});
