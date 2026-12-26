import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { posix, resolve } from "node:path";
import test from "node:test";
import sharp from "sharp";

const root = resolve(import.meta.dirname, "..");
const source = await readFile(resolve(root, "face-layout.json"), "utf8");
const { canvas, assets } = JSON.parse(source);

test("Ключи и пути слоёв не конфликтуют", () => {
  // JSON.parse оставляет только последнее значение повторяющегося ключа.
  const keys = new Set();
  for (const [, key] of source.matchAll(/"([^"]+)"\s*:\s*\{/g)) {
    assert.ok(!keys.has(key), "Повтор ключа: " + key);
    keys.add(key);
  }

  const reserved = new Set([
    "living-room",
    "cat",
    "cat-tail",
    "iris",
    "pupil",
    "highlight",
    "ball",
    "spray",
    "mouse-body",
    "mouse-key",
  ]);
  const paths = new Set(["characters/cat/cat-base.png"]);
  for (const [key, { path }] of Object.entries(assets)) {
    assert.ok(!reserved.has(key), "Ключ уже используется сценой: " + key);
    assert.match(path, /\.png$/);
    const normalized = posix.normalize(path).toLowerCase();
    assert.ok(!paths.has(normalized), "Повтор пути: " + path);
    paths.add(normalized);
  }
});

test("Исходные PNG и готовые WebP соответствуют размерам макета", async () => {
  const base = { path: "characters/cat/cat-base.png", ...canvas };
  for (const { path, width, height } of [base, ...Object.values(assets)]) {
    for (const [dir, format] of [
      ["art", "png"],
      ["public", "webp"],
    ]) {
      const file = resolve(
        root,
        dir,
        "assets",
        path.replace(/\.png$/, "." + format),
      );
      const image = await sharp(file).metadata();
      assert.equal(image.format, format, file);
      assert.deepEqual([image.width, image.height], [width, height], file);
    }
  }
});
