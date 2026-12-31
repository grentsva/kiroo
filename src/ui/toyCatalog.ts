const VISIBLE_TILES = 3.5;
export const TILE_STEP = 140;
export const VIEW_WIDTH = VISIBLE_TILES * TILE_STEP;

const TAP_SLOP = 10;
export type CatalogGesture = "tap" | "scroll" | "vertical" | "drag";

export function catalogGesture(
  gesture: CatalogGesture,
  dx: number,
  dy: number,
  rowOffset: number,
): CatalogGesture {
  if (gesture === "scroll" || gesture === "drag") return gesture;
  if (gesture === "tap") {
    if (Math.hypot(dx, dy) <= TAP_SLOP) return "tap";
    if (Math.abs(dx) >= Math.abs(dy)) return "scroll";
  }
  return Math.abs(rowOffset) > TILE_STEP / 2 ? "drag" : "vertical";
}

export function catalogLayout(count: number) {
  const width = count * TILE_STEP;
  const maxOffset = Math.max(0, width - VIEW_WIDTH);
  const pages = Math.max(1, Math.ceil(width / VIEW_WIDTH));
  const margin = Math.max(0, (VIEW_WIDTH - width) / 2);
  return {
    pages,
    margin,
    clamp: (offset: number) => Math.min(maxOffset, Math.max(0, offset)),
    page: (offset: number) =>
      maxOffset ? Math.round((offset / maxOffset) * (pages - 1)) : 0,
    indexAt(x: number, offset: number) {
      if (x < 0 || x >= VIEW_WIDTH) return;
      const index = Math.floor((x + offset - margin) / TILE_STEP);
      if (index >= 0 && index < count) return index;
    },
  };
}
