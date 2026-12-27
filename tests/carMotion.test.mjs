import assert from "node:assert/strict";
import test from "node:test";
import {
  chargedPull,
  launch,
  travel,
  wallFacing,
  windingDistance,
} from "../src/items/toys/carMotion.ts";

for (const [wall, inward] of [
  [65, 1],
  [935, -1],
]) {
  test(`Разворот и повторный завод у ${inward === 1 ? "левой" : "правой"} стены`, () => {
    const { end } = launch(500, inward * 180, 65, 935);
    assert.equal(end, wall);
    assert.equal(wallFacing(end, 65, 935), -inward);
    const pull = (dx) => chargedPull(wall, wall + inward * dx, 65, 935);
    assert.equal(launch(wall, pull(0), 65, 935), undefined);
    assert.equal(launch(wall, pull(-5), 65, 935), undefined);
    assert.equal(launch(wall, pull(-50), 65, 935).end, wall + inward * 300);
    assert.equal(pull(50), 0);
    assert.equal(windingDistance(0, pull(50)), 0);
    assert.equal(launch(wall + inward * 50, pull(50), 65, 935), undefined);
    assert.equal(windingDistance(pull(-20), pull(-50)), 30);
    assert.equal(windingDistance(pull(-50), pull(-20)), 0);
    assert.equal(launch(wall, pull(-20), 65, 935).end, wall + inward * 120);
    assert.equal(windingDistance(pull(-20), pull(10)), 0);
    assert.equal(pull(10), 0);
    assert.equal(windingDistance(pull(10), pull(-15)), 15);
    assert.equal(windingDistance(pull(-170), pull(-250)), 10);
    assert.equal(windingDistance(pull(-250), pull(-300)), 0);
  });
}

test("Вдали от стен направление зависит от жеста, при пересечении начала звучит только новый завод", () => {
  assert.equal(chargedPull(500, 530, 65, 935), 30);
  assert.equal(chargedPull(500, 480, 65, 935), -20);
  assert.equal(windingDistance(30, -20), 20);
});

test("Оттягивание запускает машинку в обратную сторону с ограничением заряда", () => {
  const run = (pull) => launch(0, pull, -2000, 2000);
  assert.equal(run(5), undefined);
  assert.equal(run(50).end, -300);
  assert.equal(run(-50).end, 300);
  assert.deepEqual(run(180), run(500));
  assert.ok(
    Math.abs(run(50).end) / run(50).duration <
      Math.abs(run(180).end) / run(180).duration,
  );
});

test("Машинка плавно разгоняется и останавливается на границе без превышения скорости", () => {
  for (const sign of [-1, 1]) {
    const { start, end, duration } = launch(500, sign * 180, 65, 935);
    assert.equal(end, sign > 0 ? 65 : 935);
    assert.equal(travel(0), 0);
    assert.equal(travel(1), 1);
    let last = 0;
    for (let i = 1; i <= 1000; i++) {
      const next = travel(i / 1000);
      const speed = ((next - last) * Math.abs(end - start) * 1e6) / duration;
      assert.ok(speed >= 0 && speed <= 920);
      if (i === 1 || i === 1000) assert.ok(speed < 4);
      last = next;
    }
  }
});
