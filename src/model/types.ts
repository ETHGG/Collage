export interface Crop { zoom: number; fx: number; fy: number; rot: 0 | 90 | 180 | 270; flip: boolean }
export interface Adjust { filter: string; brightness: number; contrast: number; saturation: number }

export interface Leaf { t: 'leaf'; id: string; photo: string | null; pinned: boolean; crop: Crop; adjust: Adjust }
export interface Split { t: 'split'; id: string; dir: 'row' | 'col'; ratios: number[]; kids: Node[] }
export type Node = Leaf | Split;

export interface PhotoInfo { id: string; w: number; h: number; fx: number; fy: number }
export interface Format { key: string; w: number; h: number }

export type Style = 'auto' | 'grid' | 'mixed' | 'hero' | 'rows' | 'columns';

export interface TextItem {
  id: string; text: string; x: number; y: number; size: number;
  color: string; font: string; align: 'left' | 'center' | 'right';
}

export interface Look {
  gap: number; margin: number; radius: number;
  background: { type: 'color'; color: string } | { type: 'blur'; photo: string } | { type: 'texture'; name: string };
}

export interface Project {
  schema: 1;
  id: string;
  name: string;
  mode: 'random' | 'manual';
  format: Format;
  style: Style;
  seed: number;
  edited: boolean;
  tree: Node;
  photos: PhotoInfo[];
  look: Look;
  texts: TextItem[];
  created: number;
  updated: number;
}

export const newCrop = (p?: PhotoInfo): Crop => ({ zoom: 1, fx: p?.fx ?? 0.5, fy: p?.fy ?? 0.45, rot: 0, flip: false });
export const newAdjust = (): Adjust => ({ filter: 'original', brightness: 0, contrast: 0, saturation: 0 });
export const defaultLook = (): Look => ({ gap: 0.014, margin: 0.014, radius: 0, background: { type: 'color', color: '#ffffff' } });

export const FORMATS: (Format & { label: string })[] = [
  { key: '1:1', label: '1:1', w: 1, h: 1 },
  { key: '4:5', label: '4:5 Post', w: 4, h: 5 },
  { key: '9:16', label: '9:16 Story', w: 9, h: 16 },
  { key: 'iphone', label: 'iPhone', w: 1170, h: 2532 },
  { key: '3:4', label: '3:4', w: 3, h: 4 },
  { key: '4:3', label: '4:3', w: 4, h: 3 },
  { key: '2:3', label: '2:3', w: 2, h: 3 },
  { key: '3:2', label: '3:2', w: 3, h: 2 },
  { key: '16:9', label: '16:9', w: 16, h: 9 },
  { key: 'a4p', label: 'A4 hoch', w: 210, h: 297 },
  { key: 'a4l', label: 'A4 quer', w: 297, h: 210 },
];
