type Point = [number, number];

export interface LozengeShape {
  // Pulls the path in from the box's edges, so a stroke twice this wide stays inside.
  inset?: number;
  // How far each side slopes in, as a fraction of the height.
  depth?: number;
  // How round the shoulders are, as a fraction of the height.
  shoulder?: number;
  // How long the curve is where a side bends to meet its point's line, and
  // how far the point reaches past the slope, as fractions of the height.
  tip?: number;
  flare?: number;
}

// The outline of a lozenge `width` × `height`, as an SVG path: a bar whose
// sides slope in to a point at each end. The shoulders are rounded, and each
// side bends out to arrive level at its point, so the line leading off the
// point continues the curve, as on the show.
export function lozengePath(
  width: number,
  height: number,
  { inset = 0, depth = 0.45, shoulder = 0.22, tip = 0.2, flare = 0.05 }: LozengeShape = {},
): string {
  const top = inset;
  const bottom = height - inset;
  const middle = height / 2;
  const left = inset;
  const right = width - inset;
  const stretch = flare * height;
  // Never let the points cross in a box narrower than its two points.
  const reach = Math.min(depth * height, Math.max(0, (right - left) / 2 - stretch));

  // Where the sides would meet, and where the points really are.
  const aimLeft: Point = [left + stretch, middle];
  const aimRight: Point = [right - stretch, middle];
  const pointLeft: Point = [left, middle];
  const pointRight: Point = [right, middle];
  const topLeft: Point = [left + stretch + reach, top];
  const topRight: Point = [right - stretch - reach, top];
  const bottomRight: Point = [right - stretch - reach, bottom];
  const bottomLeft: Point = [left + stretch + reach, bottom];

  const toward = (from: Point, to: Point, distance: number): Point => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const t = length ? Math.min(distance / length, 0.5) : 0;
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  };
  const p = ([x, y]: Point) => `${round2(x)} ${round2(y)}`;

  const round = shoulder * height;
  const bend = tip * height;
  const corner = (at: Point, from: Point, to: Point) =>
    `L ${p(toward(at, from, round))} Q ${p(at)} ${p(toward(at, to, round))}`;
  // Leaves the side along its slope and arrives at the point level, heading
  // out; then the same back to the next side.
  const point = (aim: Point, actual: Point, from: Point, to: Point) => {
    const level: Point = [aim[0] + (aim[0] - actual[0]) * 0.5, actual[1]];
    const into = toward(aim, from, bend);
    const out = toward(aim, to, bend);
    return [
      `L ${p(into)}`,
      `C ${p(toward(into, aim, bend * 0.55))} ${p(level)} ${p(actual)}`,
      `C ${p(level)} ${p(toward(out, aim, bend * 0.55))} ${p(out)}`,
    ].join(" ");
  };

  return [
    `M ${p(toward(topLeft, topRight, round))}`,
    corner(topRight, topLeft, aimRight),
    point(aimRight, pointRight, topRight, bottomRight),
    corner(bottomRight, aimRight, bottomLeft),
    corner(bottomLeft, bottomRight, aimLeft),
    point(aimLeft, pointLeft, bottomLeft, topLeft),
    corner(topLeft, aimLeft, topRight),
    "Z",
  ].join(" ");
}

const round2 = (value: number) => Math.round(value * 100) / 100;
