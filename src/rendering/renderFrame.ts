import {
  GRID_H,
  GRID_W,
  HISTORY_LENGTH,
  MAX_HERBIVORE_POP,
  MAX_PLANKTON,
  MAX_PREDATOR_POP,
} from '../simulation/constants';
import type { Reef } from '../simulation/reef';
import { getSandSurfaceY, STATIC_ROCKS, STATIC_SHELLS } from '../simulation/world';
import { SPRITES } from './sprites';

const SURFACE_Y = 9;
const SAND_TOP = GRID_H - 14;

/** Paints one frame, back to front. */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  reef: Reef,
  viewportWidth = GRID_W,
  graphExpanded = false,
): void {
  const t = reef.time;
  ctx.imageSmoothingEnabled = false;
  const worldOffset = Math.round((viewportWidth - GRID_W) / 2);
  ctx.save();
  ctx.translate(worldOffset, 0);
  drawWater(ctx, reef, t, -worldOffset, viewportWidth - worldOffset);
  drawPlankton(ctx, reef, t);
  drawRocks(ctx);
  drawAlgae(ctx, reef);
  drawNutrients(ctx, reef);
  drawSand(ctx, reef, t, -worldOffset, viewportWidth - worldOffset);
  drawShells(ctx);
  drawClams(ctx, reef);
  drawBenthicCleaners(ctx, reef, t);
  drawBubbles(ctx, reef, t);
  drawPulseWaves(ctx, reef, -worldOffset, viewportWidth - worldOffset);
  drawPellets(ctx, reef);
  drawJellyfish(ctx, reef, t);
  drawFish(ctx, reef, t);
  drawHud(ctx, reef, -worldOffset, graphExpanded);
  ctx.restore();
}

function drawWater(ctx: CanvasRenderingContext2D, reef: Reef, t: number, left: number, right: number): void {
  ctx.fillStyle = '#071b2e';
  ctx.fillRect(left, 0, right - left, GRID_H);
  ctx.fillStyle = '#0a253d';
  ctx.fillRect(left, 0, right - left, Math.round(GRID_H * 0.68));
  ctx.fillStyle = '#0d314f';
  ctx.fillRect(left, 0, right - left, Math.round(GRID_H * 0.4));
  ctx.fillStyle = '#113e63';
  ctx.fillRect(left, 0, right - left, Math.round(GRID_H * 0.16));
  const lightNorm = reef.params.lightIntensity / 100;
  const shaftAlpha = (0.02 + lightNorm * 0.08).toFixed(3);
  ctx.fillStyle = `rgba(125, 211, 252, ${shaftAlpha})`;
  for (let i = 0; i < 4; i++) {
    const rayX = Math.round(32 + i * 56 + Math.sin(t * 0.6 + i * 1.5) * 8);
    for (let y = 10; y < SAND_TOP - 10; y += 2) {
      const shift = Math.round((y - 10) * 0.18);
      const w = 7 + Math.round(lightNorm * 5) + (i % 2) * 3;
      ctx.fillRect(rayX + shift, y, w, 1);
    }
  }
  ctx.fillStyle = '#38bdf8';
  for (let x = left; x < right; x++) {
    const wave = Math.round(Math.sin(x * 0.14 + t * 2.2) * 1);
    ctx.fillRect(x, SURFACE_Y + wave, 1, 1);
    if ((x + Math.floor(t * 6)) % 7 === 0) {
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(x, SURFACE_Y + wave, 1, 1);
      ctx.fillStyle = '#38bdf8';
    }
  }
}

function drawPlankton(ctx: CanvasRenderingContext2D, reef: Reef, t: number): void {
  for (const pl of reef.plankton) {
    const px = Math.round(pl.x);
    const py = Math.round(pl.y + Math.sin(t * 2.6 + pl.phase) * 0.8);
    const idleGlow = 0.45 + 0.35 * Math.sin(t * 3.4 + pl.phase);
    if (pl.sparkleFlash > 0.08) {
      ctx.fillStyle = `rgba(240, 253, 250, ${Math.min(1, pl.sparkleFlash).toFixed(2)})`;
      ctx.fillRect(px, py, 2, 2);
      ctx.fillStyle = `rgba(103, 232, 249, ${(pl.sparkleFlash * 0.85).toFixed(2)})`;
      ctx.fillRect(px - 1, py, 1, 1);
      ctx.fillRect(px + 2, py, 1, 1);
      ctx.fillRect(px, py - 1, 1, 1);
      ctx.fillRect(px, py + 2, 1, 1);
    } else {
      ctx.fillStyle = `rgba(165, 243, 252, ${idleGlow.toFixed(2)})`;
      ctx.fillRect(px, py, 1, 1);
    }
  }
}

