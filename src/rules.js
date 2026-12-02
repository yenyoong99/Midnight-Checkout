export const PLAYER = 'player';
export const GHOST = 'ghost';

export const other = (actor) => (actor === PLAYER ? GHOST : PLAYER);
export const landlordOf = (ctx) => other(ctx.tenant);

// Room 313. Only the actor who currently holds TENANT is blocked, and only once clause 2 exists.
export function blocksActor(ctx, actor) {
  return Boolean(ctx.clause2Visible) && ctx.tenant === actor;
}
export const blockedActor = (ctx) => [PLAYER, GHOST].find((a) => blocksActor(ctx, a)) ?? null;

// Room 213. The ghost stops any guest it can see. It sees only in Room 213, only while the lights are ON,
// only along a clear line of sight (tall furniture blocks it) and only within SIGHT_RANGE tiles.
// `ctx.view` is the latest measurement from the world: { dist, clear }.
export const SIGHT_RANGE = 8;
export function ghostSees(ctx) {
  if (ctx.floor !== 2 || ctx.lights !== 'ON') return false;
  const v = ctx.view;
  return Boolean(v && v.clear && v.dist <= SIGHT_RANGE);
}
export const stoppedActor = (ctx) => (ghostSees(ctx) ? PLAYER : null);
