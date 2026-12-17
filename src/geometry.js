export function polygonArea(points) {
  if (points.length < 3) return 0;
  // Translate to the first vertex to reduce cancellation with large coordinates.
  const [ox, oy] = points[0];
  return (
    Math.abs(
      points.reduce((sum, p, i) => {
        const q = points[(i + 1) % points.length];
        return sum + (p[0] - ox) * (q[1] - oy) - (q[0] - ox) * (p[1] - oy);
      }, 0),
    ) / 2
  );
}
export function perimeter(points) {
  return points.reduce(
    (sum, p, i) =>
      sum +
      Math.hypot(
        p[0] - points[(i + 1) % points.length][0],
        p[1] - points[(i + 1) % points.length][1],
      ),
    0,
  );
}
export function selfIntersects(points) {
  if (points.length < 4) return false;
  // Normalize so tiny latitude/longitude outlines and large pixel images use
  // the same intersection tolerance.
  const origin = points[0];
  const extent = Math.max(
    ...points.flatMap((p) => [
      Math.abs(p[0] - origin[0]),
      Math.abs(p[1] - origin[1]),
    ]),
  ) || 1;
  points = points.map((p) => [
    (p[0] - origin[0]) / extent,
    (p[1] - origin[1]) / extent,
  ]);
  const cross = (a, b, c) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const on = (a, b, p) =>
    Math.abs(cross(a, b, p)) < 1e-9 &&
    p[0] >= Math.min(a[0], b[0]) - 1e-9 &&
    p[0] <= Math.max(a[0], b[0]) + 1e-9 &&
    p[1] >= Math.min(a[1], b[1]) - 1e-9 &&
    p[1] <= Math.max(a[1], b[1]) + 1e-9;
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++) {
      if (j === i + 1 || (i === 0 && j === points.length - 1)) continue;
      const a = points[i],
        b = points[(i + 1) % points.length],
        c = points[j],
        d = points[(j + 1) % points.length];
      if (
        (cross(a, b, c) * cross(a, b, d) < 0 &&
          cross(c, d, a) * cross(c, d, b) < 0) ||
        on(a, b, c) ||
        on(a, b, d) ||
        on(c, d, a) ||
        on(c, d, b)
      )
        return true;
    }
  return false;
}
export function imageMeasurement(points, scale, meters) {
  const length =
    scale.length === 2
      ? Math.hypot(scale[0][0] - scale[1][0], scale[0][1] - scale[1][1])
      : 0;
  const factor =
    length > 0 && Number.isFinite(meters) && meters > 0 ? meters / length : 0;
  return {
    area: polygonArea(points) * factor ** 2,
    perimeter: perimeter(points) * factor,
    calibrated: factor > 0,
  };
}
