import { CHARACTERS } from '../../shared/characters';
import type { CharacterId } from '../../shared/types';
import { getLaserPhase } from './rules';
import type { BiomeTexturePack } from './textures';
import type {
  BiomeTheme,
  Enemy,
  LaserHazard,
  LevelData,
  Platform,
  Projectile,
  SpikeStrip,
  TorchProp,
} from './types';

export interface RenderPlayer {
  characterId: CharacterId;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  dashing: boolean;
  invulnTimer: number;
  scaleX: number;
  scaleY: number;
  walkDist: number;
  animTime: number;
  alive: boolean;
  label?: string;
}

export function drawParallaxBackground(
  ctx: CanvasRenderingContext2D,
  vw: number,
  vh: number,
  camX: number,
  biome: BiomeTheme,
  timeSec: number
): void {
  // Deep moody atmospheric sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, vh);
  skyGrad.addColorStop(0, biome.skyTop);
  skyGrad.addColorStop(0.55, biome.skyBottom);
  skyGrad.addColorStop(1, '#080a0e');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, vw, vh);

  // Soft drifting storm cloud strata across upper sky
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const span = 520;
    const cx = ((i * span - camX * 0.04 - timeSec * (6 + i * 1.5)) % (vw + span * 2) + (vw + span * 2)) % (vw + span * 2) - span;
    const cy = 70 + (i % 3) * 78;
    const rw = 260 + (i % 2) * 140;
    const rh = 72 + (i % 3) * 26;
    const cg = ctx.createRadialGradient(cx, cy, 12, cx, cy, rw);
    cg.addColorStop(0, 'rgba(18, 24, 34, 0.58)');
    cg.addColorStop(0.55, 'rgba(28, 38, 52, 0.24)');
    cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Eclipse sun / atmospheric moon disc with soft volumetric corona
  const sunX = vw * 0.72 - camX * 0.012;
  const sunY = vh * 0.19;
  if (biome.id === 'eclipse') {
    const halo = ctx.createRadialGradient(sunX, sunY, 34, sunX, sunY, 240);
    halo.addColorStop(0, 'rgba(245, 188, 96, 0.65)');
    halo.addColorStop(0.32, 'rgba(186, 94, 48, 0.26)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#07060a';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 124, 0.88)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else {
    const moonR = biome.id === 'glacier' ? 42 : 38;
    const halo = ctx.createRadialGradient(sunX, sunY, moonR * 0.4, sunX, sunY, 260);
    halo.addColorStop(0, biome.id === 'foundry' ? 'rgba(255,204,132,0.46)' : 'rgba(210,226,248,0.42)');
    halo.addColorStop(0.32, biome.id === 'foundry' ? 'rgba(210,126,64,0.16)' : 'rgba(116,146,184,0.14)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 260, 0, Math.PI * 2);
    ctx.fill();

    const disc = ctx.createRadialGradient(sunX - 10, sunY - 10, 4, sunX, sunY, moonR);
    disc.addColorStop(0, biome.id === 'foundry' ? '#ffe2b6' : '#edf4ff');
    disc.addColorStop(0.75, biome.id === 'foundry' ? '#d49a60' : '#96adc6');
    disc.addColorStop(1, biome.id === 'foundry' ? '#7a4b28' : '#536578');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sunX, sunY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle lunar shading craters (separate paths so fill stays clean)
    ctx.fillStyle = 'rgba(28, 38, 52, 0.2)';
    ctx.beginPath();
    ctx.arc(sunX + 9, sunY - 7, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sunX - 11, sunY + 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sunX + 6, sunY + 14, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft feathered volumetric god rays (no hard edges!)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const rayX = ((i * 440 + 180 - camX * 0.06) % (vw + 600) + (vw + 600)) % (vw + 600) - 240;
    const sway = Math.sin(timeSec * 0.22 + i * 1.4) * 26;
    const halfW = 140 + (i % 2) * 55;
    ctx.save();
    ctx.translate(rayX + sway, -30);
    ctx.rotate(0.28);
    const rg = ctx.createLinearGradient(-halfW, 0, halfW, 0);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(0.35, biome.godRayColor.replace(/[\d.]+\)$/, '0.03)'));
    rg.addColorStop(0.5, biome.godRayColor.replace(/[\d.]+\)$/, '0.085)'));
    rg.addColorStop(0.65, biome.godRayColor.replace(/[\d.]+\)$/, '0.03)'));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-halfW, 0, halfW * 2, vh * 1.3);
    ctx.restore();
  }
  ctx.restore();

  // Far mountain ridge silhouette with natural rugged ridges (0.1x parallax)
  ctx.fillStyle = biome.farRidge;
  ctx.beginPath();
  ctx.moveTo(0, vh);
  const farSpan = 300;
  const farOffset = -(camX * 0.1) % farSpan;
  for (let x = farOffset - farSpan; x <= vw + farSpan; x += farSpan) {
    const idx = Math.floor((x - farOffset + camX * 0.1) / farSpan);
    const peak = 395 + Math.abs(Math.sin(idx * 1.7 + 0.5)) * 120;
    const shoulder = 345 + Math.abs(Math.cos(idx * 2.1 + 0.8)) * 70;
    const saddle = 285 + Math.abs(Math.sin(idx * 2.9 + 1.2)) * 55;
    ctx.lineTo(x, vh - saddle);
    ctx.lineTo(x + farSpan * 0.25, vh - shoulder);
    ctx.lineTo(x + farSpan * 0.48, vh - peak);
    ctx.lineTo(x + farSpan * 0.62, vh - peak * 0.94);
    ctx.lineTo(x + farSpan * 0.82, vh - shoulder * 0.92);
    ctx.lineTo(x + farSpan, vh - saddle);
  }
  ctx.lineTo(vw, vh);
  ctx.closePath();
  ctx.fill();

  // Atmospheric valley haze separating far peaks from midground citadel
  const mist1 = ctx.createLinearGradient(0, vh * 0.25, 0, vh * 0.82);
  mist1.addColorStop(0, 'rgba(0,0,0,0)');
  mist1.addColorStop(0.55, biome.fogColor);
  mist1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mist1;
  ctx.fillRect(0, vh * 0.25, vw, vh * 0.57);

  // Midground towering ruined citadel spires & viaduct arches (0.24x parallax)
  const archW = 280;
  const archStart = -(camX * 0.24) % archW;
  for (let x = archStart - archW; x <= vw + archW; x += archW) {
    const idx = Math.floor((x - archStart + camX * 0.24) / archW);
    const isKeep = Math.abs(Math.sin(idx * 2.4 + 0.3)) > 0.45;
    const towerH = isKeep ? 470 + Math.abs(Math.cos(idx * 1.9)) * 90 : 340;
    const topY = vh - towerH;

    ctx.fillStyle = biome.midRuins;
    ctx.fillRect(x, topY, 54, towerH);

    // Battlement crenels on towers
    if (isKeep) {
      ctx.fillRect(x - 6, topY - 14, 16, 18);
      ctx.fillRect(x + 19, topY - 14, 16, 18);
      ctx.fillRect(x + 44, topY - 14, 16, 18);
      // Warm distant citadel torchlight windows with soft radial bloom
      const wg = ctx.createRadialGradient(x + 26.5, topY + 43, 2, x + 26.5, topY + 43, 28);
      wg.addColorStop(0, 'rgba(255, 198, 102, 0.48)');
      wg.addColorStop(0.45, 'rgba(255, 148, 52, 0.16)');
      wg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(x + 26.5, topY + 43, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 204, 104, 0.72)';
      ctx.fillRect(x + 23, topY + 36, 7, 15);
      ctx.fillRect(x + 23, topY + 86, 7, 15);
    }

    // Elevated connecting stone viaduct arches
    ctx.fillStyle = biome.midRuins;
    const bridgeY = vh - 305;
    ctx.fillRect(x + 54, bridgeY, archW - 54, 24);
    ctx.beginPath();
    ctx.moveTo(x + 54, bridgeY + 24);
    ctx.quadraticCurveTo(x + 54 + (archW - 54) * 0.5, bridgeY + 95, x + archW, bridgeY + 24);
    ctx.lineTo(x + archW, bridgeY + 120);
    ctx.lineTo(x + 54, bridgeY + 120);
    ctx.closePath();
    // Carve arch illusion using slightly deeper haze color
    ctx.fillStyle = biome.farRidge;
    ctx.fill();
    // Restore arch span side struts
    ctx.fillStyle = biome.midRuins;
    ctx.fillRect(x + 54, bridgeY + 20, 12, 300);
    ctx.fillRect(x + archW - 12, bridgeY + 20, 12, 300);
  }

  // Soft lower valley mist behind foreground platforms
  const mist2 = ctx.createLinearGradient(0, vh * 0.55, 0, vh);
  mist2.addColorStop(0, 'rgba(0,0,0,0)');
  mist2.addColorStop(0.7, biome.fogColor);
  mist2.addColorStop(1, 'rgba(6, 8, 12, 0.85)');
  ctx.fillStyle = mist2;
  ctx.fillRect(0, vh * 0.55, vw, vh * 0.45);

  // Subtle distant storm lightning flash in Citadel biome
  if (biome.id === 'citadel') {
    const flash = Math.sin(timeSec * 0.73) * Math.sin(timeSec * 2.91);
    if (flash > 0.96) {
      ctx.fillStyle = `rgba(195, 220, 255, ${(flash - 0.96) * 2.2})`;
      ctx.fillRect(0, 0, vw, vh);
    }
  }
}

