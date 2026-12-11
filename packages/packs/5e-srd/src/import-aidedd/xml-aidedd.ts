/**
 * Lecture du XML exporté par le créateur de personnage d'aide-dd (format 0.8).
 *
 * Le fichier est plat : un élément `<creator>` qui contient des éléments simples
 * (`<className>Guerrier</className>`). Un petit lecteur suffit, sans DOM : le convertisseur
 * tourne aussi sous Node, pour les tests.
 */
import { echec, succes, type Resultat } from '@compagnon/moteur';

export const PAS_UN_EXPORT_AIDEDD =
  'Ce fichier n’est pas un export XML du créateur de personnage d’aide-dd.';

/** Les champs du fichier : nom de l'élément → texte, sans les espaces autour. */
export type ChampsAideDD = ReadonlyMap<string, string>;

const ENTITES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

/** Remplace les entités XML (`&amp;`, `&#039;`, `&#x27;`). */
export function decoderEntites(texte: string): string {
  return texte.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entite, code: string) => {
    if (code.startsWith('#x') || code.startsWith('#X'))
      return String.fromCodePoint(parseInt(code.slice(2), 16));
    if (code.startsWith('#')) return String.fromCodePoint(parseInt(code.slice(1), 10));
    return ENTITES[code.toLowerCase()] ?? entite;
  });
}

/** Lit le texte d'un export aide-dd. Refuse tout autre fichier avec un message clair. */
export function lireXmlAideDD(texte: string): Resultat<ChampsAideDD> {
  if (texte.startsWith('%PDF'))
    return echec(
      `${PAS_UN_EXPORT_AIDEDD} C’est un PDF : dans le créateur d’aide-dd, utilise l’export XML.`,
    );
  const corps = /<creator\s*>([\s\S]*)<\/creator\s*>/.exec(texte)?.[1];
  if (corps === undefined) return echec(PAS_UN_EXPORT_AIDEDD);

  const champs = new Map<string, string>();
  const element = /<([A-Za-z][\w-]*)\s*(?:\/>|>([\s\S]*?)<\/\1\s*>)/g;
  for (const [, nom, contenu = ''] of corps.matchAll(element)) {
    const brut = contenu.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1');
    champs.set(nom!, decoderEntites(brut).trim());
  }
  if (!champs.has('className') && !champs.has('class1')) return echec(PAS_UN_EXPORT_AIDEDD);
  return succes(champs);
}
