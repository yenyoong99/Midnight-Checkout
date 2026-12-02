export const PLAYER = 'player';
export const GHOST = 'ghost';

export const other = (actor) => (actor === PLAYER ? GHOST : PLAYER);
export const landlordOf = (ctx) => other(ctx.tenant);

// Only the actor who currently holds TENANT is blocked, and only once clause 2 exists.
export function blocksActor(ctx, actor) {
  return Boolean(ctx.clause2Visible) && ctx.tenant === actor;
}

// The actor the door is stopping right now, or null.
export const blockedActor = (ctx) => [PLAYER, GHOST].find((a) => blocksActor(ctx, a)) ?? null;