export function drawHangingChains(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  camX: number,
  vw: number,
  timeSec: number
): void {
  ctx.strokeStyle = 'rgba(30, 35, 42, 0.75)';
  ctx.lineWidth = 3;
  for (const chain of level.chains) {
    const sx = chain.x - camX;
    if (sx < -60 || sx > vw + 60) continue;
    const sway = Math.sin(timeSec * 0.8 + chain.swayPhase) * 10;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.quadraticCurveTo(sx + sway * 0.5, chain.length * 0.5, sx + sway, chain.length);
    ctx.stroke();

    // Subtle chain link notches
    ctx.fillStyle = 'rgba(72, 82, 94, 0.45)';
    for (let y = 14; y < chain.length; y += 22) {
      const t = y / chain.length;
      const lx = sx + sway * t * t;
      ctx.fillRect(lx - 3, y, 6, 8);
    }
  }
}

export function drawPlatform(
  ctx: CanvasRenderingContext2D,
  p: Platform,
  biome: BiomeTheme,
  tex: BiomeTexturePack
): void {
  if (p.crumbleState === 'fallen') return;

  const shakeX = p.crumbleState === 'shaking' ? (Math.sin(performance.now() * 0.08) * 3) : 0;
  const x = p.x + shakeX;
  const y = p.y;

  // Cast deep drop shadow below platform
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.fillRect(x + 8, y + p.h, p.w - 4, 14);

  if (p.kind === 'moving') {
    // Riveted steel viaduct carriage
    const grad = ctx.createLinearGradient(x, y, x, y + p.h);
    grad.addColorStop(0, '#5a6674');
    grad.addColorStop(0.25, '#39434f');
    grad.addColorStop(1, '#1c2229');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, p.w, p.h);

    // Steel rails
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, y, p.w, 2);
    ctx.fillStyle = biome.accentColor;
    ctx.fillRect(x + 4, y + p.h - 5, p.w - 8, 2);

    // Rivets
    ctx.fillStyle = '#14181e';
    for (let rx = x + 12; rx < x + p.w - 8; rx += 22) {
      ctx.beginPath();
      ctx.arc(rx, y + 10, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (p.kind === 'crumble') {
    // Fractured unstable sandstone ledge
    ctx.save();
    ctx.fillStyle = tex.stonePattern || biome.stoneBase;
    ctx.translate(x, y);
    ctx.fillRect(0, 0, p.w, p.h);
    ctx.restore();

    ctx.strokeStyle = p.crumbleState === 'shaking' ? '#ff9642' : '#0f1318';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, p.w - 2, p.h - 2);

    // Top highlight dust edge
    ctx.fillStyle = p.crumbleState === 'shaking' ? 'rgba(255,172,96,0.55)' : biome.mossOrRim;
    ctx.fillRect(x, y, p.w, 4);

    // Glowing fracture lines warning player it crumbles
    ctx.strokeStyle = p.crumbleState === 'shaking' ? 'rgba(255,140,60,0.9)' : 'rgba(0,0,0,0.68)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + p.w * 0.25, y);
    ctx.lineTo(x + p.w * 0.3, y + p.h * 0.55);
    ctx.lineTo(x + p.w * 0.22, y + p.h);
    ctx.moveTo(x + p.w * 0.68, y);
    ctx.lineTo(x + p.w * 0.62, y + p.h * 0.6);
    ctx.lineTo(x + p.w * 0.71, y + p.h);
    ctx.stroke();
    return;
  }

  // Solid textured masonry block extending smoothly into the chasm below
  const drawH = p.h >= 200 ? Math.max(p.h, 620) : p.h;
  ctx.save();
  ctx.fillStyle = tex.stonePattern || biome.stoneBase;
  ctx.fillRect(x, y, p.w, drawH);
  ctx.restore();

  // Ambient occlusion gradient descending into chasm
  const ao = ctx.createLinearGradient(x, y, x, y + Math.min(460, drawH));
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(0.45, 'rgba(0,0,0,0.34)');
  ao.addColorStop(0.85, 'rgba(5,7,11,0.88)');
  ao.addColorStop(1, 'rgba(5,7,11,0.98)');
  ctx.fillStyle = ao;
  ctx.fillRect(x, y, p.w, drawH);

  // Thick carved stone cap flagstone ledge
  const capH = 12;
  const capGrad = ctx.createLinearGradient(x, y, x, y + capH);
  capGrad.addColorStop(0, biome.stoneLight);
  capGrad.addColorStop(1, biome.stoneDark);
  ctx.fillStyle = capGrad;
  ctx.fillRect(x - 2, y, p.w + 4, capH);

  // Wet specular rim highlight on top surface
  ctx.fillStyle = biome.mossOrRim;
  ctx.fillRect(x - 2, y, p.w + 4, 2.5);
  ctx.fillStyle = 'rgba(255, 245, 224, 0.24)';
  ctx.fillRect(x, y, p.w, 1.2);

  // Side vertical shadows
  ctx.fillStyle = 'rgba(0,0,0,0.58)';
  ctx.fillRect(x, y + capH, 4, drawH - capH);
  ctx.fillRect(x + p.w - 4, y + capH, 4, drawH - capH);
}

