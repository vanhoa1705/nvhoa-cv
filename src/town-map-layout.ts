export const MAP_WIDTH = 1197;
export const MAP_HEIGHT = 1315;
export const PLAYER_SIZE = 36;

export interface MapPoint {
  x: number;
  y: number;
}

export interface MapBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MapLayoutEntry {
  box: MapBox;
  sign: MapPoint;
  anchor: MapPoint;
}

export const MAP_LAYOUT: Record<string, MapLayoutEntry> = {
  flynk: { box: { x: 510, y: 100, w: 190, h: 150 }, sign: { x: 605, y: 82 }, anchor: { x: 605, y: 175 } },
  relia: { box: { x: 745, y: 80, w: 180, h: 130 }, sign: { x: 835, y: 48 }, anchor: { x: 835, y: 145 } },
  goldeneye: { box: { x: 945, y: 80, w: 185, h: 130 }, sign: { x: 1037, y: 76 }, anchor: { x: 1037, y: 145 } },
  unibiz: { box: { x: 280, y: 50, w: 150, h: 100 }, sign: { x: 355, y: 32 }, anchor: { x: 355, y: 100 } },
  summary: { box: { x: 340, y: 620, w: 170, h: 130 }, sign: { x: 425, y: 602 }, anchor: { x: 425, y: 685 } },
  skills: { box: { x: 350, y: 880, w: 180, h: 120 }, sign: { x: 440, y: 862 }, anchor: { x: 440, y: 940 } },
  contact: { box: { x: 560, y: 890, w: 120, h: 110 }, sign: { x: 620, y: 872 }, anchor: { x: 620, y: 945 } },
  education: { box: { x: 890, y: 590, w: 250, h: 170 }, sign: { x: 1015, y: 572 }, anchor: { x: 1015, y: 675 } }
};
