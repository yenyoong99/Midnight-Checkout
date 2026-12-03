// Ghost senses (R13.4): each ghost type has its own profile, so not every ghost sees, hears or feels the same.
// Pure functions; the world passes positions, light and noise in.
import { lineOfSight } from '../world/nav.js';

const angleBetween = (yaw, dx, dz) => {
  const a = Math.atan2(dx, dz) - yaw;
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
};

// Is the player looking at a point? Facing within `half` radians, with a clear line of sight.
export function playerLooks(player, x, z, solids, half = 0.6) {
  const dx = x - player.x, dz = z - player.z;
  if (Math.hypot(dx, dz) < 0.05) return true;
  return angleBetween(player.yaw, dx, dz) <= half && lineOfSight([player.x, player.z], [x, z], solids);
}

// Does the flashlight beam fall on a point?
export function inBeam(flash, player, x, z, solids) {
  if (!flash?.on) return false;
  const dx = x - player.x, dz = z - player.z, d = Math.hypot(dx, dz);
  return d <= flash.range && angleBetween(player.yaw, dx, dz) <= flash.half && lineOfSight([player.x, player.z], [x, z], solids);
}

// profile: { sight, needsLight, fov, hearing, motion, throughWalls }
// env: { light (0..1 room light), hidden, playerSpeed, flash, solids, noises: [{ x, z, radius }] }
export function sense(profile, ghost, player, env) {
  const dx = player.x - ghost.x, dz = player.z - ghost.z;
  const dist = Math.hypot(dx, dz);
  const clear = profile.throughWalls || lineOfSight([ghost.x, ghost.z], [player.x, player.z], env.solids);
  const lit = env.light > 0.3 || (env.flash?.on ?? false);
  const inFov = profile.fov >= Math.PI || angleBetween(ghost.yaw ?? 0, dx, dz) <= profile.fov / 2;
  const sees = !env.hidden && clear && inFov && dist <= (profile.sight ?? 0) && (!profile.needsLight || lit);
  const feels = !env.hidden && dist <= (profile.motion ?? 0) && env.playerSpeed > (profile.motionMin ?? 1.4);
  // a noise carries `radius`; `hearing` scales it per ghost (0 = deaf)
  let hears = null;
  for (const n of env.noises ?? []) {
    const d = Math.hypot(n.x - ghost.x, n.z - ghost.z);
    if (d <= n.radius * (profile.hearing ?? 0) && (!hears || n.radius > hears.radius)) hears = n;
  }
  return { dist, clear, sees, feels, hears };
}
