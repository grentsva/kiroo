const MAX_PULL = 180;
const DEAD_ZONE = 6;
export const MAX_SPEED = 920;
const TRAVEL_RATIO = 6;
// Максимум производной пути 12t(1-t)² при t = 1/3.
const PEAK = 16 / 9;

// Корпус нарисован носом влево. Знак задаёт отражение и направление оттягивания.
export function wallFacing(x: number, left: number, right: number) {
  return x <= left ? -1 : x >= right ? 1 : 0;
}

export function chargedPull(
  origin: number,
  target: number,
  left: number,
  right: number,
) {
  const distance = target - origin;
  const wall = wallFacing(origin, left, right);
  if (wall && distance * wall <= 0) return 0;
  return Math.max(-MAX_PULL, Math.min(distance, MAX_PULL));
}

export function windingDistance(previous: number, next: number) {
  return Math.max(
    0,
    Math.abs(next) - (previous * next > 0 ? Math.abs(previous) : 0),
  );
}

export function launch(x: number, pull: number, left: number, right: number) {
  const charge = Math.min(Math.abs(pull), MAX_PULL);
  if (charge < DEAD_ZONE) return;
  const end = Math.max(
    left,
    Math.min(right, x - Math.sign(pull) * charge * TRAVEL_RATIO),
  );
  const speed = MAX_SPEED * Math.sqrt(charge / MAX_PULL);
  if (end === x) return;
  return { start: x, end, duration: (1000 * PEAK * Math.abs(end - x)) / speed };
}

export function travel(t: number) {
  return t * t * (6 - 8 * t + 3 * t * t);
}
