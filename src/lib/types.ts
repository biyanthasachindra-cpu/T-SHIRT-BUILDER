import { FONT_NAMES } from './fonts';

export type Side = 'outside' | 'inside';
export type Unit = 'mm' | 'cm' | 'in';
export type ViewMode = 'pattern' | 'split' | '3d';
export type Tool = 'select' | 'hand';
export type ShapeKind = 'rect' | 'rounded' | 'circle' | 'triangle' | 'star' | 'heart' | 'line' | 'diamond';

export interface GradientStop { pos: number; color: string } // pos 0..1
export interface Gradient {
  type: 'linear' | 'radial' | 'angle';
  angle: number; // degrees, used by linear and angle (conic) gradients
  stops: GradientStop[]; // 2..5 stops
}
export interface Crop { l: number; r: number; t: number; b: number } // fractions removed per edge (0..0.9)

export interface Layer {
  id: string;
  kind: 'image' | 'text' | 'shape';
  name: string;
  side: Side;
  visible: boolean;
  x: number; // layout cm (centre)
  y: number;
  w: number; // cm
  h: number;
  rot: number; // degrees
  opacity: number;
  flipX?: boolean;
  src?: string; // image dataURL
  text?: string;
  font?: string;
  size?: number; // cm
  color?: string;
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  outline?: number;
  shape?: ShapeKind;
  fill?: string;
  stroke?: string;
  strokeW?: number;
  // --- extended artwork properties ---
  letterSpacing?: number; // em fraction (0 = normal)
  lineHeight?: number; // multiplier of font size (default 1.18)
  grad?: Gradient | null; // gradient fill for text and shapes
  dashed?: boolean; // dashed outline / border
  invert?: boolean; // image colour inversion
  hue?: number; // image hue rotation, degrees
  sat?: number; // image saturation, percent (100 = normal)
  tint?: string | null; // image colour fill (keeps transparency)
  crop?: Crop | null; // image crop
  halftone?: boolean; // halftone dot effect on an image layer
  wrap?: boolean; // artwork continues across seams (not clipped to one piece)
  base?: string; // original image before vectorize/upscale
  vector?: boolean; // image was vectorized (traced to SVG, then re-rendered)
  upscale?: number; // resample factor applied to the image (1 = none)
}

export interface Settings {
  // design
  fabricColor: string;
  colorMode: 'solid' | 'gradient';
  color2: string;
  gradAngle: number;
  wash: string;
  material: string;
  ao: boolean;
  wrinklesOn: boolean;
  wrinkles: number;
  texture: number;
  knit: number;
  brightness: number;
  contrast: number;
  keyOn: boolean;
  keyIntensity: number;
  keyAzimuth: number;
  keyElevation: number;
  keySoft: number;
  keyColor: string;
  // scene
  hdri: boolean;
  hdriIntensity: number;
  hdriRotation: number;
  backdropOn: boolean;
  backdropShadow: boolean;
  backdropColor: string;
  backdropLight: string;
  invertLight: boolean;
  backdropBrightness: number;
  backdropContrast: number;
  hanger: boolean;
  /** 3D shape for catalogue garments: the pattern-built mesh (default) or the licensed realistic model */
  mesh3d: 'realistic' | 'pattern';
  hangerColor: string;
  neckLabel: boolean;
  labelShape: string;
  labelColor: string;
  autoRotate: boolean;
  markings: boolean;
}

export const DESIGN_KEYS: (keyof Settings)[] = [
  'fabricColor', 'colorMode', 'color2', 'gradAngle', 'wash', 'material', 'ao', 'wrinklesOn', 'wrinkles', 'texture',
  'knit', 'brightness', 'contrast', 'keyOn', 'keyIntensity', 'keyAzimuth', 'keyElevation', 'keySoft', 'keyColor',
];
export const SCENE_KEYS: (keyof Settings)[] = [
  'hdri', 'hdriIntensity', 'hdriRotation', 'backdropOn', 'backdropShadow', 'backdropColor', 'backdropLight',
  'invertLight', 'backdropBrightness', 'backdropContrast', 'hanger', 'hangerColor', 'neckLabel', 'labelShape', 'mesh3d',
  'labelColor', 'autoRotate', 'markings',
];

export const FACTORY: Settings = {
  fabricColor: '#4a7c59',
  colorMode: 'solid',
  color2: '#1f3d2b',
  gradAngle: 90,
  wash: 'None',
  material: 'Cotton',
  ao: true,
  wrinklesOn: true,
  wrinkles: 0.5,
  texture: 0.5,
  knit: 3,
  brightness: 1,
  contrast: 1,
  keyOn: true,
  keyIntensity: 1.6,
  keyAzimuth: -35,
  keyElevation: 40,
  keySoft: 0.6,
  keyColor: '#fff6ea',
  hdri: true,
  hdriIntensity: 1.15,
  hdriRotation: 38,
  backdropOn: true,
  backdropShadow: false,
  backdropColor: '#6f9a7b',
  backdropLight: 'Leaf shadows',
  invertLight: false,
  backdropBrightness: 1,
  backdropContrast: 1,
  hanger: true,
  mesh3d: 'pattern',
  hangerColor: '#f4f4f1',
  neckLabel: false,
  labelShape: 'Small woven',
  labelColor: '#f4f1ea',
  autoRotate: false,
  markings: true,
};

export interface Doc {
  garmentId: string;
  side: Side;
  layers: Layer[];
  settings: Settings;
}

export const MATERIALS: Record<string, { rough: number; sheen: number; bump: number; knit: number; label: string }> = {
  Cotton: { rough: 0.92, sheen: 0.6, bump: 1, knit: 1, label: 'Cotton' },
  'Heavy cotton': { rough: 0.95, sheen: 0.4, bump: 1.4, knit: 0.8, label: 'Heavy cotton' },
  Jersey: { rough: 0.85, sheen: 0.8, bump: 0.7, knit: 1.3, label: 'Jersey' },
  Fleece: { rough: 1, sheen: 1, bump: 1.6, knit: 0.6, label: 'Fleece' },
  Linen: { rough: 0.95, sheen: 0.3, bump: 1.2, knit: 0.5, label: 'Linen' },
  Polyester: { rough: 0.55, sheen: 0.3, bump: 0.4, knit: 1.6, label: 'Polyester' },
  Piqué: { rough: 0.9, sheen: 0.5, bump: 1.5, knit: 0.9, label: 'Piqué' },
  Rib: { rough: 0.9, sheen: 0.7, bump: 1.3, knit: 1.1, label: 'Rib' },
  Satin: { rough: 0.35, sheen: 1, bump: 0.1, knit: 2, label: 'Satin' },
};

export const WASHES = [
  'None', 'Stone wash', 'Acid wash', 'Vintage fade', 'Tie-dye', 'Speckle', 'Sun-faded', 'Snow wash', 'Garment dye', 'Oil spots', 'Grunge',
];

export const FONTS = FONT_NAMES;

export const BACKDROP_LIGHTS = [
  'None', 'Leaf shadows', 'Window blinds', 'Soft spotlight', 'Dappled light', 'Diagonal beams', 'Window frame', 'Palm fronds', 'Bokeh', 'Ripples',
];

export const LABEL_SHAPES = ['Small woven', 'Large woven', 'Printed tag', 'Satin loop'];