function drawRocks(ctx: CanvasRenderingContext2D): void {
  for (const rock of STATIC_ROCKS) {
    const baseColor = rock.shade === 0 ? '#1e293b' : '#293548';
    const hiColor = rock.shade === 0 ? '#475569' : '#64748b';
    const localSand = getSandSurfaceY(rock.x + Math.floor(rock.w / 2)) + 1;
    for (let dy = 0; dy < rock.h; dy++) {
      const inset = Math.floor((dy * dy) / (rock.h * 1.4));
      const rowX = rock.x + inset;
      const rowW = Math.max(2, rock.w - inset * 2);
      const py = localSand - dy;
      ctx.fillStyle = dy >= rock.h - 2 ? hiColor : baseColor;
      ctx.fillRect(rowX, py, rowW, 1);
    }
  }
}

function drawAlgae(ctx: CanvasRenderingContext2D, reef: Reef): void {
  for (const node of reef.algae) {
    const px = Math.round(node.worldX);
    const py = Math.round(node.worldY);
    const isTip = node.childrenCount === 0;
    const isTrunk = node.depth <= 4;
    const segW = isTip ? 1 : isTrunk ? 2 : 1;
    const primaryColor =
      node.hue === 'emerald'
        ? node.depth % 2 === 0
          ? '#10b981'
          : '#059669'
        : node.hue === 'teal'
          ? node.depth % 2 === 0
            ? '#14b8a6'
            : '#0d9488'
          : node.depth % 2 === 0
            ? '#22c55e'
            : '#16a34a';
    const highlightColor =
      node.hue === 'emerald' ? '#34d399' : node.hue === 'teal' ? '#2dd4bf' : '#4ade80';
    ctx.fillStyle = primaryColor;
    ctx.fillRect(px, py, segW, 2);
    if (isTip || node.energy > 0.72) {
      ctx.fillStyle = node.energy > 0.72 ? '#a7f3d0' : highlightColor;
      ctx.fillRect(px, py, 1, 1);
    } else if (segW >= 2) {
      ctx.fillStyle = highlightColor;
      ctx.fillRect(px, py, 1, 1);
    }
  }
}

function drawNutrients(ctx: CanvasRenderingContext2D, reef: Reef): void {
  for (const np of reef.nutrients) {
    if (np.absorbed) continue;
    const nx = Math.round(np.x);
    const ny = Math.round(np.y);
    ctx.fillStyle = 'rgba(167, 243, 208, 0.75)';
    ctx.fillRect(nx, ny, 1, 1);
  }
}

function drawSand(ctx: CanvasRenderingContext2D, reef: Reef, t: number, left: number, right: number): void {
  const normCurrent = reef.params.currentSpeed / 100;
  const rippleShift = Math.floor(t * (0.6 + normCurrent * 2.2));
  for (let x = left; x < right; x++) {
    const colTop = getSandSurfaceY(x);
    for (let y = colTop; y < GRID_H; y++) {
      const depth = y - colTop;
      const bayer2 = ((x + y) & 1) === 0;
      const bayer4 = ((x * 3 + y * 5) & 3) === 0;
      if (depth === 0) {
        ctx.fillStyle = (x + rippleShift) % 5 === 0 ? '#f3d5a5' : '#dfb67c';
      } else if (depth === 1) {
        ctx.fillStyle = bayer2 ? '#dfb67c' : '#c89b62';
      } else if (depth < 5) {
        const rippleCrest = (x + Math.floor(depth * 1.5) + rippleShift) % 9 === 0;
        if (rippleCrest && bayer2) {
          ctx.fillStyle = '#dfb67c';
        } else if (depth >= 3 && bayer2) {
          ctx.fillStyle = '#b0824c';
        } else {
          ctx.fillStyle = '#c89b62';
        }
      } else if (depth < 10) {
        if (depth === 5 && bayer2) {
          ctx.fillStyle = '#c89b62';
        } else if (depth >= 8 && bayer2) {
          ctx.fillStyle = '#8e6334';
        } else {
          ctx.fillStyle = bayer4 ? '#9e7240' : '#b0824c';
        }
      } else {
        ctx.fillStyle = bayer2 ? '#8e6334' : '#734d25';
      }
      ctx.fillRect(x, y, 1, 1);
    }
  }
  for (let x = left + 6; x < right - 4; x += 13) {
    const py = getSandSurfaceY(x) + 2 + ((x * 7) % 4);
    ctx.fillStyle = '#f3d5a5';
    ctx.fillRect(x, py, 2, 1);
    ctx.fillStyle = '#734d25';
    ctx.fillRect(x + 1, py + 1, 2, 1);
  }
}

