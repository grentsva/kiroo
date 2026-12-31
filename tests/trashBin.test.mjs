import assert from "node:assert/strict";
import test from "node:test";
import { createTrashBin } from "../src/items/kitchen/TrashBin.ts";
import {
  GAME_WIDTH,
  RENDER_SCALE,
  renderWidth,
} from "../src/config/gameSize.ts";

function setup() {
  const view = {
    width: 288,
    texture: {},
    setOrigin() {
      return this;
    },
    setScale(scale) {
      this.displayWidth = this.width * scale;
    },
    setTexture(key) {
      this.texture.key = key;
    },
  };
  const bin = createTrashBin({ add: { image: () => view } });
  bin.place({ right: GAME_WIDTH, bottom: 768 });
  return { bin, view };
}

test("Урна открывается заранее, принимает еду только над краем и закрывается при удалении", () => {
  const { bin, view } = setup();
  const x = view.x;
  const y = view.y - 134;
  bin.follow(x - 90, y);
  assert.equal(view.texture.key, "kitchen-trash-bin-open");
  assert.equal(bin.dropTarget(x - 90, y), undefined);
  assert.equal(bin.dropTarget(x, y + 30), undefined);
  assert.equal(bin.dropTarget(x, y - 80), undefined);
  const target = bin.dropTarget(x, y - 35);
  assert.equal(target.x, x);
  assert.ok(target.y > y);
  bin.follow(GAME_WIDTH / 2, y);
  assert.equal(view.texture.key, "kitchen-trash-bin-closed");
  assert.equal(view.x, x);
});

test("После resize урна закрыта и обе текстуры помещаются в безопасной области", () => {
  const { bin, view } = setup();
  for (const [w, h] of [
    [4, 3],
    [16, 9],
    [22, 9],
  ]) {
    const width = renderWidth(w, h) / RENDER_SCALE;
    const right = (GAME_WIDTH + width) / 2 - 64;
    bin.place({ right, bottom: 700 });
    assert.equal(view.texture.key, "kitchen-trash-bin-closed");
    assert.ok(view.y <= 700);
    const x = view.x;
    const y = view.y - 134;
    assert.ok(x + view.displayWidth / 2 <= right);
    assert.ok(x - view.displayWidth / 2 > GAME_WIDTH / 2 + 160);
    bin.follow(x, y);
    assert.equal(view.texture.key, "kitchen-trash-bin-open");
    assert.ok(view.x + view.displayWidth / 2 <= right);
    assert.ok(bin.dropTarget(x, y));
  }
});
