import { MOOD_CATALOG } from '../data/achievements';
import { inferDefaultBottomForTop } from '../data/catalog';
import type {
  ApartmentTheme,
  AvatarAppearance,
  AvatarPose,
  ChatBubble,
  Direction,
  FishingRodId,
  PlayerState,
  PropType,
  RoomDefinition,
  RoomNpc,
  RoomProp,
  TileType,
} from '../types/game';
import { gridToScreen, TILE_H, TILE_W } from './isoMath';

const SCENE_IMAGE_CACHE = new Map<string, HTMLImageElement>();
function getSceneImage(src: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = SCENE_IMAGE_CACHE.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    SCENE_IMAGE_CACHE.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

interface RenderSceneParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  room: RoomDefinition;
  extraProps: RoomProp[];
  players: PlayerState[];
  localPlayerId: string;
  bubbles: ChatBubble[];
  cameraX: number;
  cameraY: number;
  zoom: number;
  hoverTile: { x: number; y: number } | null;
  decorateItem?: { propType: PropType; valid: boolean } | null;
  apartmentTheme?: ApartmentTheme;
  time: number;
  jukeboxOn: boolean;
}

const TILE_PALETTE: Record<TileType, { top: string; accent: string; left: string; right: string }> = {
  cobble: { top: '#D8CEBE', accent: '#C6BA9F', left: '#9E907C', right: '#857865' },
  grass: { top: '#6EAA52', accent: '#58923E', left: '#4B7D35', right: '#3B6429' },
  water: { top: '#1EA7E1', accent: '#38BDF8', left: '#0284C7', right: '#0369A1' },
  sand: { top: '#EDE8DF', accent: '#DFD3BF', left: '#D4C7B2', right: '#BEB099' },
  wood: { top: '#BA8150', accent: '#A26B3D', left: '#7D4F2A', right: '#633D1E' },
  marble: { top: '#F3EFE8', accent: '#E2DCD2', left: '#C6BEB2', right: '#AEA699' },
  carpet: { top: '#8E2D3A', accent: '#75212C', left: '#5E1821', right: '#471017' },
  pier: { top: '#9B6C43', accent: '#825732', left: '#664324', right: '#4F3219' },
  asphalt: { top: '#6B7280', accent: '#4B5563', left: '#4B5563', right: '#374151' },
  crosswalk: { top: '#6B7280', accent: '#E2E8F0', left: '#4B5563', right: '#374151' },
  prison_floor: { top: '#646C77', accent: '#4B535D', left: '#374151', right: '#1F2937' },
  void: { top: 'transparent', alt: 'transparent', accent: 'transparent', left: 'transparent', right: 'transparent' } as never,
};

const LOUNGER_PALETTE = [
  { deck: '#EF4444', outline: '#991B1B', towel: '#FECACA', towelOutline: '#DC2626', bolster: '#F87171' },
  { deck: '#FACC15', outline: '#A16207', towel: '#FEF3C7', towelOutline: '#CA8A04', bolster: '#FDE047' },
  { deck: '#3B82F6', outline: '#1D4ED8', towel: '#BFDBFE', towelOutline: '#2563EB', bolster: '#60A5FA' },
  { deck: '#F97316', outline: '#C2410C', towel: '#FED7AA', towelOutline: '#EA580C', bolster: '#FB923C' },
];