export function drawSpikes(ctx: CanvasRenderingContext2D, s: SpikeStrip): void {
  const step = s.w / s.spikeCount;
  // Iron base rail
  ctx.fillStyle = '#181c22';
  ctx.fillRect(s.x - 2, s.y + s.h - 5, s.w + 4, 6);

  for (let i = 0; i < s.spikeCount; i++) {
    const sx = s.x + i * step;
    const tipX = sx + step * 0.5;
    const tipY = s.y;
    const baseY = s.y + s.h - 3;

    // Left lit steel blade face
    ctx.fillStyle = '#8b97a6';
    ctx.beginPath();
    ctx.moveTo(sx + 1, baseY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX, baseY);
    ctx.closePath();
    ctx.fill();

    // Right shadowed steel blade face
    ctx.fillStyle = '#2d3540';
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(sx + step - 1, baseY);
    ctx.lineTo(tipX, baseY);
    ctx.closePath();
    ctx.fill();

    // Crimson dried-ember tip sheen for instant danger readability
    ctx.fillStyle = 'rgba(214, 68, 52, 0.85)';
    ctx.beginPath();
    ctx.moveTo(tipX - 2.5, tipY + 6);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX + 2.5, tipY + 6);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawLaser(
  ctx: CanvasRenderingContext2D,
  laser: LaserHazard,
  timeSec: number,
  tex: BiomeTexturePack
): void {
  const { phase, phaseProgress, offsetX } = getLaserPhase(laser, timeSec);
  const lx = laser.baseX + offsetX;
  const yTop = Math.min(laser.y1, laser.y2);
  const yBot = Math.max(laser.y1, laser.y2);

  // Heavy steel emitter housings (top & bottom)
  ctx.fillStyle = '#222831';
  ctx.fillRect(lx - 14, yTop - 14, 28, 18);
  ctx.fillRect(lx - 14, yBot - 6, 28, 10);
  ctx.fillStyle = '#536070';
  ctx.fillRect(lx - 12, yTop - 13, 24, 3);
  ctx.fillRect(lx - 12, yBot - 5, 24, 2);

  // Emitter lens glow
  ctx.fillStyle = phase === 'active' ? '#ffdfd6' : phase === 'telegraph' ? '#ff8b42' : '#4a1c1a';
  ctx.fillRect(lx - 6, yTop + 1, 12, 4);
  ctx.fillRect(lx - 6, yBot - 7, 12, 3);

  if (phase === 'telegraph') {
    const pulse = 0.35 + Math.sin(phaseProgress * 28) * 0.28;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 92, 62, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(lx, yTop + 4);
    ctx.lineTo(lx, yBot - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (phase === 'active') {
    // Wide outer additive heat halo
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const outerGrad = ctx.createLinearGradient(lx - 18, 0, lx + 18, 0);
    outerGrad.addColorStop(0, 'rgba(255, 45, 32, 0)');
    outerGrad.addColorStop(0.35, 'rgba(255, 58, 42, 0.55)');
    outerGrad.addColorStop(0.5, 'rgba(255, 232, 210, 0.95)');
    outerGrad.addColorStop(0.65, 'rgba(255, 58, 42, 0.55)');
    outerGrad.addColorStop(1, 'rgba(255, 45, 32, 0)');
    ctx.fillStyle = outerGrad;
    ctx.fillRect(lx - 18, yTop + 2, 36, yBot - yTop - 6);

    // Core beam shimmer
    ctx.fillStyle = '#fff5ee';
    const jitter = Math.sin(timeSec * 62 + laser.id) * 1.4;
    ctx.fillRect(lx - 3 + jitter, yTop + 2, 6, yBot - yTop - 6);

    // Top & bottom scorch glow
    ctx.drawImage(tex.glowRed, lx - 48, yTop - 42, 96, 96);
    ctx.drawImage(tex.glowRed, lx - 48, yBot - 52, 96, 96);
    ctx.restore();
  }
}

export function drawTorch(
  ctx: CanvasRenderingContext2D,
  torch: TorchProp,
  timeSec: number,
  checkpointsEnabled: boolean
): void {
  const tx = torch.x;
  const ty = torch.y;

  // Wrought iron brazier pedestal
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(tx - 4, ty + 14, 8, 34);
  ctx.beginPath();
  ctx.moveTo(tx - 15, ty + 8);
  ctx.lineTo(tx + 15, ty + 8);
  ctx.lineTo(tx + 10, ty + 19);
  ctx.lineTo(tx - 10, ty + 19);
  ctx.closePath();
  ctx.fill();

  if (torch.isCheckpoint) {
    // Checkpoint monument ring behind brazier
    ctx.strokeStyle = checkpointsEnabled
      ? torch.activated
        ? '#ffd36b'
        : '#6e7b8a'
      : '#2c313a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tx, ty - 2, 22, Math.PI, 0);
    ctx.stroke();

    if (!checkpointsEnabled) return; // Hardcore mode extinguishes checkpoints
  }

  const flicker = Math.sin(timeSec * 14 + torch.phase) * 3;
  const flameH = (torch.isCheckpoint ? (torch.activated ? 32 : 18) : 21) + flicker;
  const flameW = torch.isCheckpoint ? (torch.activated ? 12 : 8) : 9;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fGrad = ctx.createRadialGradient(tx, ty + 2, 1, tx, ty + 2, flameH);
  fGrad.addColorStop(0, '#fff7cf');
  fGrad.addColorStop(0.45, torch.color);
  fGrad.addColorStop(1, 'rgba(255, 80, 12, 0)');
  ctx.fillStyle = fGrad;
  ctx.beginPath();
  ctx.moveTo(tx - flameW, ty + 9);
  ctx.quadraticCurveTo(tx - flameW * 0.6, ty - flameH * 0.4, tx + Math.sin(timeSec * 18 + torch.phase) * 3, ty - flameH);
  ctx.quadraticCurveTo(tx + flameW * 0.6, ty - flameH * 0.4, tx + flameW, ty + 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawTrophyAltar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number,
  tex: BiomeTexturePack
): void {
  const bob = Math.sin(timeSec * 2.8) * 5;
  const cy = y + bob;

  // Stone altar pedestal
  ctx.fillStyle = '#252a32';
  ctx.fillRect(x - 28, y + 36, 56, 20);
  ctx.fillStyle = '#4c5563';
  ctx.fillRect(x - 32, y + 34, 64, 5);
  ctx.fillStyle = '#c98a2c';
  ctx.fillRect(x - 22, y + 39, 44, 3);

  // Radiant golden column beacon rising into the sky
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamGrad = ctx.createLinearGradient(x, y - 240, x, y + 40);
  beamGrad.addColorStop(0, 'rgba(255, 212, 108, 0)');
  beamGrad.addColorStop(0.65, 'rgba(255, 198, 72, 0.16)');
  beamGrad.addColorStop(1, 'rgba(255, 224, 130, 0.36)');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(x - 42, y - 240, 84, 280);
  ctx.drawImage(tex.glowAmber, x - 90, cy - 82, 180, 180);
  ctx.restore();

  // Ornate Trophy Cup silhouette
  ctx.save();
  ctx.translate(x, cy);
  const cupGrad = ctx.createLinearGradient(-18, -22, 18, 22);
  cupGrad.addColorStop(0, '#fff2b8');
  cupGrad.addColorStop(0.35, '#e8ac3c');
  cupGrad.addColorStop(0.7, '#b5741a');
  cupGrad.addColorStop(1, '#ffd978');

  // Handles
  ctx.strokeStyle = '#d99b38';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-15, -6, 9, Math.PI * 0.55, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(15, -6, 9, -Math.PI * 0.55, Math.PI * 0.45);
  ctx.stroke();

  // Chalice bowl
  ctx.fillStyle = cupGrad;
  ctx.beginPath();
  ctx.moveTo(-17, -18);
  ctx.lineTo(17, -18);
  ctx.quadraticCurveTo(15, 6, 4, 8);
  ctx.lineTo(4, 20);
  ctx.lineTo(12, 26);
  ctx.lineTo(-12, 26);
  ctx.lineTo(-4, 20);
  ctx.lineTo(-4, 8);
  ctx.quadraticCurveTo(-15, 6, -17, -18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c3808';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Specular glint sweep
  ctx.fillStyle = 'rgba(255, 255, 240, 0.72)';
  ctx.beginPath();
  ctx.moveTo(-10, -15);
  ctx.lineTo(-4, -15);
  ctx.lineTo(-2, 4);
  ctx.lineTo(-7, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  timeSec: number,
  playerX: number,
  playerY: number
): void {
  const cx = e.x + e.w * 0.5;
  const cy = e.y + e.h * 0.5;

  ctx.save();
  ctx.translate(cx, cy);

  if (e.state === 'ko') {
    const fade = Math.max(0, 1 - e.koTimer / 0.35);
    ctx.globalAlpha = fade;
    ctx.rotate(e.facing * e.koTimer * 9);
    ctx.scale(1, 0.55 + fade * 0.45);
  }

  const flashing = e.hitFlash > 0;
  const tele = e.state === 'telegraph';

  if (e.kind === 'melee') {
    // Contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, e.h * 0.5, 16, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(e.facing, 1);
    const stride = e.state === 'attack' ? Math.sin(timeSec * 24) * 7 : Math.sin(e.animTime * 7) * 4;
    // Armored legs
    ctx.fillStyle = flashing ? '#fff' : '#1e2229';
    ctx.fillRect(-8 + stride, 6, 7, 15);
    ctx.fillRect(2 - stride, 6, 7, 15);

    // Hunched iron brute torso
    ctx.fillStyle = flashing ? '#fff' : tele ? '#752923' : '#2f343d';
    ctx.beginPath();
    ctx.moveTo(-14, 9);
    ctx.lineTo(-16, -12);
    ctx.lineTo(12, -16);
    ctx.lineTo(16, 8);
    ctx.closePath();
    ctx.fill();

    // Jagged steel shoulder spike
    ctx.fillStyle = flashing ? '#fff' : '#5e6978';
    ctx.beginPath();
    ctx.moveTo(-13, -10);
    ctx.lineTo(-6, -24);
    ctx.lineTo(2, -14);
    ctx.closePath();
    ctx.fill();

    // Cleaver blade
    ctx.fillStyle = flashing ? '#fff' : '#96a2b0';
    ctx.fillRect(10, -4, 15, 7);

    // Glowing menacing visor eye
    ctx.fillStyle = tele ? '#ffdd55' : '#ff4030';
    ctx.fillRect(6, -11, 7, 3.5);
  } else if (e.kind === 'ranged') {
    // Contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, e.h * 0.5, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(e.facing, 1);
    // Tattered dark robe
    ctx.fillStyle = flashing ? '#fff' : '#241c24';
    ctx.beginPath();
    ctx.moveTo(-12, 24);
    ctx.lineTo(-9, -12);
    ctx.lineTo(9, -12);
    ctx.lineTo(13, 24);
    ctx.closePath();
    ctx.fill();

    // Brass mantle & hood
    ctx.fillStyle = flashing ? '#fff' : '#4f3829';
    ctx.fillRect(-10, -14, 20, 8);
    ctx.fillStyle = flashing ? '#fff' : '#1b151c';
    ctx.beginPath();
    ctx.arc(0, -17, 9, Math.PI, 0);
    ctx.lineTo(9, -12);
    ctx.lineTo(-9, -12);
    ctx.closePath();
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = tele ? '#fff2b0' : '#ff8c38';
    ctx.fillRect(2, -17, 5, 3);

    // Arcanist staff + charging orb
    ctx.strokeStyle = '#6c5a4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 22);
    ctx.lineTo(14, -18);
    ctx.stroke();

    if (tele) {
      ctx.fillStyle = '#ff6a33';
      ctx.beginPath();
      ctx.arc(14, -20, 6 + Math.sin(timeSec * 36) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Flying Wraith Ravager
    const flap = Math.sin(timeSec * (e.state === 'attack' ? 20 : 11) + e.id) * 14;
    ctx.scale(e.facing, 1);

    // Bat-like tattered obsidian wings
    ctx.fillStyle = flashing ? '#fff' : tele ? '#592323' : '#1f1d28';
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(-24, -14 + flap);
    ctx.lineTo(-14, 4 + flap * 0.4);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(24, -14 + flap);
    ctx.lineTo(14, 4 + flap * 0.4);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();

    // Body core & horned skull mask
    ctx.fillStyle = flashing ? '#fff' : '#312f3d';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = tele ? '#ffdd55' : '#ff4738';
    ctx.fillRect(3, -3, 5, 3);
  }

  ctx.restore();

  // Ranged enemy targeting laser sightline during telegraph windup
  if (e.kind === 'ranged' && tele && e.alive) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 118, 56, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(cx + e.facing * 14, cy - 18);
    ctx.lineTo(playerX, playerY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

export function drawProjectile(ctx: CanvasRenderingContext2D, pr: Projectile, tex: BiomeTexturePack): void {
  if (!pr.active) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(pr.fromPlayer ? tex.glowBlue : tex.glowRed, pr.x - 24, pr.y - 24, 48, 48);
  ctx.fillStyle = '#fff6ea';
  ctx.beginPath();
  ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawWarrior(
  ctx: CanvasRenderingContext2D,
  p: RenderPlayer,
  timeSec: number,
  isRemote = false
): void {
  const meta = CHARACTERS[p.characterId];
  const cx = p.x + p.w * 0.5;
  const footY = p.y + p.h;

  // Ground contact shadow
  if (p.alive) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    ctx.beginPath();
    ctx.ellipse(cx, footY, p.grounded ? 16 : 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  if (isRemote) {
    ctx.globalAlpha = p.alive ? 0.86 : 0.3;
  } else if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }

  ctx.translate(cx, footY);
  ctx.scale(p.facing * p.scaleX, p.scaleY);

  const runAmp = p.grounded && Math.abs(p.vx) > 25 ? Math.min(1, Math.abs(p.vx) / 280) : 0;
  const stride = Math.sin(p.walkDist * 0.095) * 9 * runAmp;
  const bob = p.grounded
    ? Math.abs(Math.cos(p.walkDist * 0.095)) * -3 * runAmp + Math.sin(timeSec * 3.1) * (1 - runAmp) * 1.2
    : 0;
  const lean = p.dashing ? 0.34 : Math.min(0.18, Math.max(-0.18, Math.abs(p.vx) / 2400));

  ctx.translate(0, bob);
  ctx.rotate(lean);

  // Flowing cloak / scarf trailing behind warrior
  const cloakWave = Math.sin(timeSec * 10 - p.walkDist * 0.06) * (3 + runAmp * 6 + (p.dashing ? 8 : 0));
  ctx.fillStyle = meta.cloakHex;
  ctx.beginPath();
  ctx.moveTo(-4, -32);
  ctx.quadraticCurveTo(-18 - runAmp * 10, -20 + cloakWave * 0.4, -22 - runAmp * 14, -6 + cloakWave);
  ctx.lineTo(-10 - runAmp * 5, -4 + cloakWave * 0.3);
  ctx.lineTo(2, -16);
  ctx.closePath();
  ctx.fill();

  // Legs & heavy steel greaves
  ctx.fillStyle = '#171b20';
  ctx.fillRect(-6 + stride, -16, 7, 16);
  ctx.fillRect(1 - stride, -16, 7, 16);
  ctx.fillStyle = meta.armorHex;
  ctx.fillRect(-5 + stride, -10, 6, 6);
  ctx.fillRect(2 - stride, -10, 6, 6);

  // Torso plate armor
  ctx.fillStyle = meta.armorHex;
  ctx.beginPath();
  ctx.moveTo(-9, -15);
  ctx.lineTo(-11, -33);
  ctx.lineTo(10, -33);
  ctx.lineTo(9, -15);
  ctx.closePath();
  ctx.fill();

  // Rim highlight edge on chestplate
  ctx.fillStyle = meta.accentHex;
  ctx.fillRect(-10, -33, 20, 4);
  ctx.fillStyle = 'rgba(255,245,220,0.25)';
  ctx.fillRect(6, -32, 3, 15);

  // Character-specific weapon/accessory silhouette
  if (p.characterId === 'matariq') {
    // Heavy forged warhammer strapped diagonally across back
    ctx.strokeStyle = '#5c4028';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, -44);
    ctx.lineTo(10, -14);
    ctx.stroke();
    ctx.fillStyle = '#758290';
    ctx.fillRect(-20, -49, 14, 10);
  } else if (p.characterId === 'boughaf') {
    // Glowing brass nomad lantern at belt
    ctx.fillStyle = '#ffcf6b';
    ctx.beginPath();
    ctx.arc(8, -19, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.characterId === 'al_zaaqi') {
    // Twin wind-curved storm dagger glint
    ctx.fillStyle = '#d4e6f9';
    ctx.beginPath();
    ctx.moveTo(6, -22);
    ctx.lineTo(18, -18);
    ctx.lineTo(8, -15);
    ctx.closePath();
    ctx.fill();
  }

  // Helmet / head
  ctx.fillStyle = p.characterId === 'al_zaaqi' ? '#1f2c3f' : '#2a3038';
  ctx.beginPath();
  ctx.arc(0, -39, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Distinct headgear per Arabic hero
  if (p.characterId === 'abu_al_quroon') {
    // Iconic sweeping curved ram horns!
    ctx.strokeStyle = '#b99c72';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -44);
    ctx.quadraticCurveTo(-17, -56, -13, -38);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -44);
    ctx.quadraticCurveTo(17, -56, 13, -38);
    ctx.stroke();
    ctx.strokeStyle = '#5c4b36';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (p.characterId === 'matariq') {
    // Forged bronze crown brow band
    ctx.fillStyle = '#c98a2c';
    ctx.fillRect(-9, -43, 18, 4);
  } else if (p.characterId === 'al_zaaqi') {
    // Pointed desert gale hood
    ctx.fillStyle = '#1d2b40';
    ctx.beginPath();
    ctx.moveTo(-12, -36);
    ctx.lineTo(-4, -50);
    ctx.lineTo(9, -40);
    ctx.closePath();
    ctx.fill();
  } else {
    // Boughaf's hammered steel nomad mask
    ctx.fillStyle = '#738090';
    ctx.fillRect(-4, -43, 12, 9);
  }

  // Glowing visor eyes
  ctx.fillStyle = meta.visorGlowHex;
  ctx.fillRect(2, -41, 6, 3);

  // Dash impact slash crescent
  if (p.dashing) {
    ctx.strokeStyle = meta.visorGlowHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(8, -26, 22, -0.9, 0.9);
    ctx.stroke();
  }

  ctx.restore();

  // Remote player overhead nameplate
  if (p.label) {
    ctx.save();
    ctx.font = '600 11px Manrope, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    const textW = ctx.measureText(p.label).width + 12;
    ctx.fillRect(cx - textW * 0.5, p.y - 24, textW, 17);
    ctx.fillStyle = '#ece6d9';
    ctx.fillText(p.label, cx, p.y - 12);
    ctx.restore();
  }
}
