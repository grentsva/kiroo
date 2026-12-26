export const GAME_WIDTH = 1024;
export const GAME_HEIGHT = 768;
export const RENDER_SCALE = 2;

const MAX_ASPECT = 22 / 9;
export const BACKGROUND_WIDTH = Math.ceil(GAME_HEIGHT * MAX_ASPECT);

export function renderWidth(width: number, height: number) {
  const aspect = Math.min(width / height, MAX_ASPECT);
  return Math.round(Math.max(GAME_WIDTH, GAME_HEIGHT * aspect) * RENDER_SCALE);
}