function drawShells(ctx: CanvasRenderingContext2D): void {
  for (const shell of STATIC_SHELLS) {
    const sy = getSandSurfaceY(shell.x) + shell.yOffset;
    if (shell.kind === 'scallop') {
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(shell.x, sy, 3, 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(shell.x + 1, sy + 1, 1, 1);
    } else {
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(shell.x, sy, 3, 2);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(shell.x + 2, sy, 1, 2);
    }
  }
}

function drawClams(ctx: CanvasRenderingContext2D, reef: Reef): void {
  for (const clam of reef.clams) {
    const cx = Math.round(clam.x);
    const cy = getSandSurfaceY(cx) - 2;
    const gape = Math.round(clam.openAmount * 2);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(cx - 3, cy + 1, 7, 2);
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(cx - 2, cy + 1, 5, 1);
    if (gape > 0) {
      ctx.fillStyle = clam.pulseFlash > 0.15 ? '#fef08a' : '#f472b6';
      ctx.fillRect(cx - 2, cy - gape + 1, 5, gape);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx, cy - gape + 1, 1, 1);
    }
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(cx - 3, cy - gape, 7, 1);
    ctx.fillStyle = '#fdba74';
    ctx.fillRect(cx - 2, cy - gape - 1, 5, 1);
  }
}

function drawBenthicCleaners(ctx: CanvasRenderingContext2D, reef: Reef, t: number): void {
  for (const bc of reef.benthic) {
    const bx = Math.round(bc.x);
    const by = getSandSurfaceY(bx) - 3;
    const stepFrame = Math.floor(t * (bc.kind === 'crab' ? 8 : 3) + bc.phase) % 2;
    if (bc.flash > 0.1) {
      ctx.fillStyle = `rgba(167, 243, 208, ${(bc.flash * 0.85).toFixed(2)})`;
      ctx.fillRect(bx - 1, by - 2, 3, 1);
    }
    if (bc.kind === 'crab') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(bx - 2, by, 5, 2);
      ctx.fillStyle = '#f87171';
      ctx.fillRect(bx - 1, by, 3, 1);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bx - 3, by - 1, 1, 2);
      ctx.fillRect(bx + 3, by - 1, 1, 2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx - 1, by - 1, 1, 1);
      ctx.fillRect(bx + 1, by - 1, 1, 1);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(bx - 2 + stepFrame, by + 2, 1, 1);
      ctx.fillRect(bx + stepFrame, by + 2, 1, 1);
      ctx.fillRect(bx + 2 - stepFrame, by + 2, 1, 1);
    } else {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(bx - 2, by + 2, 5, 1);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(bx - 2, by, 4, 2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(bx - 1, by, 2, 1);
      const dir = bc.vx >= 0 ? 1 : -1;
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(bx + dir * 2, by + 1, 1, 1);
    }
  }
}

function drawBubbles(ctx: CanvasRenderingContext2D, reef: Reef, t: number): void {
  for (const b of reef.bubbles) {
    const bx = Math.round(b.x + Math.sin(t * 3 + b.wobblePhase) * 1.5);
    const by = Math.round(b.y);
    ctx.fillStyle = '#bae6fd';
    if (b.size === 1) {
      ctx.fillRect(bx, by, 1, 1);
    } else {
      ctx.fillRect(bx, by, 2, 2);
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(bx, by, 1, 1);
    }
  }
}

