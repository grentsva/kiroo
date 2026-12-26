import assert from "node:assert/strict";
import test from "node:test";
import { RENDER_SCALE, renderWidth } from "../src/config/gameSize.ts";

test("Для 4:3 и более узких экранов сохраняется минимальная ширина", () => {
  assert.equal(renderWidth(1024, 768), 1024 * RENDER_SCALE);
  assert.equal(renderWidth(768, 1024), 1024 * RENDER_SCALE);
});

test("Ширина буфера для 16:10, 16:9 и широкого смартфона", () => {
  assert.equal(renderWidth(1280, 800), 2458);
  assert.equal(renderWidth(1920, 1080), 2731);
  assert.equal(renderWidth(844, 390), 3324);
});

test("Расширение мира ограничено соотношением 22:9", () => {
  assert.equal(renderWidth(2200, 900), 3755);
  assert.equal(renderWidth(3200, 900), 3755);
});

test("Дробная ширина округляется после применения RENDER_SCALE", () => {
  assert.equal(renderWidth(1200.25, 768), Math.round(1200.25 * RENDER_SCALE));
  assert.equal(renderWidth(1200.24, 768), Math.round(1200.24 * RENDER_SCALE));
});
