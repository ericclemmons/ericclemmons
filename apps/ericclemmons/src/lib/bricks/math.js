export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
export const lerp = (a, b, t) => a + (b - a) * t

/** Pitch about x, then yaw about y. */
export function facing(pitch, yaw) {
  const a = Math.sin(pitch / 2), b = Math.cos(pitch / 2), c = Math.sin(yaw / 2), d = Math.cos(yaw / 2)
  return { x: a * d, y: b * c, z: -a * c, w: b * d }
}
/** Rotate (x, y, z) by the unit quaternion q. */
export function rotate(q, x, y, z) {
  const a = 2 * (q.y * z - q.z * y), b = 2 * (q.z * x - q.x * z), c = 2 * (q.x * y - q.y * x)
  return { x: x + q.w * a + q.y * c - q.z * b, y: y + q.w * b + q.z * a - q.x * c, z: z + q.w * c + q.x * b - q.y * a }
}
export function slerp(a, b, t) {
  let dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w
  const sign = dot < 0 ? -1 : 1
  dot *= sign
  let s = 1 - t, u = t
  if (dot < .9995) { const angle = Math.acos(dot), k = Math.sin(angle); s = Math.sin(s * angle) / k; u = Math.sin(u * angle) / k }
  u *= sign
  const x = a.x * s + b.x * u, y = a.y * s + b.y * u, z = a.z * s + b.z * u, w = a.w * s + b.w * u, l = Math.hypot(x, y, z, w)
  return { x: x / l, y: y / l, z: z / l, w: w / l }
}
