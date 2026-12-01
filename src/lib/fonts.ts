// Font catalogue shown in the Text inspector. Latin subsets of the @fontsource packages are bundled
// so text renders identically in the editor, the 3D preview and exports.
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/montserrat/latin-400.css';
import '@fontsource/montserrat/latin-700.css';
import '@fontsource/onest/latin-400.css';
import '@fontsource/onest/latin-700.css';
import '@fontsource/unbounded/latin-400.css';
import '@fontsource/unbounded/latin-700.css';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-700.css';
import '@fontsource/rubik/latin-400.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/raleway/latin-400.css';
import '@fontsource/raleway/latin-700.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/jost/latin-400.css';
import '@fontsource/jost/latin-700.css';
import '@fontsource/exo-2/latin-400.css';
import '@fontsource/exo-2/latin-700.css';
import '@fontsource/roboto-condensed/latin-400.css';
import '@fontsource/roboto-condensed/latin-700.css';
import '@fontsource/oswald/latin-400.css';
import '@fontsource/oswald/latin-700.css';
import '@fontsource/alumni-sans/latin-400.css';
import '@fontsource/alumni-sans/latin-700.css';
import '@fontsource/bebas-neue/latin-400.css';
import '@fontsource/anton/latin-400.css';
import '@fontsource/archivo-black/latin-400.css';
import '@fontsource/russo-one/latin-400.css';
import '@fontsource/rubik-mono-one/latin-400.css';
import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/tektur/latin-400.css';
import '@fontsource/tektur/latin-700.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/comfortaa/latin-400.css';
import '@fontsource/comfortaa/latin-700.css';
import '@fontsource/pt-serif/latin-400.css';
import '@fontsource/pt-serif/latin-700.css';
import '@fontsource/playfair-display/latin-400.css';
import '@fontsource/playfair-display/latin-700.css';
import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/permanent-marker/latin-400.css';
import '@fontsource/caveat/latin-400.css';
import '@fontsource/caveat/latin-700.css';
import '@fontsource/amatic-sc/latin-400.css';
import '@fontsource/amatic-sc/latin-700.css';
import '@fontsource/lobster/latin-400.css';
import '@fontsource/pacifico/latin-400.css';
import '@fontsource/unifrakturmaguntia/latin-400.css';
import '@fontsource/unifrakturcook/latin-700.css';
import '@fontsource/pirata-one/latin-400.css';
import '@fontsource/grenze-gotisch/latin-400.css';
import '@fontsource/grenze-gotisch/latin-700.css';
import '@fontsource/texturina/latin-400.css';
import '@fontsource/texturina/latin-700.css';
import '@fontsource/new-rocker/latin-400.css';
import '@fontsource/jacquard-24/latin-400.css';
import '@fontsource/germania-one/latin-400.css';

export interface FontDef { name: string; weights: number[] }

export const FONT_CATALOG: FontDef[] = [
  { name: "Inter", weights: [400,700] },
  { name: "Montserrat", weights: [400,700] },
  { name: "Onest", weights: [400,700] },
  { name: "Unbounded", weights: [400,700] },
  { name: "Manrope", weights: [400,700] },
  { name: "Rubik", weights: [400,700] },
  { name: "Raleway", weights: [400,700] },
  { name: "Nunito", weights: [400,700] },
  { name: "Jost", weights: [400,700] },
  { name: "Exo 2", weights: [400,700] },
  { name: "Roboto Condensed", weights: [400,700] },
  { name: "Oswald", weights: [400,700] },
  { name: "Alumni Sans", weights: [400,700] },
  { name: "Bebas Neue", weights: [400] },
  { name: "Anton", weights: [400] },
  { name: "Archivo Black", weights: [400] },
  { name: "Russo One", weights: [400] },
  { name: "Rubik Mono One", weights: [400] },
  { name: "Dela Gothic One", weights: [400] },
  { name: "Tektur", weights: [400,700] },
  { name: "Press Start 2P", weights: [400] },
  { name: "Comfortaa", weights: [400,700] },
  { name: "PT Serif", weights: [400,700] },
  { name: "Playfair Display", weights: [400,700] },
  { name: "Cormorant Garamond", weights: [400,700] },
  { name: "Permanent Marker", weights: [400] },
  { name: "Caveat", weights: [400,700] },
  { name: "Amatic SC", weights: [400,700] },
  { name: "Lobster", weights: [400] },
  { name: "Pacifico", weights: [400] },
  { name: "UnifrakturMaguntia", weights: [400] },
  { name: "UnifrakturCook", weights: [700] },
  { name: "Pirata One", weights: [400] },
  { name: "Grenze Gotisch", weights: [400,700] },
  { name: "Texturina", weights: [400,700] },
  { name: "New Rocker", weights: [400] },
  { name: "Jacquard 24", weights: [400] },
  { name: "Germania One", weights: [400] },
];

export const FONT_NAMES = FONT_CATALOG.map((f) => f.name);

/** Resolves once the font is available to canvas text. */
export function ensureFont(name: string, bold = false): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  return document.fonts.load(`${bold ? 700 : 400} 40px "${name}"`).then(() => undefined, () => undefined);
}
