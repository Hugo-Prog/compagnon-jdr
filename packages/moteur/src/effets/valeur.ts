/**
 * Lecture de la valeur d'un changement : un nombre, une formule (« @prof », « max(1, @mod) »),
 * des dés (« 1d4 », « -1d4 », « 1d8[radiant] ») ou un mot (« fire » pour une résistance).
 */

export type ValeurLue =
  | { readonly genre: 'nombre'; readonly n: number }
  | { readonly genre: 'formule'; readonly formule: string }
  | {
      readonly genre: 'des';
      readonly signe: 1 | -1;
      /** Notation sans signe ni type : « 1d4 », « 2d6+1 ». */
      readonly des: string;
      /** Type de dégâts entre crochets, s'il y en a un. */
      readonly type?: string;
    }
  | { readonly genre: 'mot'; readonly mot: string };

const NOMBRE = /^[+-]?\s*\d+(?:[.,]\d+)?$/;
const DES = /^([+-])?\s*(\d*d\d+(?:\s*[+-]\s*\d+)?)\s*(?:\[([^\]]+)\])?$/i;

/** Classe une valeur de changement. Une chaîne vide vaut 0. */
export function lireValeur(valeur: number | string): ValeurLue {
  if (typeof valeur === 'number') return { genre: 'nombre', n: valeur };
  const v = valeur.trim();
  if (v === '') return { genre: 'nombre', n: 0 };
  if (NOMBRE.test(v)) return { genre: 'nombre', n: Number(v.replace(/\s/g, '').replace(',', '.')) };
  const des = DES.exec(v);
  if (des) {
    const lu = {
      genre: 'des' as const,
      signe: des[1] === '-' ? (-1 as const) : (1 as const),
      des: des[2]!.replace(/\s/g, ''),
    };
    return des[3] ? { ...lu, type: des[3].trim() } : lu;
  }
  if (/^[a-z][\w-]*$/i.test(v)) return { genre: 'mot', mot: v };
  return { genre: 'formule', formule: v.replace(/^\+\s*/, '') };
}
