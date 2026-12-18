import type { Direction, RoomDefinition, RoomProp } from '../types/game';

export const TILE_W = 64;
export const TILE_H = 32;

export function gridToScreen(
  gx: number,
  gy: number,
  room?: RoomDefinition
): { x: number; y: number } {
  if (room?.projection === 'ortho' && room.sceneImage) {
    const { x, y, w, h } = room.sceneImage.worldRect;
    return {
      x: x + ((gx + 0.5) / room.width) * w,
      y: y + ((gy + 0.5) / room.height) * h,
    };
  }
  return {
    x: (gx - gy) * (TILE_W / 2),
    y: (gx + gy) * (TILE_H / 2),
  };
}

export function screenToGrid(
  sx: number,
  sy: number,
  room?: RoomDefinition
): { x: number; y: number } {
  if (room?.projection === 'ortho' && room.sceneImage) {
    const { x, y, w, h } = room.sceneImage.worldRect;
    return {
      x: Math.floor(((sx - x) / w) * room.width),
      y: Math.floor(((sy - y) / h) * room.height),
    };
  }
  const gx = (sx / (TILE_W / 2) + sy / (TILE_H / 2)) / 2;
  const gy = (sy / (TILE_H / 2) - sx / (TILE_W / 2)) / 2;
  return {
    x: Math.floor(gx + 0.5),
    y: Math.floor(gy + 0.5),
  };
}

export function getDirection(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  room?: RoomDefinition
): Direction {
  const dx = toX - fromX;
  const dy = toY - fromY;
  if (room?.projection === 'ortho') {
    if (dy < 0) return dx >= 0 ? 'NE' : 'NW';
    return dx >= 0 ? 'SE' : 'SW';
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'SE' : 'NW';
  }
  return dy >= 0 ? 'SW' : 'NE';
}

export function isTileWalkable(
  room: RoomDefinition,
  x: number,
  y: number,
  extraProps: RoomProp[] = [],
  allowSeatTile = false
): boolean {
  if (x < 0 || y < 0 || x >= room.width || y >= room.height) return false;
  const tile = room.tiles[y]?.[x];
  if (!tile || tile === 'water' || tile === 'void') return false;
  if (room.id === 'boulevard' && x <= 6 && y >= 11 && tile === 'grass') return false;

  const allProps = [...room.props, ...extraProps];
  for (const prop of allProps) {
    if (prop.x === x && prop.y === y) {
      if (prop.walkable) continue;
      if (allowSeatTile && prop.sittable) continue;
      if (prop.interactAction?.type === 'portal') continue;
      return false;
    }
  }

  for (const npc of room.npcs) {
    if (npc.x === x && npc.y === y) return false;
  }

  return true;
}

export function findPath(
  room: RoomDefinition,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  extraProps: RoomProp[] = []
): { x: number; y: number }[] {
  const sx = Math.round(startX);
  const sy = Math.round(startY);
  const gx = Math.round(goalX);
  const gy = Math.round(goalY);

  if (sx === gx && sy === gy) return [];
  if (!isTileWalkable(room, gx, gy, extraProps, true)) return [];

  const key = (x: number, y: number) => `${x},${y}`;
  const open: { x: number; y: number; g: number; f: number }[] = [
    { x: sx, y: sy, g: 0, f: Math.abs(gx - sx) + Math.abs(gy - sy) },
  ];
  const cameFrom = new Map<string, { x: number; y: number }>();
  const gScore = new Map<string, number>([[key(sx, sy), 0]]);
  const closed = new Set<string>();

  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  let iterations = 0;
  while (open.length > 0 && iterations < 2400) {
    iterations++;
    open.sort((a, b) => a.f - b.f);
    const current = open.shift()!;
    const ck = key(current.x, current.y);

    if (current.x === gx && current.y === gy) {
      const path: { x: number; y: number }[] = [];
      let curr: { x: number; y: number } | undefined = { x: gx, y: gy };
      while (curr && !(curr.x === sx && curr.y === sy)) {
        path.unshift(curr);
        curr = cameFrom.get(key(curr.x, curr.y));
      }
      return path;
    }

    closed.add(ck);

    for (const { dx, dy } of dirs) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;

      const isGoal = nx === gx && ny === gy;
      if (!isTileWalkable(room, nx, ny, extraProps, isGoal)) continue;

      const tentativeG = current.g + 1;
      const prevG = gScore.get(nk);
      if (prevG === undefined || tentativeG < prevG) {
        cameFrom.set(nk, { x: current.x, y: current.y });
        gScore.set(nk, tentativeG);
        open.push({
          x: nx,
          y: ny,
          g: tentativeG,
          f: tentativeG + Math.abs(gx - nx) + Math.abs(gy - ny),
        });
      }
    }
  }

  return [];
}