function tileHash(gx: number, gy: number, salt = 0): number {
  const n = Math.sin(gx * 127.1 + gy * 311.7 + salt * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function drawIsoDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w = TILE_W,
  h = TILE_H
) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  room: RoomDefinition,
  gx: number,
  gy: number,
  type: TileType,
  time: number,
  apartmentTheme?: ApartmentTheme
) {
  if (type === 'void') return;
  const { x: cx, y: cy } = gridToScreen(gx, gy);
  const colors = TILE_PALETTE[type];
  const customWoodTop =
    room.id === 'apartment' && type === 'wood' && apartmentTheme?.floorColor
      ? apartmentTheme.floorColor
      : colors.top;
  const depth = type === 'water' ? 8 : 12;

  let yOffset = 0;
  const isSeaWater = type === 'water' && room.id === 'boulevard' && gx >= 16;
  if (type === 'water') {
    const wave = Math.sin(time * 0.0028 + gx * 0.75 + gy * 0.55) * 1.8;
    yOffset = 3 + wave;
  }

  // Sea water is drawn seamlessly as one continuous organic ocean layer (no diamond cubes)
  if (!isSeaWater) {
    drawIsoDiamond(ctx, cx, cy + yOffset, TILE_W + 1.8, TILE_H + 1.1);
    ctx.fillStyle = customWoodTop;
    ctx.fill();
  }

  const h1 = tileHash(gx, gy, 1);
  const h2 = tileHash(gx, gy, 2);
  const h3 = tileHash(gx, gy, 3);

  if (type === 'cobble') {
    // Natural travertine & limestone street pavers with subtle sun variation
    ctx.save();
    drawIsoDiamond(ctx, cx, cy, TILE_W + 1.2, TILE_H + 0.8);
    ctx.clip();

    const toneDelta = (h1 - 0.5) * 0.14;
    if (toneDelta > 0) {
      ctx.fillStyle = `rgba(255, 248, 236, ${toneDelta.toFixed(2)})`;
      ctx.fillRect(cx - 34, cy - 18, 68, 36);
    } else {
      ctx.fillStyle = `rgba(110, 94, 72, ${Math.abs(toneDelta).toFixed(2)})`;
      ctx.fillRect(cx - 34, cy - 18, 68, 36);
    }

    // Staggered organic stone courses along isometric flow
    ctx.strokeStyle = 'rgba(112, 97, 78, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 9);
    ctx.quadraticCurveTo(cx - 2, cy - 1 + (h2 - 0.5) * 2, cx + 18, cy + 9);
    ctx.moveTo(cx - 16 + h3 * 6, cy + 7);
    ctx.quadraticCurveTo(cx + 2, cy - 1, cx + 16 - h2 * 4, cy - 7);
    ctx.stroke();

    // Fine mineral speckles & worn stone highlights
    for (let i = 0; i < 4; i++) {
      const px = cx + (tileHash(gx, gy, 10 + i) - 0.5) * 34;
      const py = cy + (tileHash(gx, gy, 20 + i) - 0.5) * 14;
      const rx = 2.6 + tileHash(gx, gy, 30 + i) * 3.2;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130,115,95,0.22)' : 'rgba(255,250,242,0.28)';
      ctx.beginPath();
      ctx.ellipse(px, py, rx, rx * 0.5, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soft sidewalk ambient shadow next to northern buildings/walls
    if (
      room.id === 'boulevard' &&
      ((gx === 5 && gy <= 6) || (gy === 6 && gx <= 5))
    ) {
      drawIsoDiamond(ctx, cx, cy, TILE_W + 1, TILE_H + 0.8);
      ctx.fillStyle = 'rgba(42, 30, 18, 0.14)';
      ctx.fill();
    }
  } else if (type === 'asphalt' || type === 'crosswalk') {
    const isBeachBoardwalk =
      type === 'asphalt' && room.id === 'boulevard' && (gx === 11 || gx === 12);

    ctx.save();
    drawIsoDiamond(ctx, cx, cy, TILE_W + 1.6, TILE_H + 1.0);
    if (isBeachBoardwalk) {
      ctx.fillStyle = '#474D56';
      ctx.fill();
    }
    ctx.clip();

    // Subtle asphalt mineral texture
    ctx.fillStyle = h1 > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.09)';
    ctx.fillRect(cx - 34, cy - 18, 68, 36);

    // Occasional storm drain grate on city road gutter
    if (
      !isBeachBoardwalk &&
      room.id === 'boulevard' &&
      ((gx === 7 && (gy === 2 || gy === 16)) || (gy === 8 && gx === 2))
    ) {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx + 4, cy - 6, 6, 3, -0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Road directional lane arrows (city streets only)
    if (type === 'asphalt' && !isBeachBoardwalk && room.id === 'boulevard') {
      if (gy === 9 && gx === 2) {
        ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy - 4);
        ctx.lineTo(cx + 4, cy + 3);
        ctx.lineTo(cx + 7, cy + 1.5);
        ctx.lineTo(cx + 12, cy + 7);
        ctx.lineTo(cx - 1, cy + 6);
        ctx.lineTo(cx + 2, cy + 4.5);
        ctx.lineTo(cx - 12, cy - 2.5);
        ctx.closePath();
        ctx.fill();
      } else if (gx === 8 && (gy === 2 || gy === 15 || gy === 19)) {
        ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
        ctx.beginPath();
        ctx.moveTo(cx + 10, cy - 4);
        ctx.lineTo(cx - 4, cy + 3);
        ctx.lineTo(cx - 1, cy + 4.5);
        ctx.lineTo(cx - 12, cy + 7);
        ctx.lineTo(cx - 7, cy + 1.5);
        ctx.lineTo(cx - 4, cy + 3);
        ctx.lineTo(cx + 12, cy - 2.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Zebra crosswalk white isometric stripes aligned perpendicular to road flow
    if (type === 'crosswalk') {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
      const isSideStreet = room.id === 'boulevard' && gy >= 8 && gy <= 10;
      for (let s = -1; s <= 1; s++) {
        const off = s * 9.5;
        ctx.beginPath();
        if (isSideStreet) {
          ctx.moveTo(cx - 18 + off * 0.5, cy + 9 + off * 0.25 - 2.2);
          ctx.lineTo(cx + 18 + off * 0.5, cy - 9 + off * 0.25 - 2.2);
          ctx.lineTo(cx + 18 + off * 0.5, cy - 9 + off * 0.25 + 2.2);
          ctx.lineTo(cx - 18 + off * 0.5, cy + 9 + off * 0.25 + 2.2);
        } else {
          ctx.moveTo(cx - 18 - off * 0.5, cy - 9 + off * 0.25 - 2.2);
          ctx.lineTo(cx + 18 - off * 0.5, cy + 9 + off * 0.25 - 2.2);
          ctx.lineTo(cx + 18 - off * 0.5, cy + 9 + off * 0.25 + 2.2);
          ctx.lineTo(cx - 18 - off * 0.5, cy - 9 + off * 0.25 + 2.2);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();

    if (isBeachBoardwalk) {
      // Static boardwalk surface, center stripe & curb are drawn continuously in drawContinuousShorelineOverlay
    } else if (type === 'asphalt') {
      // Classic Sanalika Yellow & White Checkered Curbs bordering sidewalks/park on city streets
      const up = room.tiles[gy - 1]?.[gx];
      const down = room.tiles[gy + 1]?.[gx];
      const left = room.tiles[gy]?.[gx - 1];
      const right = room.tiles[gy]?.[gx + 1];
      const isSidewalk = (t?: TileType) => t === 'cobble' || t === 'grass';

      const drawCheckeredCurb = (xA: number, yA: number, xB: number, yB: number) => {
        const segs = 4;
        for (let i = 0; i < segs; i++) {
          const t0 = i / segs;
          const t1 = (i + 1) / segs;
          ctx.strokeStyle = i % 2 === 0 ? '#FACC15' : '#F8FAFC';
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.moveTo(xA + (xB - xA) * t0, yA + (yB - yA) * t0);
          ctx.lineTo(xA + (xB - xA) * t1, yA + (yB - yA) * t1);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(xA + (xB - xA) * t0, yA + (yB - yA) * t0 + 2);
          ctx.lineTo(xA + (xB - xA) * t1, yA + (yB - yA) * t1 + 2);
          ctx.stroke();
        }
      };

      if (isSidewalk(up)) {
        drawCheckeredCurb(cx, cy - TILE_H / 2 + 1, cx + TILE_W / 2 - 1, cy);
      }
      if (isSidewalk(right)) {
        drawCheckeredCurb(cx + TILE_W / 2 - 1, cy, cx, cy + TILE_H / 2 - 1);
      }
      if (isSidewalk(down)) {
        drawCheckeredCurb(cx - TILE_W / 2 + 1, cy, cx, cy + TILE_H / 2 - 1);
      }
      if (isSidewalk(left)) {
        drawCheckeredCurb(cx - TILE_W / 2 + 1, cy, cx, cy - TILE_H / 2 + 1);
      }
    }
  } else if (type === 'grass') {
    // Clean uniform velvety Sanalika park lawn strictly clipped to diamond (zero pixelated dots or overhang)
    ctx.save();
    drawIsoDiamond(ctx, cx, cy, TILE_W + 0.8, TILE_H + 0.6);
    ctx.clip();

    const grad = ctx.createRadialGradient(cx, cy - 2, 2, cx, cy, 32);
    grad.addColorStop(0, h1 > 0.5 ? 'rgba(134, 239, 172, 0.22)' : 'rgba(74, 222, 128, 0.14)');
    grad.addColorStop(1, 'rgba(22, 101, 52, 0.10)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - TILE_W / 2, cy - TILE_H / 2, TILE_W, TILE_H);

    // Subtle crisp botanical blades
    ctx.strokeStyle = 'rgba(22, 101, 52, 0.34)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 3; i++) {
      const tx = cx + (tileHash(gx, gy, 40 + i) - 0.5) * 26;
      const ty = cy + (tileHash(gx, gy, 50 + i) - 0.5) * 10;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx - 1.5, ty - 3.5, tx - 2.6, ty - 4.4);
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + 1.5, ty - 3.8, tx + 2.4, ty - 4.7);
      ctx.stroke();
    }
    ctx.restore();
  } else if (type === 'wood' || type === 'pier') {
    // Rich isometric oak & walnut planks with grain, butt-joints & satin sheen
    ctx.save();
    drawIsoDiamond(ctx, cx, cy, TILE_W + 1.4, TILE_H + 0.9);
    ctx.clip();

    // Subtle plank tone bands along isometric axis
    for (let p = -1; p <= 1; p++) {
      const bandTone = tileHash(gx + p, gy, 71);
      ctx.fillStyle =
        bandTone > 0.55
          ? 'rgba(255, 224, 185, 0.13)'
          : bandTone < 0.3
            ? 'rgba(72, 38, 14, 0.12)'
            : 'transparent';
      ctx.beginPath();
      ctx.moveTo(cx - TILE_W / 2, cy - TILE_H / 4 + p * 8.5 - 3);
      ctx.lineTo(cx + TILE_W / 2, cy + TILE_H / 4 + p * 8.5 - 3);
      ctx.lineTo(cx + TILE_W / 2, cy + TILE_H / 4 + p * 8.5 + 3);
      ctx.lineTo(cx - TILE_W / 2, cy - TILE_H / 4 + p * 8.5 + 3);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = type === 'pier' ? 'rgba(54, 32, 14, 0.34)' : 'rgba(88, 50, 22, 0.28)';
    ctx.lineWidth = 1.05;
    for (let p = -1; p <= 1; p++) {
      const off = p * 8.5;
      ctx.beginPath();
      ctx.moveTo(cx - TILE_W / 2, cy - TILE_H / 4 + off);
      ctx.lineTo(cx + TILE_W / 2, cy + TILE_H / 4 + off);
      ctx.stroke();
    }

    // Staggered cross-joints & tiny wood knots
    const jointX = (h2 - 0.5) * 18;
    ctx.strokeStyle = 'rgba(72, 40, 18, 0.25)';
    ctx.beginPath();
    ctx.moveTo(cx + jointX - 3, cy + jointX * 0.5 - 4);
    ctx.lineTo(cx + jointX + 4, cy + jointX * 0.5 + 1);
    ctx.stroke();

    if (h1 > 0.65) {
      ctx.fillStyle = 'rgba(92, 52, 22, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx + (h3 - 0.5) * 18, cy + (h1 - 0.5) * 7, 2.5, 1.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (type === 'pier') {
      const belowWater = room.tiles[gy + 1]?.[gx] === 'water';
      const rightWater = room.tiles[gy]?.[gx + 1] === 'water';
      if (belowWater || rightWater) {
        ctx.fillStyle = '#5C3A1E';
        ctx.strokeStyle = '#3B2310';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(cx - 3.5, cy + TILE_H / 2 - 2, 7, 16, 2);
        ctx.fill();
        ctx.stroke();
        // Pier wooden bollard post with rope wrap
        ctx.fillStyle = '#854D27';
        ctx.beginPath();
        ctx.roundRect(cx + (rightWater ? 14 : -18), cy - 12, 5.5, 14, 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#E6D2B5';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(cx + (rightWater ? 14 : -18), cy - 7);
        ctx.lineTo(cx + (rightWater ? 19.5 : -12.5), cy - 7);
        ctx.stroke();
      }
    }
  } else if (type === 'marble') {
    // Polished cream Carrara marble with multi-layered veins & soft specular gloss
    ctx.save();
    drawIsoDiamond(ctx, cx, cy, TILE_W + 1.2, TILE_H + 0.8);
    ctx.clip();

    const sheen = ctx.createLinearGradient(cx - 24, cy - 12, cx + 24, cy + 12);
    sheen.addColorStop(0, 'rgba(255,255,255,0.28)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.04)');
    sheen.addColorStop(1, 'rgba(205,196,184,0.16)');
    ctx.fillStyle = sheen;
    ctx.fillRect(cx - 34, cy - 18, 68, 36);

    ctx.strokeStyle = 'rgba(156, 146, 134, 0.26)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(cx - 20 + h1 * 8, cy - 7);
    ctx.quadraticCurveTo(cx + (h2 - 0.5) * 12, cy + 1, cx + 20, cy + (h3 - 0.5) * 10);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(180, 170, 158, 0.16)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 6 - h2 * 4);
    ctx.quadraticCurveTo(cx + 2, cy - 2, cx + 16, cy - 6 + h1 * 4);
    ctx.stroke();
    ctx.restore();

    // Brass / gold inlay ONLY along outer borders where marble meets another floor
    const up = room.tiles[gy - 1]?.[gx];
    const left = room.tiles[gy]?.[gx - 1];
    ctx.strokeStyle = 'rgba(196, 154, 72, 0.35)';
    ctx.lineWidth = 1.4;
    if (up && up !== 'marble' && up !== 'void') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - TILE_H / 2 + 1);
      ctx.lineTo(cx + TILE_W / 2 - 1, cy);
      ctx.stroke();
    }
    if (left && left !== 'marble' && left !== 'void') {
      ctx.beginPath();
      ctx.moveTo(cx - TILE_W / 2 + 1, cy);
      ctx.lineTo(cx, cy - TILE_H / 2 + 1);
      ctx.stroke();
    }
  } else if (type === 'carpet') {
    // Rich woven plush carpet with subtle weave pattern & double-braided gold border
    ctx.save();
    drawIsoDiamond(ctx, cx, cy, TILE_W + 1.2, TILE_H + 0.8);
    ctx.clip();
    ctx.fillStyle = h1 > 0.5 ? 'rgba(255, 215, 220, 0.08)' : 'rgba(55, 10, 18, 0.1)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 230, 200, 0.08)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 4);
    ctx.lineTo(cx + 12, cy + 4);
    ctx.moveTo(cx - 12, cy + 4);
    ctx.lineTo(cx + 12, cy - 4);
    ctx.stroke();
    ctx.restore();

    const up = room.tiles[gy - 1]?.[gx];
    const down = room.tiles[gy + 1]?.[gx];
    const left = room.tiles[gy]?.[gx - 1];
    const right = room.tiles[gy]?.[gx + 1];
    ctx.strokeStyle = 'rgba(245, 198, 72, 0.78)';
    ctx.lineWidth = 2.2;
    if (up !== 'carpet') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - TILE_H / 2 + 1.5);
      ctx.lineTo(cx + TILE_W / 2 - 2, cy);
      ctx.stroke();
    }
    if (left !== 'carpet') {
      ctx.beginPath();
      ctx.moveTo(cx - TILE_W / 2 + 2, cy);
      ctx.lineTo(cx, cy - TILE_H / 2 + 1.5);
      ctx.stroke();
    }
    if (down !== 'carpet') {
      ctx.beginPath();
      ctx.moveTo(cx - TILE_W / 2 + 2, cy);
      ctx.lineTo(cx, cy + TILE_H / 2 - 1.5);
      ctx.stroke();
    }
    if (right !== 'carpet') {
      ctx.beginPath();
      ctx.moveTo(cx, cy + TILE_H / 2 - 1.5);
      ctx.lineTo(cx + TILE_W / 2 - 2, cy);
      ctx.stroke();
    }
  } else if (type === 'prison_floor') {
    // Weathered concrete prison floor with cracks & damp patches
    ctx.fillStyle = h1 > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.18)';
    ctx.beginPath();
    ctx.ellipse(cx + (h2 - 0.5) * 14, cy + (h3 - 0.5) * 7, 15, 7, 0.25, 0, Math.PI * 2);
    ctx.fill();
    if (h2 > 0.62) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 10 + h1 * 8, cy - 3);
      ctx.lineTo(cx - 2, cy + 1);
      ctx.lineTo(cx + 8, cy - 1);
      ctx.stroke();
    }
  } else if (type === 'sand') {
    // Soft off-white / cream-beige beach sand with gentle organic tone patches (no diamond edges)
    if (h1 > 0.45) {
      ctx.fillStyle = h2 > 0.5 ? 'rgba(222, 206, 178, 0.34)' : 'rgba(255, 252, 245, 0.38)';
      ctx.beginPath();
      ctx.ellipse(cx + (h2 - 0.5) * 10, cy + (h3 - 0.5) * 4, 16, 7, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'water') {
    const isSea = room.id === 'boulevard' && gx >= 16;
    if (!isSea) {
      drawIsoDiamond(ctx, cx, cy + yOffset, TILE_W + 2.5, TILE_H + 1.5);
      ctx.fillStyle = '#22B8EA';
      ctx.fill();

      const shimmer = Math.sin(time * 0.0034 + gx * 1.15 + gy * 0.65) * 6;
      ctx.beginPath();
      ctx.moveTo(cx - 13 + shimmer, cy + yOffset);
      ctx.quadraticCurveTo(cx + shimmer, cy + yOffset - 3, cx + 11 + shimmer, cy + yOffset);
      ctx.strokeStyle = 'rgba(255,255,255,0.54)';
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Swimming white swans in the Boulevard park pond
      if (
        room.id === 'boulevard' &&
        gx <= 2 &&
        gy >= 14 &&
        gy <= 16 &&
        ((gx === 0 && gy === 15) || (gx === 2 && gy === 14))
      ) {
        const glide = Math.sin(time * 0.0015 + gx * 2) * 5;
        const sx = cx + glide;
        const sy = cy + yOffset - 1;
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2.5, 7, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(sx, sy, 5.2, 3.0, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sx + 3.2, sy - 0.5);
        ctx.quadraticCurveTo(sx + 6, sy - 6.5, sx + 4, sy - 7.5);
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx + 4.4, sy - 7.6, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(sx + 5.8, sy - 7.8);
        ctx.lineTo(sx + 8.2, sy - 7.1);
        ctx.lineTo(sx + 5.8, sy - 6.4);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Draw 3D slab extrusion ONLY along outer exposed land edges (never blocky cubes on sea water)
  const isSeaWaterTile = type === 'water' && room.id === 'boulevard' && gx >= 16;
  const drawLeftSlab =
    !isSeaWaterTile && (gy === room.height - 1 || room.tiles[gy + 1]?.[gx] === 'void');
  const drawRightSlab =
    !isSeaWaterTile && (gx === room.width - 1 || room.tiles[gy]?.[gx + 1] === 'void');

  if (drawLeftSlab) {
    ctx.beginPath();
    ctx.moveTo(cx - TILE_W / 2, cy + yOffset);
    ctx.lineTo(cx, cy + TILE_H / 2 + yOffset);
    ctx.lineTo(cx, cy + TILE_H / 2 + depth);
    ctx.lineTo(cx - TILE_W / 2, cy + depth);
    ctx.closePath();
    ctx.fillStyle = colors.left;
    ctx.fill();
  }

  if (drawRightSlab) {
    ctx.beginPath();
    ctx.moveTo(cx + TILE_W / 2, cy + yOffset);
    ctx.lineTo(cx, cy + TILE_H / 2 + yOffset);
    ctx.lineTo(cx, cy + TILE_H / 2 + depth);
    ctx.lineTo(cx + TILE_W / 2, cy + depth);
    ctx.closePath();
    ctx.fillStyle = colors.right;
    ctx.fill();
  }
}

function seaShoreStaticOffset(pos: number): number {
  return Math.sin(pos * 0.42) * 0.08 + Math.sin(pos * 0.95 + 1.1) * 0.03;
}

function drawContinuousSeaWater(
  ctx: CanvasRenderingContext2D,
  room: RoomDefinition,
  time: number
) {
  if (room.id !== 'boulevard') return;
  ctx.save();

  // Seamless endless azure ocean extending cleanly off-screen
  const shoreTop = gridToScreen(15.0, -4.0);
  const farTop = gridToScreen(52.0, -4.0);
  const farBottom = gridToScreen(52.0, 52.0);
  const shoreBottom = gridToScreen(15.0, 52.0);

  ctx.beginPath();
  ctx.moveTo(shoreTop.x, shoreTop.y);
  ctx.lineTo(farTop.x, farTop.y);
  ctx.lineTo(farBottom.x, farBottom.y);
  ctx.lineTo(shoreBottom.x, shoreBottom.y);
  ctx.closePath();

  const grad = ctx.createLinearGradient(
    shoreTop.x,
    shoreTop.y,
    gridToScreen(24.0, 12.0).x,
    gridToScreen(24.0, 12.0).y
  );
  grad.addColorStop(0, '#36BCEE');
  grad.addColorStop(0.28, '#109DE3');
  grad.addColorStop(0.7, '#038AD4');
  grad.addColorStop(1, '#027BC4');
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle underwater dark fish silhouettes
  for (let f = 0; f < 6; f++) {
    const fx = 16.8 + (f % 3) * 1.4;
    const fy = 2.5 + f * 3.1 + Math.sin(time * 0.0009 + f) * 0.45;
    const fp = gridToScreen(fx, fy);
    ctx.fillStyle = 'rgba(7, 89, 133, 0.28)';
    ctx.beginPath();
    ctx.ellipse(fp.x, fp.y, 7.5, 2.8, 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Calm gentle white surface flecks drifting softly in the water only
  for (let s = 0; s < 10; s++) {
    const sx = 16.5 + (s % 4) * 1.35 + Math.sin(time * 0.0014 + s) * 0.25;
    const sy = 1.5 + s * 2.0;
    const sp = gridToScreen(sx, sy);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, 4.2, 1.8, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawContinuousShorelineOverlay(
  ctx: CanvasRenderingContext2D,
  room: RoomDefinition,
  time: number
) {
  if (room.id !== 'boulevard') return;
  ctx.save();

  // 1. Completely STATIC dark coastal boardwalk street (gx = 10.5..12.5) with straight crisp white center stripe & dark curb
  const bwTL = gridToScreen(10.5, -0.45);
  const bwTR = gridToScreen(12.5, -0.45);
  const bwBR = gridToScreen(12.5, 21.55);
  const bwBL = gridToScreen(10.5, 21.55);

  ctx.beginPath();
  ctx.moveTo(bwTL.x, bwTL.y);
  ctx.lineTo(bwTR.x, bwTR.y);
  ctx.lineTo(bwBR.x, bwBR.y);
  ctx.lineTo(bwBL.x, bwBL.y);
  ctx.closePath();
  ctx.fillStyle = '#474D56';
  ctx.fill();

  const bwStripeTop = gridToScreen(11.5, -0.45);
  const bwStripeBot = gridToScreen(11.5, 21.55);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.95)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(bwStripeTop.x, bwStripeTop.y);
  ctx.lineTo(bwStripeBot.x, bwStripeBot.y);
  ctx.stroke();

  const bwCurbTop = gridToScreen(12.5, -0.45);
  const bwCurbBot = gridToScreen(12.5, 21.55);
  ctx.strokeStyle = '#2B3038';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(bwCurbTop.x, bwCurbTop.y);
  ctx.lineTo(bwCurbBot.x, bwCurbBot.y);
  ctx.stroke();

  // 2. Completely STATIC beach sand strip (gx = 12.5 to static shoreline) & wet-sand edge
  const steps = 44;
  const yStart = -0.45;
  const yEnd = 21.55;
  const shorePts: { x: number; y: number }[] = [];
  const wetPts: { x: number; y: number }[] = [];
  const surfWavePts: { x: number; y: number }[] = [];
  const outerWavePts: { x: number; y: number }[] = [];

  for (let i = 0; i <= steps; i++) {
    const gy = yStart + ((yEnd - yStart) * i) / steps;
    const gxStatic = 15.26 + seaShoreStaticOffset(gy);
    shorePts.push(gridToScreen(gxStatic, gy));
    wetPts.push(gridToScreen(gxStatic - 0.3, gy));

    // Gentle animated water ripples ONLY on the sea side (never moving the sand/boardwalk!)
    const waterRipple = Math.sin(time * 0.002 + gy * 0.65) * 0.1 + 0.38;
    surfWavePts.push(gridToScreen(gxStatic + waterRipple, gy));
    outerWavePts.push(
      gridToScreen(gxStatic + 0.88 + Math.sin(time * 0.0017 + gy * 0.55 + 1.4) * 0.12, gy)
    );
  }

  // Static sea fill behind shoreline
  const farTop = gridToScreen(24.0, yStart);
  const farBottom = gridToScreen(24.0, yEnd);
  ctx.beginPath();
  ctx.moveTo(shorePts[0].x, shorePts[0].y);
  for (let i = 1; i < shorePts.length; i++) {
    ctx.lineTo(shorePts[i].x, shorePts[i].y);
  }
  ctx.lineTo(farBottom.x, farBottom.y);
  ctx.lineTo(farTop.x, farTop.y);
  ctx.closePath();
  const waterGrad = ctx.createLinearGradient(
    shorePts[Math.floor(steps / 2)].x,
    shorePts[Math.floor(steps / 2)].y,
    farBottom.x,
    shorePts[Math.floor(steps / 2)].y + 90
  );
  waterGrad.addColorStop(0, '#36BCEE');
  waterGrad.addColorStop(0.28, '#109DE3');
  waterGrad.addColorStop(1, '#038AD4');
  ctx.fillStyle = waterGrad;
  ctx.fill();

  // Static warm wet-sand border
  ctx.beginPath();
  ctx.moveTo(wetPts[0].x, wetPts[0].y);
  for (let i = 1; i < wetPts.length; i++) {
    ctx.lineTo(wetPts[i].x, wetPts[i].y);
  }
  for (let i = shorePts.length - 1; i >= 0; i--) {
    ctx.lineTo(shorePts[i].x, shorePts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(218, 198, 160, 0.72)';
  ctx.fill();

  // Static soft shallow surf glow along fixed shore
  ctx.beginPath();
  ctx.moveTo(shorePts[0].x, shorePts[0].y);
  for (let i = 1; i < shorePts.length; i++) {
    ctx.lineTo(shorePts[i].x, shorePts[i].y);
  }
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // Gentle animated white surf wave strictly inside the water
  ctx.beginPath();
  ctx.moveTo(surfWavePts[0].x, surfWavePts[0].y);
  for (let i = 1; i < surfWavePts.length; i++) {
    ctx.lineTo(surfWavePts[i].x, surfWavePts[i].y);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.84)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(outerWavePts[0].x, outerWavePts[0].y);
  for (let i = 1; i < outerWavePts.length; i++) {
    ctx.lineTo(outerWavePts[i].x, outerWavePts[i].y);
  }
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

function drawIsoWallSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  wallH: number,
  fill: string,
  stroke = 'rgba(45, 32, 22, 0.24)'
) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x1, y1 - wallH);
  ctx.lineTo(x0, y0 - wallH);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke !== 'transparent') {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function drawIsoQuad(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  fill: string,
  stroke = 'rgba(45, 32, 22, 0.26)'
) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke !== 'transparent') {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
}

function drawRoomWalls(
  ctx: CanvasRenderingContext2D,
  room: RoomDefinition,
  apartmentTheme?: ApartmentTheme
) {
  const topLeftCorner = gridToScreen(0, 0);
  const rightCorner = gridToScreen(room.width - 1, 0);
  const bottomLeftCorner = gridToScreen(0, room.height - 1);

  const originX = topLeftCorner.x;
  const originY = topLeftCorner.y - TILE_H / 2;
  const rEndX = rightCorner.x + TILE_W / 2;
  const rEndY = rightCorner.y;
  const lEndX = bottomLeftCorner.x - TILE_W / 2;
  const lEndY = bottomLeftCorner.y;

  // 3D Isometric Boulevard: Neighboring Walls/Wings + Sanalika 4-Quadrant Corner Block
  if (room.id === 'boulevard') {
    const pCorner = (gx: number, gy: number) => gridToScreen(gx - 0.5, gy - 0.5);

    // A) Back-Right Wing along gy = 0 (flush next to المطعم from gx = 5.0 to gx = 16.0, behind walkable tiles)
    // A1. Neighboring Real Estate / Shop Building next to المطعم (gx = 5.0..7.4, gy = -1.6..0.0)
    {
      const bH = 126;
      const pFront = (t: number) => pCorner(5.0 + 2.4 * t, 0.0);
      const pBack = (t: number) => pCorner(5.0 + 2.4 * t, -1.6);
      const f0 = pFront(0);
      const f1 = pFront(1);
      const bk0 = pBack(0);
      const bk1 = pBack(1);

      // Slanted terracotta roof
      drawIsoQuad(
        ctx,
        [
          [bk0.x, bk0.y - bH],
          [bk1.x, bk1.y - bH],
          [f1.x, f1.y - bH],
          [f0.x, f0.y - bH],
        ],
        '#B45309',
        '#451A03'
      );
      // SW Front facade facing sidewalk (gx = 5..6, gy = 0)
      drawIsoWallSegment(ctx, f0.x, f0.y, f1.x, f1.y, bH, '#EFE3CE', '#6D4C38');
      // SE Side return wall (gx = 7.4)
      drawIsoQuad(
        ctx,
        [
          [f1.x, f1.y],
          [bk1.x, bk1.y],
          [bk1.x, bk1.y - bH],
          [f1.x, f1.y - bH],
        ],
        '#D5C3AA',
        '#5C4433'
      );
      // Stone plinth & maroon cornice
      drawIsoWallSegment(ctx, f0.x, f0.y, f1.x, f1.y, 12, '#9F8E78', '#4A3728');
      drawIsoWallSegment(ctx, f0.x, f0.y - bH, f1.x, f1.y - bH, 10, '#7F1D1D', '#2A140A');

      // Upper windows
      for (const [waT, wbT] of [
        [0.14, 0.36],
        [0.62, 0.84],
      ]) {
        const wa = pFront(waT);
        const wb = pFront(wbT);
        drawIsoWallSegment(ctx, wa.x, wa.y - 78, wb.x, wb.y - 78, 26, '#5C3D28', '#3B2310');
        drawIsoWallSegment(ctx, wa.x, wa.y - 80, wb.x, wb.y - 80, 22, '#BAE6FD', '#475569');
      }

      // Ground-floor shop window & wooden door
      const gw0 = pFront(0.12);
      const gw1 = pFront(0.5);
      drawIsoWallSegment(ctx, gw0.x, gw0.y - 16, gw1.x, gw1.y - 16, 36, '#334155', '#1E293B');
      drawIsoWallSegment(ctx, gw0.x, gw0.y - 18, gw1.x, gw1.y - 18, 32, '#E0F2FE', '#475569');

      const d0 = pFront(0.6);
      const d1 = pFront(0.86);
      drawIsoWallSegment(ctx, d0.x, d0.y, d1.x, d1.y, 50, '#78350F', '#291509');
      drawIsoWallSegment(
        ctx,
        pFront(0.64).x,
        pFront(0.64).y - 12,
        pFront(0.82).x,
        pFront(0.82).y - 12,
        30,
        'rgba(254, 243, 199, 0.5)',
        '#FFFFFF'
      );

      // Signboard
      const sm = pFront(0.5);
      ctx.save();
      ctx.translate(sm.x, sm.y - 104);
      ctx.transform(1, 0.5, 0, 1, 0, 0);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-36, -10, 72, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('مكتب العقارات', 0, 0);
      ctx.restore();
    }

    // A2. Stone City Arch Wall behind main avenue (gx = 7.4..10.0, gy = -0.35..0.0)
    {
      const wallH = 56;
      const a0 = pCorner(7.4, 0.0);
      const a1 = pCorner(10.0, 0.0);
      const ab0 = pCorner(7.4, -0.35);
      const ab1 = pCorner(10.0, -0.35);
      drawIsoQuad(
        ctx,
        [
          [ab0.x, ab0.y - wallH],
          [ab1.x, ab1.y - wallH],
          [a1.x, a1.y - wallH],
          [a0.x, a0.y - wallH],
        ],
        '#C4B094',
        '#5C4433'
      );
      drawIsoWallSegment(ctx, a0.x, a0.y, a1.x, a1.y, wallH, '#E2D2BA', '#6D4C38');
      drawIsoWallSegment(ctx, a0.x, a0.y - wallH, a1.x, a1.y - wallH, 7, '#A89378', '#4A3728');
      drawIsoWallSegment(ctx, a0.x, a0.y, a1.x, a1.y, 10, '#8C7A65', '#4A3728');

      // Decorative wrought-iron avenue gate arch in the center
      const g0 = pCorner(8.05, 0.0);
      const g1 = pCorner(9.35, 0.0);
      drawIsoWallSegment(ctx, g0.x, g0.y, g1.x, g1.y, 44, '#1E293B', '#0F172A');
      for (let b = 0.2; b <= 0.85; b += 0.2) {
        const bx = g0.x + (g1.x - g0.x) * b;
        const by = g0.y + (g1.y - g0.y) * b;
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, by - 42);
        ctx.stroke();
      }
    }

    // A3. Seaside Kiosk & Stone Promenade Wall (gx = 10.0..13.0, gy = -1.4..0.0)
    {
      const wallH = 68;
      const pFront = (t: number) => pCorner(10.0 + 3.0 * t, 0.0);
      const pBack = (t: number) => pCorner(10.0 + 3.0 * t, -1.4);
      const f0 = pFront(0);
      const f1 = pFront(1);
      const bk0 = pBack(0);
      const bk1 = pBack(1);

      drawIsoQuad(
        ctx,
        [
          [bk0.x, bk0.y - wallH],
          [bk1.x, bk1.y - wallH],
          [f1.x, f1.y - wallH],
          [f0.x, f0.y - wallH],
        ],
        '#0369A1',
        '#0C4A6E'
      );
      drawIsoWallSegment(ctx, f0.x, f0.y, f1.x, f1.y, wallH, '#F3E9D8', '#6D4C38');
      drawIsoQuad(
        ctx,
        [
          [f1.x, f1.y],
          [bk1.x, bk1.y],
          [bk1.x, bk1.y - wallH],
          [f1.x, f1.y - wallH],
        ],
        '#D9CBB4',
        '#5C4433'
      );
      drawIsoWallSegment(ctx, f0.x, f0.y, f1.x, f1.y, 10, '#9F8E78', '#4A3728');
      // Blue-white seaside awning & kiosk counter window
      const w0 = pFront(0.18);
      const w1 = pFront(0.76);
      drawIsoWallSegment(ctx, w0.x, w0.y - 20, w1.x, w1.y - 20, 28, '#0F172A', '#1E293B');
      drawIsoWallSegment(ctx, w0.x, w0.y - 22, w1.x, w1.y - 22, 24, '#BAE6FD', '#0284C7');
      for (let s = 0; s < 6; s++) {
        const a0 = pFront(0.15 + (0.66 / 6) * s);
        const a1 = pFront(0.15 + (0.66 / 6) * (s + 1));
        drawIsoQuad(
          ctx,
          [
            [a0.x, a0.y - 52],
            [a1.x, a1.y - 52],
            [a1.x - 10, a1.y + 6 - 52],
            [a0.x - 10, a0.y + 6 - 52],
          ],
          s % 2 === 0 ? '#0284C7' : '#FFFFFF',
          'rgba(12,74,110,0.35)'
        );
      }

      const sign = pFront(0.48);
      ctx.save();
      ctx.translate(sign.x, sign.y - 62);
      ctx.transform(1, -0.5, 0, 1, 0, 0);
      ctx.fillStyle = '#075985';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-29, -9, 58, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('الميناء', 0, 0);
      ctx.restore();
    }

    // A4. Sandy Beach Stone Retaining Wall (gx = 13.0..16.0, gy = -0.35..0.0)
    {
      const wallH = 38;
      const s0 = pCorner(13.0, 0.0);
      const s1 = pCorner(16.0, 0.0);
      const sb0 = pCorner(13.0, -0.35);
      const sb1 = pCorner(16.0, -0.35);
      drawIsoQuad(
        ctx,
        [
          [sb0.x, sb0.y - wallH],
          [sb1.x, sb1.y - wallH],
          [s1.x, s1.y - wallH],
          [s0.x, s0.y - wallH],
        ],
        '#D6C2A8',
        '#785A40'
      );
      drawIsoWallSegment(ctx, s0.x, s0.y, s1.x, s1.y, wallH, '#EADBC6', '#785A40');
      drawIsoWallSegment(ctx, s0.x, s0.y - wallH, s1.x, s1.y - wallH, 6, '#B89F7D', '#5C4433');
    }

    // B) Back-Left Wing along gx = 0 (flush next to شقتي from gy = 6.0 down to gy = 22.0)
    // B1. Neighboring Courtyard House Wing right next to شقتي (gx = -1.6..0.0, gy = 6.0..8.1)
    {
      const bH = 114;
      const pFront = (t: number) => pCorner(0.0, 6.0 + 2.1 * t);
      const pBack = (t: number) => pCorner(-1.6, 6.0 + 2.1 * t);
      const f0 = pFront(0);
      const f1 = pFront(1);
      const bk0 = pBack(0);
      const bk1 = pBack(1);

      drawIsoQuad(
        ctx,
        [
          [bk0.x, bk0.y - bH],
          [f0.x, f0.y - bH],
          [f1.x, f1.y - bH],
          [bk1.x, bk1.y - bH],
        ],
        '#9A3412',
        '#431407'
      );
      // SE facade facing sidewalk (gx = 0, gy = 6..8)
      drawIsoWallSegment(ctx, f0.x, f0.y, f1.x, f1.y, bH, '#EAD9C3', '#6D4C38');
      // SW return wall at gy = 8.1
      drawIsoQuad(
        ctx,
        [
          [f1.x, f1.y],
          [bk1.x, bk1.y],
          [bk1.x, bk1.y - bH],
          [f1.x, f1.y - bH],
        ],
        '#CEBC9F',
        '#5C4433'
      );
      drawIsoWallSegment(ctx, f0.x, f0.y, f1.x, f1.y, 12, '#9F8E78', '#4A3728');
      drawIsoWallSegment(ctx, f0.x, f0.y - bH, f1.x, f1.y - bH, 10, '#7C2D12', '#2A140A');

      // Shuttered windows & courtyard arch door
      for (const [waT, wbT] of [
        [0.16, 0.38],
        [0.6, 0.82],
      ]) {
        const wa = pFront(waT);
        const wb = pFront(wbT);
        drawIsoWallSegment(ctx, wa.x, wa.y - 72, wb.x, wb.y - 72, 26, '#FFFFFF', '#475569');
        drawIsoWallSegment(ctx, wa.x, wa.y - 74, wb.x, wb.y - 74, 22, '#BAE6FD', '#64748B');
      }
      const d0 = pFront(0.32);
      const d1 = pFront(0.62);
      drawIsoWallSegment(ctx, d0.x, d0.y, d1.x, d1.y, 46, '#5C3A21', '#291509');
      // Striped warm-teal furniture showroom awning + sign
      const awM = pFront(0.47);
      ctx.save();
      ctx.translate(awM.x, awM.y - 86);
      ctx.transform(1, -0.5, 0, 1, 0, 0);
      ctx.fillStyle = '#0F766E';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-42, -11, 84, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.font = 'bold 10px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('متجر المفروشات', 0, 0);
      ctx.restore();
    }

    // B2. Side-Street Stone Wall & Gate at western end (gx = -0.45..0.0, gy = 8.1..11.0)
    {
      const wallH = 52;
      const g0 = pCorner(0.0, 8.1);
      const g1 = pCorner(0.0, 11.0);
      const gb0 = pCorner(-0.45, 8.1);
      const gb1 = pCorner(-0.45, 11.0);
      drawIsoQuad(
        ctx,
        [
          [gb0.x, gb0.y - wallH],
          [g0.x, g0.y - wallH],
          [g1.x, g1.y - wallH],
          [gb1.x, gb1.y - wallH],
        ],
        '#C4B094',
        '#5C4433'
      );
      drawIsoWallSegment(ctx, g0.x, g0.y, g1.x, g1.y, wallH, '#E5D6BF', '#6D4C38');
      drawIsoWallSegment(ctx, g0.x, g0.y - wallH, g1.x, g1.y - wallH, 7, '#A89378', '#4A3728');
      // Arched iron gate inside the side street wall
      const a0 = pCorner(0.0, 8.75);
      const a1 = pCorner(0.0, 10.35);
      drawIsoWallSegment(ctx, a0.x, a0.y, a1.x, a1.y, 40, '#1E293B', '#0F172A');
      for (let b = 0.2; b <= 0.85; b += 0.2) {
        const bx = a0.x + (a1.x - a0.x) * b;
        const by = a0.y + (a1.y - a0.y) * b;
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, by - 38);
        ctx.stroke();
      }
    }

    // B3. Park Garden Brick & Stone Perimeter Wall (gx = -0.45..0.0, gy = 11.0..22.0)
    {
      const wallH = 44;
      const p0 = pCorner(0.0, 11.0);
      const p1 = pCorner(0.0, 22.0);
      const pb0 = pCorner(-0.45, 11.0);
      const pb1 = pCorner(-0.45, 22.0);
      drawIsoQuad(
        ctx,
        [
          [pb0.x, pb0.y - wallH],
          [p0.x, p0.y - wallH],
          [p1.x, p1.y - wallH],
          [pb1.x, pb1.y - wallH],
        ],
        '#C7B299',
        '#5C4433'
      );
      drawIsoWallSegment(ctx, p0.x, p0.y, p1.x, p1.y, wallH, '#DFC8AC', '#6D4C38');
      drawIsoWallSegment(ctx, p0.x, p0.y, p1.x, p1.y, 10, '#8D7B68', '#4A3728');
      drawIsoWallSegment(ctx, p0.x, p0.y - wallH, p1.x, p1.y - wallH, 6, '#B89F7D', '#4A3728');

      // Stone pilasters + wrought iron fence rail segments every 2.2 tiles along the park wall
      for (let gy = 11.0; gy <= 22.0; gy += 2.2) {
        const pilA = pCorner(0.0, Math.max(11.0, gy - 0.14));
        const pilB = pCorner(0.0, Math.min(22.0, gy + 0.14));
        drawIsoWallSegment(ctx, pilA.x, pilA.y, pilB.x, pilB.y, wallH + 10, '#C2AE93', '#4A3728');
      }
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y - wallH - 12);
      ctx.lineTo(p1.x, p1.y - wallH - 12);
      ctx.stroke();
      for (let gy = 11.3; gy < 22.0; gy += 0.45) {
        const sp = pCorner(0.0, gy);
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y - wallH - 5);
        ctx.lineTo(sp.x, sp.y - wallH - 14);
        ctx.stroke();
      }
    }

    const drawSeFacingBuilding = (
      gyStart: number,
      gyEnd: number,
      gxFront: number,
      gxBack: number,
      bH: number,
      cfg: {
        title: string;
        facade: string;
        sideWall: string;
        roof: string;
        trim: string;
        awningA: string;
        awningB: string;
        signBg: string;
        signBorder: string;
        signText: string;
        doorColor: string;
      }
    ) => {
      const pFront = (t: number) => pCorner(gxFront, gyStart + (gyEnd - gyStart) * t);
      const pBack = (t: number) => pCorner(gxBack, gyStart + (gyEnd - gyStart) * t);
      const f0 = pFront(0);
      const f1 = pFront(1);
      const bk0 = pBack(0);
      const bk1 = pBack(1);

      // 3D Roof
      drawIsoQuad(
        ctx,
        [
          [bk0.x, bk0.y - bH],
          [f0.x, f0.y - bH],
          [f1.x, f1.y - bH],
          [bk1.x, bk1.y - bH],
        ],
        cfg.roof,
        '#3B1E10'
      );

      // SE Front Facade (faces +gx)
      drawIsoWallSegment(ctx, f0.x, f0.y, f1.x, f1.y, bH, cfg.facade, '#5C4433');
      // Left-Side return wall at gyEnd
      drawIsoQuad(
        ctx,
        [
          [f1.x, f1.y],
          [bk1.x, bk1.y],
          [bk1.x, bk1.y - bH],
          [f1.x, f1.y - bH],
        ],
        cfg.sideWall,
        '#4A3323'
      );

      // Stone plinth & cornice
      drawIsoWallSegment(ctx, f0.x, f0.y, f1.x, f1.y, 12, '#9F8E78', '#4A3728');
      drawIsoWallSegment(ctx, f0.x, f0.y - bH, f1.x, f1.y - bH, 11, cfg.trim, '#2A140A');

      // Upper windows
      for (const [uaT, ubT] of [
        [0.16, 0.38],
        [0.62, 0.84],
      ]) {
        const ua = pFront(uaT);
        const ub = pFront(ubT);
        drawIsoWallSegment(ctx, ua.x, ua.y - 80, ub.x, ub.y - 80, 26, '#5C3D28', '#3B2310');
        drawIsoWallSegment(ctx, ua.x, ua.y - 82, ub.x, ub.y - 82, 22, '#FDE68A', '#78350F');
      }

      // Ground-floor display window & wooden door
      const gw0 = pFront(0.12);
      const gw1 = pFront(0.46);
      drawIsoWallSegment(ctx, gw0.x, gw0.y - 16, gw1.x, gw1.y - 16, 36, '#334155', '#1E293B');
      drawIsoWallSegment(ctx, gw0.x, gw0.y - 18, gw1.x, gw1.y - 18, 32, '#BAE6FD', '#475569');

      const d0 = pFront(0.56);
      const d1 = pFront(0.84);
      drawIsoWallSegment(ctx, d0.x, d0.y, d1.x, d1.y, 52, cfg.doorColor, '#0F172A');
      drawIsoWallSegment(
        ctx,
        pFront(0.6).x,
        pFront(0.6).y - 12,
        pFront(0.8).x,
        pFront(0.8).y - 12,
        32,
        'rgba(254, 243, 199, 0.45)',
        '#FFFFFF'
      );

      // Projecting Striped Canopy Awning toward +gx (+15, +7.5)
      const projX = 15;
      const projY = 9;
      const stripes = 7;
      for (let s = 0; s < stripes; s++) {
        const s0 = 0.06 + (0.88 / stripes) * s;
        const s1 = 0.06 + (0.88 / stripes) * (s + 1);
        const a0 = pFront(s0);
        const a1 = pFront(s1);
        const col = s % 2 === 0 ? cfg.awningA : cfg.awningB;
        drawIsoQuad(
          ctx,
          [
            [a0.x, a0.y - 66],
            [a1.x, a1.y - 66],
            [a1.x + projX, a1.y + projY - 66],
            [a0.x + projX, a0.y + projY - 66],
          ],
          col,
          'rgba(45, 25, 12, 0.35)'
        );
        drawIsoWallSegment(
          ctx,
          a0.x + projX,
          a0.y + projY - 59,
          a1.x + projX,
          a1.y + projY - 59,
          7,
          shadeHex(col, -18),
          'rgba(45, 25, 12, 0.38)'
        );
      }

      // Signboard aligned with SE (-0.5 slope)
      const sMid = pFront(0.5);
      ctx.save();
      ctx.translate(sMid.x, sMid.y - 116);
      ctx.transform(1, -0.5, 0, 1, 0, 0);
      ctx.fillStyle = cfg.signBg;
      ctx.strokeStyle = cfg.signBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-42, -11, 84, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = cfg.signText;
      ctx.font = 'bold 11px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.title, 0, 0);
      ctx.restore();
    };

    // 1) Back Neighbor / Cream Stone Building behind corner block (gx 0..2.8, gy 0..3.9)
    {
      const bH = 116;
      const cTL = pCorner(0, 0);
      const cTR = pCorner(2.8, 0);
      const cBR = pCorner(2.8, 3.9);
      const cBL = pCorner(0, 3.9);
      drawIsoQuad(
        ctx,
        [
          [cTL.x, cTL.y - bH],
          [cTR.x, cTR.y - bH],
          [cBR.x, cBR.y - bH],
          [cBL.x, cBL.y - bH],
        ],
        '#C2B097',
        '#5C4433'
      );
      drawIsoWallSegment(ctx, cBL.x, cBL.y, cBR.x, cBR.y, bH, '#E7D8C3', '#6D4C38');
      drawIsoWallSegment(ctx, cTR.x, cTR.y, cBR.x, cBR.y, bH, '#D5C2A8', '#6D4C38');
    }

    // 2) Far-Back SE Building: المطعم (Harbor Restaurant) at gx=2.8..5.0, gy=0.0..1.9
    drawSeFacingBuilding(0.0, 1.9, 5.0, 2.8, 138, {
      title: 'المطعم',
      facade: '#4A2E20',
      sideWall: '#352015',
      roof: '#115E59',
      trim: '#2D1A11',
      awningA: '#0F766E',
      awningB: '#FEF9C3',
      signBg: '#27150C',
      signBorder: '#F59E0B',
      signText: '#FDE68A',
      doorColor: '#164E63',
    });

    // 3) Middle SE Building: متجر الملابس (Boutique) at gx=2.8..5.0, gy=1.9..3.8
    drawSeFacingBuilding(1.9, 3.8, 5.0, 2.8, 150, {
      title: 'متجر الملابس',
      facade: '#E7DAC6',
      sideWall: '#C5B69F',
      roof: '#991B1B',
      trim: '#7F1D1D',
      awningA: '#B91C1C',
      awningB: '#FEF2F2',
      signBg: '#64748B',
      signBorder: '#F8FAFC',
      signText: '#FFFFFF',
      doorColor: '#78350F',
    });

    // 4) Left-Front SW Building: شقتي (Burgundy Residential) at gx=0.0..2.8, gy=3.9..6.0
    {
      const bH = 122;
      const pFront = (t: number) => pCorner(2.8 * t, 6.0);
      const pBack = (t: number) => pCorner(2.8 * t, 3.9);
      const f0 = pFront(0);
      const f1 = pFront(1);
      const bk0 = pBack(0);
      const bk1 = pBack(1);

      drawIsoQuad(
        ctx,
        [
          [bk0.x, bk0.y - bH],
          [bk1.x, bk1.y - bH],
          [f1.x, f1.y - bH],
          [f0.x, f0.y - bH],
        ],
        '#881337',
        '#451A03'
      );
      drawIsoWallSegment(ctx, f0.x, f0.y, f1.x, f1.y, bH, '#A3343E', '#5C2228');
      drawIsoWallSegment(ctx, f0.x, f0.y, f1.x, f1.y, 12, '#9F8E78', '#4A3728');
      drawIsoWallSegment(ctx, f0.x, f0.y - bH, f1.x, f1.y - bH, 10, '#7F1D1D', '#2A140A');

      // Arched entrance door in front of portal_apartment (1, 6)
      const d0 = pFront(0.28);
      const d1 = pFront(0.5);
      const dMid = pFront(0.39);
      drawIsoQuad(
        ctx,
        [
          [d0.x, d0.y],
          [d1.x, d1.y],
          [d1.x - 10, d1.y + 5],
          [d0.x - 10, d0.y + 5],
        ],
        '#475569',
        '#1E293B'
      );
      drawIsoWallSegment(ctx, d0.x, d0.y, d1.x, d1.y, 48, '#5C3A21', '#291509');
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(dMid.x + 2, dMid.y - 24, 2, 0, Math.PI * 2);
      ctx.fill();

      // White shuttered windows with flower boxes
      for (const [waT, wbT] of [
        [0.12, 0.24],
        [0.58, 0.78],
      ]) {
        const wa = pFront(waT);
        const wb = pFront(wbT);
        drawIsoWallSegment(ctx, wa.x, wa.y - 76, wb.x, wb.y - 76, 28, '#FFFFFF', '#475569');
        drawIsoWallSegment(ctx, wa.x, wa.y - 78, wb.x, wb.y - 78, 24, '#BAE6FD', '#64748B');
        drawIsoWallSegment(ctx, wa.x, wa.y - 26, wb.x, wb.y - 26, 26, '#FFFFFF', '#475569');
        drawIsoWallSegment(ctx, wa.x, wa.y - 28, wb.x, wb.y - 28, 22, '#BAE6FD', '#64748B');
      }

      // Signboard aligned with SW (+0.5 slope)
      const sm = pFront(0.42);
      ctx.save();
      ctx.translate(sm.x, sm.y - 60);
      ctx.transform(1, 0.5, 0, 1, 0, 0);
      ctx.fillStyle = '#5C1922';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-24, -9, 48, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.font = 'bold 10px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('شقتي', 0, 0);
      ctx.restore();
    }

    // 5) Corner Teal Sanalika Café: مقهى الفانوس / مقاهي at gx=2.8..5.0, gy=3.8..6.0
    {
      const cH = 132;
      const pCornerBack = pCorner(2.8, 3.8);
      const pCornerRight = pCorner(5.0, 3.8);
      const pCornerFront = pCorner(5.0, 6.0);
      const pCornerLeft = pCorner(2.8, 6.0);

      // Flat cyan rooftop
      drawIsoQuad(
        ctx,
        [
          [pCornerBack.x, pCornerBack.y - cH],
          [pCornerRight.x, pCornerRight.y - cH],
          [pCornerFront.x, pCornerFront.y - cH],
          [pCornerLeft.x, pCornerLeft.y - cH],
        ],
        '#06B6D4',
        '#155E75'
      );

      // SW Wall (faces park/cross-street along gy = 6.0, gx = 2.8..5.0)
      drawIsoWallSegment(
        ctx,
        pCornerLeft.x,
        pCornerLeft.y,
        pCornerFront.x,
        pCornerFront.y,
        cH,
        '#0891B2',
        '#155E75'
      );
      drawIsoWallSegment(
        ctx,
        pCornerLeft.x,
        pCornerLeft.y,
        pCornerFront.x,
        pCornerFront.y,
        14,
        '#0E7490',
        '#164E63'
      );

      // SE Wall (faces main avenue/promenade along gx = 5.0, gy = 3.8..6.0)
      drawIsoWallSegment(
        ctx,
        pCornerRight.x,
        pCornerRight.y,
        pCornerFront.x,
        pCornerFront.y,
        cH,
        '#06A2C4',
        '#155E75'
      );
      drawIsoWallSegment(
        ctx,
        pCornerRight.x,
        pCornerRight.y,
        pCornerFront.x,
        pCornerFront.y,
        14,
        '#0891B2',
        '#164E63'
      );

      // SW Wall Details (Dark navy window awning + blue arched door)
      const pSW = (t: number) => pCorner(2.8 + 2.2 * t, 6.0);
      const swW0 = pSW(0.12);
      const swW1 = pSW(0.54);
      drawIsoWallSegment(ctx, swW0.x, swW0.y - 16, swW1.x, swW1.y - 16, 36, '#1E293B', '#0F172A');
      drawIsoWallSegment(ctx, swW0.x, swW0.y - 18, swW1.x, swW1.y - 18, 32, '#BAE6FD', '#334155');
      // Dark navy awning projecting in +gy (-12, +6)
      drawIsoQuad(
        ctx,
        [
          [swW0.x, swW0.y - 58],
          [swW1.x, swW1.y - 58],
          [swW1.x - 13, swW1.y + 8 - 58],
          [swW0.x - 13, swW0.y + 8 - 58],
        ],
        '#1E293B',
        '#0F172A'
      );
      const swD0 = pSW(0.62);
      const swD1 = pSW(0.88);
      const swDMid = pSW(0.75);
      drawIsoQuad(
        ctx,
        [
          [swD0.x, swD0.y],
          [swD1.x, swD1.y],
          [swD1.x - 12, swD1.y + 6],
          [swD0.x - 12, swD0.y + 6],
        ],
        '#334155',
        '#1E293B'
      );
      drawIsoWallSegment(ctx, swD0.x, swD0.y, swD1.x, swD1.y, 52, '#0284C7', '#FFFFFF');
      drawIsoWallSegment(
        ctx,
        pSW(0.65).x,
        pSW(0.65).y - 6,
        pSW(0.85).x,
        pSW(0.85).y - 6,
        40,
        'rgba(224,242,254,0.78)',
        '#FFFFFF'
      );
      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(swDMid.x - 4, swDMid.y - 52, 16, 9, 0.35, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // SW Sign: مقهى الفانوس (+0.5 skew)
      const swSign = pSW(0.48);
      ctx.save();
      ctx.translate(swSign.x, swSign.y - 106);
      ctx.transform(1, 0.5, 0, 1, 0, 0);
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-42, -12, 84, 24, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 11px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('مقهى الفانوس', 0, 0);
      ctx.restore();

      // SE Wall Details (Blue arched entrance + red welcome mat + red-white striped awning!)
      const pSE = (t: number) => pCorner(5.0, 3.8 + 2.2 * t);
      const seD0 = pSE(0.6);
      const seD1 = pSE(0.86);
      const seDMid = pSE(0.73);
      drawIsoQuad(
        ctx,
        [
          [seD0.x, seD0.y],
          [seD1.x, seD1.y],
          [seD1.x + 12, seD1.y + 6],
          [seD0.x + 12, seD0.y + 6],
        ],
        '#B91C1C',
        '#7F1D1D'
      );
      drawIsoWallSegment(ctx, seD0.x, seD0.y, seD1.x, seD1.y, 52, '#0284C7', '#FFFFFF');
      drawIsoWallSegment(
        ctx,
        pSE(0.63).x,
        pSE(0.63).y - 6,
        pSE(0.83).x,
        pSE(0.83).y - 6,
        40,
        'rgba(224,242,254,0.8)',
        '#FFFFFF'
      );
      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(seDMid.x + 4, seDMid.y - 52, 16, 9, -0.35, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // SE Display Window + Red-White Curved Striped Awning
      const seW0 = pSE(0.12);
      const seW1 = pSE(0.52);
      drawIsoWallSegment(ctx, seW0.x, seW0.y - 16, seW1.x, seW1.y - 16, 36, '#334155', '#1E293B');
      drawIsoWallSegment(ctx, seW0.x, seW0.y - 18, seW1.x, seW1.y - 18, 32, '#BAE6FD', '#475569');
      const stripes = 7;
      for (let s = 0; s < stripes; s++) {
        const s0 = 0.1 + (0.44 / stripes) * s;
        const s1 = 0.1 + (0.44 / stripes) * (s + 1);
        const a0 = pSE(s0);
        const a1 = pSE(s1);
        const col = s % 2 === 0 ? '#DC2626' : '#FFFFFF';
        drawIsoQuad(
          ctx,
          [
            [a0.x, a0.y - 60],
            [a1.x, a1.y - 60],
            [a1.x + 14, a1.y + 8 - 60],
            [a0.x + 14, a0.y + 8 - 60],
          ],
          col,
          'rgba(69,10,10,0.35)'
        );
        drawIsoWallSegment(
          ctx,
          a0.x + 14,
          a0.y + 8 - 54,
          a1.x + 14,
          a1.y + 8 - 54,
          6,
          shadeHex(col, -16),
          'rgba(69,10,10,0.35)'
        );
      }

      // Brown café sign "مقاهي" (-0.5 skew)
      const seSign = pSE(0.45);
      ctx.save();
      ctx.translate(seSign.x, seSign.y - 102);
      ctx.transform(1, -0.5, 0, 1, 0, 0);
      ctx.fillStyle = '#451A03';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-36, -11, 72, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.font = 'bold 11.5px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('مقاهي', 0, 0);
      ctx.restore();

      // Rooftop dark billboard YALLA SHAQAWA
      const bbCenter = gridToScreen(3.3, 4.1);
      ctx.save();
      ctx.translate(bbCenter.x, bbCenter.y - cH - 18);
      ctx.transform(1, -0.45, 0, 1, 0, 0);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-50, -14, 100, 28, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '900 10.5px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('YALLA SHAQAWA', 0, 0);
      ctx.restore();
    }
    return;
  }

  if (!room.hasWalls) return;

  // 3D Thickened Indoor Walls (no paper-thin edges!)
  const wallH = room.id === 'prison' ? 116 : 108;
  const thick = 11;

  const wallLeftColor =
    room.id === 'apartment' && apartmentTheme?.wallLeft
      ? apartmentTheme.wallLeft
      : room.wallColorLeft;
  const wallRightColor =
    room.id === 'apartment' && apartmentTheme?.wallRight
      ? apartmentTheme.wallRight
      : room.wallColorRight;

  // Back wall thickness bevels along top edge
  drawIsoQuad(
    ctx,
    [
      [originX, originY - wallH],
      [rEndX, rEndY - wallH],
      [rEndX + thick, rEndY - wallH - thick * 0.5],
      [originX, originY - wallH - thick],
    ],
    shadeHex(wallRightColor, -24),
    'rgba(45,32,22,0.28)'
  );
  drawIsoQuad(
    ctx,
    [
      [originX, originY - wallH],
      [lEndX, lEndY - wallH],
      [lEndX - thick, lEndY - wallH - thick * 0.5],
      [originX, originY - wallH - thick],
    ],
    shadeHex(wallLeftColor, -18),
    'rgba(45,32,22,0.28)'
  );

  // Main Left & Right Indoor Walls
  drawIsoWallSegment(ctx, originX, originY, rEndX, rEndY, wallH, wallRightColor);
  drawIsoWallSegment(ctx, originX, originY, lEndX, lEndY, wallH, wallLeftColor);

  // Baseboard trim
  drawIsoWallSegment(
    ctx,
    originX,
    originY,
    rEndX,
    rEndY,
    11,
    room.id === 'prison' ? '#334155' : 'rgba(92, 64, 40, 0.28)',
    'transparent'
  );
  drawIsoWallSegment(
    ctx,
    originX,
    originY,
    lEndX,
    lEndY,
    11,
    room.id === 'prison' ? '#475569' : 'rgba(92, 64, 40, 0.22)',
    'transparent'
  );

  if (room.id === 'prison') {
    // Concrete block mortar grid lines on both prison walls
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 1;
    for (let h = 24; h <= 96; h += 24) {
      ctx.beginPath();
      ctx.moveTo(originX, originY - h);
      ctx.lineTo(rEndX, rEndY - h);
      ctx.moveTo(originX, originY - h);
      ctx.lineTo(lEndX, lEndY - h);
      ctx.stroke();
    }
    for (let s = 1; s < 6; s++) {
      const t = s / 6;
      const rx = originX + (rEndX - originX) * t;
      const ry = originY + (rEndY - originY) * t;
      const lx = originX + (lEndX - originX) * t;
      const ly = originY + (lEndY - originY) * t;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx, ry - wallH);
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ly - wallH);
      ctx.stroke();
    }

    // High barred cell window on the left concrete wall
    const wx0 = originX + (lEndX - originX) * 0.35;
    const wy0 = originY + (lEndY - originY) * 0.35 - 58;
    const wx1 = originX + (lEndX - originX) * 0.58;
    const wy1 = originY + (lEndY - originY) * 0.58 - 58;
    drawIsoWallSegment(ctx, wx0, wy0, wx1, wy1, 32, '#0F172A', '#1E293B');
    drawIsoWallSegment(ctx, wx0, wy0 - 2, wx1, wy1 - 2, 28, '#1E3A5F', '#334155');
    for (let b = 0.2; b <= 0.85; b += 0.2) {
      const bx = wx0 + (wx1 - wx0) * b;
      const by = wy0 + (wy1 - wy0) * b;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx, by - 2);
      ctx.lineTo(bx, by - 30);
      ctx.stroke();
    }

    // Scratched Chalk Prison Graffiti on the back-right wall ("افرج يارب الحبسه وحشه" + Sad Face)
    const gx = originX + (rEndX - originX) * 0.52;
    const gy = originY + (rEndY - originY) * 0.52 - 58;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.transform(1, 0.48, 0, 1, 0, 0);

    // Subtle chalk smudge halo on concrete
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.beginPath();
    ctx.roundRect(-92, -26, 184, 52, 8);
    ctx.fill();

    // Chalk graffiti phrase
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 14.5px Cairo, Tajawal, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('افرج يارب الحبسه وحشه', 14, -6);

    // Scratched prison day tally marks (||||)
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.lineWidth = 1.6;
    for (let t = 0; t < 4; t++) {
      ctx.beginPath();
      ctx.moveTo(52 + t * 5, 8);
      ctx.lineTo(52 + t * 5, 20);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(49, 17);
    ctx.lineTo(71, 10);
    ctx.stroke();

    // Drawn Sad Face ("وش حزين") with tears
    const fx = -66;
    const fy = 2;
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fx, fy, 15, 0, Math.PI * 2);
    ctx.stroke();
    // Sad droopy eyebrows & eyes
    ctx.beginPath();
    ctx.moveTo(fx - 8, fy - 7);
    ctx.lineTo(fx - 3, fy - 5);
    ctx.moveTo(fx + 8, fy - 7);
    ctx.lineTo(fx + 3, fy - 5);
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(fx - 5, fy - 3, 1.8, 0, Math.PI * 2);
    ctx.arc(fx + 5, fy - 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Blue chalk teardrops
    ctx.fillStyle = '#7DD3FC';
    ctx.beginPath();
    ctx.arc(fx - 5, fy + 2.5, 1.7, 0, Math.PI * 2);
    ctx.arc(fx + 5, fy + 2.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
    // Deep sad frown
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fx, fy + 10, 6.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    ctx.restore();
    return;
  }

  // Left Framed Indoor Window for Cafe, Boutique, Restaurant & Apartment
  const wx0 = originX + (lEndX - originX) * 0.34;
  const wy0 = originY + (lEndY - originY) * 0.34 - 28;
  const wx1 = originX + (lEndX - originX) * 0.62;
  const wy1 = originY + (lEndY - originY) * 0.62 - 28;
  drawIsoWallSegment(ctx, wx0, wy0 + 2, wx1, wy1 + 2, 48, '#5C3D28', '#3B2310');
  drawIsoWallSegment(
    ctx,
    wx0,
    wy0,
    wx1,
    wy1,
    44,
    room.id === 'cafe' ? '#FDE68A' : room.id === 'restaurant' ? '#FEF3C7' : '#BAE6FD',
    '#785A40'
  );
  // Window center frame bar
  const wm = { x: (wx0 + wx1) / 2, y: (wy0 + wy1) / 2 };
  ctx.strokeStyle = '#785A40';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(wm.x, wm.y);
  ctx.lineTo(wm.x, wm.y - 44);
  ctx.stroke();

  if (room.id === 'boutique') {
    const rx = originX + (rEndX - originX) * 0.5;
    const ry = originY + (rEndY - originY) * 0.5;
    ctx.save();
    ctx.translate(rx, ry - 76);
    ctx.transform(1, 0.45, 0, 1, 0, 0);
    ctx.fillStyle = '#881337';
    ctx.strokeStyle = '#FBCFE8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-54, -12, 108, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('متجر الملابس والأزياء', 0, 0);
    ctx.restore();
  } else if (room.id === 'furniture_shop') {
    const rx = originX + (rEndX - originX) * 0.5;
    const ry = originY + (rEndY - originY) * 0.5;
    ctx.save();
    ctx.translate(rx, ry - 76);
    ctx.transform(1, 0.45, 0, 1, 0, 0);
    ctx.fillStyle = '#7C2D12';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-58, -12, 116, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.font = 'bold 12px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('متجر المفروشات والديكور', 0, 0);
    ctx.restore();
  } else if (room.id === 'restaurant') {
    const rx = originX + (rEndX - originX) * 0.48;
    const ry = originY + (rEndY - originY) * 0.48;
    ctx.save();
    ctx.translate(rx, ry - 76);
    ctx.transform(1, 0.45, 0, 1, 0, 0);
    ctx.fillStyle = '#134E4A';
    ctx.strokeStyle = '#FCD34D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-58, -12, 116, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF9C3';
    ctx.font = 'bold 12px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('مطعم المرسى للأسماك', 0, 0);
    ctx.restore();
  } else if (room.id === 'cafe') {
    const rx0 = originX + (rEndX - originX) * 0.36;
    const ry0 = originY + (rEndY - originY) * 0.36 - 34;
    const rx1 = originX + (rEndX - originX) * 0.68;
    const ry1 = originY + (rEndY - originY) * 0.68 - 34;
    drawIsoWallSegment(ctx, rx0, ry0, rx1, ry1, 44, '#1E293B', '#92400E');
    const rm = { x: (rx0 + rx1) / 2, y: (ry0 + ry1) / 2 - 22 };
    ctx.save();
    ctx.translate(rm.x, rm.y);
    ctx.transform(1, 0.45, 0, 1, 0, 0);
    ctx.fillStyle = '#FEF3C7';
    ctx.font = 'bold 11px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('قائمة القهوة الطازجة ☕', 0, 0);
    ctx.restore();
  } else if (room.id === 'apartment') {
    const rx0 = originX + (rEndX - originX) * 0.42;
    const ry0 = originY + (rEndY - originY) * 0.42 - 36;
    const rx1 = originX + (rEndX - originX) * 0.58;
    const ry1 = originY + (rEndY - originY) * 0.58 - 36;
    drawIsoWallSegment(ctx, rx0, ry0, rx1, ry1, 36, '#78350F', '#451A03');
    drawIsoWallSegment(ctx, rx0 + 2, ry0 - 3, rx1 - 2, ry1 - 3, 30, '#FDE68A', '#92400E');
  }
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  z0: number,
  z1: number,
  topCol: string,
  leftCol: string,
  rightCol: string,
  stroke = 'rgba(30, 20, 12, 0.34)'
) {
  const bx = cx - rx + ry;
  const by = cy - 0.5 * rx - 0.5 * ry;
  const rrx = cx + rx + ry;
  const rry = cy + 0.5 * rx - 0.5 * ry;
  const fx = cx + rx - ry;
  const fy = cy + 0.5 * rx + 0.5 * ry;
  const lx = cx - rx - ry;
  const ly = cy - 0.5 * rx + 0.5 * ry;

  // Left-front face
  drawIsoQuad(
    ctx,
    [
      [lx, ly - z0],
      [fx, fy - z0],
      [fx, fy - z1],
      [lx, ly - z1],
    ],
    leftCol,
    stroke
  );

  // Right-front face
  drawIsoQuad(
    ctx,
    [
      [fx, fy - z0],
      [rrx, rry - z0],
      [rrx, rry - z1],
      [fx, fy - z1],
    ],
    rightCol,
    stroke
  );

  // Top face
  drawIsoQuad(
    ctx,
    [
      [bx, by - z1],
      [rrx, rry - z1],
      [fx, fy - z1],
      [lx, ly - z1],
    ],
    topCol,
    stroke
  );
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  prop: RoomProp,
  time: number,
  jukeboxOn: boolean
) {
  const { x: cx, y: cy } = gridToScreen(prop.x, prop.y);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (prop.type) {
    case 'fountain': {
      // Soft ambient ground shadow
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 38, 20, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fill();

      // Lower octagonal limestone plinth side wall
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, 35, 18.5, 0, 0, Math.PI);
      ctx.lineTo(cx - 35, cy - 6);
      ctx.ellipse(cx, cy - 6, 35, 18.5, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fillStyle = '#94A3B8';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Carved stone rim top
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6, 35, 18.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      ctx.stroke();

      // Deep turquoise water basin + specular shimmer
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6.5, 27, 13.5, 0, 0, Math.PI * 2);
      const waterGrad = ctx.createRadialGradient(cx - 4, cy - 8, 3, cx, cy - 6.5, 27);
      waterGrad.addColorStop(0, '#7DD3FC');
      waterGrad.addColorStop(0.65, '#0EA5E9');
      waterGrad.addColorStop(1, '#0369A1');
      ctx.fillStyle = waterGrad;
      ctx.fill();

      // Animated water ripple rings
      const rip = (time * 0.0022) % 1;
      ctx.strokeStyle = `rgba(224, 242, 254, ${0.7 - rip * 0.55})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6.5, 10 + rip * 14, 4.5 + rip * 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Sculpted center pedestal column
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 6);
      ctx.quadraticCurveTo(cx - 4.5, cy - 18, cx - 6, cy - 28);
      ctx.lineTo(cx + 6, cy - 28);
      ctx.quadraticCurveTo(cx + 4.5, cy - 18, cx + 8, cy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upper tier bowl
      ctx.beginPath();
      ctx.ellipse(cx, cy - 28, 12, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#F1F5F9';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, cy - 28.5, 8.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#38BDF8';
      ctx.fill();

      // Graceful arched water jets
      const pulse = (time * 0.005) % 1;
      ctx.strokeStyle = 'rgba(240, 249, 255, 0.9)';
      ctx.lineWidth = 1.9;
      for (let i = -1; i <= 1; i += 2) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 30);
        ctx.quadraticCurveTo(
          cx + i * 14,
          cy - 48 - Math.sin(pulse * Math.PI) * 5,
          cx + i * 19,
          cy - 7
        );
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx, cy - 30);
      ctx.lineTo(cx, cy - 44 - Math.sin(pulse * Math.PI) * 4);
      ctx.stroke();

      // Graceful animated swimming white swan circling inside the fountain basin
      const swanAngle = time * 0.0012;
      const sx = cx + Math.cos(swanAngle) * 16;
      const sy = cy - 5.5 + Math.sin(swanAngle) * 6.8;
      const facingRightSwan = -Math.sin(swanAngle) >= 0;
      const dir = facingRightSwan ? 1 : -1;

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1.5, 5.8, 2.4, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 4.6, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Swan curved neck & head
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(sx + dir * 2.5, sy - 1);
      ctx.quadraticCurveTo(sx + dir * 4.8, sy - 6.5, sx + dir * 3.8, sy - 8.2);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(sx + dir * 4.1, sy - 8.4, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tiny orange beak
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(sx + dir * 5.2, sy - 8.5);
      ctx.lineTo(sx + dir * 7.2, sy - 7.9);
      ctx.lineTo(sx + dir * 5.2, sy - 7.3);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'palm': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy + 2, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tapered curved trunk with sunlit & shaded sides
      ctx.fillStyle = '#85583A';
      ctx.strokeStyle = '#4A2E1B';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, cy + 1);
      ctx.quadraticCurveTo(cx + 2, cy - 34, cx - 0.5, cy - 68);
      ctx.lineTo(cx + 4.5, cy - 68);
      ctx.quadraticCurveTo(cx + 9, cy - 34, cx + 5, cy + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bark segments
      ctx.strokeStyle = 'rgba(69, 39, 19, 0.55)';
      ctx.lineWidth = 1.2;
      for (let r = 10; r <= 60; r += 8) {
        ctx.beginPath();
        ctx.moveTo(cx - 2.5 + (r > 30 ? 2 : 0), cy - r);
        ctx.lineTo(cx + 5.5, cy - r - 1.5);
        ctx.stroke();
      }

      // Coconut cluster under crown
      ctx.fillStyle = '#5C3A21';
      [
        [cx - 1, cy - 65],
        [cx + 4, cy - 64],
        [cx + 1.5, cy - 61],
      ].forEach(([kx, ky]) => {
        ctx.beginPath();
        ctx.arc(kx, ky, 2.8, 0, Math.PI * 2);
        ctx.fill();
      });

      const sway = Math.sin(time * 0.002 + prop.x) * 2.8;
      const angles = [-2.55, -1.8, -1.0, -0.2, 0.55, 1.35, 2.25];
      angles.forEach((ang, idx) => {
        ctx.save();
        ctx.translate(cx + 2, cy - 68);
        ctx.rotate(ang + sway * 0.018);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(19, -12, 37, 8);
        ctx.quadraticCurveTo(17, 4, 0, 0);
        ctx.fillStyle = idx % 2 === 0 ? '#15803D' : '#22C55E';
        ctx.fill();
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
      });
      break;
    }

    case 'bench': {
      const rot = prop.rotation === 1;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 25, 11, rot ? -0.42 : 0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (rot) ctx.scale(-1, 1);

      // Ornate curved wrought-iron cartoon bench frame & legs
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-16, -2);
      ctx.quadraticCurveTo(-18, -14, -14, -22);
      ctx.moveTo(14, 5);
      ctx.quadraticCurveTo(16, -6, 14, -14);
      ctx.stroke();

      // Soft rounded cartoon wooden seat slats (curved profile)
      ctx.fillStyle = '#C98A54';
      ctx.strokeStyle = '#5C3A1B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-18, -8);
      ctx.quadraticCurveTo(0, -14, 18, -2);
      ctx.quadraticCurveTo(19, 3, 14, 5);
      ctx.quadraticCurveTo(-2, 0, -18, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Warm cartoon highlight along front lip
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-15, -5);
      ctx.quadraticCurveTo(0, -9, 15, -1);
      ctx.stroke();

      // Rounded wooden curved backrest planks
      ctx.fillStyle = '#D99B66';
      ctx.strokeStyle = '#5C3A1B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-16, -24, 30, 12, 5);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-14, -18);
      ctx.lineTo(12, -18);
      ctx.stroke();

      ctx.restore();
      break;
    }

    case 'lamppost': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flared octagonal cast-iron pedestal base
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 7.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx - 2.8, cy - 16);
      ctx.lineTo(cx + 2.8, cy - 16);
      ctx.lineTo(cx + 5, cy);
      ctx.closePath();
      ctx.fill();

      // Slender curved iron pole & scroll arm
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 15);
      ctx.lineTo(cx, cy - 54);
      ctx.quadraticCurveTo(cx, cy - 63, cx + 8, cy - 63);
      ctx.stroke();

      const grad = ctx.createRadialGradient(cx + 8, cy - 55, 2, cx + 8, cy - 55, 28);
      grad.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx + 8, cy - 55, 28, 0, Math.PI * 2);
      ctx.fill();

      // Glass lantern housing
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy - 59);
      ctx.lineTo(cx + 12, cy - 59);
      ctx.lineTo(cx + 10.5, cy - 50);
      ctx.lineTo(cx + 5.5, cy - 50);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy - 59);
      ctx.lineTo(cx + 8, cy - 65);
      ctx.lineTo(cx + 14, cy - 59);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'cafe_table': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cast iron tulip pedestal base
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 9.5, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - 19);
      ctx.stroke();

      // Brass rim + Carrara marble top
      ctx.beginPath();
      ctx.ellipse(cx, cy - 18, 20, 10.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#B47E4F';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, cy - 20, 19.2, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF9';
      ctx.fill();
      ctx.strokeStyle = '#B47E4F';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Marble vein + two espresso cups + saucer
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 21);
      ctx.quadraticCurveTo(cx, cy - 19, cx + 11, cy - 23);
      ctx.stroke();

      [
        [-6.5, -21],
        [6.5, -18.5],
      ].forEach(([ux, uy]) => {
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(cx + ux, cy + uy + 1, 4.2, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.ellipse(cx + ux, cy + uy - 0.5, 2.4, 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    case 'cafe_counter': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 28, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // True 3D isometric oak counter base + marble countertop overhang
      drawIsoBox(ctx, cx, cy, 22, 13, 0, 22, '#A97142', '#8B5A2B', '#6B421E', '#45270E');
      // Brass toe kick
      drawIsoBox(ctx, cx, cy, 21.5, 12.5, 0, 3, '#CA8A04', '#A16207', '#854D0E', 'transparent');
      // Marble top slab
      drawIsoBox(ctx, cx, cy, 24, 14.5, 22, 26, '#FFFDF9', '#E7E5E4', '#D6D3D1', '#785A40');

      // Pastry glass dome on counter
      ctx.fillStyle = 'rgba(224, 242, 254, 0.58)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 27, 7, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.ellipse(cx - 5, cy - 27, 4, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'espresso_machine': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 26, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Counter under machine
      drawIsoBox(ctx, cx, cy, 21, 13, 0, 21, '#A97142', '#8B5A2B', '#6B421E', '#45270E');
      drawIsoBox(ctx, cx, cy, 23, 14, 21, 25, '#FFFDF9', '#E7E5E4', '#D6D3D1', '#785A40');

      // Brushed stainless 3D espresso machine body
      drawIsoBox(ctx, cx, cy - 25, 11, 8, 0, 17, '#F1F5F9', '#CBD5E1', '#94A3B8', '#334155');
      // Group head & steam indicator
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 4, cy - 34, 8, 4);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(cx + 4, cy - 37, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'jukebox': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      drawIsoBox(ctx, cx, cy, 12, 10, 0, 26, '#B45309', '#92400E', '#78350F', '#451A03');

      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy - 28, 12, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = jukeboxOn ? '#FBBF24' : '#64748B';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(cx, cy - 28, 9, Math.PI, 0);
      ctx.stroke();

      ctx.fillStyle = jukeboxOn ? '#FEF08A' : '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(cx - 6, cy - 25, 12, 12, 3);
      ctx.fill();

      if (jukeboxOn) {
        const bounce = Math.abs(Math.sin(time * 0.008)) * 6;
        ctx.fillStyle = '#FEF08A';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('♪', cx - 10, cy - 46 - bounce);
        ctx.fillText('♫', cx + 6, cy - 52 - (6 - bounce));
      }
      break;
    }

    case 'booth_seat': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Warm rounded walnut plinth base
      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#3B1D08';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx - 16, cy - 7, 32, 9, 4);
      ctx.fill();
      ctx.stroke();

      // Plump rounded red cartoon cushion
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - 17, cy - 16, 34, 12, 6);
      ctx.fill();
      ctx.stroke();

      // Soft curved glossy cushion highlight
      ctx.fillStyle = 'rgba(254, 202, 202, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - 4, cy - 13, 10, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rounded scalloped tufted diner backrest
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - 16, cy - 32, 32, 18, 7);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(254, 226, 226, 0.4)';
      ctx.lineWidth = 1.3;
      [-7, 0, 7].forEach((tx) => {
        ctx.beginPath();
        ctx.moveTo(cx + tx, cy - 29);
        ctx.lineTo(cx + tx, cy - 17);
        ctx.stroke();
      });
      break;
    }

    case 'clothing_rack': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Isometric wooden & brass clothes rack base
      drawIsoBox(ctx, cx, cy, 15, 6, 0, 3, '#A97142', '#8B5A2B', '#6B421E', '#45270E');

      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 2);
      ctx.lineTo(cx - 14, cy - 40);
      ctx.lineTo(cx + 14, cy - 26);
      ctx.lineTo(cx + 14, cy + 4);
      ctx.stroke();

      const rackPalettes = [
        ['#EC4899', '#FACC15', '#E11D48', '#A855F7'], // Dresses
        ['#2563EB', '#10B981', '#F97316', '#06B6D4'], // T-shirts
        ['#F43F5E', '#38BDF8', '#22C55E', '#F59E0B'], // Girls sets
        ['#1E293B', '#7C3AED', '#DC2626', '#0D9488'], // Jackets
      ];
      const rot = prop.rotation ?? 0;
      const shirtColors = rackPalettes[rot % rackPalettes.length];
      const isDressRack = rot === 0 || rot === 2;
      shirtColors.forEach((col, i) => {
        const sx = cx - 10 + i * 6.8;
        const sy = cy - 37 + i * 3.4;
        // Coat hanger hook
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 2);
        ctx.lineTo(sx, sy + 1);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.strokeStyle = 'rgba(15,23,42,0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (isDressRack && i % 2 === 0) {
          // A-line flared dress
          ctx.moveTo(sx - 3, sy);
          ctx.lineTo(sx + 3, sy);
          ctx.lineTo(sx + 6.2, sy + 21);
          ctx.lineTo(sx - 6.2, sy + 21);
        } else {
          // T-shirt / blouse
          ctx.moveTo(sx - 3.2, sy);
          ctx.lineTo(sx + 3.2, sy);
          ctx.lineTo(sx + 5.2, sy + 15);
          ctx.lineTo(sx - 5.2, sy + 15);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      break;
    }

    case 'mannequin': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const rot = prop.rotation ?? 0;
      const dressColors = [
        { top: '#7C3AED', skirt: '#A855F7', stroke: '#4C1D95', hat: '#FDE047' },
        { top: '#E11D48', skirt: '#FB7185', stroke: '#881337', hat: '#FFFFFF' },
        { top: '#0284C7', skirt: '#1E293B', stroke: '#0F172A', hat: '#38BDF8' },
        { top: '#059669', skirt: '#34D399', stroke: '#064E3B', hat: '#F472B6' },
      ][rot % 4];

      drawIsoBox(ctx, cx, cy, 8, 8, 0, 3, '#E2E8F0', '#94A3B8', '#64748B', '#1E293B');
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 1.8, cy - 22, 3.6, 19);

      // Dressed outfit on mannequin
      ctx.fillStyle = dressColors.top;
      ctx.strokeStyle = dressColors.stroke;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 42);
      ctx.quadraticCurveTo(cx, cy - 44, cx + 8, cy - 42);
      ctx.lineTo(cx + 5.5, cy - 30);
      ctx.lineTo(cx - 5.5, cy - 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = dressColors.skirt;
      ctx.beginPath();
      ctx.moveTo(cx - 5.5, cy - 30);
      ctx.lineTo(cx + 5.5, cy - 30);
      ctx.lineTo(cx + 9.5, cy - 17);
      ctx.quadraticCurveTo(cx, cy - 14.5, cx - 9.5, cy - 17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (rot === 1) {
        // White polka dots on red dress mannequin
        ctx.fillStyle = '#FFFFFF';
        [
          [cx - 3, cy - 25],
          [cx + 3, cy - 22],
          [cx - 1, cy - 20],
        ].forEach(([dx, dy]) => {
          ctx.beginPath();
          ctx.arc(dx, dy, 1.3, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Mannequin head + fashion hat
      ctx.beginPath();
      ctx.arc(cx, cy - 48, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = '#F5EBE0';
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = dressColors.hat;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 52, 7.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy - 53.5, 3.8, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'mirror': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      drawIsoBox(ctx, cx, cy, 9, 4, 0, 46, '#9A6B42', '#785A40', '#5C3D28', '#3B2310');
      drawIsoQuad(
        ctx,
        [
          [cx - 8, cy - 6],
          [cx + 5, cy - 0.5],
          [cx + 5, cy - 41],
          [cx - 8, cy - 46],
        ],
        '#BAE6FD',
        '#38BDF8'
      );
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 36);
      ctx.lineTo(cx + 2, cy - 20);
      ctx.stroke();
      break;
    }

    case 'cash_register': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 24, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      drawIsoBox(ctx, cx, cy, 19, 12, 0, 20, '#F472B6', '#DB2777', '#9D174D', '#500724');
      drawIsoBox(ctx, cx, cy, 20.5, 13, 20, 23.5, '#FDF2F8', '#FBCFE8', '#F472B6', '#9D174D');
      // POS Monitor
      drawIsoBox(ctx, cx, cy - 23.5, 7, 5, 0, 12, '#F8FAFC', '#CBD5E1', '#64748B', '#334155');
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(cx - 5, cy - 33, 9, 5);
      break;
    }

    case 'fitting_room': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3D isometric dressing cabin with pink velvet curtain front
      drawIsoBox(ctx, cx, cy, 15, 13, 0, 52, '#F8FAFC', '#E2E8F0', '#CBD5E1', '#64748B');
      drawIsoQuad(
        ctx,
        [
          [cx - 12, cy - 1],
          [cx - 1, cy + 4.5],
          [cx - 1, cy - 42],
          [cx - 12, cy - 47.5],
        ],
        '#EC4899',
        '#9D174D'
      );
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.1;
      [-9, -5].forEach((px) => {
        ctx.beginPath();
        ctx.moveTo(cx + px, cy - 44);
        ctx.lineTo(cx + px, cy - 1);
        ctx.stroke();
      });
      break;
    }

    case 'shelf_clothes': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      drawIsoBox(ctx, cx, cy, 14, 9, 0, 44, '#FFFDF9', '#E2E8F0', '#CBD5E1', '#64748B');
      const rot = prop.rotation ?? 0;
      if (rot === 0) {
        // Shoes / Sneakers display shelves
        const shoeCols = ['#DC2626', '#2563EB', '#EC4899', '#111827'];
        shoeCols.forEach((col, idx) => {
          const sx = cx - 10 + idx * 5.8;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(sx, cy - 34, 4.6, 5.2, 2);
          ctx.roundRect(sx, cy - 19, 4.6, 5.2, 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(sx, cy - 29.5, 4.6, 1.3);
          ctx.fillRect(sx, cy - 14.5, 4.6, 1.3);
        });
      } else if (rot === 1) {
        // Handbags & Backpacks display shelves
        const bagCols = ['#EC4899', '#92400E', '#1E293B', '#F59E0B'];
        bagCols.forEach((col, idx) => {
          const bx = cx - 10 + idx * 6.0;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(bx, cy - 34, 4.8, 6.5, 1.4);
          ctx.roundRect(bx, cy - 19, 4.8, 6.5, 1.4);
          ctx.fill();
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(bx + 2.4, cy - 34.5, 1.8, Math.PI, 0);
          ctx.stroke();
        });
      } else if (rot === 2) {
        // Caps & Hats display shelves
        const capCols = ['#2563EB', '#EF4444', '#FDE047', '#A855F7'];
        capCols.forEach((col, idx) => {
          const hx = cx - 8 + idx * 5.6;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(hx, cy - 32, 3, Math.PI, 0);
          ctx.arc(hx, cy - 17, 3, Math.PI, 0);
          ctx.fill();
          ctx.fillRect(hx - 4, cy - 32, 8, 1.4);
          ctx.fillRect(hx - 4, cy - 17, 8, 1.4);
        });
      } else {
        // Folded colorful sweaters & sunglasses stacks
        const stacks = ['#EC4899', '#3B82F6', '#F59E0B', '#10B981'];
        stacks.forEach((col, idx) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(cx - 11 + idx * 5.6, cy - 35, 4.6, 7.5, 1.5);
          ctx.roundRect(cx - 11 + idx * 5.6, cy - 20, 4.6, 7.5, 1.5);
          ctx.fill();
        });
      }
      break;
    }

    case 'umbrella': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy + 2, 20, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // White slightly curved beach umbrella pole
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + 3, cy + 1);
      ctx.lineTo(cx - 5, cy - 26);
      ctx.lineTo(cx, cy - 50);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx + 3, cy + 1);
      ctx.lineTo(cx - 5, cy - 26);
      ctx.lineTo(cx, cy - 50);
      ctx.stroke();

      // Domed red & white striped canopy matching reference photo
      ctx.beginPath();
      ctx.ellipse(cx, cy - 50, 30, 16, 0, Math.PI, 0);
      ctx.quadraticCurveTo(cx + 15, cy - 44, cx, cy - 49);
      ctx.quadraticCurveTo(cx - 15, cy - 44, cx - 30, cy - 50);
      ctx.fillStyle = '#DC2626';
      ctx.fill();
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Center crisp white dome wedge + outer white panel accent
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy - 50, 12.5, 15.5, 0, Math.PI, 0);
      ctx.quadraticCurveTo(cx + 7, cy - 44.5, cx + 2, cy - 49);
      ctx.quadraticCurveTo(cx - 4, cy - 44.5, cx - 10.5, cy - 50);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      // Top white finial cap
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy - 66, 2.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'lounger': {
      const chairIndex = Number(prop.id.match(/([1-4])$/)?.[1] || 1) - 1;
      const chairColor = LOUNGER_PALETTE[chairIndex] || LOUNGER_PALETTE[0];
      // Honey-brown wooden beach lounger with white head pillow, blue middle towel & yellow foot roll
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 24, 10, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // 4 sturdy honey-wood legs
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2.6;
      [
        [-16, -2, -16, -9],
        [-7, 2, -7, -5],
        [7, 5, 7, -1],
        [17, 2, 17, -4],
      ].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(cx + x1, cy + y1);
        ctx.lineTo(cx + x2, cy + y2);
        ctx.stroke();
      });

      // Angled wooden backrest + flat bed deck
      ctx.fillStyle = chairColor.deck;
      ctx.strokeStyle = chairColor.outline;
      ctx.lineWidth = 1.4;
      // Reclined backrest
      ctx.beginPath();
      ctx.moveTo(cx - 21, cy - 17);
      ctx.lineTo(cx - 11, cy - 22);
      ctx.lineTo(cx - 3, cy - 11);
      ctx.lineTo(cx - 13, cy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Horizontal wooden bed deck
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy - 6);
      ctx.lineTo(cx - 3, cy - 11);
      ctx.lineTo(cx + 21, cy - 1);
      ctx.lineTo(cx + 11, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // White plush head pillow on backrest
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy - 18);
      ctx.lineTo(cx - 11, cy - 23);
      ctx.lineTo(cx - 5, cy - 15);
      ctx.lineTo(cx - 14, cy - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Folded sky-blue middle cushion / towel
      ctx.fillStyle = chairColor.towel;
      ctx.strokeStyle = chairColor.towelOutline;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(cx - 7, cy - 9, 12, 6, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 7);
      ctx.lineTo(cx + 4, cy - 7);
      ctx.stroke();

      // Rolled bright yellow foot towel / bolster
      ctx.fillStyle = chairColor.bolster;
      ctx.strokeStyle = chairColor.outline;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx + 11, cy - 1.5, 6.2, 3.6, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = chairColor.deck;
      ctx.beginPath();
      ctx.arc(cx + 14.5, cy - 2.6, 2.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'lifeguard_tower': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3.2;
      [
        [-11, -3, -7, -28],
        [11, -3, 7, -28],
        [0, 5, 0, -24],
      ].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(cx + x1, cy + y1);
        ctx.lineTo(cx + x2, cy + y2);
        ctx.stroke();
      });

      drawIsoBox(ctx, cx, cy - 26, 12, 11, 0, 22, '#FFFFFF', '#F1F5F9', '#CBD5E1', '#64748B');
      drawIsoBox(ctx, cx, cy - 48, 14, 13, 0, 5, '#EF4444', '#DC2626', '#991B1B', '#7F1D1D');
      break;
    }

    case 'prison_bars': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      drawIsoBox(ctx, cx, cy, 18, 4, 0, 6, '#475569', '#334155', '#1E293B', '#0F172A');
      drawIsoBox(ctx, cx, cy - 54, 18, 4, 0, 6, '#475569', '#334155', '#1E293B', '#0F172A');

      [-14, -7, 0, 7, 14].forEach((bx) => {
        const by = bx * 0.5;
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + bx, cy + by - 4);
        ctx.lineTo(cx + bx, cy + by - 54);
        ctx.stroke();

        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + bx + 1.2, cy + by - 4);
        ctx.lineTo(cx + bx + 1.2, cy + by - 54);
        ctx.stroke();
      });
      break;
    }

    case 'portal_sign': {
      if (prop.id.startsWith('city_entrance_')) {
        const pulse = (Math.sin(time * 0.004) + 1) / 2;
        const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 31);
        glow.addColorStop(0, `rgba(59, 130, 246, ${0.38 + pulse * 0.18})`);
        glow.addColorStop(1, 'rgba(59, 130, 246, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 2, 31, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(37, 99, 235, 0.72)';
        ctx.strokeStyle = '#DBEAFE';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1, 21, 10.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.82)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1, 13, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      const bob = Math.sin(time * 0.004) * 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 20, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(59, 130, 246, 0.24)';
      ctx.fill();
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(cx, cy - 24 + bob, 6.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (prop.label) {
        ctx.font = '600 11px Tajawal, sans-serif';
        const tw = ctx.measureText(prop.label).width;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.beginPath();
        ctx.roundRect(cx - tw / 2 - 8, cy - 52 + bob, tw + 16, 20, 8);
        ctx.fill();
        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(prop.label, cx, cy - 42 + bob);
      }
      break;
    }

    case 'rug_persian': {
      // Woven isometric Persian rug with fringed border & ornamental medallions
      ctx.beginPath();
      ctx.ellipse(cx, cy, 34, 17, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#881337';
      ctx.fill();
      ctx.strokeStyle = '#FCD34D';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(cx, cy, 23, 11.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#BE123C';
      ctx.fill();
      ctx.strokeStyle = 'rgba(252, 211, 77, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(cx, cy, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FDE68A';
      ctx.fill();
      break;
    }

    case 'sofa_velvet': {
      const rot = prop.rotation === 1 || prop.rotation === 3;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 30, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      if (rot) ctx.scale(-1, 1);

      // Tapered walnut cartoon legs
      ctx.strokeStyle = '#5C3A21';
      ctx.lineWidth = 3;
      [
        [-20, 1, -17, -6],
        [20, 3, 17, -5],
        [-8, -5, -7, -10],
        [10, -4, 9, -9],
      ].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });

      // Rounded wooden lower trim rail
      ctx.fillStyle = '#9A6B42';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-24, -10, 48, 8, 4);
      ctx.fill();
      ctx.stroke();

      // Soft curved cartoon backrest cushion
      ctx.fillStyle = '#0D9488';
      ctx.strokeStyle = '#115E59';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-23, -31, 46, 20, 9);
      ctx.fill();
      ctx.stroke();

      // Tufted cushion buttons on backrest
      ctx.fillStyle = '#5EEAD4';
      [-10, 0, 10].forEach((bx) => {
        ctx.beginPath();
        ctx.arc(bx, -22, 1.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Plump rounded turquoise seat cushions
      ctx.fillStyle = '#2DD4BF';
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(-24, -17, 25, 11, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-1, -17, 25, 11, 5);
      ctx.fill();
      ctx.stroke();

      // Soft rolled cartoon armrests on both ends
      ctx.fillStyle = '#14B8A6';
      ctx.strokeStyle = '#115E59';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(-27, -23, 9, 17, 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(18, -23, 9, 17, 4.5);
      ctx.fill();
      ctx.stroke();

      // Gold accent throw pillow
      ctx.save();
      ctx.translate(-12, -20);
      ctx.rotate(-0.22);
      ctx.fillStyle = '#FCD34D';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-6, -5.5, 12, 10, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      break;
    }

    case 'table_coffee': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // 4 splayed cartoon wood legs
      ctx.strokeStyle = '#5C3A21';
      ctx.lineWidth = 2.6;
      [
        [-14, 1, -11, -12],
        [14, 1, 11, -12],
        [-6, -4, -5, -12],
        [6, -4, 5, -12],
      ].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(cx + x1, cy + y1);
        ctx.lineTo(cx + x2, cy + y2);
        ctx.stroke();
      });

      // Oval lower shelf
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 5, 14, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rounded thick cartoon oval tabletop rim
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 11.5, 21, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 13.5, 20.5, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Wood grain highlight + ceramic mug + magazine
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx - 3, cy - 14.5, 12, 4.5, 0, Math.PI * 1.1, Math.PI * 1.85);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx - 7, cy - 15, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(cx - 7, cy - 15.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0369A1';
      ctx.beginPath();
      ctx.roundRect(cx + 2, cy - 16.5, 8.5, 5.5, 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'plant_palm': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#C2410C';
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 6.5, cy);
      ctx.quadraticCurveTo(cx - 10, cy - 8, cx - 9, cy - 16);
      ctx.lineTo(cx + 9, cy - 16);
      ctx.quadraticCurveTo(cx + 10, cy - 8, cx + 6.5, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 16, 9.5, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 16, 7, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      const leafAngles = [-1.1, -0.55, 0, 0.55, 1.1];
      leafAngles.forEach((ang, idx) => {
        ctx.save();
        ctx.translate(cx, cy - 17);
        ctx.rotate(ang);
        ctx.fillStyle = idx % 2 === 0 ? '#16A34A' : '#22C55E';
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-5, -13, 0, -24);
        ctx.quadraticCurveTo(5, -13, 0, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      break;
    }

    case 'lamp_floor': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 8.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - 38);
      ctx.stroke();

      const grad = ctx.createRadialGradient(cx, cy - 42, 2, cx, cy - 42, 26);
      grad.addColorStop(0, 'rgba(253, 224, 71, 0.78)');
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy - 42, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - 11, cy - 35);
      ctx.quadraticCurveTo(cx, cy - 32, cx + 11, cy - 35);
      ctx.lineTo(cx + 6.5, cy - 49);
      ctx.quadraticCurveTo(cx, cy - 51, cx - 6.5, cy - 49);
      ctx.closePath();
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }

    case 'bookshelf': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 19, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Arched cartoon oak bookcase with rounded dome top
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy);
      ctx.lineTo(cx - 16, cy - 36);
      ctx.arc(cx, cy - 36, 16, Math.PI, 0);
      ctx.lineTo(cx + 16, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Recessed arched shelf interior
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.roundRect(cx - 12, cy - 38, 24, 34, [10, 10, 2, 2]);
      ctx.fill();

      // Rounded wooden shelf planks
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.roundRect(cx - 13, cy - 22, 26, 3.2, 1.5);
      ctx.roundRect(cx - 13, cy - 8, 26, 3.2, 1.5);
      ctx.fill();

      const books = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B'];
      books.forEach((b, idx) => {
        ctx.fillStyle = b;
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.roundRect(cx - 10 + idx * 5, cy - 35, 4.2, 13, 1.2);
        ctx.roundRect(cx - 10 + idx * 5, cy - 19, 4.2, 11, 1.2);
        ctx.fill();
        ctx.stroke();
      });
      break;
    }

    case 'bed_cozy': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 30, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rounded curved cartoon wooden bed legs
      ctx.fillStyle = '#5C3A21';
      [-21, 18].forEach((lx) => {
        ctx.beginPath();
        ctx.roundRect(cx + lx, cy - 5, 5, 7, 2);
        ctx.fill();
      });

      // Curved scalloped wooden headboard
      ctx.fillStyle = '#854D27';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 23, cy - 8);
      ctx.lineTo(cx - 23, cy - 27);
      ctx.quadraticCurveTo(cx - 11, cy - 37, cx, cy - 26);
      ctx.lineTo(cx, cy - 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soft rounded white mattress
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx - 21, cy - 16, 44, 15, 7);
      ctx.fill();
      ctx.stroke();

      // Cozy draped indigo duvet with rounded fold
      ctx.fillStyle = '#6366F1';
      ctx.strokeStyle = '#312E81';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - 5, cy - 17, 29, 17, 7);
      ctx.fill();
      ctx.stroke();

      // Folded soft lavender cuff
      ctx.fillStyle = '#A5B4FC';
      ctx.beginPath();
      ctx.roundRect(cx - 7, cy - 17, 8, 16, 3.5);
      ctx.fill();
      ctx.stroke();

      // Plump pillows against headboard
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx - 14, cy - 18, 7.5, 4.2, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx - 7, cy - 14, 7.5, 4.2, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'arcade_retro': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      drawIsoBox(ctx, cx, cy, 11, 10, 0, 22, '#4338CA', '#312E81', '#1E1B4B', '#0F172A');
      drawIsoBox(ctx, cx - 2, cy - 1, 9, 9.5, 22, 42, '#4F46E5', '#312E81', '#1E1B4B', '#0F172A');

      // Glowing isometric CRT screen
      drawIsoQuad(
        ctx,
        [
          [cx - 8, cy - 22],
          [cx + 1, cy - 17.5],
          [cx + 1, cy - 32],
          [cx - 8, cy - 36.5],
        ],
        Math.sin(time * 0.008) > 0 ? '#38BDF8' : '#F472B6',
        '#0F172A'
      );

      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 19, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(cx + 2, cy - 16, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'christmas_tree': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy + 2, 25, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#854D27';
      ctx.fillRect(cx - 4, cy - 15, 8, 20);
      const tiers = [
        { y: -20, width: 35, height: 24, color: '#166534' },
        { y: -34, width: 29, height: 22, color: '#15803D' },
        { y: -48, width: 23, height: 20, color: '#16A34A' },
        { y: -60, width: 16, height: 18, color: '#22C55E' },
      ];
      tiers.forEach((tier, index) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy + tier.y - tier.height);
        ctx.lineTo(cx + tier.width / 2, cy + tier.y + 4);
        ctx.lineTo(cx - tier.width / 2, cy + tier.y + 4);
        ctx.closePath();
        ctx.fillStyle = tier.color;
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 1.4;
        ctx.fill();
        ctx.stroke();

        for (let ornament = 0; ornament < 3; ornament++) {
          const ox = cx + (ornament - 1) * (tier.width / 4);
          const oy = cy + tier.y - 2 + ((ornament + index) % 2) * 7;
          ctx.beginPath();
          ctx.arc(ox, oy, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = ['#FACC15', '#EF4444', '#38BDF8'][(ornament + index) % 3];
          ctx.fill();
        }
      });

      ctx.save();
      ctx.translate(cx, cy - 83);
      ctx.rotate(Math.PI / 5);
      ctx.fillStyle = '#FACC15';
      ctx.shadowColor = '#FDE68A';
      ctx.shadowBlur = 9;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();

      ctx.fillStyle = '#DC2626';
      ctx.fillRect(cx - 19, cy - 5, 13, 10);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx + 7, cy - 7, 15, 12);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(cx - 14, cy - 7, 3, 14);
      ctx.fillRect(cx + 13, cy - 9, 3, 16);
      break;
    }

    case 'park_tree': {
      // Grounded shadow + soil ring
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx + 2, cy + 2, 18, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 1, 7.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Grounded trunk rooted straight on (cx, cy)
      ctx.fillStyle = '#854D27';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 4.5, cy + 1);
      ctx.lineTo(cx - 3.2, cy - 32);
      ctx.lineTo(cx + 3.2, cy - 32);
      ctx.lineTo(cx + 4.5, cy + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Lush multi-tiered cartoon canopy
      const sway = Math.sin(time * 0.0014 + prop.x * 2) * 1.1;
      const puffs = [
        { ox: -11, oy: -38, r: 12.5, c: '#15803D' },
        { ox: 11, oy: -38, r: 12.5, c: '#16A34A' },
        { ox: 0, oy: -48, r: 15, c: '#22C55E' },
        { ox: -6, oy: -46, r: 10, c: '#4ADE80' },
      ];
      puffs.forEach((p) => {
        ctx.fillStyle = p.c;
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(cx + p.ox + sway, cy + p.oy, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      break;
    }

    case 'flower_bed': {
      drawIsoBox(ctx, cx, cy, 16, 10, 0, 5, '#92400E', '#78350F', '#5D4037', '#451A03');
      ctx.fillStyle = '#16A34A';
      ctx.strokeStyle = '#14532D';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6, 14, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const blooms = [
        { ox: -7, oy: -7, c: '#FB7185' },
        { ox: -2, oy: -9.5, c: '#FACC15' },
        { ox: 3, oy: -6.5, c: '#F472B6' },
        { ox: 7.5, oy: -8, c: '#FDE047' },
        { ox: 0, oy: -4.5, c: '#FB7185' },
      ];
      blooms.forEach((b) => {
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.arc(cx + b.ox, cy + b.oy, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx + b.ox, cy + b.oy, 0.9, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    case 'window_curtain': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 15, 4, 24, 58, '#E0F2FE', '#7C2D12', '#5D4037', '#0F172A');
      drawIsoQuad(
        ctx,
        [
          [cx - 12, cy - 26],
          [cx + 12, cy - 26],
          [cx + 12, cy - 55],
          [cx - 12, cy - 55],
        ],
        '#BAE6FD',
        '#1E293B'
      );
      // Warm golden drapes
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(cx - 13, cy - 57, 6, 33, 2);
      ctx.roundRect(cx + 7, cy - 57, 6, 33, 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'guitar_stand': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy + 1);
      ctx.lineTo(cx, cy - 12);
      ctx.lineTo(cx + 5, cy + 1);
      ctx.stroke();
      // Acoustic body
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 13, 6.2, 7.2, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(cx, cy - 14, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.fillRect(cx - 1.4, cy - 34, 2.8, 15);
      ctx.strokeRect(cx - 1.4, cy - 34, 2.8, 15);
      break;
    }

    case 'wall_clock': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 8, 6, 0, 42, '#92400E', '#78350F', '#451A03', '#292524');
      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy - 36, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 36);
      ctx.lineTo(cx + Math.cos(time * 0.002) * 3.5, cy - 36 + Math.sin(time * 0.002) * 3.5);
      ctx.moveTo(cx, cy - 36);
      ctx.lineTo(cx, cy - 40);
      ctx.stroke();
      break;
    }

    case 'fridge_retro': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 18, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 13, 11, 0, 42, '#6EE7B7', '#10B981', '#059669', '#064E3B');
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 26);
      ctx.lineTo(cx + 1, cy - 19);
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(cx - 8, cy - 34, 2, 6);
      ctx.fillRect(cx - 8, cy - 22, 2, 8);
      break;
    }

    case 'vanity_dresser': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 19, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 15, 9, 0, 18, '#FCE7F3', '#F472B6', '#DB2777', '#831843');
      ctx.fillStyle = '#BAE6FD';
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 30, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'door_wood': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 12, 4, 0, 48, '#A16207', '#854D0E', '#713F12', '#422006');
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(cx + 5, cy - 22, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'armchair_red': {
      const rot = (prop.rotation || 0) % 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 13, 12, 0, 12, '#EF4444', '#DC2626', '#991B1B', '#450A0A');
      if (rot === 0) {
        drawIsoBox(ctx, cx - 7, cy - 3, 5, 11, 12, 24, '#F87171', '#DC2626', '#991B1B', '#450A0A');
      } else {
        drawIsoBox(ctx, cx + 7, cy - 3, 11, 5, 12, 24, '#F87171', '#DC2626', '#991B1B', '#450A0A');
      }
      break;
    }

    case 'tv_flat': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 21, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 18, 9, 0, 12, '#92400E', '#78350F', '#451A03', '#1C1917');
      drawIsoBox(ctx, cx, cy, 14, 3, 15, 36, '#334155', '#1E293B', '#0F172A', '#020617');
      ctx.fillStyle = Math.sin(time * 0.004) > 0 ? '#38BDF8' : '#818CF8';
      ctx.beginPath();
      ctx.roundRect(cx - 10, cy - 33, 20, 13, 1.5);
      ctx.fill();
      break;
    }

    case 'chair_wood': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 9, 9, 6, 11, '#D97706', '#B45309', '#78350F', '#451A03');
      drawIsoBox(ctx, cx - 5, cy - 2, 3, 8, 11, 23, '#F59E0B', '#B45309', '#78350F', '#451A03');
      break;
    }

    case 'wall_gears': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 10, 6, 0, 32, '#475569', '#334155', '#1E293B', '#0F172A');
      ctx.save();
      ctx.translate(cx, cy - 22);
      ctx.rotate(time * 0.0015);
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'statue_art': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 11, 11, 0, 14, '#E2E8F0', '#94A3B8', '#64748B', '#334155');
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy - 26, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bathtub_white': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 24, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 20, 11, 0, 15, '#F8FAFC', '#CBD5E1', '#94A3B8', '#475569');
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 15, 14, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'wardrobe_wood': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 19, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 15, 10, 0, 44, '#B45309', '#92400E', '#78350F', '#451A03');
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 22, 1.4, 0, Math.PI * 2);
      ctx.arc(cx + 3, cy - 22, 1.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mystery_crate': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 15, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 12, 12, 0, 22, '#9333EA', '#7E22CE', '#581C87', '#3B0764');
      ctx.fillStyle = '#FDE047';
      ctx.font = 'bold 13px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', cx, cy - 22);
      break;
    }

    case 'seafood_counter': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 27, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      drawIsoBox(ctx, cx, cy, 22, 13, 0, 20, '#14B8A6', '#134E4A', '#0F3D3A', '#0F172A');
      // Crushed ice tray bed
      drawIsoBox(ctx, cx, cy, 20, 11, 20, 24, '#F0F9FF', '#BAE6FD', '#7DD3FC', '#0284C7');

      // Display fish resting on ice
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.ellipse(cx - 6, cy - 23, 5.5, 2.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.ellipse(cx + 6, cy - 22, 5.2, 2.3, 0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'restaurant_grill': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      drawIsoBox(ctx, cx, cy, 17, 12, 0, 24, '#475569', '#334155', '#1E293B', '#0F172A');
      drawIsoBox(ctx, cx, cy, 15, 10, 24, 27, '#1E293B', '#0F172A', '#020617', '#0F172A');

      // Glowing charcoal embers & grill grates
      ctx.strokeStyle = Math.sin(time * 0.008) > 0 ? '#F97316' : '#EF4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 27);
      ctx.lineTo(cx + 8, cy - 25);
      ctx.stroke();

      const puff = (time * 0.015) % 10;
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 33 - puff, 3, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 36 - puff * 0.8, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'aquarium': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      drawIsoBox(ctx, cx, cy, 17, 10, 0, 14, '#334155', '#1E293B', '#0F172A', '#020617');
      drawIsoBox(ctx, cx, cy, 16, 9.5, 14, 42, '#38BDF8', '#0EA5E9', '#0284C7', '#BAE6FD');
      drawIsoBox(ctx, cx, cy, 16.5, 10, 42, 45, '#1E293B', '#0F172A', '#020617', '#334155');

      const swim = Math.sin(time * 0.003 + cx) * 6;
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(cx + swim, cy - 31, 4.2, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.ellipse(cx - swim * 0.8, cy - 22, 3.8, 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'hedge': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      drawIsoBox(ctx, cx, cy, 18, 7, 0, 14, '#22C55E', '#16A34A', '#15803D', '#14532D');
      // Soft leaf highlights along top edge
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#4ADE80' : '#16A34A';
        ctx.beginPath();
        ctx.arc(cx + i * 5.2, cy - 15 + Math.abs(i) * 0.9, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'street_sign': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // White steel signpost
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - 50);
      ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Round blue Sanalika badge at top
      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy - 52, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 9.5px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Y', cx, cy - 51.5);

      // Two blue directional street arms
      const arms = [
        { dy: -39, dir: 1, text: 'جادة 1' },
        { dy: -28, dir: -1, text: 'ميناء' },
      ];
      arms.forEach((arm) => {
        const yA = cy + arm.dy;
        ctx.fillStyle = '#0284C7';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        if (arm.dir === 1) {
          ctx.moveTo(cx - 2, yA - 5);
          ctx.lineTo(cx + 22, yA - 5);
          ctx.lineTo(cx + 27, yA);
          ctx.lineTo(cx + 22, yA + 5);
          ctx.lineTo(cx - 2, yA + 5);
        } else {
          ctx.moveTo(cx + 2, yA - 5);
          ctx.lineTo(cx - 22, yA - 5);
          ctx.lineTo(cx - 27, yA);
          ctx.lineTo(cx - 22, yA + 5);
          ctx.lineTo(cx + 2, yA + 5);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 7.5px Cairo, sans-serif';
        ctx.fillText(arm.text, cx + arm.dir * 11, yA + 0.5);
      });
      break;
    }

    case 'beach_stairs': {
      // Stone steps descending seamlessly from promenade sidewalk to beach sand
      if (prop.rotation === 1) {
        for (let step = 0; step < 3; step++) {
          const z0 = step * 3.2;
          const z1 = (step + 1) * 3.2;
          const offX = -(2 - step) * 4.5;
          const offY = -(2 - step) * 2.2;
          drawIsoBox(ctx, cx + offX, cy + offY, 6.5, 17, z0, z1, '#CBD5E1', '#94A3B8', '#64748B', '#475569');
        }
      } else {
        for (let step = 0; step < 3; step++) {
          const z0 = step * 3.2;
          const z1 = (step + 1) * 3.2;
          const offY = (2 - step) * 3.5;
          drawIsoBox(ctx, cx, cy + offY, 17, 6.5, z0, z1, '#CBD5E1', '#94A3B8', '#64748B', '#475569');
        }
      }
      break;
    }

    case 'fishing_boat': {
      // Grand scaled-up coastal sailing ship with tall mast, sail & crimson cabin
      const bob = Math.sin(time * 0.0022 + prop.x) * 3.0;
      const by = cy + bob - 4;
      ctx.save();
      ctx.translate(cx, by);
      ctx.scale(1.85, 1.85);

      // Gentle sea wake & reflection
      ctx.fillStyle = 'rgba(3, 105, 161, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 46, 18, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 10, 42, 15, 0.22, 0.1, Math.PI * 0.9);
      ctx.stroke();

      // Sculpted tall mahogany ship hull
      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#3B1D08';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-42, -5);
      ctx.quadraticCurveTo(0, 20, 44, -8);
      ctx.lineTo(36, -20);
      ctx.quadraticCurveTo(0, -4, -34, -17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upper gilded gunwale stripe & curved prow
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-36, -11);
      ctx.quadraticCurveTo(0, 8, 39, -14);
      ctx.stroke();

      // Wooden deck surface
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.ellipse(0, -9, 30, 9.5, -0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Ornate Crimson & Gold Deck Cabin
      ctx.fillStyle = '#B91C1C';
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-16, -24, 22, 14, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(-18, -27, 26, 4.5, 2.2);
      ctx.fill();
      ctx.stroke();
      // Porthole windows on cabin
      ctx.fillStyle = '#BAE6FD';
      [-10, -2].forEach((wx) => {
        ctx.beginPath();
        ctx.arc(wx, -17, 2.4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Tall wooden main mast + billowing striped sail
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(8, -10);
      ctx.lineTo(8, -62);
      ctx.stroke();

      ctx.fillStyle = '#FEF3C7';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(8, -58);
      ctx.quadraticCurveTo(28, -42, 24, -22);
      ctx.quadraticCurveTo(14, -25, 8, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Red flag pennant at mast top
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(8, -62);
      ctx.lineTo(20, -58);
      ctx.lineTo(8, -54);
      ctx.closePath();
      ctx.fill();

      // Rowing oars along ship starboard side
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.3;
      for (let o = -2; o <= 3; o++) {
        ctx.beginPath();
        ctx.moveTo(o * 7, -4);
        ctx.lineTo(o * 7 + 7, 10);
        ctx.stroke();
      }

      ctx.restore();
      break;
    }
  }

  ctx.restore();
}

export function drawCaptainFishermanAt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number,
  scale = 1,
  includeDockDetails = true,
  facingRight = true
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(facingRight ? scale : -scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const OUTLINE = '#3A2312';
  const rodBob = Math.sin(time * 0.004) * 2;
  const bobberDrift = Math.sin(time * 0.005) * 1.4;

  if (includeDockDetails) {
    // Metal silver water bucket on ground next to stool
    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-25, 2);
    ctx.lineTo(-15, 2);
    ctx.lineTo(-13, -12);
    ctx.lineTo(-27, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.ellipse(-20, -12, 7, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(-20, -12, 5.4, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(-20, -8, 8.5, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
  }

  // Ground shadow under wooden stool & fisherman
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden stool
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 2.6;
  [
    [-8, 1, -7, -13],
    [8, 1, 7, -13],
    [-3, -2, -3, -13],
    [3, -2, 3, -13],
  ].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });
  ctx.fillStyle = '#78350F';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-11, -17, 22, 5.5, 2);
  ctx.fill();
  ctx.stroke();

  // Seated legs in blue pants + brown boots
  ctx.fillStyle = '#34538B';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-7, -22, 18, 7.5, 3);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-1, -17, 7, 13, 3);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(6, -18, 7, 12.5, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#6E4223';
  ctx.strokeStyle = '#3B1E08';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(2.5, -1, 4.6, 2.7, 0.1, 0, Math.PI * 2);
  ctx.ellipse(9.8, -2, 4.6, 2.7, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm Orange Fisherman Jacket / Shirt Torso (matching reference photo!)
  ctx.fillStyle = '#EA7B1C';
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-10, -42, 19, 22, 6);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#C2410C';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4, -41);
  ctx.lineTo(1, -35);
  ctx.lineTo(5, -41);
  ctx.stroke();

  // Head + blue sailor/fisherman cap + grey beard
  ctx.fillStyle = '#ECC39B';
  ctx.strokeStyle = '#8D4E23';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(1, -55, 11.8, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Grey beard & mustache
  ctx.fillStyle = '#94A3B8';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(2.5, -46.5, 8.2, 5.2, 0, 0, Math.PI);
  ctx.fill();
  ctx.stroke();

  // Dark blue knit cap with yellow-orange badge
  ctx.fillStyle = '#1E3A8A';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0.5, -64, 12.2, 7.5, -0.08, Math.PI * 0.95, Math.PI * 2.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(6.5, -65, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Eyes & eyebrows
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(1.5, -55, 2.5, 2.8, 0, 0, Math.PI * 2);
  ctx.ellipse(7.8, -55, 2.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(2.0, -55, 1.3, 0, Math.PI * 2);
  ctx.arc(8.2, -55, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Orange shirt sleeve arm holding the fishing rod
  ctx.fillStyle = '#EA7B1C';
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, -37);
  ctx.lineTo(10, -29);
  ctx.lineTo(8, -23);
  ctx.lineTo(-6, -30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ECC39B';
  ctx.strokeStyle = '#8D4E23';
  ctx.beginPath();
  ctx.arc(10, -26.5, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dark fishing rod + red grip extending out over the sea
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(4, -24);
  ctx.lineTo(56, -54 + rodBob);
  ctx.stroke();
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(3, -23.5);
  ctx.lineTo(14, -29.5);
  ctx.stroke();

  if (includeDockDetails) {
    // Thin curved fishing line dropping into the sea water + bobber
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.9)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(56, -54 + rodBob);
    ctx.quadraticCurveTo(54, -18, 64, 18 + bobberDrift);
    ctx.stroke();

    // Subtle water ripple ring around bobber
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(64, 19 + bobberDrift, 6.5, 2.4, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(64, 18 + bobberDrift, 2.8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(64, 18 + bobberDrift, 2.8, 0, Math.PI);
    ctx.fill();
  }

  ctx.restore();
}

function shadeHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (num & 255) + delta));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function drawAvatarAt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  avatar: AvatarAppearance,
  pose: AvatarPose,
  direction: Direction,
  time: number,
  scale = 1,
  holdingRod: FishingRodId = 'none',
  holdingPopcorn = false
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const OUTLINE = '#3A2312';
  const SKIN_OUTLINE = '#8D4E23';
  const facingLeft = direction === 'SW' || direction === 'NW';
  const facingBack = direction === 'NE' || direction === 'NW';
  const flip = facingLeft ? -1 : 1;

  const isWalking = pose === 'walk';
  const isSitting = pose === 'sit';
  const isDancing = pose === 'dance';
  const isWaving = pose === 'wave';
  const isCrying = pose === 'cry';
  const isFishing = pose === 'fish';
  const isLaughing = pose === 'laugh';
  const isHappy = pose === 'happy';
  const isSleeping = pose === 'sleep';

  const walkPhase = time * 0.0115;
  const walkCycle = isWalking ? Math.sin(walkPhase) : 0;
  const walkBob = isWalking ? Math.abs(Math.sin(walkPhase)) * 2.0 : 0;
  const danceBounce = isDancing
    ? Math.abs(Math.sin(time * 0.01)) * 6
    : isLaughing
      ? Math.abs(Math.sin(time * 0.018)) * 3.5
      : isHappy
        ? Math.abs(Math.sin(time * 0.012)) * 5.0
        : 0;
  const cryTrembleX = isCrying ? Math.sin(time * 0.028) * 0.75 : 0;
  const cryBob = isCrying ? Math.abs(Math.sin(time * 0.014)) * 1.4 : 0;
  const sleepSway = isSleeping ? Math.sin(time * 0.0025) * 1.2 : 0;
  const sitDrop = isSitting || isSleeping ? 8 : 0;

  // Ground shadow pulses naturally with stride lift
  ctx.beginPath();
  ctx.ellipse(0, 2, 13.5 - walkBob * 0.45, 5.4 - walkBob * 0.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.fill();

  ctx.translate(cryTrembleX + sleepSway, -danceBounce - walkBob + cryBob + sitDrop);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const topId = avatar.topId;
  const bottomId = avatar.bottomId || inferDefaultBottomForTop(topId);
  const isGirl = avatar.gender === 'girl';
  const hairCol = avatar.hairColor || '#C89B2B';
  const hairDark = shadeHex(hairCol, -42);
  const hairLight = shadeHex(hairCol, 52);

  // 1. Back Hair Layer (behind body when facing front; full coverage drawn on step 8 when facingBack)
  if (!facingBack) {
    if (avatar.hairStyle === 'girl_side_braid' || avatar.hairStyle === 'girl_long_straight') {
      ctx.fillStyle = hairDark;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -80);
      ctx.bezierCurveTo(-17, -79, -22, -65, -21, -52);
      ctx.quadraticCurveTo(-24, -40, -18, -28);
      ctx.quadraticCurveTo(0, -24, 18, -28);
      ctx.quadraticCurveTo(24, -40, 21, -54);
      ctx.bezierCurveTo(22, -66, 17, -79, 0, -80);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (avatar.hairStyle === 'girl_curly_bow' || avatar.hairStyle === 'girl_curly_full') {
      ctx.fillStyle = hairDark;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -80);
      ctx.bezierCurveTo(-18, -80, -22, -69, -20, -61);
      ctx.bezierCurveTo(-24, -56, -23, -48, -20, -44);
      ctx.bezierCurveTo(-24, -38, -22, -30, -16, -27);
      ctx.quadraticCurveTo(0, -23, 16, -27);
      ctx.bezierCurveTo(22, -30, 24, -38, 20, -44);
      ctx.bezierCurveTo(23, -48, 24, -56, 20, -61);
      ctx.bezierCurveTo(22, -69, 18, -80, 0, -80);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (avatar.hairStyle === 'girl_scrunchie') {
      ctx.fillStyle = hairDark;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-15.5, -64.5);
      ctx.quadraticCurveTo(-17.5, -44, -13.5, -28);
      ctx.quadraticCurveTo(0, -24, 13.5, -28);
      ctx.quadraticCurveTo(17.5, -44, 15.5, -64.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (avatar.hairStyle === 'girl_high_ponytail') {
      ctx.fillStyle = hairCol;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(10, -76);
      ctx.bezierCurveTo(24, -77, 25, -55, 17, -42);
      ctx.quadraticCurveTo(11, -50, 12, -66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (avatar.hairStyle === 'girl_pigtail_bows') {
      ctx.fillStyle = hairCol;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      [-1, 1].forEach((side) => {
        for (let b = 0; b < 3; b++) {
          ctx.beginPath();
          ctx.arc(side * (17.5 + b * 0.5), -52.5 + b * 6.8, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.ellipse(side * 16, -60, 4.0, 2.5, side * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hairCol;
      });
    } else if (avatar.hairStyle === 'boy_side_braids' || avatar.hairStyle === 'boy_smooth_long') {
      ctx.fillStyle = hairDark;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-15, -65);
      ctx.quadraticCurveTo(-19, -50, -14, -39);
      ctx.lineTo(14, -39);
      ctx.quadraticCurveTo(19, -50, 15, -65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Pink backpack behind shoulders when facing front
  if (topId === 'girl_pink_cargo' && !facingBack) {
    ctx.fillStyle = '#EC7CA2';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-12, -41, 24, 16, 5);
    ctx.fill();
    ctx.stroke();
  }

  // 2. Legs, Bottoms & Footwear (-22 to 0) with Directional Isometric Stride!
  const leftStep = isSitting ? 0 : walkCycle;
  const rightStep = isSitting ? 0 : -walkCycle;
  const leftSwing = isSitting ? 0 : -flip * leftStep * 0.31;
  const rightSwing = isSitting ? 0 : -flip * rightStep * 0.31;
  const leftLift = isWalking ? Math.max(0, leftStep) * 3.1 : isSitting ? 3.5 : 0;
  const rightLift = isWalking ? Math.max(0, rightStep) * 3.1 : isSitting ? 3.5 : 0;
  const leftDepthY = isWalking ? (facingBack ? -leftStep * 1.4 : leftStep * 1.4) : 0;
  const rightDepthY = isWalking ? (facingBack ? -rightStep * 1.4 : rightStep * 1.4) : 0;

  const isWideCargo = bottomId === 'bottom_blue_cargo' || bottomId === 'bottom_black_cargo' || bottomId === 'bottom_brown_cargo';
  const isTrackPants =
    bottomId === 'bottom_pink_track_pants' ||
    bottomId === 'bottom_purple_track_pants' ||
    bottomId === 'bottom_green_track_pants' ||
    bottomId === 'bottom_blue_track_pants';
  const isLongPants =
    bottomId === 'bottom_black_pants' ||
    bottomId === 'bottom_beige_chino' ||
    bottomId === 'bottom_suit_navy_pants' ||
    bottomId === 'bottom_khaki_pants' ||
    bottomId === 'bottom_denim_overall_pants' ||
    bottomId === 'bottom_winter_leggings' ||
    isTrackPants;
  const isShorts =
    bottomId === 'bottom_blue_denim_shorts' ||
    bottomId === 'bottom_black_shorts' ||
    bottomId === 'bottom_beach_shorts' ||
    bottomId === 'bottom_soccer_shorts' ||
    bottomId === 'bottom_yellow_shorts';
  const isSkirt = bottomId === 'bottom_school_plaid_skirt';

  const getBottomColors = () => {
    switch (bottomId) {
      case 'bottom_blue_denim_shorts':
        return { leg: avatar.skinTone, cloth: '#1FA7D6', stroke: '#0F4D66', sock: null, shoe: '#FFFFFF' };
      case 'bottom_blue_cargo':
        return { leg: '#315D92', cloth: '#315D92', stroke: OUTLINE, sock: null, shoe: '#EC6E95' };
      case 'bottom_black_cargo':
        return { leg: '#23252A', cloth: '#23252A', stroke: OUTLINE, sock: null, shoe: '#FFFFFF' };
      case 'bottom_school_plaid_skirt':
        return { leg: avatar.skinTone, cloth: '#1E3A5F', stroke: OUTLINE, sock: '#FFFFFF', shoe: '#1E293B' };
      case 'bottom_black_pants':
        return { leg: '#1F2937', cloth: '#1F2937', stroke: OUTLINE, sock: null, shoe: '#FFFFFF' };
      case 'bottom_pink_track_pants':
        return { leg: '#EC4899', cloth: '#EC4899', stroke: OUTLINE, sock: null, shoe: '#FFFFFF' };
      case 'bottom_purple_track_pants':
        return { leg: '#8B62A8', cloth: '#8B62A8', stroke: OUTLINE, sock: null, shoe: '#F8FAFC' };
      case 'bottom_green_track_pants':
        return { leg: '#15803D', cloth: '#15803D', stroke: OUTLINE, sock: null, shoe: '#FFFFFF' };
      case 'bottom_blue_track_pants':
        return { leg: '#2563EB', cloth: '#2563EB', stroke: OUTLINE, sock: null, shoe: '#FFFFFF' };
      case 'bottom_brown_cargo':
        return { leg: '#5D4037', cloth: '#5D4037', stroke: OUTLINE, sock: null, shoe: '#F3F4F6' };
      case 'bottom_beige_chino':
        return { leg: '#D6C2A5', cloth: '#D6C2A5', stroke: OUTLINE, sock: null, shoe: '#F3F4F6' };
      case 'bottom_suit_navy_pants':
        return { leg: '#1E293B', cloth: '#1E293B', stroke: OUTLINE, sock: null, shoe: '#111827' };
      case 'bottom_black_shorts':
        return { leg: avatar.skinTone, cloth: '#18181B', stroke: OUTLINE, sock: '#FFFFFF', shoe: '#1E293B' };
      case 'bottom_khaki_pants':
        return { leg: '#C5B091', cloth: '#C5B091', stroke: OUTLINE, sock: null, shoe: '#F3F4F6' };
      case 'bottom_denim_overall_pants':
        return { leg: '#4D79A8', cloth: '#4D79A8', stroke: OUTLINE, sock: null, shoe: '#3B2820' };
      case 'bottom_winter_leggings':
        return { leg: '#2A211F', cloth: '#2A211F', stroke: OUTLINE, sock: null, shoe: '#6B4226' };
      case 'bottom_beach_shorts':
        return { leg: avatar.skinTone, cloth: '#3B7DB3', stroke: OUTLINE, sock: null, shoe: '#3B7DB3' };
      case 'bottom_soccer_shorts':
        return { leg: avatar.skinTone, cloth: '#1E70B8', stroke: OUTLINE, sock: '#1E70B8', shoe: '#111827' };
      case 'bottom_yellow_shorts':
        return { leg: avatar.skinTone, cloth: '#F2C94C', stroke: OUTLINE, sock: '#FFFFFF', shoe: '#F8FAFC' };
    }
  };

  const bCol = getBottomColors();

  // Helper to draw a single pivoting leg + shoe
  const drawPivotingLeg = (hipX: number, angle: number, lift: number, depthY: number) => {
    ctx.save();
    ctx.translate(hipX, -21 - lift + depthY);
    ctx.rotate(angle);

    const legH = isSitting ? 11 : 17.5;
    const isBare = bCol.leg === avatar.skinTone;

    if (bottomId === 'bottom_blue_denim_shorts' && isGirl) {
      // Slim tapered Sanalika leg + white wedge ankle-strap heel
      ctx.fillStyle = avatar.skinTone;
      ctx.strokeStyle = SKIN_OUTLINE;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-2.5, 0);
      ctx.lineTo(2.5, 0);
      ctx.quadraticCurveTo(2.7, legH * 0.5, 1.5, legH - 1);
      ctx.lineTo(-1.5, legH - 1);
      ctx.quadraticCurveTo(-2.7, legH * 0.5, -2.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ankle cuff strap
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(-2.0, legH - 4, 4.0, 2.2, 0.8);
      ctx.fill();
      ctx.stroke();

      // Wedge heel
      const footDir = facingLeft ? -1 : 1;
      ctx.fillStyle = '#1E1B18';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2.2 * footDir, legH + 0.5);
      ctx.lineTo(4.2 * footDir, legH + 2.2);
      ctx.lineTo(3.8 * footDir, legH + 3.4);
      ctx.lineTo(-2.4 * footDir, legH + 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-2.2 * footDir, legH - 1.5);
      ctx.quadraticCurveTo(0.5 * footDir, legH + 0.8, 4.4 * footDir, legH + 1.6);
      ctx.lineTo(3.8 * footDir, legH + 2.6);
      ctx.lineTo(-2.2 * footDir, legH + 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Leg column (wide cargo / straight pants / bare leg)
      const legW = isWideCargo ? 7.8 : isLongPants ? 6.2 : 5.2;
      ctx.fillStyle = bCol.leg;
      ctx.strokeStyle = isBare ? SKIN_OUTLINE : bCol.stroke;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-legW / 2, 0, legW, legH, isWideCargo ? 2.6 : 2.2);
      ctx.fill();
      ctx.stroke();

      // Cargo side pocket
      if (isWideCargo) {
        ctx.fillStyle = shadeHex(bCol.leg, -18);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(hipX < 0 ? -legW / 2 - 0.8 : legW / 2 - 2.2, 6, 3.0, 5.2, 1);
        ctx.fill();
        ctx.stroke();
      }

      // Track pants white stripe
      if (isTrackPants) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(hipX < 0 ? -legW / 2 + 1 : legW / 2 - 2.2, 1, 1.2, legH - 3);
      }

      // Socks
      if (bCol.sock) {
        ctx.fillStyle = bCol.sock;
        ctx.fillRect(-legW / 2 + 0.4, legH - (isSkirt ? 7.5 : 5), legW - 0.8, isSkirt ? 6.5 : 4.2);
      }

      // Custom shoe style & color
      const footDir = facingLeft ? -1 : 1;
      const shoeTint = avatar.shoeColor || bCol.shoe;
      const shoeStyle = avatar.shoeStyle || 'sneaker';
      if (shoeStyle === 'boots') {
        ctx.fillStyle = shoeTint;
        ctx.strokeStyle = SKIN_OUTLINE;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.roundRect(-legW / 2 - 0.4, legH - 6.5, legW + 0.8, 7.2, 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0.8 * footDir, legH + 1.5, 4.6, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (shoeStyle === 'heels') {
        ctx.fillStyle = shoeTint;
        ctx.strokeStyle = SKIN_OUTLINE;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-2.2 * footDir, legH + 0.2);
        ctx.lineTo(4.2 * footDir, legH + 2.0);
        ctx.lineTo(3.6 * footDir, legH + 3.2);
        ctx.lineTo(-2.4 * footDir, legH + 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = shoeStyle === 'classic' ? shadeHex(shoeTint, -18) : '#FFFFFF';
        ctx.strokeStyle = SKIN_OUTLINE;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(0.6 * footDir, legH + 1.5, 4.5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = shoeTint;
        ctx.beginPath();
        ctx.ellipse(0.5 * footDir, legH + 0.4, 4.0, 2.0, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  // Draw further-back leg first for clean stride layering
  if (leftDepthY <= rightDepthY) {
    drawPivotingLeg(-4.4, leftSwing, leftLift, leftDepthY);
    drawPivotingLeg(4.4, rightSwing, rightLift, rightDepthY);
  } else {
    drawPivotingLeg(4.4, rightSwing, rightLift, rightDepthY);
    drawPivotingLeg(-4.4, leftSwing, leftLift, leftDepthY);
  }

  // Pelvis / shorts / skirt overlay at hips (-25 to -15)
  if (isShorts) {
    ctx.fillStyle = bCol.cloth;
    ctx.strokeStyle = bCol.stroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-8.4, -24.5, 16.8, 5.8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-8.6, -20.5, 7.5, 5.5, 1.8);
    ctx.roundRect(1.1, -20.5, 7.5, 5.5, 1.8);
    ctx.fill();
    ctx.stroke();
    if (!facingBack) {
      ctx.strokeStyle = bCol.stroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -24.5);
      ctx.lineTo(0, -19.5);
      ctx.stroke();
    }
  } else if (isSkirt) {
    ctx.fillStyle = '#1E3A5F';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8.2, -24.5);
    ctx.lineTo(8.2, -24.5);
    ctx.lineTo(12, -13.5);
    ctx.lineTo(-12, -13.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Plaid skirt stripes
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-9.8, -17.5);
    ctx.lineTo(9.8, -17.5);
    ctx.moveTo(-5, -24);
    ctx.lineTo(-6.5, -14);
    ctx.moveTo(0, -24);
    ctx.lineTo(0, -14);
    ctx.moveTo(5, -24);
    ctx.lineTo(6.5, -14);
    ctx.stroke();
  } else {
    // Clean waistband bridging top of pants
    ctx.fillStyle = bCol.cloth;
    ctx.strokeStyle = bCol.stroke;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-8.6, -24, 17.2, 5.2, 2);
    ctx.fill();
    ctx.stroke();
  }

  // Slim Sanalika neck
  ctx.fillStyle = avatar.skinTone;
  ctx.strokeStyle = SKIN_OUTLINE;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-3.4, -46, 6.8, 7.5, 2.2);
  ctx.fill();
  ctx.stroke();

  // 3. Torso / Tops & Dresses (-42 to -20)
  const drawTorso = () => {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;

    if (topId === 'girl_blue_bolero') {
      ctx.fillStyle = '#1E1F23';
      ctx.beginPath();
      ctx.moveTo(-7.2, -41.5);
      ctx.lineTo(7.2, -41.5);
      ctx.lineTo(8.2, -23.5);
      ctx.lineTo(-8.2, -23.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!facingBack) {
        ctx.fillStyle = avatar.skinTone;
        ctx.beginPath();
        ctx.moveTo(-3.6, -42);
        ctx.lineTo(3.6, -42);
        ctx.lineTo(0, -35.5);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#25B0E0';
      ctx.strokeStyle = '#0F4D66';
      ctx.lineWidth = 1.4;
      if (facingBack) {
        ctx.beginPath();
        ctx.roundRect(-9, -41.5, 18, 10.5, 2.5);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-9, -41.5);
        ctx.lineTo(-2.2, -41.5);
        ctx.lineTo(-3.2, -31);
        ctx.lineTo(-9, -31.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(9, -41.5);
        ctx.lineTo(2.2, -41.5);
        ctx.lineTo(3.2, -31);
        ctx.lineTo(9, -31.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      return;
    }

    if (
      topId === 'girl_red_polka_dress' ||
      topId === 'girl_green_dress' ||
      topId === 'girl_yellow_dress' ||
      topId === 'girl_pink_flower_dress'
    ) {
      const dressCol =
        topId === 'girl_red_polka_dress'
          ? '#E24A4A'
          : topId === 'girl_green_dress'
            ? '#569D61'
            : topId === 'girl_yellow_dress'
              ? '#FACC15'
              : '#F472B6';
      ctx.fillStyle = dressCol;
      ctx.beginPath();
      ctx.moveTo(-7.8, -41.5);
      ctx.lineTo(7.8, -41.5);
      ctx.lineTo(12.5, -16);
      ctx.lineTo(-12.5, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!facingBack) {
        if (topId === 'girl_red_polka_dress') {
          ctx.fillStyle = '#FFFFFF';
          [
            [-4, -33],
            [4, -32],
            [0, -27],
            [-6, -21],
            [5, -21],
          ].forEach(([dx, dy]) => {
            ctx.beginPath();
            ctx.arc(dx, dy, 1.3, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.beginPath();
          ctx.arc(-2.5, -40.5, 2.4, 0, Math.PI);
          ctx.arc(2.5, -40.5, 2.4, 0, Math.PI);
          ctx.fill();
        } else if (topId === 'girl_green_dress') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-8.8, -29.5, 17.6, 2.6);
          ctx.beginPath();
          ctx.moveTo(-3.8, -41.5);
          ctx.lineTo(0, -37);
          ctx.lineTo(3.8, -41.5);
          ctx.fill();
        } else if (topId === 'girl_yellow_dress') {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(-2.4, -40.8, 2.4, 0, Math.PI);
          ctx.arc(2.4, -40.8, 2.4, 0, Math.PI);
          ctx.fill();
          ctx.fillStyle = '#EAB308';
          ctx.fillRect(-8.8, -29.5, 17.6, 2);
        } else if (topId === 'girl_pink_flower_dress') {
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(4, -27, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(4, -27, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }

    if (topId === 'girl_school_blazer') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-8.5, -41.5, 17, 19, 3.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1E3A5F';
      ctx.beginPath();
      if (facingBack) {
        ctx.roundRect(-9, -41.5, 18, 20, 4);
      } else {
        ctx.moveTo(-9, -41.5);
        ctx.lineTo(-2.5, -41.5);
        ctx.lineTo(-1, -26);
        ctx.lineTo(-9, -22);
        ctx.closePath();
        ctx.moveTo(9, -41.5);
        ctx.lineTo(2.5, -41.5);
        ctx.lineTo(1, -26);
        ctx.lineTo(9, -22);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();

      if (!facingBack) {
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.moveTo(-1.6, -40.5);
        ctx.lineTo(1.6, -40.5);
        ctx.lineTo(1.2, -30);
        ctx.lineTo(0, -28);
        ctx.lineTo(-1.2, -30);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }

    if (topId === 'girl_winter_scarf') {
      ctx.fillStyle = '#E6D6C2';
      ctx.beginPath();
      ctx.roundRect(-9.5, -41.5, 19, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F4A6B8';
      ctx.beginPath();
      ctx.roundRect(-9.5, -43.5, 19, 6, 3);
      ctx.fill();
      ctx.stroke();
      if (!facingBack) {
        ctx.beginPath();
        ctx.roundRect(1.5, -39, 5.5, 11.5, 2.2);
        ctx.fill();
        ctx.stroke();
      }
      return;
    }

    if (topId === 'girl_denim_overall') {
      ctx.fillStyle = '#F9A8D4';
      ctx.beginPath();
      ctx.roundRect(-8.8, -41.5, 17.6, 20, 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4D79A8';
      ctx.beginPath();
      ctx.roundRect(-8.4, -32, 16.8, 11.5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-6, -41.5, 3, 9.5);
      ctx.fillRect(3, -41.5, 3, 9.5);
      return;
    }

    if (topId === 'girl_pink_cargo') {
      ctx.fillStyle = avatar.skinTone;
      ctx.strokeStyle = SKIN_OUTLINE;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-7, -28, 14, 5.5, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F691B4';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-8.5, -41, 17, 14, 3.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#EC6E95';
      ctx.beginPath();
      ctx.roundRect(-7.8, -41.5, 2.8, 14.5, 1.2);
      ctx.roundRect(5, -41.5, 2.8, 14.5, 1.2);
      ctx.fill();
      ctx.stroke();

      if (!facingBack) {
        ctx.fillStyle = '#FCE7F3';
        ctx.strokeStyle = '#DB2777';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(0, -32.5, 3.2, 0, Math.PI * 2);
        ctx.arc(-2.4, -35.5, 1.2, 0, Math.PI * 2);
        ctx.arc(2.4, -35.5, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      return;
    }

    if (topId === 'boy_black_hoodie_cargo') {
      ctx.fillStyle = '#23252A';
      ctx.beginPath();
      ctx.roundRect(-10.8, -41.5, 21.6, 21, 5.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.roundRect(-6.5, -44, 13, 5.2, 2.6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#2C2F36';
      ctx.beginPath();
      ctx.roundRect(-8.8, -42, 17.6, 4.8, 2.6);
      ctx.fill();
      ctx.stroke();

      if (!facingBack) {
        ctx.fillStyle = '#181A1E';
        ctx.beginPath();
        ctx.roundRect(-6.2, -29, 12.4, 7, 2.6);
        ctx.fill();
        ctx.stroke();
      }
      return;
    }

    // Standard structured tops, hoodies & jackets
    const topColors: Record<string, string> = {
      girl_grey_pink_hoodie: '#9CA3AF',
      girl_denim_jacket_tee: '#4A7BB0',
      girl_pink_track_zip: '#EC4899',
      girl_leather_jacket: '#27272A',
      girl_purple_tracksuit: '#8B62A8',
      boy_casual_olive: '#5B6442',
      boy_denim_jacket: '#4B79A9',
      boy_formal_suit: '#1E293B',
      boy_green_track_top: '#15803D',
      boy_red_tee: '#EF4444',
      boy_blue_hoodie: '#2563EB',
      boy_beach_set: '#3B7DB3',
      boy_white_khaki: '#F6F5F1',
      boy_winter_fur: '#6D4C38',
      boy_soccer_10: '#1E70B8',
      boy_orange_hoodie: '#E56B2D',
      boy_yellow_shorts: '#F2C94C',
    };
    const bodyCol = topColors[topId] || avatar.topColor || '#F6F5F1';

    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.roundRect(-9.2, -41.5, 18.4, 20.5, 4.8);
    ctx.fill();
    ctx.stroke();

    if (facingBack) {
      // Hood detail on back of hoodies
      if (
        topId === 'girl_grey_pink_hoodie' ||
        topId === 'boy_blue_hoodie' ||
        topId === 'boy_orange_hoodie'
      ) {
        ctx.fillStyle = topId === 'girl_grey_pink_hoodie' ? '#F472B6' : shadeHex(bodyCol, -25);
        ctx.beginPath();
        ctx.roundRect(-6.5, -42.5, 13, 8, 3.5);
        ctx.fill();
        ctx.stroke();
      } else if (topId === 'boy_soccer_10') {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('10', 0, -31);
      }
      return;
    }

    // Front details
    if (topId === 'girl_grey_pink_hoodie') {
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.roundRect(-7.2, -43.5, 14.4, 5.2, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.roundRect(-5, -28.5, 10, 5.5, 2);
      ctx.fill();
    } else if (topId === 'girl_denim_jacket_tee' || topId === 'boy_denim_jacket') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-3.4, -41.5, 6.8, 19.5);
      ctx.strokeStyle = '#1E3A5F';
      ctx.lineWidth = 1;
      ctx.strokeRect(-7.4, -36, 3.2, 3.5);
      ctx.strokeRect(4.2, -36, 3.2, 3.5);
    } else if (topId === 'girl_pink_track_zip' || topId === 'girl_purple_tracksuit' || topId === 'boy_green_track_top') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -41.5);
      ctx.lineTo(0, -21.5);
      ctx.stroke();
    } else if (topId === 'boy_casual_olive') {
      ctx.fillStyle = '#D1D5DB';
      ctx.fillRect(-3, -41.5, 6, 19.5);
    } else if (topId === 'boy_formal_suit') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-3.8, -41.5);
      ctx.lineTo(3.8, -41.5);
      ctx.lineTo(0, -28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(-1.2, -40.5);
      ctx.lineTo(1.2, -40.5);
      ctx.lineTo(0, -29);
      ctx.closePath();
      ctx.fill();
    } else if (topId === 'boy_red_tee') {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(0, -33, 3.6, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (topId === 'boy_blue_hoodie' || topId === 'boy_orange_hoodie') {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.roundRect(-5, -29, 10, 6.2, 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2, -40.5);
      ctx.lineTo(-2, -34);
      ctx.moveTo(2, -40.5);
      ctx.lineTo(2, -34);
      ctx.stroke();
    } else if (topId === 'girl_leather_jacket') {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(-3, -41.5, 6, 20);
      ctx.strokeStyle = '#D4D4D8';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-4, -41.5);
      ctx.lineTo(-1.8, -33);
      ctx.moveTo(4, -41.5);
      ctx.lineTo(1.8, -33);
      ctx.stroke();
    } else if (topId === 'boy_beach_set') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-2.4, -41.5, 4.8, 20);
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(-7, -36, 3, 3);
      ctx.fillRect(4, -30, 3, 3);
    } else if (topId === 'boy_white_khaki') {
      ctx.strokeStyle = '#9CA3AF';
      ctx.lineWidth = 1;
      ctx.strokeRect(2, -36, 4, 4);
    } else if (topId === 'boy_winter_fur') {
      ctx.fillStyle = '#D4B48C';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-8, -43.5, 16, 6, 3);
      ctx.fill();
      ctx.stroke();
    } else if (topId === 'boy_soccer_10') {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('10', 0, -31);
    }
  };

  // Subtle natural upper-body walk sway
  ctx.save();
  if (isWalking) {
    ctx.translate(0, -24);
    ctx.rotate(walkCycle * 0.026 * flip);
    ctx.translate(0, 24);
  }

  // 4. Arm Styling Helpers & Depth-Layered Shoulder Swing
  const leftArmStep = isWalking ? -walkCycle : 0;
  const rightArmStep = isWalking ? walkCycle : 0;
  const leftArmAngle = isWalking
    ? -flip * leftArmStep * 0.31 + 0.07
    : isDancing
      ? -Math.sin(time * 0.015) * 0.55
      : isCrying
        ? -2.25 + Math.sin(time * 0.016) * 0.14
        : 0.04;
  const rightArmAngle = isWalking
    ? -flip * rightArmStep * 0.31 - 0.07
    : isDancing
      ? Math.sin(time * 0.015) * 0.55
      : isCrying
        ? 2.25 - Math.sin(time * 0.016) * 0.14
        : -0.04;

  const sleeveMap: Record<string, string> = {
    girl_blue_bolero: '#25B0E0',
    girl_pink_cargo: '#F691B4',
    girl_school_blazer: '#1E3A5F',
    girl_grey_pink_hoodie: '#9CA3AF',
    girl_denim_jacket_tee: '#4A7BB0',
    girl_pink_track_zip: '#EC4899',
    girl_yellow_dress: '#FACC15',
    girl_pink_flower_dress: '#F472B6',
    girl_winter_scarf: '#E6D6C2',
    girl_leather_jacket: '#27272A',
    girl_green_dress: '#569D61',
    girl_purple_tracksuit: '#8B62A8',
    girl_denim_overall: '#F9A8D4',
    girl_red_polka_dress: '#E24A4A',
    boy_black_hoodie_cargo: '#23252A',
    boy_casual_olive: '#5B6442',
    boy_denim_jacket: '#4B79A9',
    boy_formal_suit: '#1E293B',
    boy_green_track_top: '#15803D',
    boy_red_tee: '#EF4444',
    boy_blue_hoodie: '#2563EB',
    boy_beach_set: '#3B7DB3',
    boy_white_khaki: '#F6F5F1',
    boy_winter_fur: '#6D4C38',
    boy_soccer_10: '#1E70B8',
    boy_orange_hoodie: '#E56B2D',
    boy_yellow_shorts: '#F2C94C',
  };
  const sleeveCol = sleeveMap[topId] || avatar.topColor;
  const bareForearm =
    topId === 'girl_blue_bolero' ||
    topId === 'girl_pink_cargo' ||
    topId === 'girl_yellow_dress' ||
    topId === 'girl_pink_flower_dress' ||
    topId === 'girl_green_dress' ||
    topId === 'girl_red_polka_dress' ||
    topId === 'boy_red_tee' ||
    topId === 'boy_white_khaki' ||
    topId === 'boy_yellow_shorts' ||
    topId === 'boy_soccer_10';

  const drawFishingRodInHand = (castActive: boolean) => {
    const rodTier: Exclude<FishingRodId, 'none'> =
      holdingRod === 'gold' ? 'gold' : 'wood';
    const shaftColor = rodTier === 'gold' ? '#F59E0B' : '#78350F';
    const gripColor = rodTier === 'gold' ? '#FEF08A' : '#B45309';

    ctx.save();
    ctx.translate(0, 14.2);
    // Pole shaft extending forward along character facing side
    const poleDir = facingLeft ? -1 : 1;
    const tipX = poleDir * (castActive ? 34 : 18);
    const tipY = castActive ? -36 + Math.sin(time * 0.005) * 2.2 : -46;

    // Handle grip & reel
    ctx.strokeStyle = gripColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(tipX * 0.25, tipY * 0.25);
    ctx.stroke();

    // Main curved pole shaft
    ctx.strokeStyle = shaftColor;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(tipX * 0.22, tipY * 0.22);
    ctx.quadraticCurveTo(tipX * 0.68, tipY * 0.85, tipX, tipY);
    ctx.stroke();

    // Small golden/silver reel circle
    ctx.fillStyle = rodTier === 'gold' ? '#FDE047' : '#CBD5E1';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(poleDir * 3.5, -3.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cast nylon fishing line + bobber into water when fishing!
    if (castActive) {
      const bobY = 26 + Math.sin(time * 0.006) * 2.4;
      const bobX = tipX + poleDir * 6;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo(tipX + poleDir * 4, (tipY + bobY) * 0.55, bobX, bobY);
      ctx.stroke();

      // Red & white fishing bobber
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(bobX, bobY, 2.6, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bobX, bobY, 2.6, 0, Math.PI);
      ctx.fill();

      // Water splash ripple ring around bobber
      const ringR = 4 + ((time * 0.008) % 5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(bobX, bobY + 1, ringR, ringR * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawPopcornInHand = () => {
    ctx.save();
    ctx.translate(0, 14.2);
    const dir = facingLeft ? -1 : 1;
    ctx.translate(dir * 2.5, -5.5);

    // Striped red & white cinema popcorn bucket
    ctx.beginPath();
    ctx.moveTo(-4.8, -5.5);
    ctx.lineTo(4.8, -5.5);
    ctx.lineTo(3.6, 5.5);
    ctx.lineTo(-3.6, 5.5);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-3.8, -5.2, 2.2, 10.4);
    ctx.fillRect(1.6, -5.2, 2.2, 10.4);

    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-4.8, -5.5);
    ctx.lineTo(4.8, -5.5);
    ctx.lineTo(3.6, 5.5);
    ctx.lineTo(-3.6, 5.5);
    ctx.closePath();
    ctx.stroke();

    // Fluffy golden buttery popcorn puffs on top
    const puffs = [
      [-3.2, -6.5, 2.1],
      [0, -7.8, 2.4],
      [3.1, -6.4, 2.0],
      [-1.5, -6.1, 1.9],
      [1.6, -6.0, 1.9],
    ];
    for (const [px, py, pr] of puffs) {
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#CA8A04';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawArm = (
    sx: number,
    angle: number,
    waving: boolean,
    stepLift = 0,
    hasRod = false,
    hasPopcorn = false
  ) => {
    ctx.save();
    ctx.translate(sx, -39.5 + stepLift);
    const effectiveAngle = waving
      ? -2.25 + Math.sin(time * 0.016) * 0.42
      : hasRod && isFishing
        ? (facingLeft ? 0.85 : -0.85) + Math.sin(time * 0.004) * 0.06
        : hasRod
          ? facingLeft
            ? 0.42
            : -0.42
          : hasPopcorn
            ? facingLeft
              ? 0.55
              : -0.55
            : angle;
    ctx.rotate(effectiveAngle);

    ctx.strokeStyle = SKIN_OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.fillStyle = bareForearm ? avatar.skinTone : sleeveCol;
    ctx.beginPath();
    ctx.roundRect(-2.1, 0, 4.2, 13.5, 2.1);
    ctx.fill();
    ctx.stroke();

    if (bareForearm) {
      ctx.fillStyle = sleeveCol;
      ctx.strokeStyle = topId === 'girl_blue_bolero' ? '#0F4D66' : OUTLINE;
      ctx.beginPath();
      ctx.roundRect(-2.5, -1, 5.0, 6.8, 2.2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = avatar.skinTone;
    ctx.strokeStyle = SKIN_OUTLINE;
    ctx.beginPath();
    ctx.arc(0, 14.2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (hasRod) {
      drawFishingRodInHand(isFishing);
    } else if (hasPopcorn) {
      drawPopcornInHand();
    }
    ctx.restore();
  };

  const showRodInRightHand = isFishing || holdingRod !== 'none';
  const showPopcornInRightHand = !showRodInRightHand && holdingPopcorn;

  // Draw rear-swinging arm behind torso when walking so it never clips through chest
  const leftArmBehind = isWalking && (facingBack ? leftArmStep > 0 : leftArmStep < 0);
  const rightArmBehind =
    isWalking && !isWaving && !showRodInRightHand && !showPopcornInRightHand && (facingBack ? rightArmStep > 0 : rightArmStep < 0);

  if (leftArmBehind) drawArm(-10.5, leftArmAngle, false, -0.8, false, false);
  if (rightArmBehind) drawArm(10.5, rightArmAngle, false, -0.8, false, false);

  drawTorso();

  // Backpack visible on back when facingBack!
  if (topId === 'girl_pink_cargo' && facingBack) {
    ctx.fillStyle = '#EC7CA2';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-9.5, -40, 19, 17, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F9A8D4';
    ctx.beginPath();
    ctx.roundRect(-7, -32, 14, 7, 3);
    ctx.fill();
    ctx.stroke();
  }

  if (avatar.accessoryId === 'scarf' && topId !== 'girl_winter_scarf') {
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-9.8, -43.5, 19.6, 5.2, 2.6);
    ctx.fill();
    ctx.stroke();
  }

  if (!leftArmBehind) drawArm(-10.5, leftArmAngle, false, isWalking ? 0.4 : 0, false, false);
  if (!rightArmBehind)
    drawArm(
      10.5,
      rightArmAngle,
      isWaving,
      isWalking ? 0.4 : 0,
      showRodInRightHand,
      showPopcornInRightHand
    );

  ctx.restore(); // end upper-body walk sway

  // 5. Cute Ears
  ctx.fillStyle = avatar.skinTone;
  ctx.strokeStyle = SKIN_OUTLINE;
  ctx.lineWidth = 1.3;
  [-16.2, 16.2].forEach((ex) => {
    ctx.beginPath();
    ctx.arc(ex, -57.5, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // 6. Head Silhouette (-78 to -44.5) with faceStyle shape support
  const faceStyle = avatar.faceStyle || 'round';
  const headW = faceStyle === 'oval' ? 14.8 : faceStyle === 'cool' ? 15.6 : 16.8;
  const skinShadow = shadeHex(avatar.skinTone, -14);
  const traceHead = () => {
    ctx.beginPath();
    ctx.moveTo(0, -78);
    ctx.bezierCurveTo(headW, -78, headW + 0.8, -63, headW - 1.6, -53.5);
    ctx.bezierCurveTo(headW - 4.2, -45.5, 5.2, -44.5, 0, -44.5);
    ctx.bezierCurveTo(-5.2, -44.5, -headW + 4.2, -45.5, -headW + 1.6, -53.5);
    ctx.bezierCurveTo(-headW - 0.8, -63, -headW, -78, 0, -78);
    ctx.closePath();
  };

  traceHead();
  ctx.fillStyle = avatar.skinTone;
  ctx.fill();

  if (!facingBack) {
    ctx.save();
    traceHead();
    ctx.clip();
    ctx.fillStyle = skinShadow;
    ctx.beginPath();
    ctx.ellipse(0, -43.2, 16, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  traceHead();
  ctx.strokeStyle = SKIN_OUTLINE;
  ctx.lineWidth = 1.35;
  ctx.stroke();

  // 7. Crisp Expressive Sanalika Eyes & Soft Face (only when facing front!)
  if (!facingBack) {
    const eyeShift = flip * 1.3;

    // Soft rosy cheek blush
    ctx.fillStyle =
      faceStyle === 'cute'
        ? 'rgba(236, 118, 128, 0.34)'
        : isGirl
          ? 'rgba(236, 118, 128, 0.24)'
          : 'rgba(225, 115, 108, 0.16)';
    ctx.beginPath();
    ctx.ellipse(-8.4 + eyeShift, -52.2, 3.2, 1.5, 0, 0, Math.PI * 2);
    ctx.ellipse(8.4 + eyeShift, -52.2, 3.2, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Classic Cute Round-Oval Sanalika Eyes (or expressive eyes for cry / sleep / laugh / happy)
    if (isSleeping) {
      [-5.5 + eyeShift, 5.5 + eyeShift].forEach((ex) => {
        const ey = -56.6;
        ctx.strokeStyle = '#2E180A';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(ex, ey, 2.8, 0.15, Math.PI - 0.15);
        ctx.stroke();
      });
      ctx.strokeStyle = '#8A4E24';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(eyeShift, -48.6, 1.4, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isLaughing) {
      [-5.5 + eyeShift, 5.5 + eyeShift].forEach((ex) => {
        const ey = -56.5;
        ctx.strokeStyle = '#2E180A';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(ex, ey + 1.2, 2.8, Math.PI + 0.2, -0.2);
        ctx.stroke();
      });
      // Wide open laughing mouth
      ctx.fillStyle = '#9F1239';
      ctx.strokeStyle = '#4A2C16';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(eyeShift, -48.6, 3.2, 2.2, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isCrying) {
      [-5.5 + eyeShift, 5.5 + eyeShift].forEach((ex, idx) => {
        const ey = -57.2;
        ctx.strokeStyle = '#2E180A';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ex, ey + 1.2, 2.7, Math.PI + 0.25, -0.25);
        ctx.stroke();

        // Streaming animated teardrops
        const tearProg = ((time * 0.004 + idx * 0.45) % 1);
        const tearY = ey + 2.2 + tearProg * 9.5;
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(ex, tearY - 2.2);
        ctx.quadraticCurveTo(ex + 2.0, tearY + 0.8, ex, tearY + 2.0);
        ctx.quadraticCurveTo(ex - 2.0, tearY + 0.8, ex, tearY - 2.2);
        ctx.fill();
        ctx.stroke();
      });

      // Sad furrowed eyebrows
      ctx.strokeStyle = '#4A2C16';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-8.4 + eyeShift, -60.6);
      ctx.quadraticCurveTo(-5.8 + eyeShift, -62.2, -2.9 + eyeShift, -62.8);
      ctx.moveTo(2.9 + eyeShift, -62.8);
      ctx.quadraticCurveTo(5.8 + eyeShift, -62.2, 8.4 + eyeShift, -60.6);
      ctx.stroke();

      // Trembling sad mouth
      ctx.strokeStyle = '#8A4E24';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(-2.1 + eyeShift, -47.8);
      ctx.quadraticCurveTo(eyeShift, -49.6, 2.1 + eyeShift, -47.8);
      ctx.stroke();
    } else {
      [-5.5 + eyeShift, 5.5 + eyeShift].forEach((ex, idx) => {
        const ey = -57.2;
        const isRight = idx === 1;

        const traceOvalEye = () => {
          ctx.beginPath();
          ctx.ellipse(ex, ey, 3.0, 3.25, 0, 0, Math.PI * 2);
        };

        traceOvalEye();
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        ctx.save();
        traceOvalEye();
        ctx.clip();

        const irisX = ex + flip * 0.25;
        const irisY = ey + 0.15;

        // Rich warm dark-brown iris
        ctx.fillStyle = '#3F220F';
        ctx.beginPath();
        ctx.ellipse(irisX, irisY, 2.35, 2.55, 0, 0, Math.PI * 2);
        ctx.fill();

        // Warm amber lower iris highlight
        ctx.fillStyle = '#7C431C';
        ctx.beginPath();
        ctx.arc(irisX, irisY + 0.7, 1.5, 0.15, Math.PI - 0.15);
        ctx.fill();

        // Crisp dark pupil
        ctx.fillStyle = '#1A0C05';
        ctx.beginPath();
        ctx.arc(irisX, irisY, 1.2, 0, Math.PI * 2);
        ctx.fill();

        // Main white catchlight + tiny sparkle
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(irisX - 0.8, irisY - 0.9, 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(irisX + 0.75, irisY + 0.85, 0.42, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Smooth dark-brown upper lash arc
        ctx.strokeStyle = '#2E180A';
        ctx.lineWidth = isGirl ? 1.85 : 1.6;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 3.05, 3.25, 0, Math.PI + 0.2, -0.2);
        ctx.stroke();

        if (isGirl) {
          const lashX = isRight ? ex + 2.95 : ex - 2.95;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(lashX, ey - 0.6);
          ctx.lineTo(lashX + (isRight ? 0.95 : -0.95), ey - 1.35);
          ctx.stroke();
        }
      });

      // Gentle arched eyebrows
      ctx.strokeStyle = '#4A2C16';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-8.4 + eyeShift, -61.8);
      ctx.quadraticCurveTo(-5.8 + eyeShift, -63.1, -2.9 + eyeShift, -61.9);
      ctx.moveTo(2.9 + eyeShift, -61.9);
      ctx.quadraticCurveTo(5.8 + eyeShift, -63.1, 8.4 + eyeShift, -61.8);
      ctx.stroke();

      // Soft nose hint
      ctx.strokeStyle = 'rgba(141, 78, 35, 0.45)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(-0.7 + eyeShift, -53.2);
      ctx.quadraticCurveTo(eyeShift, -52.5, 0.7 + eyeShift, -53.2);
      ctx.stroke();

      // Sweet simple smile
      if (isGirl) {
        ctx.fillStyle = '#DF6388';
        ctx.beginPath();
        ctx.ellipse(eyeShift, -48.6, 2.2, 1.05, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#B83B61';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(-1.8 + eyeShift, -48.9);
        ctx.quadraticCurveTo(eyeShift, -48.0, 1.8 + eyeShift, -48.9);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#8A4E24';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-1.8 + eyeShift, -49.1);
        ctx.quadraticCurveTo(eyeShift, -47.9, 1.8 + eyeShift, -49.1);
        ctx.stroke();
      }
    }

    // Sunglasses / Custom Glasses
    if (avatar.accessoryId === 'sunglasses' || (avatar.glassesId && avatar.glassesId !== 'none')) {
      const gid = avatar.glassesId || 'glasses_aviator';
      const lensColor = gid.includes('pink') || gid.includes('cat')
        ? '#EC4899'
        : gid.includes('cyber')
          ? '#06B6D4'
          : gid.includes('round')
            ? '#78350F'
            : '#111827';
      ctx.fillStyle = lensColor;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 0.85;
      if (gid.includes('round')) {
        ctx.beginPath();
        ctx.arc(-5.4 + eyeShift, -57.4, 4.1, 0, Math.PI * 2);
        ctx.arc(5.4 + eyeShift, -57.4, 4.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(-9.8 + eyeShift, -60.5, 8.6, 5.8, 2);
        ctx.roundRect(1.2 + eyeShift, -60.5, 8.6, 5.8, 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillRect(-1.2 + eyeShift, -58.4, 2.4, 1.2);
    }
  }

  // 8. Layered Hair Layer (Dedicated Clean Back-of-Head vs Front Bangs!)
  ctx.fillStyle = hairCol;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;

  if (facingBack) {
    // Full back-of-head hair silhouette covering skull & nape cleanly
    if (avatar.hairStyle === 'boy_cap') {
      // Hair under cap back
      ctx.beginPath();
      ctx.arc(0, -61, 16.6, Math.PI, 0);
      ctx.lineTo(15.5, -47);
      ctx.quadraticCurveTo(0, -45, -15.5, -47);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Blue baseball cap back dome + strap
      ctx.fillStyle = '#1D74C8';
      ctx.strokeStyle = '#0F3D6E';
      ctx.beginPath();
      ctx.arc(0, -64.5, 17.2, Math.PI, 0);
      ctx.lineTo(17.2, -62);
      ctx.lineTo(-17.2, -62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-5, -63.5, 10, 3, 1.5);
      ctx.fill();
      ctx.stroke();
    } else if (
      avatar.hairStyle === 'girl_side_braid' ||
      avatar.hairStyle === 'girl_long_straight' ||
      avatar.hairStyle === 'girl_scrunchie'
    ) {
      // Full flowing long back hair
      ctx.beginPath();
      ctx.moveTo(0, -79);
      ctx.bezierCurveTo(-18, -79, -20, -62, -19, -46);
      ctx.quadraticCurveTo(-18, -32, -14, -23);
      ctx.quadraticCurveTo(0, -19, 14, -23);
      ctx.quadraticCurveTo(18, -32, 19, -46);
      ctx.bezierCurveTo(20, -62, 18, -79, 0, -79);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = hairLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -64, 12, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      if (avatar.hairStyle === 'girl_scrunchie') {
        ctx.fillStyle = '#EC4899';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-5.5, -75, 11, 3.8, 1.8);
        ctx.fill();
        ctx.stroke();
      } else if (avatar.hairStyle === 'girl_side_braid') {
        // Long thick braid hanging cleanly down the back!
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.3;
        ctx.fillStyle = hairCol;
        for (let i = 0; i < 6; i++) {
          const by = -58 + i * 5.2;
          ctx.beginPath();
          ctx.ellipse(-1.5, by, 3.2, 2.2, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(1.5, by + 1.4, 3.2, 2.2, -0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.roundRect(-2.6, -26, 5.2, 2.5, 1.1);
        ctx.fill();
        ctx.stroke();
      }
    } else if (avatar.hairStyle === 'girl_curly_full' || avatar.hairStyle === 'girl_curly_bow') {
      ctx.beginPath();
      ctx.moveTo(0, -80);
      ctx.bezierCurveTo(-19, -80, -23, -64, -21, -48);
      ctx.quadraticCurveTo(-22, -32, -15, -24);
      ctx.quadraticCurveTo(0, -20, 15, -24);
      ctx.quadraticCurveTo(22, -32, 21, -48);
      ctx.bezierCurveTo(23, -64, 19, -80, 0, -80);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (avatar.hairStyle === 'girl_curly_bow') {
        ctx.fillStyle = '#F691B4';
        ctx.beginPath();
        ctx.ellipse(4.5, -78.5, 5.2, 3.6, -0.35, 0, Math.PI * 2);
        ctx.ellipse(13, -75.8, 5.2, 3.6, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // Standard back-of-head hair dome covering down to nape (-46)
      ctx.beginPath();
      ctx.moveTo(0, -79);
      ctx.bezierCurveTo(-17.5, -79, -18.5, -62, -16, -47);
      ctx.quadraticCurveTo(0, -44, 16, -47);
      ctx.bezierCurveTo(18.5, -62, 17.5, -79, 0, -79);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = hairLight;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -64, 11.5, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      ctx.strokeStyle = OUTLINE;
      ctx.fillStyle = hairCol;
      if (avatar.hairStyle === 'girl_high_bun') {
        ctx.beginPath();
        ctx.arc(0, -81.5, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (avatar.hairStyle === 'girl_twin_buns') {
        [-12, 12].forEach((bx) => {
          ctx.beginPath();
          ctx.arc(bx, -77.5, 5.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      } else if (avatar.hairStyle === 'girl_high_ponytail') {
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.roundRect(-3.5, -72, 7, 3.2, 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hairCol;
        ctx.beginPath();
        ctx.moveTo(0, -70);
        ctx.quadraticCurveTo(9, -56, 5, -36);
        ctx.quadraticCurveTo(0, -34, -4, -36);
        ctx.quadraticCurveTo(-7, -56, 0, -70);
        ctx.fill();
        ctx.stroke();
      } else if (avatar.hairStyle === 'girl_pigtail_bows') {
        [-14, 14].forEach((sx) => {
          for (let b = 0; b < 3; b++) {
            ctx.beginPath();
            ctx.arc(sx, -50 + b * 6.5, 4.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.fillStyle = '#F472B6';
          ctx.beginPath();
          ctx.arc(sx, -57, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = hairCol;
        });
      } else if (avatar.hairStyle === 'boy_spiky_fade') {
        ctx.beginPath();
        ctx.moveTo(-16, -68);
        ctx.lineTo(-15, -81);
        ctx.lineTo(-7, -86);
        ctx.lineTo(1, -88);
        ctx.lineTo(9, -85);
        ctx.lineTo(16, -79);
        ctx.lineTo(16, -68);
        ctx.fill();
        ctx.stroke();
      } else if (avatar.hairStyle === 'boy_cornrows') {
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.2;
        [-8, -4, 0, 4, 8].forEach((rx) => {
          ctx.beginPath();
          ctx.moveTo(rx, -77);
          ctx.lineTo(rx, -47);
          ctx.stroke();
        });
      }
    }
  } else {
    // Front Hair Layer
    switch (avatar.hairStyle) {
      case 'girl_side_braid': {
        ctx.beginPath();
        ctx.moveTo(0, -72.5);
        ctx.bezierCurveTo(-9, -79, -19.5, -71, -20.5, -57);
        ctx.bezierCurveTo(-22, -50, -19.5, -43, -14, -40);
        ctx.quadraticCurveTo(-16.5, -49, -14, -58);
        ctx.bezierCurveTo(-12, -66, -5.5, -69, 0, -69);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -72.5);
        ctx.bezierCurveTo(9, -79, 19.5, -71, 20.5, -57);
        ctx.bezierCurveTo(22, -49, 18.5, -42, 12, -39);
        ctx.quadraticCurveTo(15.5, -48, 14, -58);
        ctx.bezierCurveTo(12, -66, 5.5, -69, 0, -69);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = hairLight;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-8.5, -72);
        ctx.lineTo(-6, -74.5);
        ctx.lineTo(-4, -71.5);
        ctx.lineTo(-2, -73.5);
        ctx.moveTo(2, -73.5);
        ctx.lineTo(4, -71.5);
        ctx.lineTo(6, -74.5);
        ctx.lineTo(8.5, -72);
        ctx.stroke();

        // Thick woven side braid with pink hair band
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.4;
        ctx.fillStyle = hairCol;
        for (let i = 0; i < 6; i++) {
          const bx = -10.5 - i * 0.25;
          const by = -45 + i * 4.5;
          ctx.beginPath();
          ctx.ellipse(bx - 1.5, by, 3.0, 2.1, 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(bx + 1.5, by + 1.3, 3.0, 2.1, -0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.roundRect(-13.8, -18.5, 4.6, 2.4, 1.1);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = hairCol;
        ctx.beginPath();
        ctx.moveTo(-13.2, -16);
        ctx.quadraticCurveTo(-14.2, -11.5, -11.4, -9.2);
        ctx.quadraticCurveTo(-9.5, -12.5, -10.1, -16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'girl_high_bun': {
        ctx.beginPath();
        ctx.arc(0, -81.5, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -64.5, 16.8, Math.PI * 0.96, Math.PI * 0.04);
        ctx.quadraticCurveTo(0, -68, -16.8, -64.5);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'girl_long_straight': {
        ctx.beginPath();
        ctx.moveTo(0, -76);
        ctx.bezierCurveTo(-12, -79, -18, -70, -18, -56);
        ctx.lineTo(-14.5, -56);
        ctx.quadraticCurveTo(-12, -66, 0, -68.5);
        ctx.quadraticCurveTo(12, -66, 14.5, -56);
        ctx.lineTo(18, -56);
        ctx.bezierCurveTo(18, -70, 12, -79, 0, -76);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'girl_high_ponytail': {
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.arc(11, -76.5, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hairCol;
        ctx.beginPath();
        ctx.arc(0, -64.5, 16.8, Math.PI * 0.96, Math.PI * 0.04);
        ctx.quadraticCurveTo(0, -68, -16.8, -64.5);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'girl_curly_full': {
        [
          [-13, -72],
          [-7, -77],
          [0, -78],
          [7, -77],
          [13, -72],
          [-16, -63],
          [16, -63],
        ].forEach(([ox, oy]) => {
          ctx.beginPath();
          ctx.arc(ox, oy, 5.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        break;
      }

      case 'girl_curly_bow': {
        ctx.beginPath();
        ctx.moveTo(0, -67.5);
        ctx.quadraticCurveTo(-7.5, -71, -14.2, -63.5);
        ctx.quadraticCurveTo(-18, -62, -17.5, -69);
        ctx.bezierCurveTo(-16.5, -79, -7.5, -81, 0, -80);
        ctx.bezierCurveTo(7.5, -81, 16.5, -79, 17.5, -69);
        ctx.quadraticCurveTo(18, -62, 14.2, -63.5);
        ctx.quadraticCurveTo(7.5, -71, 0, -67.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = hairLight;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, -66.5, 13, Math.PI * 1.15, Math.PI * 1.72);
        ctx.stroke();

        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.3;
        ctx.fillStyle = '#F691B4';
        ctx.beginPath();
        ctx.ellipse(4.5, -78.5, 5.2, 3.6, -0.35, 0, Math.PI * 2);
        ctx.ellipse(13, -75.8, 5.2, 3.6, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(8.8, -77.2, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'girl_scrunchie': {
        ctx.beginPath();
        ctx.arc(0, -81.5, 5.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.roundRect(-4.6, -79, 9.2, 3, 1.4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = hairCol;
        ctx.beginPath();
        ctx.arc(0, -64.5, 16.8, Math.PI * 0.96, Math.PI * 0.04);
        ctx.quadraticCurveTo(6.5, -66, 0, -70);
        ctx.quadraticCurveTo(-6.5, -66, -16.8, -64.5);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'girl_bob_clip': {
        ctx.beginPath();
        ctx.arc(0, -64.5, 16.8, Math.PI * 0.9, Math.PI * 0.1);
        ctx.lineTo(16.8, -49);
        ctx.lineTo(13, -49);
        ctx.lineTo(13, -63.5);
        ctx.quadraticCurveTo(0, -67, -13, -63.5);
        ctx.lineTo(-13, -49);
        ctx.lineTo(-16.8, -49);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.roundRect(7, -71, 5.8, 2.5, 1);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'girl_twin_buns': {
        [-12, 12].forEach((bx) => {
          ctx.beginPath();
          ctx.arc(bx, -77.5, 5.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        ctx.beginPath();
        ctx.arc(0, -64.5, 16.6, Math.PI * 0.98, Math.PI * 0.02);
        ctx.lineTo(16.4, -64);
        ctx.quadraticCurveTo(0, -67.5, -16.4, -64);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'girl_flower_wavy': {
        ctx.beginPath();
        ctx.arc(0, -64.5, 16.8, Math.PI * 0.9, Math.PI * 0.1);
        ctx.lineTo(16.2, -52);
        ctx.lineTo(12.6, -53.5);
        ctx.lineTo(12.6, -64.5);
        ctx.lineTo(-12.6, -64.5);
        ctx.lineTo(-12.6, -53.5);
        ctx.lineTo(-16.2, -52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        for (let a = 0; a < 5; a++) {
          const ang = (a * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.arc(-10 + Math.cos(ang) * 2.6, -71.5 + Math.sin(ang) * 2.6, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(-10, -71.5, 1.7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'girl_pigtail_bows': {
        [-10.5, -5.2, 0, 5.2, 10.5].forEach((ox, i) => {
          ctx.beginPath();
          ctx.arc(ox, -72.5 - (i % 2) * 2.2, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        break;
      }

      case 'boy_cap': {
        ctx.fillStyle = '#1D74C8';
        ctx.strokeStyle = '#0F3D6E';
        ctx.beginPath();
        ctx.arc(0, -64.5, 17.2, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Curved cap brim
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.ellipse(3.5 * flip, -65, 16.5, 4.2, flip * 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'boy_side_part': {
        ctx.beginPath();
        ctx.arc(0, -64.5, 16.8, Math.PI, 0);
        ctx.quadraticCurveTo(8, -60, -14, -67);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'boy_smooth_long': {
        ctx.beginPath();
        ctx.moveTo(0, -76);
        ctx.bezierCurveTo(-13, -78, -19, -68, -18.5, -55);
        ctx.lineTo(-14.5, -55);
        ctx.quadraticCurveTo(-10, -65, 0, -68);
        ctx.quadraticCurveTo(10, -65, 14.5, -55);
        ctx.lineTo(18.5, -55);
        ctx.bezierCurveTo(19, -68, 13, -78, 0, -76);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'boy_cornrows': {
        ctx.beginPath();
        ctx.arc(0, -65, 16, Math.PI * 1.02, -0.02);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.2;
        [-8, -4, 0, 4, 8].forEach((rx) => {
          ctx.beginPath();
          ctx.moveTo(rx, -78);
          ctx.lineTo(rx, -66.5);
          ctx.stroke();
        });
        ctx.fillStyle = hairCol;
        [-16.2, 16.2].forEach((tx) => {
          ctx.beginPath();
          ctx.arc(tx, -55, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        break;
      }

      case 'boy_bowl': {
        ctx.beginPath();
        ctx.arc(0, -64.5, 16.8, Math.PI * 0.98, Math.PI * 0.02);
        ctx.lineTo(16.4, -64);
        ctx.lineTo(-16.4, -64);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'boy_side_braids': {
        ctx.beginPath();
        ctx.arc(0, -64.5, 16.6, Math.PI, 0);
        ctx.quadraticCurveTo(5, -62.5, -14.5, -66.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'boy_curly_afro': {
        [
          [-11.5, -67.5],
          [-7.5, -75],
          [0, -78],
          [7.5, -75],
          [11.5, -67.5],
          [-14, -60],
          [14, -60],
        ].forEach(([ox, oy]) => {
          ctx.beginPath();
          ctx.arc(ox, oy, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        break;
      }

      case 'boy_spiky_fade': {
        ctx.beginPath();
        ctx.moveTo(-16, -65.5);
        ctx.lineTo(-20, -71.5);
        ctx.lineTo(-14, -73.5);
        ctx.lineTo(-16, -81.5);
        ctx.lineTo(-8.8, -78.2);
        ctx.lineTo(-7.8, -86.5);
        ctx.lineTo(-1.5, -80);
        ctx.lineTo(1.5, -88);
        ctx.lineTo(6.2, -79.5);
        ctx.lineTo(11.5, -85.5);
        ctx.lineTo(10.5, -77);
        ctx.lineTo(18, -79);
        ctx.lineTo(14.5, -71.5);
        ctx.lineTo(19.5, -69);
        ctx.lineTo(15.5, -64.5);
        ctx.lineTo(12, -67);
        ctx.lineTo(9, -62.5);
        ctx.lineTo(5.2, -67);
        ctx.lineTo(1.8, -62.2);
        ctx.lineTo(-1.5, -67);
        ctx.lineTo(-5.2, -62.5);
        ctx.lineTo(-8.8, -67);
        ctx.lineTo(-12, -63);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = hairLight;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-7.5, -71);
        ctx.lineTo(-5, -73.5);
        ctx.lineTo(-2.8, -70.5);
        ctx.lineTo(0, -73);
        ctx.lineTo(2.8, -70.5);
        ctx.lineTo(5, -73.5);
        ctx.lineTo(7.5, -71);
        ctx.stroke();
        break;
      }

      case 'boy_messy_wavy': {
        ctx.beginPath();
        ctx.arc(0, -65, 16.6, Math.PI, 0);
        ctx.lineTo(15.5, -63);
        ctx.lineTo(9.5, -67.5);
        ctx.lineTo(5, -62.8);
        ctx.lineTo(0, -67);
        ctx.lineTo(-5, -62.8);
        ctx.lineTo(-9.5, -67.5);
        ctx.lineTo(-15.5, -63);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
    }
  }

  // 9. Top Accessories (Headphones / Crown)
  if (avatar.accessoryId === 'headphones') {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -63, 17.6, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-19.5, -66, 4.4, 8.5, 2.2);
    ctx.roundRect(15.1, -66, 4.4, 8.5, 2.2);
    ctx.fill();
    ctx.stroke();
  } else if (avatar.accessoryId === 'crown') {
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-8, -79);
    ctx.lineTo(-8, -87);
    ctx.lineTo(-3.5, -83);
    ctx.lineTo(0, -89);
    ctx.lineTo(3.5, -83);
    ctx.lineTo(8, -87);
    ctx.lineTo(8, -79);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 10. Optional Shop Caps & Bags (capId & bagId)
  if (avatar.capId && avatar.capId !== 'none') {
    const capTint = avatar.capId.includes('red') || avatar.capId.includes('beret')
      ? '#E11D48'
      : avatar.capId.includes('straw')
        ? '#FDE047'
        : avatar.capId.includes('beanie')
          ? '#F59E0B'
          : '#2563EB';
    ctx.fillStyle = capTint;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, -68, 17, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Visor or brim
    ctx.beginPath();
    ctx.ellipse(flip * 6, -68, 14, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (avatar.bagId && avatar.bagId !== 'none') {
    const bagColor = avatar.bagId.includes('pink')
      ? '#EC4899'
      : avatar.bagId.includes('gold')
        ? '#F59E0B'
        : '#78350F';
    ctx.fillStyle = bagColor;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-13.5, -26, 7.5, 9.5, 2.2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-10, -26);
    ctx.lineTo(2, -41);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '600 12px Tajawal, sans-serif';
  const maxWidth = 175;
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const lineH = 17;
  const padX = 11;
  const padY = 7;
  const boxW = Math.min(
    maxWidth + padX * 2,
    Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2
  );
  const boxH = lines.length * lineH + padY * 2;
  const bx = cx - boxW / 2;
  const by = cy - boxH - 8;

  // Bubble shadow
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.roundRect(bx + 1, by + 2, boxW, boxH, 10);
  ctx.fill();

  // Bubble body
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 10);
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Pointer triangle
  ctx.beginPath();
  ctx.moveTo(cx - 5, by + boxH - 1);
  ctx.lineTo(cx, by + boxH + 7);
  ctx.lineTo(cx + 5, by + boxH - 1);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.stroke();

  // Text
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => {
    ctx.fillText(l, cx, by + padY + i * lineH);
  });

  ctx.restore();
}

export function renderIsometricScene({
  ctx,
  width,
  height,
  room,
  extraProps,
  players,
  localPlayerId: _localPlayerId,
  bubbles,
  cameraX,
  cameraY,
  zoom,
  hoverTile,
  decorateItem,
  apartmentTheme,
  time,
  jukeboxOn,
}: RenderSceneParams) {
  const isOrtho = room.projection === 'ortho' && Boolean(room.sceneImage);

  // 1. Ambient sky/room backdrop (prevents harsh black screen when dragging upward)
  if (room.id === 'boulevard') {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#7CC6FE');
    bgGrad.addColorStop(0.55, '#BAE6FD');
    bgGrad.addColorStop(1, '#E0F2FE');
    ctx.fillStyle = bgGrad;
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, room.ambientTop || '#1E293B');
    bgGrad.addColorStop(1, room.ambientBottom || '#0F172A');
    ctx.fillStyle = bgGrad;
  }
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2 - cameraX * zoom, height / 2 - cameraY * zoom);
  ctx.scale(zoom, zoom);

  if (isOrtho && room.sceneImage) {
    const { x: rx, y: ry, w: rw, h: rh } = room.sceneImage.worldRect;
    const sceneImg = getSceneImage(room.sceneImage.src);
    if (sceneImg) {
      ctx.drawImage(sceneImg, rx, ry, rw, rh);
      if (room.sceneImage.hideBottomRightBadges) {
        ctx.fillStyle = room.id === 'cinema_hall' ? '#320508' : '#000000';
        ctx.fillRect(rx + rw - 156, ry + rh - 52, 156, 52);
      }
    } else {
      ctx.fillStyle = room.ambientTop;
      ctx.fillRect(rx, ry, rw, rh);
    }

    // Subtle interactive / walkable hover cursor cue on copy-paste room
    if (
      hoverTile &&
      hoverTile.x >= 0 &&
      hoverTile.y >= 0 &&
      hoverTile.x < room.width &&
      hoverTile.y < room.height
    ) {
      const hoveredProp = room.props.find(
        (p) => p.x === hoverTile.x && p.y === hoverTile.y && (p.interactAction || p.sittable)
      );
      const tileType = room.tiles[hoverTile.y]?.[hoverTile.x];
      if (hoveredProp || (tileType && tileType !== 'void' && tileType !== 'water')) {
        const { x: hx, y: hy } = gridToScreen(hoverTile.x, hoverTile.y, room);
        ctx.beginPath();
        ctx.ellipse(hx, hy + 2, 16, 8, 0, 0, Math.PI * 2);
        ctx.fillStyle = hoveredProp ? 'rgba(251, 191, 36, 0.28)' : 'rgba(255, 255, 255, 0.18)';
        ctx.fill();
        ctx.strokeStyle = hoveredProp ? 'rgba(251, 191, 36, 0.85)' : 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        if (hoveredProp?.label) {
          ctx.save();
          ctx.font = '700 11px Tajawal, sans-serif';
          const tw = ctx.measureText(hoveredProp.label).width;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.beginPath();
          ctx.roundRect(hx - tw / 2 - 8, hy - 34, tw + 16, 20, 7);
          ctx.fill();
          ctx.fillStyle = '#FEF3C7';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(hoveredProp.label, hx, hy - 24);
          ctx.restore();
        }
      }
    }
  } else {
    // 2. Continuous organic sea ocean base + Walls
    drawContinuousSeaWater(ctx, room, time);
    drawRoomWalls(ctx, room, apartmentTheme);

    // 3. Natural continuous floors + static shoreline/boardwalk + gentle water surf
    for (let y = 0; y < room.height; y++) {
      for (let x = 0; x < room.width; x++) {
        drawTile(ctx, room, x, y, room.tiles[y][x], time, apartmentTheme);
      }
    }
    drawContinuousShorelineOverlay(ctx, room, time);

    // 4. Soft organic hover / placement indicator
    if (hoverTile && hoverTile.x >= 0 && hoverTile.y >= 0 && hoverTile.x < room.width && hoverTile.y < room.height) {
      const { x: hx, y: hy } = gridToScreen(hoverTile.x, hoverTile.y, room);
      if (decorateItem) {
        drawIsoDiamond(ctx, hx, hy);
        ctx.fillStyle = decorateItem.valid ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)';
        ctx.fill();
        ctx.strokeStyle = decorateItem.valid ? '#10B981' : '#EF4444';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(hx, hy, 18, 9, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  // 5. Depth-sorted entities (props in iso mode, NPCs, players)
  type DrawEntity = {
    depth: number;
    draw: () => void;
  };
  const entities: DrawEntity[] = [];

  if (!isOrtho) {
    const allProps = [...room.props, ...extraProps];
    for (const prop of allProps) {
      const isFlatRug = prop.type === 'rug_persian' || prop.type === 'portal_sign';
      entities.push({
        depth: prop.x + prop.y + (isFlatRug ? -0.45 : 0),
        draw: () => drawProp(ctx, prop, time, jukeboxOn),
      });
    }
  }

  for (const npc of room.npcs) {
    const { x: px, y: py } = gridToScreen(npc.x, npc.y, room);
    entities.push({
      depth: isOrtho ? py : npc.x + npc.y + 0.1,
      draw: () => {
        if (npc.action === 'fisher') {
          drawCaptainFishermanAt(ctx, px, py, time, 0.94, true, true);
        } else {
          drawAvatarAt(ctx, px, py, npc.avatar, 'idle', npc.direction, time, 0.88);
        }

        // NPC Name + Role label
        ctx.save();
        ctx.font = '700 11px Tajawal, sans-serif';
        const nw = ctx.measureText(npc.name).width;
        ctx.fillStyle = 'rgba(217, 119, 6, 0.92)';
        ctx.beginPath();
        ctx.roundRect(px - nw / 2 - 7, py + 8, nw + 14, 18, 5);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(npc.name, px, py + 17);
        ctx.restore();
      },
    });
  }

  const avatarScale = room.id === 'cinema_hall' ? 0.68 : isOrtho ? 0.82 : 0.88;
  for (const player of players) {
    const { x: px, y: py } = gridToScreen(player.x, player.y, room);
    entities.push({
      depth: isOrtho ? py + 1 : player.x + player.y + 0.15,
      draw: () => {
        drawAvatarAt(
          ctx,
          px,
          py,
          player.avatar,
          player.pose,
          player.direction,
          time,
          avatarScale,
          player.holdingRod || 'none',
          Boolean(player.holdingPopcorn)
        );

        // Floating emote or mood emoji above head
        const moodDef =
          player.mood && player.mood !== 'none'
            ? MOOD_CATALOG.find((m) => m.id === player.mood)
            : undefined;
        const activeEmote =
          player.emote && (!player.emoteUntil || player.emoteUntil > Date.now())
            ? player.emote
            : player.pose === 'sleep'
              ? '💤'
              : undefined;
        const overheadSymbol = activeEmote || moodDef?.emoji;
        if (overheadSymbol) {
          ctx.save();
          ctx.font = '20px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const floatOffset = Math.sin(time * 0.004) * 2.5;
          ctx.fillText(overheadSymbol, px, py - (isOrtho ? 78 : 92) + floatOffset);
          ctx.restore();
        }
      },
    });
  }

  entities.sort((a, b) => a.depth - b.depth);
  for (const e of entities) {
    e.draw();
  }

  // 6. Floating Speech Bubbles (always rendered on top of characters)
  const now = Date.now();
  const latestByPlayer = new Map<string, ChatBubble[]>();
  for (const b of bubbles) {
    if (b.roomId !== room.id) continue;
    if (now - b.timestamp > 6500) continue;
    const list = latestByPlayer.get(b.playerId) || [];
    list.push(b);
    latestByPlayer.set(b.playerId, list.slice(-2));
  }

  for (const player of players) {
    const pBubbles = latestByPlayer.get(player.id);
    if (!pBubbles || pBubbles.length === 0) continue;
    const { x: px, y: py } = gridToScreen(player.x, player.y, room);
    let offsetY = py - (isOrtho ? 76 : 90);
    for (let i = pBubbles.length - 1; i >= 0; i--) {
      const b = pBubbles[i];
      const age = now - b.timestamp;
      const alpha = age > 5500 ? Math.max(0, 1 - (age - 5500) / 1000) : 1;
      drawSpeechBubble(ctx, px, offsetY, b.text, alpha);
      offsetY -= 42;
    }
  }

  ctx.restore();
}
