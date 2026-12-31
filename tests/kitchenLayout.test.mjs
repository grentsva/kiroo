import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { kitchenLayers } from "../src/scenes/kitchenLayout.ts";

test("Край пейзажа полностью скрыт под рамой окна", async () => {
  assert.deepEqual(kitchenLayers["garden-day"], kitchenLayers["window-frame"]);
  const alpha = (name) =>
    sharp(`public/assets/rooms/kitchen/${name}.webp`)
      .extractChannel("alpha")
      .raw()
      .toBuffer({ resolveWithObject: true });
  const frame = await alpha("window-frame");
  const { data, info } = await alpha("garden-day");
  assert.equal(info.width, frame.info.width);
  assert.equal(info.height, frame.info.height);
  assert.ok(data.includes(255));
  const offsets = [-1, 1, -info.width, info.width];
  for (let i = 0; i < data.length; i++) {
    if (data[i] && offsets.some((offset) => !data[i + offset])) {
      assert.ok(frame.data[i] >= 250, `Виден край пейзажа в пикселе ${i}`);
    }
  }
});
