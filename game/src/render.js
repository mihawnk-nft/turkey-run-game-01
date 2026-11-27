// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Flat autumn shapes: a turkey with a
// fanned tail, the farmer with his pitchfork, the farmyard, the barn and the kitchen, canvas
// text for the HUD and the panels.

import { DIFFICULTY, ESCAPE_DISTANCE, FIELD, FONT, ITEMS, LIVES, PALETTE, STAGES, TURKEY, FARMER } from './config.js';
import {
  KIND_BOX,
  KIND_CORN,
  KIND_FENCE,
  KIND_FEATHER,
  KIND_HAYBALE,
  KIND_HAYSTACK,
  KIND_KNIFE,
  KIND_KNIFE_STUCK,
  KIND_OVEN_VENT,
  KIND_PIE,
  KIND_PUDDLE,
  KIND_PUMPKIN,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const PANEL = { width: 640, top: 150, line: 34, bottom: 72 };
const HEART_SIZE = 22;
const HEART_GAP = 8;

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

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const distanceLabel = cachedLabel('');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function textPlain(value, x, y, size, color, align) {
    if (!fonts.has(`p${size}`)) fonts.set(`p${size}`, `${size}px ${FONT}`);
    context.font = fonts.get(`p${size}`);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, width, height, color) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }

  function drawSun(state) {
    ellipse(1120, 110, 52, 52, PALETTE.sun);
    context.strokeStyle = PALETTE.sun;
    context.lineWidth = 6;
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = (ray / 8) * Math.PI * 2 + state.elapsed * 0.05;
      context.beginPath();
      context.moveTo(1120 + Math.cos(angle) * 64, 110 + Math.sin(angle) * 64);
      context.lineTo(1120 + Math.cos(angle) * 82, 110 + Math.sin(angle) * 82);
      context.stroke();
    }
  }

  function drawClouds(state) {
    context.fillStyle = PALETTE.cloud;
    for (let index = 0; index < 4; index += 1) {
      const x = ((index * 380 - state.distancePx * 0.08 - state.elapsed * 6) % 1500 + 1500) % 1500 - 110;
      const y = 70 + index * 46;
      ellipse(x, y, 58, 20, PALETTE.cloud);
      ellipse(x + 34, y + 6, 44, 16, PALETTE.cloud);
      ellipse(x - 36, y + 8, 40, 14, PALETTE.cloud);
    }
  }

  function drawHills(state) {
    const offset = state.distancePx * 0.25;
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.groundY - 70 - 46 * Math.sin((x + offset) / 260));
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    const near = state.distancePx * 0.45;
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.groundY - 34 - 26 * Math.sin((x + near) / 190 + 2));
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  function drawBarnBackdrop(state) {
    // A red barn and a fence line drifting past at mid parallax.
    const span = 900;
    const base = -((state.distancePx * 0.55) % span);
    for (let index = -1; index < 3; index += 1) {
      const x = base + index * span + 180;
      rect(x, FIELD.groundY - 190, 220, 190, PALETTE.barnRed);
      context.fillStyle = PALETTE.barnRoof;
      context.beginPath();
      context.moveTo(x - 16, FIELD.groundY - 190);
      context.lineTo(x + 110, FIELD.groundY - 268);
      context.lineTo(x + 236, FIELD.groundY - 190);
      context.closePath();
      context.fill();
      rect(x + 82, FIELD.groundY - 120, 56, 120, PALETTE.barnRoof);
      context.strokeStyle = PALETTE.panel;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(x + 82, FIELD.groundY - 120);
      context.lineTo(x + 138, FIELD.groundY);
      context.moveTo(x + 138, FIELD.groundY - 120);
      context.lineTo(x + 82, FIELD.groundY);
      context.stroke();
    }
    // Fence posts along the ground.
    const fenceSpan = 120;
    const fenceBase = -((state.distancePx * 0.8) % fenceSpan);
    context.fillStyle = PALETTE.fenceWood;
    for (let x = fenceBase; x < FIELD.width + fenceSpan; x += fenceSpan) {
      context.fillRect(x, FIELD.groundY - 44, 10, 44);
    }
    context.fillRect(0, FIELD.groundY - 40, FIELD.width, 7);
    context.fillRect(0, FIELD.groundY - 24, FIELD.width, 7);
  }

  function drawKitchenBackdrop(state) {
    // Warm tiled wall, a window onto autumn, hanging pans and a big oven at the back.
    rect(0, 0, FIELD.width, FIELD.groundY, PALETTE.kitchenWall);
    context.strokeStyle = 'rgba(180,120,60,0.35)';
    context.lineWidth = 2;
    for (let x = 0; x <= FIELD.width; x += 64) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.groundY);
      context.stroke();
    }
    for (let y = 0; y <= FIELD.groundY; y += 64) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
    // Window with the farm outside.
    const wx = 880;
    rect(wx, 90, 260, 200, '#f9c86b');
    rect(wx + 10, 100, 240, 180, '#f08a3c');
    ellipse(wx + 60, 240, 34, 18, '#a86532');
    ellipse(wx + 180, 250, 44, 20, '#7a4a26');
    context.strokeStyle = '#6b4423';
    context.lineWidth = 10;
    context.strokeRect(wx, 90, 260, 200);
    context.beginPath();
    context.moveTo(wx + 130, 90);
    context.lineTo(wx + 130, 290);
    context.moveTo(wx, 190);
    context.lineTo(wx + 260, 190);
    context.stroke();
    // Hanging pans.
    for (let index = 0; index < 3; index += 1) {
      const px = 120 + index * 90;
      context.strokeStyle = '#6b4423';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(px, 0);
      context.lineTo(px, 60);
      context.stroke();
      ellipse(px, 96, 30, 26, '#3a3a44');
      ellipse(px, 96, 18, 15, '#55555f');
    }
    // The big oven at the back, its door shut, waiting — set to the right of the
    // turkey's running lane, so the turkey always reads against the plain wall.
    const ox = 620;
    rect(ox, FIELD.groundY - 260, 240, 260, PALETTE.oven);
    rect(ox + 24, FIELD.groundY - 220, 192, 130, PALETTE.ovenDoor);
    ellipse(ox + 120, FIELD.groundY - 155, 60, 34, '#1c1c24');
    context.strokeStyle = '#8a8a96';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(ox + 24, FIELD.groundY - 90);
    context.lineTo(ox + 216, FIELD.groundY - 90);
    context.stroke();
    // Checkered kitchen floor.
    for (let x = 0; x < FIELD.width; x += 64) {
      for (let y = FIELD.groundY; y < FIELD.height; y += 50) {
        const even = (x / 64 + y / 50) % 2 === 0;
        rect(x, y, 64, 50, even ? '#f2dcae' : '#b97e46');
      }
    }
    rect(0, FIELD.groundY, FIELD.width, 6, '#8a5a30');
  }

  function drawGround(state) {
    if (state.stageIndex === 2) return; // The kitchen paints its own floor.
    rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, PALETTE.ground);
    rect(0, FIELD.groundY, FIELD.width, 10, PALETTE.groundTop);
    // Tufts of grass and fallen leaves drifting past.
    const span = 160;
    const base = -((state.distancePx) % span);
    for (let x = base; x < FIELD.width + span; x += span) {
      context.strokeStyle = '#5d3a1e';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x, FIELD.groundY + 30);
      context.lineTo(x + 6, FIELD.groundY + 18);
      context.moveTo(x + 12, FIELD.groundY + 30);
      context.lineTo(x + 16, FIELD.groundY + 20);
      context.stroke();
      ellipse(x + 60, FIELD.groundY + 66, 7, 4, '#d2691e');
      ellipse(x + 110, FIELD.groundY + 78, 6, 4, '#e8a33c');
    }
  }

  /** The turkey, facing right: fanned tail, brown body, head and wattle, running legs. */
  function drawTurkey(player, state) {
    if (player.hidden) return;
    const cx = TURKEY.x + TURKEY.width / 2;
    const sliding = player.sliding;
    const bottom = player.y + (sliding ? TURKEY.slideHeight : TURKEY.height);
    const bodyY = sliding ? bottom - 16 : bottom - 26;
    const wag = Math.sin(state.elapsed * 6) * 3;
    // Tail fan.
    for (let index = 0; index < 5; index += 1) {
      const spread = (index - 2) * 0.42;
      context.save();
      context.translate(cx - 22, bodyY + 4);
      context.rotate(spread + wag * 0.02);
      context.fillStyle = PALETTE.tail[index];
      context.beginPath();
      context.ellipse(0, -26, 10, 30, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Body.
    ellipse(cx, bodyY, sliding ? 34 : 30, sliding ? 13 : 22, PALETTE.turkeyBody);
    // Wing, flapping a little as it runs.
    const flap = player.onGround ? Math.sin(player.runPhase) * 4 : -6;
    context.save();
    context.translate(cx - 2, bodyY - 2);
    context.rotate(flap * 0.03);
    ellipse(0, 0, 18, 10, PALETTE.turkeyDark);
    context.restore();
    // Head and beak, low when sliding.
    const headX = cx + (sliding ? 26 : 24);
    const headY = sliding ? bodyY - 6 : bodyY - 30;
    ellipse(headX, headY, 11, 12, PALETTE.head);
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(headX + 8, headY - 2);
    context.lineTo(headX + 22, headY + 3);
    context.lineTo(headX + 8, headY + 7);
    context.closePath();
    context.fill();
    rect(headX + 8, headY + 6, 5, 9, PALETTE.wattle);
    ellipse(headX + 4, headY - 3, 2.5, 2.5, '#1c1c24');
    // Legs: alternating strides on the ground, tucked in the air.
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 4;
    if (!player.onGround) {
      context.beginPath();
      context.moveTo(cx - 6, bottom - 8);
      context.lineTo(cx - 2, bottom + 2);
      context.moveTo(cx + 8, bottom - 8);
      context.lineTo(cx + 12, bottom + 2);
      context.stroke();
    } else if (sliding) {
      context.beginPath();
      context.moveTo(cx - 10, bottom - 4);
      context.lineTo(cx - 22, bottom);
      context.moveTo(cx + 10, bottom - 4);
      context.lineTo(cx + 22, bottom);
      context.stroke();
    } else {
      const stride = Math.sin(player.runPhase) * 12;
      context.beginPath();
      context.moveTo(cx - 8, bottom - 10);
      context.lineTo(cx - 8 + stride, bottom);
      context.moveTo(cx + 8, bottom - 10);
      context.lineTo(cx + 8 - stride, bottom);
      context.stroke();
    }
  }

  /** The farmer, chasing from the left with his pitchfork, closer as the gap shrinks. */
  function drawFarmer(state) {
    const gap = state.farmerGap;
    if (gap > 380) return;
    const x = TURKEY.x - gap - 40;
    const bottom = FIELD.groundY;
    const bob = Math.abs(Math.sin(state.elapsed * 9)) * 4;
    const y = bottom - bob;
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 7;
    const stride = Math.sin(state.elapsed * 9) * 14;
    context.beginPath();
    context.moveTo(x + 20, y - 52);
    context.lineTo(x + 20 + stride, y);
    context.moveTo(x + 34, y - 52);
    context.lineTo(x + 34 - stride, y);
    context.stroke();
    rect(x + 8, y - 104, 48, 56, PALETTE.farmerShirt);
    rect(x + 14, y - 100, 36, 50, PALETTE.farmerOveralls);
    ellipse(x + 32, y - 118, 16, 16, PALETTE.farmerSkin);
    ellipse(x + 32, y - 132, 26, 8, PALETTE.farmerHat);
    rect(x + 18, y - 150, 28, 16, PALETTE.farmerHat);
    // Angry brows and moustache.
    context.strokeStyle = '#1c1c24';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + 22, y - 126);
    context.lineTo(x + 30, y - 122);
    context.moveTo(x + 42, y - 126);
    context.lineTo(x + 34, y - 122);
    context.stroke();
    // Pitchfork, raised.
    context.strokeStyle = '#8a6a3a';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + 58, y - 60);
    context.lineTo(x + 74, y - 150);
    context.stroke();
    context.lineWidth = 3;
    for (let prong = -1; prong <= 1; prong += 1) {
      context.beginPath();
      context.moveTo(x + 74 + prong * 8, y - 150);
      context.lineTo(x + 74 + prong * 8, y - 166);
      context.stroke();
    }
  }

  function drawFence(obstacle) {
    context.fillStyle = PALETTE.fenceWood;
    context.fillRect(obstacle.x, obstacle.y, 8, obstacle.height);
    context.fillRect(obstacle.x + obstacle.width - 8, obstacle.y, 8, obstacle.height);
    context.fillRect(obstacle.x, obstacle.y + 10, obstacle.width, 8);
    context.fillRect(obstacle.x, obstacle.y + 34, obstacle.width, 8);
  }

  function drawHayBale(obstacle) {
    ellipse(obstacle.x + obstacle.width / 2, obstacle.y + obstacle.height / 2, obstacle.width / 2, obstacle.height / 2, PALETTE.hay);
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(obstacle.x + obstacle.width / 2, obstacle.y + obstacle.height / 2, obstacle.width / 2 - 10, obstacle.height / 2 - 10, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(obstacle.x + 10, obstacle.y + 14);
    context.lineTo(obstacle.x + obstacle.width - 10, obstacle.y + obstacle.height - 14);
    context.stroke();
  }

  function drawPuddle(obstacle) {
    ellipse(obstacle.x + obstacle.width / 2, obstacle.y + obstacle.height / 2, obstacle.width / 2, obstacle.height / 2, '#7a9cc6');
    ellipse(obstacle.x + obstacle.width / 2 - 12, obstacle.y + 2, obstacle.width / 4, 4, '#a9c4de');
  }

  function drawPumpkin(obstacle) {
    const cx = obstacle.x + obstacle.width / 2;
    const cy = obstacle.y + obstacle.height / 2;
    // It rolls as it comes: the face turns with the distance it has travelled.
    context.save();
    context.translate(cx, cy);
    context.rotate(((obstacle.roll ?? 0) / 24) % (Math.PI * 2));
    ellipse(0, 0, 24, 22, '#e8762a');
    context.strokeStyle = '#b85a1a';
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(0, 0, 12, 20, 0, 0, Math.PI * 2);
    context.stroke();
    rect(-3, -26, 6, 10, '#4a7a2a');
    // Grinning face, rolling toward the turkey.
    ellipse(-7, -4, 3, 4, '#1c1c24');
    ellipse(7, -4, 3, 4, '#1c1c24');
    context.beginPath();
    context.arc(0, 6, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    context.stroke();
    context.restore();
  }

  function drawKnifeFlying(obstacle, state) {
    // The landing spot flashes so the player knows where it will come down.
    const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 14);
    context.strokeStyle = `rgba(255, 90, 78, ${0.5 + pulse * 0.5})`;
    context.lineWidth = 4;
    context.beginPath();
    context.ellipse(obstacle.landX, FIELD.groundY - 6, 34, 10, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(obstacle.landX - 12, FIELD.groundY - 22);
    context.lineTo(obstacle.landX + 12, FIELD.groundY - 2);
    context.moveTo(obstacle.landX + 12, FIELD.groundY - 22);
    context.lineTo(obstacle.landX - 12, FIELD.groundY - 2);
    context.stroke();
    // The blade, spinning down its arc.
    context.save();
    context.translate(obstacle.x + 22, obstacle.y + 7);
    context.rotate(obstacle.t * 9);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-22, 0);
    context.lineTo(14, -6);
    context.lineTo(22, 0);
    context.lineTo(14, 6);
    context.closePath();
    context.fill();
    rect(-30, -4, 10, 8, PALETTE.knifeHandle);
    context.restore();
  }

  function drawKnifeStuck(obstacle) {
    context.save();
    context.translate(obstacle.x + 8, obstacle.y + 20);
    context.rotate(0.12);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-4, -20);
    context.lineTo(4, -20);
    context.lineTo(0, 20);
    context.closePath();
    context.fill();
    rect(-5, -30, 10, 12, PALETTE.knifeHandle);
    context.restore();
  }

  function drawOvenVent(obstacle, state) {
    rect(obstacle.x, FIELD.groundY - 8, obstacle.width, 8, '#3a3a44');
    context.strokeStyle = '#8a8a96';
    context.lineWidth = 2;
    for (let index = 1; index < 5; index += 1) {
      context.beginPath();
      context.moveTo(obstacle.x + (index * obstacle.width) / 5, FIELD.groundY - 8);
      context.lineTo(obstacle.x + (index * obstacle.width) / 5, FIELD.groundY);
      context.stroke();
    }
    if (!obstacle.jetOn) return;
    // The flame jet: layered tongues that flicker with the clock, 90 px high.
    const flicker = 1 + 0.12 * Math.sin(state.elapsed * 22) + 0.08 * Math.sin(state.elapsed * 37);
    const height = 90 * flicker;
    for (let tongue = 0; tongue < 3; tongue += 1) {
      const tx = obstacle.x + 14 + tongue * 28;
      context.fillStyle = tongue === 1 ? PALETTE.flameCore : PALETTE.flame;
      context.beginPath();
      context.moveTo(tx - 13, FIELD.groundY);
      context.quadraticCurveTo(tx - 16, FIELD.groundY - height * 0.6, tx, FIELD.groundY - height);
      context.quadraticCurveTo(tx + 16, FIELD.groundY - height * 0.6, tx + 13, FIELD.groundY);
      context.closePath();
      context.fill();
    }
  }

  function drawHaystack(obstacle, state) {
    const cx = obstacle.x + obstacle.width / 2;
    const base = obstacle.y + obstacle.height;
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.moveTo(obstacle.x, base);
    context.quadraticCurveTo(cx, obstacle.y - 30, obstacle.x + obstacle.width, base);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    for (let index = -2; index <= 2; index += 1) {
      context.beginPath();
      context.moveTo(cx + index * 16, base - 8);
      context.quadraticCurveTo(cx + index * 18, base - 46, cx + index * 10, base - 66);
      context.stroke();
    }
    if (state.player.hidden) {
      // Two eyes peeking out of the hay.
      ellipse(cx - 10, base - 34, 4, 5, '#1c1c24');
      ellipse(cx + 10, base - 34, 4, 5, '#1c1c24');
    }
    if (!state.player.hidden && state.player.hideCooldown <= 0) {
      textPlain('↓ HIDE', cx, obstacle.y - 12, 16, PALETTE.text, 'center');
    }
  }

  function drawPickup(pickup) {
    const bob = Math.sin(pickup.phase) * 4;
    const cx = pickup.x + pickup.size / 2;
    const cy = pickup.y + pickup.size / 2 + bob;
    if (pickup.kind === KIND_CORN) {
      ellipse(cx, cy, 12, 16, PALETTE.corn);
      context.fillStyle = '#5a8a3a';
      context.beginPath();
      context.moveTo(cx - 10, cy + 8);
      context.lineTo(cx - 18, cy + 22);
      context.lineTo(cx - 4, cy + 14);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(cx + 10, cy + 8);
      context.lineTo(cx + 18, cy + 22);
      context.lineTo(cx + 4, cy + 14);
      context.closePath();
      context.fill();
    } else if (pickup.kind === KIND_PIE) {
      context.fillStyle = PALETTE.pie;
      context.beginPath();
      context.moveTo(cx - 16, cy + 10);
      context.lineTo(cx + 16, cy + 10);
      context.lineTo(cx, cy - 14);
      context.closePath();
      context.fill();
      rect(cx - 16, cy + 8, 32, 6, '#8a5230');
      ellipse(cx, cy - 2, 4, 4, '#fff3c4');
    } else if (pickup.kind === KIND_FEATHER) {
      context.strokeStyle = PALETTE.featherGold;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx, cy + 14);
      context.lineTo(cx, cy - 14);
      context.stroke();
      context.fillStyle = PALETTE.featherGold;
      context.beginPath();
      context.ellipse(cx, cy - 4, 8, 14, 0.4, 0, Math.PI * 2);
      context.fill();
    } else if (pickup.kind === KIND_BOX) {
      // A mystery box: a gift box with a ribbon and a "?" — it sparkles as it bobs.
      const glow = 0.6 + 0.4 * Math.sin(pickup.phase * 2);
      context.fillStyle = `rgba(255, 217, 77, ${0.25 + glow * 0.25})`;
      context.beginPath();
      context.ellipse(cx, cy, 26, 26, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#c0392b';
      context.fillRect(cx - 16, cy - 12, 32, 26);
      context.fillStyle = '#8e2a20';
      context.fillRect(cx - 18, cy - 17, 36, 7);
      context.fillStyle = '#ffd94d';
      context.fillRect(cx - 3, cy - 17, 6, 31);
      context.fillRect(cx - 16, cy - 1, 32, 5);
      textPlain('?', cx, cy - 8, 20, '#fff6e8', 'center');
    }
  }

  /** Traps waiting on the ground behind the turkey. */
  function drawTrap(trap) {
    const cx = trap.x + 20;
    const gy = FIELD.groundY;
    if (trap.kind === 'oil') {
      ellipse(cx, gy - 4, 34, 8, '#2e2e38');
      ellipse(cx - 10, gy - 6, 14, 4, '#55555f');
      ellipse(cx + 12, gy - 5, 8, 3, '#7a7a8a');
    } else if (trap.kind === 'banana') {
      context.strokeStyle = '#f2c94c';
      context.lineWidth = 5;
      for (let petal = -1; petal <= 1; petal += 1) {
        context.beginPath();
        context.moveTo(cx, gy - 4);
        context.quadraticCurveTo(cx + petal * 16, gy - 22, cx + petal * 26, gy - 8);
        context.stroke();
      }
      ellipse(cx, gy - 4, 6, 5, '#e8b64c');
    } else if (trap.kind === 'mud') {
      ellipse(cx, gy - 3, 36, 9, '#5d3a1e');
      ellipse(cx - 8, gy - 5, 12, 5, '#7a4a26');
      ellipse(cx + 12, gy - 4, 8, 4, '#8a5a30');
    }
  }

  function drawParticles(state) {
    for (let index = 0; index < state.particles.length; index += 1) {
      const particle = state.particles[index];
      if (!particle.active) continue;
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.fillRect(particle.x, particle.y, particle.size, particle.size);
    }
    context.globalAlpha = 1;
  }

  function drawField(state) {
    const stage = state.stageIndex;
    if (stage === 2) {
      drawKitchenBackdrop(state);
    } else {
      const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
      gradient.addColorStop(0, PALETTE.skyTop);
      gradient.addColorStop(1, PALETTE.skyBottom);
      context.fillStyle = gradient;
      context.fillRect(0, 0, FIELD.width, FIELD.groundY);
      drawSun(state);
      drawClouds(state);
      drawHills(state);
      if (stage === 0) drawBarnBackdrop(state);
      else {
        // Inside the barn: wooden beams and hanging hay, darker and closer.
        rect(0, 0, FIELD.width, FIELD.groundY, 'rgba(90,50,26,0.25)');
        context.fillStyle = '#5a3a22';
        for (let x = -((state.distancePx * 0.6) % 320); x < FIELD.width + 320; x += 320) {
          context.fillRect(x, 0, 26, FIELD.groundY);
        }
        context.fillRect(0, 120, FIELD.width, 18);
      }
      drawGround(state);
    }

    for (let index = 0; index < state.pickups.length; index += 1) {
      const pickup = state.pickups[index];
      if (pickup.active) drawPickup(pickup);
    }
    for (let index = 0; index < state.obstacles.length; index += 1) {
      const obstacle = state.obstacles[index];
      if (!obstacle.active) continue;
      if (obstacle.kind === KIND_FENCE) drawFence(obstacle);
      else if (obstacle.kind === KIND_HAYBALE) drawHayBale(obstacle);
      else if (obstacle.kind === KIND_PUDDLE) drawPuddle(obstacle);
      else if (obstacle.kind === KIND_PUMPKIN) drawPumpkin(obstacle);
      else if (obstacle.kind === KIND_KNIFE) drawKnifeFlying(obstacle, state);
      else if (obstacle.kind === KIND_KNIFE_STUCK) drawKnifeStuck(obstacle);
      else if (obstacle.kind === KIND_OVEN_VENT) drawOvenVent(obstacle, state);
      else if (obstacle.kind === KIND_HAYSTACK) drawHaystack(obstacle, state);
    }

    for (let index = 0; index < state.traps.length; index += 1) {
      const trap = state.traps[index];
      if (trap.active) drawTrap(trap);
    }

    drawFarmer(state);
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state);
    }
    // Jet Ayam: a flame cone under the flying turkey. Perisai Jagung: a gold bubble.
    if (state.jetTimer > 0) {
      const cx = TURKEY.x + TURKEY.width / 2;
      const flicker = 1 + 0.15 * Math.sin(state.elapsed * 30);
      context.fillStyle = PALETTE.flame;
      context.beginPath();
      context.moveTo(cx - 16, player.y + TURKEY.height - 6);
      context.quadraticCurveTo(cx - 20, player.y + TURKEY.height + 26 * flicker, cx, player.y + TURKEY.height + 44 * flicker);
      context.quadraticCurveTo(cx + 20, player.y + TURKEY.height + 26 * flicker, cx + 16, player.y + TURKEY.height - 6);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.flameCore;
      context.beginPath();
      context.moveTo(cx - 8, player.y + TURKEY.height - 6);
      context.quadraticCurveTo(cx - 10, player.y + TURKEY.height + 16 * flicker, cx, player.y + TURKEY.height + 28 * flicker);
      context.quadraticCurveTo(cx + 10, player.y + TURKEY.height + 16 * flicker, cx + 8, player.y + TURKEY.height - 6);
      context.closePath();
      context.fill();
    }
    if (state.shieldTimer > 0) {
      const cx = TURKEY.x + TURKEY.width / 2;
      const cy = player.y + TURKEY.height / 2;
      context.strokeStyle = 'rgba(255, 217, 77, 0.9)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(cx, cy, 52, 48, 0, 0, Math.PI * 2);
      context.stroke();
    }
    drawParticles(state);
  }

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? '#ff5a4e' : 'rgba(255,255,255,0.25)';
    context.beginPath();
    context.moveTo(x, y + 7);
    context.bezierCurveTo(x - 11, y - 3, x - 6, y - 12, x, y - 5);
    context.bezierCurveTo(x + 6, y - 12, x + 11, y - 3, x, y + 7);
    context.closePath();
    context.fill();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left');
    const stage = STAGES[state.stageIndex];
    const distanceText = `${Math.floor(state.distanceM)} m  ·  ${stage.name}  ·  ${ESCAPE_DISTANCE} m to freedom`;
    textPlain(distanceText, FIELD.width / 2, 24, 22, PALETTE.text, 'center');
    const firstHeart = FIELD.width - 24 - LIVES * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    textPlain('Lives', firstHeart - 14, 22, 22, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(firstHeart + life * (HEART_SIZE + HEART_GAP) + 10, 30, life < state.lives);
    }
    // The farmer's proximity: a bar that fills red as he closes in.
    const barX = 24;
    const barY = FIELD.height - 34;
    const barWidth = 220;
    const closeness = 1 - state.farmerGap / FARMER.maxGap;
    textPlain('FARMER', barX, barY - 20, 15, PALETTE.text, 'left');
    rect(barX, barY, barWidth, 12, 'rgba(0,0,0,0.45)');
    rect(barX, barY, barWidth * closeness, 12, state.farmerGap < FARMER.warnGap ? PALETTE.danger : PALETTE.safe);
    if (state.farmerGap < FARMER.warnGap) {
      const blink = Math.floor(state.elapsed * 4) % 2 === 0;
      if (blink) text("HE'S RIGHT BEHIND YOU!", barX + barWidth + 14, barY - 4, 20, PALETTE.danger, 'left');
    }
    // Held mystery-box item, under the score — or how far the next box is.
    if (state.heldItem) {
      const item = ITEMS[state.heldItem];
      const chipY = 56;
      context.fillStyle = 'rgba(20,12,6,0.6)';
      context.fillRect(24, chipY, 250, 34);
      context.strokeStyle = item.rarity === 'epic' ? '#ffd94d' : item.rarity === 'rare' ? '#7ed957' : PALETTE.text;
      context.lineWidth = 2;
      context.strokeRect(24, chipY, 250, 34);
      textPlain(`${item.name}  [E] pakai`, 34, chipY + 9, 18, PALETTE.text, 'left');
    } else {
      const toBox = Math.max(0, state.nextBoxScore - state.score);
      textPlain(`Mystery box: ${toBox} poin lagi`, 24, 62, 17, PALETTE.muted, 'left');
    }
    // Active effect timers, under the item chip.
    const timers = [];
    if (state.jetTimer > 0) timers.push(`JET ${state.jetTimer.toFixed(1)}s`);
    if (state.turboTimer > 0) timers.push(`TURBO ${state.turboTimer.toFixed(1)}s`);
    if (state.shieldTimer > 0) timers.push(`PERISAI ${state.shieldTimer.toFixed(1)}s`);
    if (timers.length > 0) textPlain(timers.join('   '), 24, 98, 17, '#ffd94d', 'left');
    if (state.stageBanner > 0) {
      context.globalAlpha = Math.min(1, state.stageBanner);
      text(STAGES[state.stageIndex].name, FIELD.width / 2, 300, 54, PALETTE.text, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20,10,6,0.32)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      textPlain(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      const mode = DIFFICULTY[state.difficulty]?.label ?? 'Medium';
      const lines = [
        'Thanksgiving is coming — and you are the dinner.',
        'Outrun the farmer from the farmyard to the kitchen,',
        'dodge fences, knives and the oven, and reach the forest.',
        'Jump: Space / ↑ / click    Slide: ↓    Sprint: →    Ease off: ←',
        'Hide in a haystack with ↓ to lose the farmer.  M: sound.',
        `Mode: ${mode} — ganti di tombol bawah (1/2/3 juga bisa).`,
        'Mystery box tiap 150 poin — tekan E untuk pakai itemnya.',
        bestLabel(best),
      ];
      drawPanel('GOBBLE DASH', lines, 'Press Space or click to run for your life');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits for no turkey.', '...but he will wait for you.'], 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      const lines = [finalLabel(state.score), bestLabel(best), '', 'The farmer serves you with cranberry sauce.'];
      drawPanel('Caught for Dinner!', lines, 'Press Space or click to try again');
    } else if (screen === SCREEN_ESCAPED) {
      const lines = [finalLabel(state.score), bestLabel(best), '', 'You made it to the forest. Happy Thanksgiving —', 'this year, you are the guest, not the dinner.'];
      drawPanel('ESCAPED!', lines, 'Press Space or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
