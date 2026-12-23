/** Tarihî ve genel camiler */
import type { Simge } from '../motor/kurucu';
import { AYASOFYA } from './ayasofya';
import { MAHALLE } from './mahalle-cami';
import { ORTAKOY } from './ortakoy';
import { CAMLICA, SULEYMANIYE, YENICAMI } from './selatin';
import { SULTANAHMET } from './sultanahmet';

export const CAMILER: Simge[] = [ORTAKOY, AYASOFYA, SULTANAHMET, SULEYMANIYE, YENICAMI, CAMLICA, ...MAHALLE];
