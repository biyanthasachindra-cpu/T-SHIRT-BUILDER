// Realistic garment models bundled with the app (see src/assets/models/ATTRIBUTION.md).
import tshirtMit from '../assets/models/tshirt-mit.glb?url';
import tshirtCc0 from '../assets/models/tshirt-cc0.glb?url';
import shirtCc0 from '../assets/models/shirt-cc0.glb?url';
import hoodieCc0 from '../assets/models/hoodie-cc0.glb?url';
import jacketCc0 from '../assets/models/jacket-cc0.glb?url';
import trenchcoatCc0 from '../assets/models/trenchcoat-cc0.glb?url';
import jeansCc0 from '../assets/models/jeans-cc0.glb?url';
import shortsCc0 from '../assets/models/shorts-cc0.glb?url';
import dressCc0 from '../assets/models/dress-cc0.glb?url';
import skirtCc0 from '../assets/models/skirt-cc0.glb?url';
import shirtParzival from '../assets/models/shirt-parzival.glb?url';
import suitSiddu from '../assets/models/suit-siddu.glb?url';
import tshirtPoly from '../assets/models/tshirt-poly.glb?url';
import lsPoly from '../assets/models/ls-poly.glb?url';
import tankPoly from '../assets/models/tank-poly.glb?url';
import hoodieCb from '../assets/models/hoodie-criticberlin.glb?url';
import ccBoots from '../assets/models/cc-boots.glb?url';
import ccShoes from '../assets/models/cc-shoes.glb?url';
import ccBra from '../assets/models/cc-bra.glb?url';
import ccBriefs from '../assets/models/cc-briefs.glb?url';
import ccPanties from '../assets/models/cc-panties.glb?url';

export const MODEL_URLS: Record<string, string> = {
  'tshirt-mit': tshirtMit,
  'tshirt-cc0': tshirtCc0,
  'shirt-cc0': shirtCc0,
  'hoodie-cc0': hoodieCc0,
  'jacket-cc0': jacketCc0,
  'trenchcoat-cc0': trenchcoatCc0,
  'jeans-cc0': jeansCc0,
  'shorts-cc0': shortsCc0,
  'dress-cc0': dressCc0,
  'skirt-cc0': skirtCc0,
  'shirt-parzival': shirtParzival,
  'suit-siddu': suitSiddu,
  'tshirt-poly': tshirtPoly,
  'ls-poly': lsPoly,
  'tank-poly': tankPoly,
  'hoodie-criticberlin': hoodieCb,
  'cc-boots': ccBoots,
  'cc-shoes': ccShoes,
  'cc-bra': ccBra,
  'cc-briefs': ccBriefs,
  'cc-panties': ccPanties,
};

/** Licensed realistic model used for a catalogue garment (by its 2D pattern kind). Approximate where no exact match exists. */
export function realisticModelFor(kind: string): string | undefined {
  switch (kind) {
    case 'tee-crew': case 'tee-women': case 'tee-crop': case 'tee-kids': case 'tee-boxy': case 'tank': return 'tshirt-cc0';
    case 'tee-over': case 'tee-v': return 'tshirt-mit';
    case 'long': case 'long-v': case 'polo': case 'sweat': return 'shirt-cc0';
    case 'hoodie': return 'hoodie-cc0';
    case 'pants': case 'joggers': return 'jeans-cc0';
    case 'shorts': return 'shorts-cc0';
    default: return undefined;
  }
}
