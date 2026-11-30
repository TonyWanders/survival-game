// Drawing only: the world's state and the current screen in, pixels out. The camera
// follows the player across a 2400x1500 world and the 1280x720 view scales to fit the
// window. Day and night are painted as a darkness layer with holes of light cut around
// the player, the torch and every campfire, so night really feels dark. Flat shapes and
// canvas text for the HUD and the panels; text that holds a number is rebuilt only when
// the number changes, so a frame allocates nothing.

import { BUILD, DAY_LENGTH, PALETTE, VIEW, WIN_DAYS, WORLD } from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';
import { hash2 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TILE = 120;
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, world) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const light = document.createElement('canvas');
  const lightContext = light.getContext('2d');
  const dayLabel = cachedLabel('Day ');
  const scoreLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const healthLabel = cachedLabel('');
  const hungerLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    light.width = width;
    light.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.fillText(value, x, y);
  }

  function camera(state) {
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, state.player.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, state.player.y - VIEW.height / 2)),
    };
  }

  function drawGround(state, cam) {
    const startX = Math.max(0, Math.floor(cam.x / TILE));
    const startY = Math.max(0, Math.floor(cam.y / TILE));
    const endX = Math.min(Math.ceil(WORLD.width / TILE), Math.ceil((cam.x + VIEW.width) / TILE));
    const endY = Math.min(Math.ceil(WORLD.height / TILE), Math.ceil((cam.y + VIEW.height) / TILE));
    for (let ty = startY; ty < endY; ty += 1) {
      for (let tx = startX; tx < endX; tx += 1) {
        const shade = hash2(tx, ty);
        context.fillStyle = shade < 0.33 ? PALETTE.grassDark : shade < 0.66 ? PALETTE.grass : PALETTE.grassLight;
        context.fillRect(tx * TILE, ty * TILE, TILE + 1, TILE + 1);
      }
    }
    for (const clearing of state.clearings) {
      context.fillStyle = PALETTE.dirt;
      context.beginPath();
      context.ellipse(clearing.x, clearing.y, clearing.r, clearing.r * 0.7, 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.dirtDark;
      context.beginPath();
      context.ellipse(clearing.x, clearing.y, clearing.r * 0.6, clearing.r * 0.42, 0.4, 0, Math.PI * 2);
      context.fill();
    }
    const pond = state.pond;
    context.fillStyle = PALETTE.pondDeep;
    context.beginPath();
    context.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.pond;
    context.beginPath();
    context.ellipse(pond.x, pond.y, pond.rx - 16, pond.ry - 12, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.18)';
    context.beginPath();
    context.ellipse(pond.x - 40, pond.y - 24, 60, 10, -0.3, 0, Math.PI * 2);
    context.fill();
    for (const flower of state.flowers) {
      if (flower.x < cam.x - 20 || flower.x > cam.x + VIEW.width + 20) continue;
      if (flower.y < cam.y - 20 || flower.y > cam.y + VIEW.height + 20) continue;
      context.fillStyle = flower.hue < 0.5 ? '#e8e06a' : '#e89ac0';
      context.beginPath();
      context.arc(flower.x, flower.y, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawResource(resource, now) {
    const { x, y } = resource;
    if (resource.kind === KIND_TREE) {
      const sway = Math.sin(now * 1.4 + resource.sway) * 3;
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(x - 6, y - 6, 12, 26);
      context.fillStyle = PALETTE.treeLeaf;
      context.beginPath();
      context.arc(x + sway, y - 26, 26, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.treeLeafLight;
      context.beginPath();
      context.arc(x + sway - 12, y - 36, 18, 0, Math.PI * 2);
      context.arc(x + sway + 12, y - 36, 18, 0, Math.PI * 2);
      context.fill();
      if (resource.hitsLeft < 3) {
        context.fillStyle = PALETTE.treeTrunk;
        context.fillRect(x - 6, y - 6, 12, 10);
      }
    } else if (resource.kind === KIND_ROCK) {
      context.fillStyle = PALETTE.rockDark;
      context.beginPath();
      context.moveTo(x - 26, y + 14);
      context.lineTo(x - 18, y - 18);
      context.lineTo(x + 8, y - 24);
      context.lineTo(x + 26, y + 4);
      context.lineTo(x + 16, y + 16);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(x - 18, y - 14);
      context.lineTo(x - 12, y - 20);
      context.lineTo(x + 8, y - 20);
      context.lineTo(x + 18, y - 2);
      context.lineTo(x + 4, y + 8);
      context.closePath();
      context.fill();
    } else {
      context.fillStyle = PALETTE.bushLeaf;
      context.beginPath();
      context.arc(x - 12, y + 4, 14, 0, Math.PI * 2);
      context.arc(x + 10, y + 2, 16, 0, Math.PI * 2);
      context.arc(x, y - 10, 15, 0, Math.PI * 2);
      context.fill();
      if (resource.hitsLeft === 2) {
        context.fillStyle = PALETTE.berry;
        for (let index = 0; index < 5; index += 1) {
          const angle = index * 1.256;
          context.beginPath();
          context.arc(x + Math.cos(angle) * 12, y + Math.sin(angle) * 8 - 2, 3.5, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
    if (resource.gather > 0) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(x, y - 4, 34, -Math.PI / 2, -Math.PI / 2 + (resource.gather / 0.42) * Math.PI * 2);
      context.stroke();
    }
  }

  function drawFlame(x, y, size, now) {
    const flicker = Math.sin(now * 9 + x) * 0.12 + Math.sin(now * 23 + y) * 0.08;
    const s = size * (1 + flicker);
    context.fillStyle = PALETTE.fireEdge;
    context.beginPath();
    context.moveTo(x - s * 0.55, y);
    context.quadraticCurveTo(x - s * 0.5, y - s, x, y - s * 1.5);
    context.quadraticCurveTo(x + s * 0.5, y - s, x + s * 0.55, y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(x - s * 0.36, y);
    context.quadraticCurveTo(x - s * 0.32, y - s * 0.7, x, y - s * 1.05);
    context.quadraticCurveTo(x + s * 0.32, y - s * 0.7, x + s * 0.36, y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.arc(x, y - s * 0.28, s * 0.2, 0, Math.PI * 2);
    context.fill();
  }

  function drawStructure(structure, now) {
    const { x, y } = structure;
    if (structure.kind === 'campfire') {
      context.fillStyle = PALETTE.rockDark;
      for (let index = 0; index < 7; index += 1) {
        const angle = (index / 7) * Math.PI * 2;
        context.beginPath();
        context.arc(x + Math.cos(angle) * 20, y + Math.sin(angle) * 14, 6, 0, Math.PI * 2);
        context.fill();
      }
      context.strokeStyle = PALETTE.treeTrunk;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(x - 12, y + 4);
      context.lineTo(x + 12, y - 4);
      context.moveTo(x + 12, y + 4);
      context.lineTo(x - 12, y - 4);
      context.stroke();
      drawFlame(x, y - 4, 16, now);
    } else {
      context.fillStyle = PALETTE.spike;
      for (let index = -1; index <= 1; index += 1) {
        context.beginPath();
        context.moveTo(x + index * 14 - 8, y + 12);
        context.lineTo(x + index * 14, y - 16);
        context.lineTo(x + index * 14 + 8, y + 12);
        context.closePath();
        context.fill();
      }
    }
  }

  function drawWolf(wolf, now) {
    const { x, y } = wolf;
    const bob = Math.sin(now * 6 + x) * 2;
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(x, y + 12, 20, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = wolf.flash > 0 ? '#8a8a96' : PALETTE.wolf;
    context.beginPath();
    context.ellipse(x, y + bob, 22, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(x + 20, y - 4 + bob, 10, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(x + 14, y - 12 + bob);
    context.lineTo(x + 17, y - 22 + bob);
    context.lineTo(x + 22, y - 12 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(x - 20, y + bob);
    context.lineTo(x - 34, y - 8 + bob);
    context.lineTo(x - 30, y + 8 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wolfEye;
    context.beginPath();
    context.arc(x + 22, y - 6 + bob, 2.5, 0, Math.PI * 2);
    context.fill();
    if (wolf.health < 3) {
      context.fillStyle = PALETTE.health;
      context.fillRect(x - 16, y - 30, 32 * (wolf.health / 3), 4);
    }
  }

  function drawPlayer(state, now) {
    const player = state.player;
    const { x, y } = player;
    const bob = player.moving ? Math.sin(now * 10) * 2 : 0;
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(x, y + 14, 18, 6, 0, 0, Math.PI * 2);
    context.fill();
    // The axe, swinging when the player attacks.
    const swing = player.swing > 0 ? Math.sin((1 - player.swing / 0.34) * Math.PI) * 1.6 : 0;
    const axeAngle = player.face - 0.9 + swing;
    const handX = x + Math.cos(player.face) * 16;
    const handY = y + Math.sin(player.face) * 16 + bob;
    context.strokeStyle = PALETTE.axeHandle;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(handX, handY);
    context.lineTo(handX + Math.cos(axeAngle) * 26, handY + Math.sin(axeAngle) * 26);
    context.stroke();
    context.fillStyle = PALETTE.axeHead;
    context.beginPath();
    context.arc(handX + Math.cos(axeAngle) * 28, handY + Math.sin(axeAngle) * 28, 7, 0, Math.PI * 2);
    context.fill();
    // Cloak, hood and face; blink while invulnerable after a bite.
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      context.fillStyle = PALETTE.playerCloak;
      context.beginPath();
      context.moveTo(x - 14, y + 14);
      context.quadraticCurveTo(x - 18, y - 6, x, y - 12);
      context.quadraticCurveTo(x + 18, y - 6, x + 14, y + 14);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.playerHood;
      context.beginPath();
      context.arc(x, y - 8, 11, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.playerSkin;
      context.beginPath();
      context.arc(x + Math.cos(player.face) * 4, y - 8 + Math.sin(player.face) * 4, 6, 0, Math.PI * 2);
      context.fill();
    }
    if (player.torch) {
      const tx = x - Math.cos(player.face) * 18;
      const ty = y - Math.sin(player.face) * 18 + bob;
      context.strokeStyle = PALETTE.axeHandle;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(tx, ty + 8);
      context.lineTo(tx, ty - 6);
      context.stroke();
      drawFlame(tx, ty - 8, 9, now);
    }
  }

  function drawLighting(state, cam, darkness) {
    const width = canvas.width;
    const height = canvas.height;
    lightContext.setTransform(1, 0, 0, 1, 0, 0);
    lightContext.globalCompositeOperation = 'source-over';
    lightContext.clearRect(0, 0, width, height);
    lightContext.fillStyle = `rgba(6, 10, 40, ${darkness})`;
    lightContext.fillRect(0, 0, width, height);
    if (darkness <= 0) return;
    lightContext.globalCompositeOperation = 'destination-out';
    const holes = [];
    const player = state.player;
    holes.push({ x: player.x, y: player.y, r: player.torch ? 330 : 210 });
    for (const structure of state.structures) {
      if (structure.kind === 'campfire') holes.push({ x: structure.x, y: structure.y, r: 270 });
    }
    for (const hole of holes) {
      const sx = (hole.x - cam.x) * view.scale + view.x;
      const sy = (hole.y - cam.y) * view.scale + view.y;
      const gradient = lightContext.createRadialGradient(sx, sy, 10, sx, sy, hole.r * view.scale);
      gradient.addColorStop(0, 'rgba(0,0,0,1)');
      gradient.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      lightContext.fillStyle = gradient;
      lightContext.beginPath();
      lightContext.arc(sx, sy, hole.r * view.scale, 0, Math.PI * 2);
      lightContext.fill();
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(light, 0, 0);
    // Warm fire glow over the dark.
    context.setTransform(view.scale, 0, 0, view.scale, view.x - cam.x * view.scale, view.y - cam.y * view.scale);
    context.globalCompositeOperation = 'lighter';
    for (const structure of state.structures) {
      if (structure.kind !== 'campfire') continue;
      const gradient = context.createRadialGradient(structure.x, structure.y, 8, structure.x, structure.y, 150);
      gradient.addColorStop(0, 'rgba(255, 150, 50, 0.28)');
      gradient.addColorStop(1, 'rgba(255, 150, 50, 0)');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(structure.x, structure.y, 150, 0, Math.PI * 2);
      context.fill();
    }
    context.globalCompositeOperation = 'source-over';
  }

  function bar(x, y, width, height, fraction, color, label) {
    context.fillStyle = 'rgba(10, 12, 16, 0.72)';
    context.fillRect(x - 4, y - 4, width + 8, height + 8);
    context.fillStyle = '#2c3644';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, Math.max(0, width * Math.min(1, Math.max(0, fraction))), height);
    text(label, x + 8, y + height - 5, 15, PALETTE.text, 'left');
  }

  function drawHud(state, score) {
    const player = state.player;
    const inv = state.inv;
    context.textBaseline = 'alphabetic';
    bar(20, 18, 220, 20, player.health / 100, PALETTE.health, healthLabel(`♥ ${Math.ceil(player.health)}`));
    bar(20, 50, 220, 20, player.hunger / 100, PALETTE.hunger, hungerLabel(`Hunger ${Math.ceil(player.hunger)}`));
    // Day and time dial, top centre.
    const cx = VIEW.width / 2;
    context.fillStyle = 'rgba(10, 12, 16, 0.72)';
    context.beginPath();
    context.arc(cx, 44, 24, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, 44, 24, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(cx, 44, 24, -Math.PI / 2, -Math.PI / 2 + state.time.t * Math.PI * 2);
    context.stroke();
    const sunAngle = -Math.PI / 2 + state.time.t * Math.PI * 2;
    const night = state.time.t > 0.62 && state.time.t < 0.95;
    context.fillStyle = night ? '#e8e4f2' : PALETTE.gold;
    context.beginPath();
    context.arc(cx + Math.cos(sunAngle) * 24, 44 + Math.sin(sunAngle) * 24, 7, 0, Math.PI * 2);
    context.fill();
    text(dayLabel(state.time.day), cx, 92, 20, PALETTE.text, 'center');
    text(`of ${WIN_DAYS}`, cx, 114, 14, PALETTE.muted, 'center');
    text(scoreLabel(score), VIEW.width - 20, 36, 24, PALETTE.text, 'right');
    text(`Wolves beaten ${state.stats.wolvesBeaten}`, VIEW.width - 20, 62, 16, PALETTE.muted, 'right');
    if (state.time.t > 0.62 && state.time.t < 0.95 && state.wolves.length > 0) {
      text('! WOLVES IN THE DARK !', cx, 150, 22, PALETTE.wolfEye, 'center');
    }
    // Toasts, under the dial.
    for (let index = 0; index < state.toasts.length; index += 1) {
      const toast = state.toasts[index];
      context.globalAlpha = Math.min(1, toast.ttl);
      text(toast.text, cx, 180 + index * 26, 18, PALETTE.text, 'center');
      context.globalAlpha = 1;
    }
    // Inventory bar, bottom centre.
    const items = [
      { label: 'Wood', value: inv.wood, color: '#8a6a3b' },
      { label: 'Stone', value: inv.stone, color: '#9a9aa2' },
      { label: 'Berries', value: inv.berries, color: PALETTE.berry },
      { label: 'Fibre', value: inv.fibre, color: '#7fb069' },
      { label: 'Meat', value: inv.meat, color: '#e08a7a' },
    ];
    const barWidth = 560;
    const barX = (VIEW.width - barWidth) / 2;
    const barY = VIEW.height - 64;
    context.fillStyle = 'rgba(10, 12, 16, 0.78)';
    context.fillRect(barX, barY, barWidth, 46);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(barX, barY, barWidth, 46);
    const slot = barWidth / items.length;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      const x = barX + index * slot;
      context.fillStyle = item.color;
      context.beginPath();
      context.arc(x + 18, barY + 23, 8, 0, Math.PI * 2);
      context.fill();
      text(`${item.label} ${item.value}`, x + 32, barY + 29, 16, PALETTE.text, 'left');
    }
    text(
      'WASD move · E gather · Click attack · 1 Campfire (5 wood, 3 stone) · 2 Spikes (3 wood) · 3 Torch (2 wood, 1 fibre) · Q eat berry · R eat meat',
      VIEW.width / 2, VIEW.height - 8, 14, PALETTE.muted, 'center',
    );
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const lineHeight = 30;
    const height = 150 + lines.length * lineHeight + 66;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, VIEW.width / 2, y + 72, 52, PALETTE.gold, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], VIEW.width / 2, y + 128 + index * lineHeight, 21, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 34, 23, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Survive five days in the wild.',
    'Gather wood, stone and berries.',
    'Build a campfire before dark.',
    'Wolves hunt at night. Fire keeps them back.',
    '',
  ];
  const PAUSED_LINES = ['The wild will wait for you.'];
  const OVER_LINES = ['', ''];
  const WIN_LINES = ['', ''];

  /** Paint one frame: the world through the camera, the light, then the HUD or a panel. */
  function draw(state, screen, best, now) {
    const darkness = world.darkness();
    const cam = camera(state);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x - cam.x * view.scale, view.y - cam.y * view.scale);
    drawGround(state, cam);
    for (const resource of state.resources) {
      if (!resource.active) continue;
      if (resource.x < cam.x - 60 || resource.x > cam.x + VIEW.width + 60) continue;
      if (resource.y < cam.y - 60 || resource.y > cam.y + VIEW.height + 60) continue;
      drawResource(resource, now);
    }
    for (const structure of state.structures) drawStructure(structure, now);
    for (const wolf of state.wolves) drawWolf(wolf, now);
    drawPlayer(state, now);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawLighting(state, cam, darkness);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const score = world.score();
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('EMBERWILD', TITLE_LINES, 'Press Space or click to survive');
      return;
    }
    drawHud(state, score);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to keep surviving');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = `You lasted ${state.time.day} day${state.time.day === 1 ? '' : 's'} in the wild.`;
      OVER_LINES[1] = scoreLabel(score);
      drawPanel('The wild wins', OVER_LINES, 'Press Space or click to try again');
    } else if (screen === SCREEN_WIN) {
      WIN_LINES[0] = `Five days survived. ${state.stats.wolvesBeaten} wolves beaten, ${state.stats.gathered} things gathered.`;
      WIN_LINES[1] = scoreLabel(score);
      drawPanel('YOU SURVIVED', WIN_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
