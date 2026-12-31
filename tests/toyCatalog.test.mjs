import assert from "node:assert/strict";
import test from "node:test";
import {
  catalogGesture,
  catalogLayout,
  TILE_STEP,
  VIEW_WIDTH,
} from "../src/ui/toyCatalog.ts";

test("Дрожание пальца не отменяет выбор, свайп блокирует вытягивание", () => {
  const tap = catalogGesture("tap", 5, 6, 72);
  assert.equal(tap, "tap");
  const swipe = catalogGesture(tap, -35, 11, 20);
  assert.equal(swipe, "scroll");
  assert.equal(catalogGesture(swipe, 2, 130, 140), "scroll");
});

test("Перенос начинается только за краем ряда и сохраняется при возврате", () => {
  for (const sign of [-1, 1]) {
    const vertical = catalogGesture(
      "tap",
      6,
      sign * 20,
      (sign * TILE_STEP) / 2,
    );
    assert.equal(vertical, "vertical");
    const drag = catalogGesture(
      vertical,
      10,
      sign * 27,
      sign * (TILE_STEP / 2 + 7),
    );
    assert.equal(drag, "drag");
    assert.equal(catalogGesture(drag, 200, 0, 0), "drag");
  }
});

test("Две игрушки центрируются, пустые поля не выбирают игрушку", () => {
  const layout = catalogLayout(2);
  assert.equal(layout.pages, 1);
  assert.equal(layout.clamp(100), 0);
  assert.equal(layout.indexAt(0, 0), undefined);
  assert.equal(layout.indexAt(VIEW_WIDTH / 2 - 1, 0), 0);
  assert.equal(layout.indexAt(VIEW_WIDTH / 2, 0), 1);
  assert.equal(layout.indexAt(VIEW_WIDTH - 1, 0), undefined);
});

test("Половина четвёртой ячейки видна, крайние позиции и страницы учитывают остаток", () => {
  for (const [count, pages] of [
    [4, 2],
    [7, 2],
    [8, 3],
  ]) {
    const layout = catalogLayout(count);
    assert.equal(layout.pages, pages);
    assert.equal(layout.clamp(-1), 0);
    const end = layout.clamp(Infinity);
    assert.equal(end, (count - 3.5) * TILE_STEP);
    assert.equal(layout.indexAt(VIEW_WIDTH - 1, 0), 3);
    assert.equal(layout.indexAt(VIEW_WIDTH - 1, end), count - 1);
    assert.equal(layout.indexAt(VIEW_WIDTH, end), undefined);
    assert.equal(layout.page(0), 0);
    assert.equal(layout.page(end), pages - 1);
  }
});
