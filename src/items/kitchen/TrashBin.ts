import type Phaser from "phaser";

const CLOSED = "kitchen-trash-bin-closed";
const OPEN = "kitchen-trash-bin-open";
const WIDTH = 144;
const MARGIN = 32;
const BASE_Y = 710;
// В открытом PNG корпус сдвинут на 16 пикселей влево при ширине 508.
const SHIFT = (WIDTH * 16) / 508;
const RIM_HEIGHT = (WIDTH * (862 - 388)) / 508;
const OPEN_RADIUS = 120;
const CLOSE_RADIUS = OPEN_RADIUS + 12;
const HALF_OPENING = 52;
const ABOVE_RIM = 54;
const BELOW_RIM = 10;

export function createTrashBin(scene: Phaser.Scene, onToggle: () => void) {
  const view = scene.add.image(0, 0, CLOSED).setOrigin(0.5, 1);
  view.setScale(WIDTH / view.width);
  const rim = { x: 0, y: 0 };

  function setOpen(open: boolean) {
    const key = open ? OPEN : CLOSED;
    if (view.texture.key !== key) {
      view.setTexture(key);
      onToggle();
    }
    view.x = rim.x + (open ? SHIFT : 0);
  }

  return {
    place(safe: Phaser.Geom.Rectangle) {
      rim.x = safe.right - MARGIN - WIDTH / 2;
      view.y = Math.min(BASE_Y, safe.bottom - MARGIN);
      rim.y = view.y - RIM_HEIGHT;
      setOpen(false);
    },
    follow(x: number, y: number) {
      const radius = view.texture.key === OPEN ? CLOSE_RADIUS : OPEN_RADIUS;
      setOpen(Math.hypot(x - rim.x, y - rim.y) <= radius);
    },
    dropTarget(x: number, y: number) {
      // Центр порции может быть над краем, пока её нижняя часть касается отверстия.
      if (
        Math.abs(x - rim.x) <= HALF_OPENING &&
        y >= rim.y - ABOVE_RIM &&
        y <= rim.y + BELOW_RIM
      ) {
        return { x: rim.x, y: rim.y + BELOW_RIM };
      }
    },
    close: () => setOpen(false),
  };
}
