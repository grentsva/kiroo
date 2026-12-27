const VISIBLE_TILES = 3.5;
export const TILE_STEP = 140;
export const VIEW_WIDTH = VISIBLE_TILES * TILE_STEP;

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
