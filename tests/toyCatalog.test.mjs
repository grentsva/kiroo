import assert from "node:assert/strict";
import test from "node:test";
import { catalogLayout, TILE_STEP, VIEW_WIDTH } from "../src/ui/toyCatalog.ts";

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
