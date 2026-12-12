import {
  add,
  axes,
  axisAngle,
  clamp,
  conjugate,
  distance,
  mul,
  product,
  rad,
  rotate,
  sub,
} from "./rig.mjs";

export const viewpoint = ({ position, rotation, fov }) => ({
  position: [...position],
  rotation: [...rotation],
  fov,
});
export function checked(view) {
  if (!view.position.every((v) => Number.isFinite(v) && Math.abs(v) <= 100))
    throw Error("Camera outside ±100 m. Move closer or widen the lens.");
  return view;
}

// Yaw about world up, pitch about camera right, then roll about the optical axis.
export function orientation(pitch, yaw, roll = 0) {
  return product(
    axisAngle(axes[1], rad(yaw)),
    product(axisAngle(axes[0], rad(pitch)), axisAngle(axes[2], rad(roll))),
  );
}
export function angles(q) {
  const [x, y, z] = rotate(q, axes[2]),
    right = rotate(q, axes[0]),
    up = rotate(q, axes[1]);
  const vertical = Math.hypot(x, z) < 1e-7;
  return [
    Math.asin(clamp(-y, -1, 1)),
    vertical ? Math.atan2(-right[2], right[0]) : Math.atan2(x, z),
    vertical ? 0 : Math.atan2(right[1], up[1]),
  ].map((v) => (v * 180) / Math.PI);
}
export function orient(c, center, rotation) {
  const offset = rotate(conjugate(c.rotation), sub(c.position, center));
  c.position = add(center, rotate(rotation, offset));
  c.rotation = rotation;
}
export function orbit(c, center, yaw, pitch = 0) {
  orient(
    c,
    center,
    product(axisAngle(axes[1], rad(yaw)), product(c.rotation, axisAngle(axes[0], rad(pitch)))),
  );
}
export function dolly(c, center, meters) {
  const d = distance(c.position, center);
  if (d < 1e-8 || meters < 0.02) throw Error("Reframe before adjusting distance.");
  c.position = add(center, mul(sub(c.position, center), meters / d));
}
export function pan(c, center, dx, dy, height) {
  const depth = rotate(conjugate(c.rotation), sub(c.position, center))[2];
  const scale = (2 * Math.max(0.02, Math.abs(depth)) * Math.tan(rad(c.fov) / 2)) / height;
  c.position = add(c.position, rotate(c.rotation, [-dx * scale, dy * scale, 0]));
}
