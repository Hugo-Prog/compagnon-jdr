/**
 * Les clés de changement que le pack 5e sait appliquer. Le moteur les traite comme des
 * étiquettes ; ici, chacune a un sens et un point d'application dans le calcul de la fiche.
 * Les clés viennent des données du SRD (normalisées par `scripts/build_srd.py`) et des états.
 */

export interface DefinitionCle {
  readonly motif: RegExp;
  readonly sens: string;
}

const CARAC = '(?:str|dex|con|int|wis|cha)';
const COMP = '(?:acr|ani|arc|ath|dec|his|ins|itm|inv|med|nat|prc|prf|per|rel|slt|ste|sur)';
const ATTAQUE = '(?:mw|rw|ms|rs)';

export const CLES_5E: readonly DefinitionCle[] = [
  { motif: /^ac$/, sens: 'bonus à la CA' },
  { motif: /^acBase$/, sens: 'CA de base sans armure (gardée si meilleure)' },
  { motif: /^acMin$/, sens: 'CA minimale' },
  { motif: /^hpMax$/, sens: 'PV maximum' },
  { motif: /^init$/, sens: 'bonus d’initiative' },
  { motif: /^speed$/, sens: 'bonus de vitesse (en pieds dans les données)' },
  { motif: /^speedMult$/, sens: 'multiplicateur de vitesse (0 : immobile)' },
  { motif: /^save$/, sens: 'bonus à toutes les sauvegardes' },
  { motif: new RegExp(`^save\\.${CARAC}$`), sens: 'bonus à une sauvegarde' },
  { motif: /^check$/, sens: 'bonus à tous les tests de caractéristique' },
  { motif: new RegExp(`^check\\.${CARAC}$`), sens: 'bonus aux tests d’une caractéristique' },
  { motif: new RegExp(`^skill\\.${COMP}$`), sens: 'bonus à une compétence' },
  {
    motif: new RegExp(`^atk\\.${ATTAQUE}$`),
    sens: 'bonus aux jets d’attaque (arme ou sort, mêlée ou distance)',
  },
  { motif: new RegExp(`^dmg\\.${ATTAQUE}$`), sens: 'dégâts en plus' },
  { motif: /^wpn$/, sens: 'bonus magique de l’arme (attaque et dégâts)' },
  { motif: /^wpnAtk$/, sens: 'bonus d’attaque de l’arme en mêlée' },
  { motif: /^crit$/, sens: 'seuil de coup critique' },
  { motif: /^mode\.atk$/, sens: 'avantage ou désavantage à tes attaques' },
  { motif: /^mode\.init$/, sens: 'avantage ou désavantage à l’initiative' },
  { motif: /^mode\.check$/, sens: 'avantage ou désavantage à tous tes tests de caractéristique' },
  {
    motif: new RegExp(`^mode\\.check\\.${CARAC}$`),
    sens: 'avantage ou désavantage aux tests d’une caractéristique',
  },
  {
    motif: new RegExp(`^mode\\.save\\.${CARAC}$`),
    sens: 'avantage ou désavantage à une sauvegarde',
  },
  { motif: /^mode\.death$/, sens: 'avantage ou désavantage aux jets contre la mort' },
  { motif: /^vs$/, sens: 'avantage ou désavantage des attaques qui te visent' },
  { motif: new RegExp(`^fail\\.save\\.${CARAC}$`), sens: 'échec automatique d’une sauvegarde' },
  { motif: /^incap$/, sens: 'neutralisé' },
  { motif: /^dr$/, sens: 'résistance à un type de dégâts' },
  { motif: /^di$/, sens: 'immunité à un type de dégâts' },
  { motif: /^ci$/, sens: 'immunité à un état' },
  { motif: /^move\.(?:fly|climb|swim|burrow)$/, sens: 'vitesse de déplacement spéciale' },
  {
    motif: /^sense\.(?:darkvision|blindsight|tremorsense|truesight)$/,
    sens: 'sens spécial (portée)',
  },
];

/** La définition d'une clé, ou undefined si le pack ne sait pas l'appliquer. */
export function definitionCle(cle: string): DefinitionCle | undefined {
  return CLES_5E.find((d) => d.motif.test(cle));
}

/** Une clé qui porte un avantage ou un désavantage, jamais un bonus chiffré. */
export function estCleDeMode(cle: string): boolean {
  return cle === 'vs' || cle.startsWith('mode.');
}