function drawPulseWaves(ctx: CanvasRenderingContext2D, reef: Reef, left: number, right: number): void {
  for (const w of reef.pulseWaves) {
    if (w.alpha <= 0.03) continue;
    let rgb = '186, 230, 253';
    if (w.sourceKind === 'predator' || w.sourceSpecies === 3) {
      rgb = '248, 113, 113';
    } else if (w.sourceKind === 'jellyfish') {
      rgb = '232, 121, 249';
    } else if (w.sourceKind === 'plankton') {
      rgb = '165, 243, 252';
    } else if (w.sourceKind === 'clam') {
      rgb = '244, 114, 182';
    } else if (w.sourceKind === 'detritivore') {
      rgb = '167, 243, 208';
    } else if (w.sourceKind === 'algae') {
      rgb = '52, 211, 153';
    } else if (w.sourceKind === 'pellet') {
      rgb = '253, 224, 71';
    } else if (w.sourceSpecies === 0) {
      rgb = '251, 146, 60';
    } else if (w.sourceSpecies === 1) {
      rgb = '56, 189, 248';
    } else if (w.sourceSpecies === 2) {
      rgb = '96, 165, 250';
    }
    const crestRadii =
      w.radius > w.wavelength * 0.85 ? [w.radius, w.radius - w.wavelength * 0.65] : [w.radius];
    for (let ringIdx = 0; ringIdx < crestRadii.length; ringIdx++) {
      const rad = crestRadii[ringIdx];
      if (rad < 1) continue;
      const ringAlpha = w.alpha * (ringIdx === 0 ? 0.72 : 0.34);
      ctx.fillStyle = `rgba(${rgb}, ${ringAlpha.toFixed(2)})`;
      const steps = Math.max(16, Math.round(rad * 4.4));
      for (let i = 0; i < steps; i++) {
        if (ringIdx === 1 && i % 2 === 1) continue;
        const ang = (i / steps) * Math.PI * 2;
        const rx = Math.round(w.x + Math.cos(ang) * rad);
        const ry = Math.round(w.y + Math.sin(ang) * rad * 0.78);
        if (rx >= left && rx < right && ry >= SURFACE_Y && ry < SAND_TOP) {
          ctx.fillRect(rx, ry, 1, 1);
        }
      }
    }
  }
}

function drawPellets(ctx: CanvasRenderingContext2D, reef: Reef): void {
  for (const p of reef.pellets) {
    if (p.eaten) continue;
    const px = Math.round(p.x);
    const py = Math.round(p.y);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(px, py, 2, 2);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(px + 1, py + 1, 1, 1);
  }
}

function drawJellyfish(ctx: CanvasRenderingContext2D, reef: Reef, t: number): void {
  for (const jf of reef.jellyfish) {
    const jx = Math.round(jf.x);
    const jy = Math.round(jf.y);
    const contract = Math.sin(jf.oscPhase) > 0.25;
    const bellW = contract ? 6 : 8;
    const ox = jx - Math.floor(bellW / 2);
    if (jf.pulseFlash > 0.08) {
      ctx.fillStyle = `rgba(232, 121, 249, ${(jf.pulseFlash * 0.7).toFixed(2)})`;
      ctx.fillRect(ox - 1, jy - 4, bellW + 2, 1);
    }
    ctx.fillStyle = 'rgba(192, 132, 252, 0.78)';
    ctx.fillRect(ox + 1, jy - 3, bellW - 2, 1);
    ctx.fillStyle = 'rgba(232, 121, 249, 0.85)';
    ctx.fillRect(ox, jy - 2, bellW, 2);
    ctx.fillStyle = jf.pulseFlash > 0.2 ? '#fdf4ff' : '#f0abfc';
    ctx.fillRect(jx - 1, jy - 2, 2, 1);
    const sway = Math.round(Math.sin(t * 3.2 + jf.id) * 1);
    ctx.fillStyle = 'rgba(216, 180, 254, 0.65)';
    ctx.fillRect(ox + 1, jy, 1, 3);
    ctx.fillRect(ox + 1 + sway, jy + 3, 1, 2);
    ctx.fillRect(jx, jy, 1, 4);
    ctx.fillRect(jx - sway, jy + 4, 1, 2);
    ctx.fillRect(ox + bellW - 2, jy, 1, 3);
    ctx.fillRect(ox + bellW - 2 + sway, jy + 3, 1, 2);
  }
}

