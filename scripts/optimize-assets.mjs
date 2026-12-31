import { mkdir, readdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import sharp from "sharp";
import faceLayout from "../face-layout.json" with { type: "json" };

// Ключ задаёт путь WebP, input — путь оригинала, если имена различаются.
const assets = {
  "ui/fridge/button-close": {},
  "ui/fridge/page-dot-active": {},
  "ui/fridge/page-dot": {},
  "ui/fridge/panel": {},
  "ui/fridge/tile-normal": {},
  "rooms/kitchen/wall": {},
  "rooms/kitchen/floor": {},
  "rooms/kitchen/baseboard": {},
  "rooms/kitchen/window-frame": { width: 800 },
  "rooms/kitchen/curtains": { width: 800 },
  "rooms/kitchen/kitchen-unit": {},
  "rooms/kitchen/range-hood": {},
  "rooms/kitchen/shelf-long": {},
  "rooms/kitchen/shelf-short": {},
  "rooms/kitchen/trailing-plant": {},
  "rooms/kitchen/heart-jar": {},
  "rooms/kitchen/cookie-jar": {},
  "rooms/kitchen/books": {},
  "rooms/kitchen/flower-vase": {},
  "rooms/kitchen/utensil-rail": {},
  "rooms/kitchen/floor-plant": {},
  "rooms/kitchen/cat-picture": {},
  "rooms/kitchen/flower-picture": {},
  "rooms/kitchen/trash-bin-closed": { width: 288 },
  "rooms/kitchen/trash-bin-open": { width: 288 },
  "rooms/kitchen/garden-day": {
    crop: [302, 0, 1160, 825],
    width: 800,
    quality: 94,
    // Контур проходит внутри деревянной части арки window-frame.
    mask: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="569">
      <path d="M64 511 V200 C144 -22 656 -22 736 200 V511 Z"/>
    </svg>`),
  },
  "items/kitchen/fridge-closed": {},
  "items/kitchen/fridge-open": {},
  "items/kitchen/table": {},
  "items/food/apple": {},
  "items/food/banana": {},
  "items/food/carrot": {},
  "items/food/cheese": {},
  "items/food/chicken": {},
  "items/food/cupcake": {},
  "items/food/fish": {},
  "items/food/strawberry": {},
  "rooms/living-room/background": {
    input: "rooms/living-room/background-wide",
    quality: 94,
  },
  "characters/cat/cat-base": {},
  ...Object.fromEntries(
    Object.values(faceLayout.assets).map(({ path }) => [
      path.replace(/\.png$/, ""),
      {},
    ]),
  ),
  "characters/cat/eyes/cat-iris": { width: 96 },
  "characters/cat/eyes/cat-pupil": { width: 88 },
  "characters/cat/eyes/cat-eye-highlight": { width: 32 },
  // Внутри контура сохраняем исходную сетку пикселей для точных касаний.
  "characters/cat/tail/cat-tail": { crop: [360, 232, 520, 740] },
  "items/toy-box/toy-box-closed": {},
  "items/toy-box/toy-box-open": {},
  "ui/toy-box/button-close": {},
  "ui/toy-box/button-return": {},
  "ui/toy-box/emphasis-rays": {},
  "ui/toy-box/page-dot-active": {},
  "ui/toy-box/page-dot": {},
  "ui/toy-box/panel": {},
  "ui/toy-box/tile-normal": {},
  "ui/toy-box/tile-selected": {},
  "items/spray/spray": { crop: [269, 146, 628, 1076], width: 104 },
  "items/toys/car/car-body": {},
  "items/toys/car/car-wheel": {},
  "items/toys/ball/ball": { crop: [137, 146, 960, 960], width: 200 },
  "items/toys/mouse/mouse-body": { width: 256 },
  "items/toys/mouse/mouse-key": { width: 92 },
};

function report(name, before, after) {
  const saving = (1 - after / before) * 100;
  console.log(
    `${name}: ${(before / 1024).toFixed(2)} → ${(after / 1024).toFixed(2)} КиБ, ` +
      (after > before
        ? `увеличение на ${(-saving).toFixed(2)}%`
        : `экономия ${saving.toFixed(2)}%`),
  );
}

const outputDir = resolve(import.meta.dirname, "../public/assets");
const expected = new Set();
let inputBytes = 0;
let outputBytes = 0;
let inputPixels = 0;
let outputPixels = 0;
for (const [
  name,
  { input = name, crop, width, quality, mask },
] of Object.entries(assets)) {
  const original = await readFile(
    resolve(import.meta.dirname, "../art/assets", input + ".png"),
  );
  const output = resolve(outputDir, name + ".webp");
  expected.add(output);
  const image = sharp(original);
  const source = await image.metadata();
  if (crop) {
    const [left, top, width, height] = crop;
    image.extract({ left, top, width, height });
  }
  if (width) image.resize({ width, withoutEnlargement: true });
  if (mask) image.composite([{ input: mask, blend: "dest-in" }]);
  await mkdir(dirname(output), { recursive: true });
  const result = await image
    .webp(
      quality
        ? { quality, alphaQuality: 100, smartSubsample: true }
        : { lossless: true },
    )
    .toFile(output);
  report(
    `${name}.webp (${source.width}×${source.height} → ${result.width}×${result.height})`,
    original.length,
    result.size,
  );
  inputBytes += original.length;
  outputBytes += result.size;
  inputPixels += source.width * source.height;
  outputPixels += result.width * result.height;
}
report("Всего графики", inputBytes, outputBytes);
report("Декодированные текстуры RGBA", inputPixels * 4, outputPixels * 4);

for (const file of await readdir(outputDir, {
  recursive: true,
  withFileTypes: true,
})) {
  if (!file.isFile() || !/\.webp$/i.test(file.name)) continue;
  const path = resolve(file.parentPath, file.name);
  if (!expected.has(path)) console.warn("Незарегистрированный WebP:", path);
}
