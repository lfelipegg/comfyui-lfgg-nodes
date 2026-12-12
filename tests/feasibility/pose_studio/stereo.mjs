// Parallel pinholes with the plan's intrinsics. k1 only, for the isolated trial.
function ray([u, v], k1) {
  const a = (u - 640) / 1000,
    b = (v - 360) / 1000;
  let x = a,
    y = b;
  for (let i = 0; i < 10; i++) {
    const scale = 1 + k1 * (x * x + y * y);
    x = a / scale;
    y = b / scale;
  }
  return [x, y];
}

export function recover(left, right, k1 = 0) {
  if (!Number.isFinite(k1)) throw Error("Stereo trial supports only scalar k1");
  if (left?.visible === false || right?.visible === false) return null;
  if (!left || !right || left.person !== right.person) return null;
  const [x, y] = ray(left.pixels, k1);
  const [otherX, otherY] = ray(right.pixels, k1);
  if (x - otherX < 0.01 || Math.abs(y - otherY) > 0.004) return null;
  const depth = (right.x - left.x) / (x - otherX);
  return [left.x + x * depth, 1 - y * depth, 3 - depth];
}