function drawFish(ctx: CanvasRenderingContext2D, reef: Reef, t: number): void {
  for (const f of reef.fish) {
    const def = SPRITES[f.species];
    const animRate = f.burstTimer > 0 ? 15 : 7;
    const frameIdx = Math.floor(t * animRate + f.phase) % 2;
    const rows = def.frames[frameIdx];
    const spriteH = rows.length;
    const spriteW = rows[0].length;
    const facingLeft = f.vx < -0.2;
    const ox = Math.round(f.x - spriteW / 2);
    const oy = Math.round(f.y - spriteH / 2);
    if (f.pulseFlash > 0.08) {
      ctx.fillStyle =
        f.species === 3
          ? `rgba(248, 113, 113, ${(f.pulseFlash * 0.65).toFixed(2)})`
          : `rgba(186, 230, 253, ${(f.pulseFlash * 0.65).toFixed(2)})`;
      ctx.fillRect(Math.round(f.x) - 1, oy - 2, 3, 1);
      ctx.fillRect(Math.round(f.x) - 1, oy + spriteH, 3, 1);
    }
    if (f.burstTimer > 0.05) {
      ctx.fillStyle = f.species === 3 ? 'rgba(248, 113, 113, 0.55)' : 'rgba(186, 230, 253, 0.45)';
      const wakeX = facingLeft ? ox + spriteW + 1 : ox - 3;
      ctx.fillRect(wakeX, Math.round(f.y), 2, 1);
    }
    if (f.energy >= 0.82 || f.energy <= 0.24) {
      const barW = Math.max(2, Math.round(Math.min(1, f.energy) * 6));
      ctx.fillStyle = f.energy >= 0.82 ? '#4ade80' : '#f87171';
      ctx.fillRect(Math.round(f.x - 3), oy - 3, barW, 1);
    }
    for (let r = 0; r < spriteH; r++) {
      const rowStr = rows[r];
      for (let c = 0; c < spriteW; c++) {
        const ch = rowStr[c];
        if (ch === '.') continue;
        const color = def.palette[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        const drawX = facingLeft ? ox + (spriteW - 1 - c) : ox + c;
        const drawY = oy + r;
        ctx.fillRect(drawX, drawY, 1, 1);
      }
    }
  }
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  reef: Reef,
  viewportOffset: number,
  graphExpanded: boolean,
): void {
  const hudX = 5 + viewportOffset;
  const hudY = 5;
  const hudW = 74;
  const hudH = 26;
  if (!graphExpanded) {
    drawHudIcon(ctx, hudX, hudY);
    return;
  }
  ctx.fillStyle = 'rgba(7, 21, 36, 0.74)';
  ctx.fillRect(hudX, hudY, hudW, hudH);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
  ctx.fillRect(hudX, hudY, hudW, 1);
  ctx.fillRect(hudX, hudY + hudH - 1, hudW, 1);
  ctx.fillRect(hudX, hudY, 1, hudH);
  ctx.fillRect(hudX + hudW - 1, hudY, 1, hudH);
  const syncBarW = Math.max(2, Math.round(reef.orderParam * (hudW - 4)));
  ctx.fillStyle = reef.orderParam > 0.65 ? '#34d399' : '#38bdf8';
  ctx.fillRect(hudX + 2, hudY + 2, syncBarW, 1);
  const hist = reef.history;
  if (hist.length > 1) {
    const plotX = hudX + 2;
    const plotY = hudY + 4;
    const plotW = hudW - 4;
    const plotH = hudH - 6;
    const stepX = plotW / (HISTORY_LENGTH - 1);
    for (let i = 0; i < hist.length; i++) {
      const sample = hist[i];
      const px = Math.round(plotX + i * stepX);
      const planktonNorm = Math.min(1, sample.plankton / MAX_PLANKTON);
      const ky = Math.round(plotY + plotH - 1 - planktonNorm * (plotH - 2));
      ctx.fillStyle = '#fde047';
      ctx.fillRect(px, ky, 1, 1);
      const algaeNorm = Math.min(1, sample.algae / 160);
      const ay = Math.round(plotY + plotH - 1 - algaeNorm * (plotH - 2));
      ctx.fillStyle = '#34d399';
      ctx.fillRect(px, ay, 1, 1);
      const preyNorm = Math.min(1, sample.prey / MAX_HERBIVORE_POP);
      const py = Math.round(plotY + plotH - 1 - preyNorm * (plotH - 2));
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(px, py, 1, 1);
      const predNorm = Math.min(1, sample.predators / MAX_PREDATOR_POP);
      const ry = Math.round(plotY + plotH - 1 - predNorm * (plotH - 2));
      ctx.fillStyle = '#f87171';
      ctx.fillRect(px, ry, 1, 1);
    }
  }
}

function drawHudIcon(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = 'rgba(7, 21, 36, 0.9)';
  ctx.fillRect(x, y, 8, 8);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
  ctx.fillRect(x, y, 8, 1);
  ctx.fillRect(x, y + 7, 8, 1);
  ctx.fillRect(x, y, 1, 8);
  ctx.fillRect(x + 7, y, 1, 8);

  const traces = [
    { color: '#34d399', points: [[1, 5], [2, 4], [3, 5], [4, 3], [5, 2]] },
    { color: '#38bdf8', points: [[1, 2], [2, 3], [3, 2], [4, 4], [5, 3]] },
    { color: '#f87171', points: [[1, 4], [2, 5], [3, 4], [4, 5], [5, 4]] },
  ];
  for (const trace of traces) {
    ctx.fillStyle = trace.color;
    for (const [px, py] of trace.points) {
      ctx.fillRect(x + px, y + py, 1, 1);
    }
  }
}
