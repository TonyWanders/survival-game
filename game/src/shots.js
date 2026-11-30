// The screenshot scenes behind ?shot=start|gather|build|night. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (walk to the nearest tree, hold gather, then build), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const SAMPLE = STEP;
const IDLE = { dx: 0, dy: 0, sprint: false, gather: false, attack: false, eat: null, build: null };

function directionToward(world, x, y) {
  const player = world.state.player;
  const dx = x - player.x;
  const dy = y - player.y;
  const length = Math.hypot(dx, dy) || 1;
  return { dx: dx / length, dy: dy / length };
}

function nearestOf(world, kind) {
  const player = world.state.player;
  let best = null;
  let bestDistance = Infinity;
  for (const resource of world.state.resources) {
    if (!resource.active || resource.kind !== kind) continue;
    const d = Math.hypot(resource.x - player.x, resource.y - player.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = resource;
    }
  }
  return best;
}

/** Walk to `resource` and hold gather until it is used up (or `maxSeconds` pass). */
function harvest(world, resource, maxSeconds) {
  let spent = 0;
  while (resource.active && spent < maxSeconds) {
    const player = world.state.player;
    const d = Math.hypot(resource.x - player.x, resource.y - player.y);
    const input = d > 70 ? { ...IDLE, ...directionToward(world, resource.x, resource.y) } : { ...IDLE, gather: true };
    world.step(SAMPLE, input, false);
    spent += SAMPLE;
  }
}

/** Gather until the inventory holds at least the given amounts (or time runs out). */
function gatherUpTo(world, wood, stone, berries) {
  const inv = world.state.inv;
  let spent = 0;
  while (spent < 40) {
    if (inv.wood >= wood && inv.stone >= stone && inv.berries >= berries) return;
    let resource = null;
    if (inv.wood < wood) resource = nearestOf(world, KIND_TREE);
    else if (inv.stone < stone) resource = nearestOf(world, KIND_ROCK);
    else if (inv.berries < berries) resource = nearestOf(world, KIND_BUSH);
    if (resource === null) return;
    harvest(world, resource, 12);
    spent += 12;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Any other name is the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'gather' && name !== 'build' && name !== 'night') {
    for (let index = 0; index < 6 / STEP; index += 1) world.step(STEP, IDLE, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'gather') {
    gatherUpTo(world, 6, 0, 2);
    // End mid-chop at the next tree, so the shot shows the gathering itself.
    const tree = nearestOf(world, KIND_TREE);
    if (tree !== null) {
      let spent = 0;
      while (spent < 10) {
        const player = world.state.player;
        if (Math.hypot(tree.x - player.x, tree.y - player.y) <= 70) break;
        world.step(SAMPLE, { ...IDLE, ...directionToward(world, tree.x, tree.y) }, false);
        spent += SAMPLE;
      }
      for (let index = 0; index < 0.3 / STEP; index += 1) world.step(STEP, { ...IDLE, gather: true }, false);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // Build and night both start from a stocked camp: wood, stone, a campfire and spikes.
  gatherUpTo(world, 8, 6, 2);
  world.step(STEP, { ...IDLE, build: 'campfire' }, false);
  world.step(STEP, { ...IDLE, build: 'spikes' }, false);
  if (name === 'build') {
    world.debug.setTime(1, 0.58);
    for (let index = 0; index < 2 / STEP; index += 1) world.step(STEP, IDLE, false);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  world.debug.setTime(1, 0.8);
  world.debug.setHunger(62);
  world.debug.setHealth(91);
  world.debug.spawnWolfNear(0.5, 260);
  world.debug.spawnWolfNear(2.4, 300);
  for (let index = 0; index < 4 / STEP; index += 1) world.step(STEP, IDLE, false);
  const over = world.state.over;
  const won = world.state.won;
  return { screen: over ? SCREEN_OVER : won ? SCREEN_WIN : SCREEN_PLAY, best: 0 };
}
