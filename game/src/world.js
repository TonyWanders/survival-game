// The game's rules and state, with no drawing and no browser in it: the player, the
// scattered resources, the things built, the wolves, the day and night cycle, hunger and
// health. step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (sounds, toasts) without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns, except the short toast list.

import { BUILD, DAY_LENGTH, GATHER_SECONDS, HARVEST, PLAYER, SPAWN, STATS, WIN_DAYS, WOLF, WORLD } from './config.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;

export const EVENT_CHOP = 1;
export const EVENT_PICKUP = 2;
export const EVENT_BUILD = 4;
export const EVENT_HURT = 8;
export const EVENT_WOLF_DIE = 16;
export const EVENT_EAT = 32;
export const EVENT_WIN = 64;
export const EVENT_OVER = 128;
export const EVENT_GROWL = 256;
export const EVENT_FIRE = 512;

const TWO_PI = Math.PI * 2;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function createWorld(random) {
  const player = {
    x: WORLD.width / 2, y: WORLD.height / 2, face: -Math.PI / 2,
    health: STATS.healthMax, hunger: STATS.hungerMax,
    swing: 0, swingHit: false, invulnerable: 0, torch: false, moving: false,
  };
  const inv = { wood: 0, stone: 0, berries: 0, fibre: 0, meat: 0 };
  const time = { day: 1, t: 0.08 };
  const resources = [];
  const structures = [];
  const wolves = [];
  const toasts = [];
  const stats = { gathered: 0, built: 0, wolvesBeaten: 0, eaten: 0 };
  const state = {
    player, inv, time, resources, structures, wolves, toasts, stats,
    score: 0, over: false, won: false, elapsed: 0, nightSpawned: 0, spawnTimer: 0,
  };

  // The pond, the dirt clearings and the flowers are placed once, from the seed.
  const pond = { x: WORLD.width * 0.78, y: WORLD.height * 0.24, rx: 210, ry: 130 };
  const clearings = [];
  for (let index = 0; index < 7; index += 1) {
    clearings.push({
      x: 160 + random() * (WORLD.width - 320),
      y: 160 + random() * (WORLD.height - 320),
      r: 70 + random() * 90,
    });
  }
  const flowers = [];
  for (let index = 0; index < SPAWN.flowers; index += 1) {
    flowers.push({
      x: 40 + random() * (WORLD.width - 80),
      y: 40 + random() * (WORLD.height - 80),
      hue: random(),
    });
  }
  state.pond = pond;
  state.clearings = clearings;
  state.flowers = flowers;

  function farFromPond(x, y, margin) {
    const nx = (x - pond.x) / (pond.rx + margin);
    const ny = (y - pond.y) / (pond.ry + margin);
    return nx * nx + ny * ny > 1;
  }

  function scatter(kind, count, radius) {
    for (let placed = 0; placed < count; placed += 1) {
      let x = 0;
      let y = 0;
      let tries = 0;
      do {
        x = 80 + random() * (WORLD.width - 160);
        y = 80 + random() * (WORLD.height - 160);
        tries += 1;
      } while (tries < 20 && (!farFromPond(x, y, 40) || distance(x, y, player.x, player.y) < 190));
      const base = kind === KIND_TREE ? HARVEST.tree : kind === KIND_ROCK ? HARVEST.rock : HARVEST.bush;
      resources.push({ active: true, kind, x, y, radius, hits: base.hits, hitsLeft: base.hits, sway: random() * TWO_PI });
    }
  }

  function reset() {
    player.x = WORLD.width / 2;
    player.y = WORLD.height / 2;
    player.face = -Math.PI / 2;
    player.health = STATS.healthMax;
    player.hunger = STATS.hungerMax;
    player.swing = 0;
    player.swingHit = false;
    player.invulnerable = 0;
    player.torch = false;
    player.moving = false;
    inv.wood = 0;
    inv.stone = 0;
    inv.berries = 0;
    inv.fibre = 0;
    inv.meat = 0;
    time.day = 1;
    time.t = 0.08;
    resources.length = 0;
    structures.length = 0;
    wolves.length = 0;
    toasts.length = 0;
    stats.gathered = 0;
    stats.built = 0;
    stats.wolvesBeaten = 0;
    stats.eaten = 0;
    state.score = 0;
    state.over = false;
    state.won = false;
    state.elapsed = 0;
    state.nightSpawned = 0;
    state.spawnTimer = 0;
    scatter(KIND_TREE, SPAWN.trees, 24);
    scatter(KIND_ROCK, SPAWN.rocks, 26);
    scatter(KIND_BUSH, SPAWN.bushes, 22);
  }

  function toast(text) {
    toasts.push({ text, ttl: 3.2 });
    if (toasts.length > 3) toasts.shift();
  }

  /** 0 at noon, 1 at midnight: how dark the world is right now. */
  function darkness() {
    const t = time.t;
    if (t < 0.45) return 0;
    if (t < 0.62) return (t - 0.45) / 0.17 * 0.45;
    if (t < 0.72) return 0.45 + (t - 0.62) / 0.1 * 0.33;
    if (t < 0.95) return 0.78;
    return 0.78 - (t - 0.95) / 0.05 * 0.78;
  }

  function isNight() {
    return darkness() > 0.5;
  }

  function nearestResource(maxDistance) {
    let best = null;
    let bestDistance = maxDistance;
    for (let index = 0; index < resources.length; index += 1) {
      const resource = resources[index];
      if (!resource.active) continue;
      const d = distance(player.x, player.y, resource.x, resource.y) - resource.radius;
      if (d < bestDistance) {
        bestDistance = d;
        best = resource;
      }
    }
    return best;
  }

  function nearestFire() {
    let best = Infinity;
    for (let index = 0; index < structures.length; index += 1) {
      const structure = structures[index];
      if (structure.kind !== 'campfire') continue;
      best = Math.min(best, distance(player.x, player.y, structure.x, structure.y));
    }
    return best;
  }

  function canAfford(cost) {
    return (cost.wood ?? 0) <= inv.wood && (cost.stone ?? 0) <= inv.stone && (cost.fibre ?? 0) <= inv.fibre;
  }

  function pay(cost) {
    inv.wood -= cost.wood ?? 0;
    inv.stone -= cost.stone ?? 0;
    inv.fibre -= cost.fibre ?? 0;
  }

  function spawnWolf() {
    const angle = random() * TWO_PI;
    const range = 480 + random() * 160;
    const x = clamp(player.x + Math.cos(angle) * range, 40, WORLD.width - 40);
    const y = clamp(player.y + Math.sin(angle) * range, 40, WORLD.height - 40);
    wolves.push({ x, y, health: WOLF.health, biteTimer: 0, growled: false, flash: 0 });
    state.nightSpawned += 1;
  }

  function eat(kind) {
    if (kind === 'berry' && inv.berries > 0) {
      inv.berries -= 1;
      player.hunger = Math.min(STATS.hungerMax, player.hunger + STATS.berryFood);
      stats.eaten += 1;
      toast('Ate berries  +hunger');
      return EVENT_EAT;
    }
    if (kind === 'meat' && inv.meat > 0) {
      inv.meat -= 1;
      player.hunger = Math.min(STATS.hungerMax, player.hunger + STATS.meatFood);
      stats.eaten += 1;
      toast('Ate wolf meat  +hunger');
      return EVENT_EAT;
    }
    return 0;
  }

  function build(kind) {
    if (kind === 'campfire') {
      const cost = BUILD.campfire;
      if (!canAfford(cost)) {
        toast(`Campfire needs ${cost.wood} wood, ${cost.stone} stone`);
        return 0;
      }
      pay(cost);
      structures.push({ kind: 'campfire', x: player.x + Math.cos(player.face) * 52, y: player.y + Math.sin(player.face) * 52, lit: true });
      stats.built += 1;
      toast('Campfire built  light and warmth');
      return EVENT_BUILD | EVENT_FIRE;
    }
    if (kind === 'spikes') {
      const cost = BUILD.spikes;
      if (!canAfford(cost)) {
        toast(`Spike trap needs ${cost.wood} wood`);
        return 0;
      }
      pay(cost);
      structures.push({ kind: 'spikes', x: player.x + Math.cos(player.face) * 56, y: player.y + Math.sin(player.face) * 56 });
      stats.built += 1;
      toast('Spike trap set  wolves beware');
      return EVENT_BUILD;
    }
    if (kind === 'torch') {
      const cost = BUILD.torch;
      if (player.torch) {
        toast('Torch already lit');
        return 0;
      }
      if (!canAfford(cost)) {
        toast(`Torch needs ${cost.wood} wood, ${cost.fibre} fibre`);
        return 0;
      }
      pay(cost);
      player.torch = true;
      stats.built += 1;
      toast('Torch lit  the dark pulls back');
      return EVENT_BUILD | EVENT_FIRE;
    }
    return 0;
  }

  /**
   * One fixed step. `input` carries the move direction (dx, dy, already normalised),
   * sprint, gather, attack, eat and build requests. `harmless` runs the world as a
   * backdrop (the title screen): time passes, nothing hurts the player, nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over || state.won) return events;
    state.elapsed += dt;

    // The clock: a full day rolls over, and surviving the last day wins the game.
    time.t += dt / DAY_LENGTH;
    if (time.t >= 1) {
      time.t -= 1;
      time.day += 1;
      state.nightSpawned = 0;
      state.spawnTimer = 4;
      if (time.day > WIN_DAYS) {
        state.won = true;
        state.score = score();
        return EVENT_WIN;
      }
      toast(time.day === 2 ? 'Day 2  the wild is waking' : `Day ${time.day} of ${WIN_DAYS}`);
    }

    const speed = input.sprint ? PLAYER.sprint : PLAYER.walk;
    const moving = input.dx !== 0 || input.dy !== 0;
    player.moving = moving;
    if (moving) {
      const nextX = player.x + input.dx * speed * dt;
      const nextY = player.y + input.dy * speed * dt;
      player.face = Math.atan2(input.dy, input.dx);
      player.x = clamp(nextX, PLAYER.radius, WORLD.width - PLAYER.radius);
      player.y = clamp(nextY, PLAYER.radius, WORLD.height - PLAYER.radius);
      // Solid trunks and boulders: slide around them instead of walking through.
      for (let index = 0; index < resources.length; index += 1) {
        const resource = resources[index];
        if (!resource.active || resource.kind === KIND_BUSH) continue;
        const d = distance(player.x, player.y, resource.x, resource.y);
        const min = PLAYER.radius + resource.radius - 6;
        if (d > 0 && d < min) {
          const push = (min - d) / d;
          player.x += (player.x - resource.x) * push;
          player.y += (player.y - resource.y) * push;
        }
      }
    }
    if (player.swing > 0) player.swing = Math.max(0, player.swing - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    for (let index = toasts.length - 1; index >= 0; index -= 1) {
      toasts[index].ttl -= dt;
      if (toasts[index].ttl <= 0) toasts.splice(index, 1);
    }

    // Hunger drains faster at night and while sprinting; starving hurts.
    if (!harmless) {
      const drain = (isNight() ? STATS.hungerDrainNight : STATS.hungerDrainDay)
        + (input.sprint && moving ? STATS.hungerDrainSprint : 0);
      player.hunger = Math.max(0, player.hunger - drain * dt);
      if (player.hunger <= 0) {
        player.health = Math.max(0, player.health - STATS.starveDamage * dt);
      } else if (player.hunger > 50) {
        const nearFire = nearestFire() < BUILD.campfire.light;
        player.health = Math.min(
          STATS.healthMax,
          player.health + (nearFire ? STATS.regenNearFire : STATS.regenFed) * dt,
        );
      }
    }

    // Gather: hold E (or click a resource) beside it and each hold chips a piece off.
    const target = nearestResource(PLAYER.reach);
    if (input.gather && target !== null && !harmless) {
      player.face = Math.atan2(target.y - player.y, target.x - player.x);
      if (player.swing === 0) {
        player.swing = PLAYER.swingSeconds;
        player.swingHit = false;
      }
      target.gather = (target.gather ?? 0) + dt;
      if (target.gather >= GATHER_SECONDS) {
        target.gather = 0;
        target.hitsLeft -= 1;
        const give = target.kind === KIND_TREE ? HARVEST.tree : target.kind === KIND_ROCK ? HARVEST.rock : HARVEST.bush;
        inv.wood += give.wood ?? 0;
        inv.stone += give.stone ?? 0;
        inv.berries += give.berries ?? 0;
        inv.fibre += give.fibre ?? 0;
        stats.gathered += 1;
        events |= target.kind === KIND_TREE ? EVENT_CHOP : EVENT_PICKUP;
        if (target.hitsLeft <= 0) {
          target.active = false;
          toast(target.kind === KIND_TREE ? 'Tree felled  +wood' : target.kind === KIND_ROCK ? 'Rock broken  +stone' : 'Bush picked  +berries');
        }
      }
    } else if (target !== null) {
      target.gather = 0;
    }

    // Attack: a swing of the axe, hitting wolves in front of the player.
    if (input.attack && player.swing === 0 && !harmless) {
      player.swing = PLAYER.swingSeconds;
      player.swingHit = false;
      if (input.aim !== undefined) player.face = input.aim;
    }
    if (player.swing > 0 && !player.swingHit && player.swing < PLAYER.swingSeconds * 0.6) {
      player.swingHit = true;
      for (let index = wolves.length - 1; index >= 0; index -= 1) {
        const wolf = wolves[index];
        const d = distance(player.x, player.y, wolf.x, wolf.y);
        if (d > PLAYER.swingRange + WOLF.radius) continue;
        const angle = Math.atan2(wolf.y - player.y, wolf.x - player.x);
        let diff = angle - player.face;
        while (diff > Math.PI) diff -= TWO_PI;
        while (diff < -Math.PI) diff += TWO_PI;
        if (Math.abs(diff) > 1.1) continue;
        wolf.health -= 1;
        wolf.flash = 0.18;
        if (wolf.health <= 0) {
          wolves.splice(index, 1);
          inv.meat += WOLF.meatDrop;
          stats.wolvesBeaten += 1;
          events |= EVENT_WOLF_DIE;
          toast('Wolf driven off  +meat');
        }
      }
    }

    // Eat and build, on the player's say-so.
    if (input.eat) events |= eat(input.eat);
    if (input.build) events |= build(input.build);

    // Night brings wolves; a lit campfire keeps them at arm's length.
    if (isNight() && !harmless) {
      const wanted = SPAWN.nightWolves + Math.max(0, time.day - 1);
      state.spawnTimer -= dt;
      if (wolves.length < wanted && state.spawnTimer <= 0) {
        spawnWolf();
        state.spawnTimer = SPAWN.nightInterval;
        events |= EVENT_GROWL;
        toast('Something howls in the dark...');
      }
    } else if (!isNight()) {
      state.spawnTimer = 4;
    }
    for (let index = wolves.length - 1; index >= 0; index -= 1) {
      const wolf = wolves[index];
      if (wolf.flash > 0) wolf.flash = Math.max(0, wolf.flash - dt);
      if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
      if (!isNight()) {
        // Dawn breaks the hunt: the pack melts back into the trees.
        const away = Math.atan2(wolf.y - player.y, wolf.x - player.x);
        wolf.x += Math.cos(away) * WOLF.speed * 1.2 * dt;
        wolf.y += Math.sin(away) * WOLF.speed * 1.2 * dt;
        if (distance(wolf.x, wolf.y, player.x, player.y) > 900) wolves.splice(index, 1);
        continue;
      }
      let fleeX = 0;
      let fleeY = 0;
      for (let s = 0; s < structures.length; s += 1) {
        const structure = structures[s];
        if (structure.kind !== 'campfire') continue;
        const d = distance(wolf.x, wolf.y, structure.x, structure.y);
        if (d < WOLF.fireFear) {
          fleeX += (wolf.x - structure.x) / d;
          fleeY += (wolf.y - structure.y) / d;
        }
      }
      const dx = player.x - wolf.x;
      const dy = player.y - wolf.y;
      const d = Math.hypot(dx, dy) || 1;
      let vx = dx / d;
      let vy = dy / d;
      if (fleeX !== 0 || fleeY !== 0) {
        const fl = Math.hypot(fleeX, fleeY) || 1;
        vx = fleeX / fl;
        vy = fleeY / fl;
      }
      wolf.x += vx * WOLF.speed * dt;
      wolf.y += vy * WOLF.speed * dt;
      wolf.x = clamp(wolf.x, 20, WORLD.width - 20);
      wolf.y = clamp(wolf.y, 20, WORLD.height - 20);
      if (d < WOLF.biteRange && wolf.biteTimer <= 0 && !harmless) {
        wolf.biteTimer = WOLF.biteCooldown;
        if (player.invulnerable === 0) {
          player.health -= STATS.wolfBite;
          player.invulnerable = PLAYER.invulnerable;
          events |= EVENT_HURT;
        }
      }
      // Spike traps bite back when a wolf blunders onto them.
      for (let s = 0; s < structures.length; s += 1) {
        const structure = structures[s];
        if (structure.kind !== 'spikes') continue;
        if (distance(wolf.x, wolf.y, structure.x, structure.y) < WOLF.radius + 20) {
          wolf.health -= WOLF.spikeDamage;
          wolf.flash = 0.18;
          structure.used = (structure.used ?? 0) + 1;
          if (structure.used >= 3) structures.splice(s, 1);
          if (wolf.health <= 0) {
            wolves.splice(index, 1);
            inv.meat += WOLF.meatDrop;
            stats.wolvesBeaten += 1;
            events |= EVENT_WOLF_DIE;
            toast('A spike trap caught a wolf  +meat');
          }
          break;
        }
      }
    }

    if (player.health <= 0 && !harmless) {
      player.health = 0;
      state.over = true;
      state.score = score();
      return events | EVENT_OVER;
    }
    return events;
  }

  function score() {
    return (time.day - 1) * 100 + Math.floor(state.elapsed / 10) + stats.gathered * 5
      + stats.built * 20 + stats.wolvesBeaten * 25;
  }

  reset();
  return {
    state, reset, step, darkness, isNight, toast,
    score,
    /** Staging helpers the screenshot scenes use (never the live game). */
    debug: {
      setTime(day, t) {
        time.day = day;
        time.t = t;
      },
      setHunger(value) {
        player.hunger = value;
      },
      setHealth(value) {
        player.health = value;
      },
      spawnWolfNear(angle, range) {
        const x = clamp(player.x + Math.cos(angle) * range, 40, WORLD.width - 40);
        const y = clamp(player.y + Math.sin(angle) * range, 40, WORLD.height - 40);
        wolves.push({ x, y, health: WOLF.health, biteTimer: 0, growled: false, flash: 0 });
      },
      teleport(x, y) {
        player.x = x;
        player.y = y;
      },
    },
  };
}
