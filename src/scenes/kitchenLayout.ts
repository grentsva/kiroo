// Центр нижней кромки и ширина в координатах мира. Порядок задаёт наложение.
const windowFrame = { x: 426, y: 323, width: 314 };
const unit = { x: 596, y: 590, width: 750 };
// Середина между конфорками в исходном PNG гарнитура.
const hobX = unit.x + (692 / 854 - 0.5) * unit.width;

export const fridgePosition = { x: 0, y: 608 };
export const kitchenLayers = {
  "garden-day": windowFrame,
  "window-frame": windowFrame,
  curtains: { ...windowFrame, width: windowFrame.width * 1.09 },
  "kitchen-unit": unit,
  "range-hood": { x: hobX, y: 222, width: 242 },
  "utensil-rail": { x: 657, y: 309, width: 110 },
  "flower-vase": { x: 559, y: 371, width: 85 },
  "cat-picture": { x: 128, y: 151, width: 78 },
  "shelf-long": { x: 1182, y: 210, width: 302 },
  "trailing-plant": { x: 1059, y: 275, width: 106 },
  "heart-jar": { x: 1170, y: 180, width: 60 },
  "cookie-jar": { x: 1250, y: 180, width: 67 },
  "flower-picture": { x: 1205, y: 397, width: 95 },
  "shelf-short": { x: -184, y: 224, width: 205 },
  books: { x: -183, y: 190, width: 77 },
  "floor-plant": { x: -196, y: 595, width: 133 },
};
