import { test } from "node:test";
import assert from "node:assert/strict";
import { polygonArea, selfIntersects, imageMeasurement } from "./geometry.js";
test("rectangle calibration converts pixels to square meters", () => {
  const r = imageMeasurement(
    [
      [0, 0],
      [400, 0],
      [400, 200],
      [0, 200],
    ],
    [
      [0, 0],
      [100, 0],
    ],
    2,
  );
  assert.equal(r.area, 32);
  assert.equal(r.perimeter, 24);
});
test("translation and winding preserve area", () => {
  const p = [
    [100000, 100000],
    [100004, 100000],
    [100004, 100003],
    [100000, 100003],
  ];
  assert.equal(polygonArea(p), 12);
  assert.equal(polygonArea(p.toReversed()), 12);
});
test("crossing and touching outlines are rejected", () => {
  assert.equal(
    selfIntersects([
      [0, 0],
      [4, 4],
      [0, 4],
      [4, 0],
    ]),
    true,
  );
  assert.equal(
    selfIntersects([
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
    ]),
    false,
  );
  assert.equal(
    selfIntersects([
      [0, 0],
      [4, 0],
      [2, 0],
      [2, 4],
    ]),
    true,
  );
});
test("missing or zero scale never creates a usable measurement", () => {
  assert.equal(
    imageMeasurement(
      [
        [0, 0],
        [4, 0],
        [0, 4],
      ],
      [
        [0, 0],
        [0, 0],
      ],
      10,
    ).calibrated,
    false,
  );
  assert.equal(
    imageMeasurement(
      [],
      [
        [0, 0],
        [10, 0],
      ],
      0,
    ).calibrated,
    false,
  );
});

test("small geographic outlines preserve intersection classification", () => {
  const transform = ([x, y]) => [-49.314 + x * 0.00001, -16.695 + y * 0.00001];
  assert.equal(
    selfIntersects([[0, 0], [2, 0], [2, 2], [0, 2]].map(transform)),
    false,
  );
  assert.equal(
    selfIntersects([[0, 0], [2, 2], [0, 2], [2, 0]].map(transform)),
    true,
  );
});
