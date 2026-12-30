import type { BiomeId, BiomeTheme } from './types';
import { createSeededRng } from './rules';

export interface BiomeTexturePack {
  stonePattern: CanvasPattern | null;
  stoneCanvas: HTMLCanvasElement;
  glowWhite: HTMLCanvasElement;
  glowAmber: HTMLCanvasElement;
  glowRed: HTMLCanvasElement;
  glowBlue: HTMLCanvasElement;
}

const packCache = new Map<BiomeId, BiomeTexturePack>();
let sharedGlows: {
  white: HTMLCanvasElement;
  amber: HTMLCanvasElement;
  red: HTMLCanvasElement;
  blue: HTMLCanvasElement;
} | null = null;

function createRadialGlow(size: number, innerColor: string, midColor: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function getSharedGlows() {
  if (!sharedGlows) {
    sharedGlows = {
      white: createRadialGlow(192, 'rgba(255,250,235,0.95)', 'rgba(255,240,210,0.28)'),
      amber: createRadialGlow(192, 'rgba(255,212,122,0.95)', 'rgba(235,130,38,0.3)'),
      red: createRadialGlow(192, 'rgba(255,110,88,0.95)', 'rgba(210,42,32,0.3)'),
      blue: createRadialGlow(192, 'rgba(182,222,255,0.9)', 'rgba(92,148,210,0.28)'),
    };
  }
  return sharedGlows;
}

/**
 * Generates realistic weathered masonry stone texture tile for a biome.
 * Uses layered bevels, mortar seams, noise pitting, and crack striations.
 */
function buildStoneTile(biome: BiomeTheme): HTMLCanvasElement {
  const size = 192;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const seed =
    biome.id === 'citadel'
      ? 11
      : biome.id === 'foundry'
      ? 23
      : biome.id === 'obsidian'
      ? 37
      : biome.id === 'glacier'
      ? 53
      : 71;
  const rng = createSeededRng(seed);

  // Dark mortar base
  ctx.fillStyle = biome.stoneDark;
  ctx.fillRect(0, 0, size, size);

  const rowH = 32;
  const rows = size / rowH;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 32;
    let x = -offset;
    while (x < size) {
      const brickW = 48 + Math.floor(rng() * 3) * 16;
      const bx = x + 2;
      const by = r * rowH + 2;
      const bw = brickW - 4;
      const bh = rowH - 4;

      // Subtle brick tone variance
      ctx.fillStyle = biome.stoneBase;
      ctx.fillRect(bx, by, bw, bh);

      const shadeAlpha = rng() * 0.16;
      ctx.fillStyle = rng() < 0.5 ? `rgba(0,0,0,${shadeAlpha})` : `rgba(255,245,230,${shadeAlpha * 0.6})`;
      ctx.fillRect(bx, by, bw, bh);

      // Top/left specular bevel
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(bx, by, bw, 2);
      ctx.fillRect(bx, by, 2, bh);

      // Bottom/right recessed shadow bevel
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(bx, by + bh - 2, bw, 2);
      ctx.fillRect(bx + bw - 2, by, 2, bh);

      // Surface grain pitting
      for (let g = 0; g < 18; g++) {
        const gx = bx + rng() * bw;
        const gy = by + rng() * bh;
        const gs = 1 + rng() * 2;
        ctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,240,220,0.06)';
        ctx.fillRect(gx, gy, gs, gs);
      }

      // Occasional weathering crack
      if (rng() < 0.35) {
        ctx.strokeStyle = 'rgba(0,0,0,0.38)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const cx = bx + 6 + rng() * (bw - 12);
        const cy = by + rng() * 8;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + (rng() - 0.5) * 10, cy + 8 + rng() * 12);
        ctx.stroke();
      }

      x += brickW;
    }
  }

  // Fine photographic micro-noise across whole tile
  for (let i = 0; i < 650; i++) {
    const nx = rng() * size;
    const ny = rng() * size;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.035)';
    ctx.fillRect(nx, ny, 1.5, 1.5);
  }

  return c;
}

export function getBiomeTextures(
  ctx: CanvasRenderingContext2D,
  biome: BiomeTheme
): BiomeTexturePack {
  const existing = packCache.get(biome.id);
  if (existing) return existing;
  const stoneCanvas = buildStoneTile(biome);
  const glows = getSharedGlows();
  const pack: BiomeTexturePack = {
    stoneCanvas,
    stonePattern: ctx.createPattern(stoneCanvas, 'repeat'),
    glowWhite: glows.white,
    glowAmber: glows.amber,
    glowRed: glows.red,
    glowBlue: glows.blue,
  };
  packCache.set(biome.id, pack);
  return pack;
}
