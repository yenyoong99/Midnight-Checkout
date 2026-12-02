export const PLAYER = 'player';
export const GHOST = 'ghost';

export const other = (actor) => (actor === PLAYER ? GHOST : PLAYER);
export const landlordOf = (ctx) => other(ctx.tenant);

// Room 313. Only the actor who currently holds TENANT is blocked, and only once clause 2 exists.
export function blocksActor(ctx, actor) {
  return Boolean(ctx.clause2Visible) && ctx.tenant === actor;
}
export const blockedActor = (ctx) => [PLAYER, GHOST].find((a) => blocksActor(ctx, a)) ?? null;

// Room 213. The ghost stops any guest it can see, and it can see while the lights are ON.
export const ghostSees = (ctx) => ctx.lights === 'ON';
export const stoppedActor = (ctx) => (ghostSees(ctx) ? PLAYER : null);
