import { echec, succes, type Resultat } from '../resultat.ts';

/**
 * Notation des dés : `NdX` (N dés à X faces), `±M` (valeur fixe), plusieurs termes enchaînés
 * (`1d8+4+1d6`), et « garder les meilleurs ou les pires » (`2d20kh1`, `4d6kh3`, `2d20kl1`).
 * `d20` vaut `1d20`, `d%` vaut `d100`. Les majuscules et les espaces autour des signes sont tolérés.
 *
 * Arrivent avec Fate et Basic Roleplaying (v1.5) : `4dF`, dés qui explosent, réserves en succès.
 */

/** Garder les `nombre` meilleurs (`haut`) ou pires (`bas`) dés d'un groupe. */
export interface Garder {
  readonly sens: 'haut' | 'bas';
  readonly nombre: number;
}

export interface TermeDes {
  readonly type: 'des';
  readonly signe: 1 | -1;
  readonly nombre: number;
  readonly faces: number;
  readonly garder?: Garder;
}

export interface TermeFixe {
  readonly type: 'fixe';
  /** Valeur avec son signe. */
  readonly valeur: number;
}

export type Terme = TermeDes | TermeFixe;

/** Une expression de dés analysée, prête à être lancée ou affichée. */
export interface ExpressionDes {
  readonly termes: readonly Terme[];
}

/** Limites contre les saisies absurdes ou abusives. */
export const LIMITES_DES = { nombre: 100, faces: 1000, fixe: 100_000 } as const;

const TERME = /^([+-]?)(?:(\d*)d(\d+|%)(?:k([hl])(\d+))?|(\d+))/;

/** Analyse une notation de dés. Renvoie une erreur lisible si elle est invalide. */
export function analyserDes(notation: string): Resultat<ExpressionDes> {
  const brut = notation.trim().toLowerCase();
  if (brut === '') return echec('La formule de dés est vide.');
  // Une espace n'est permise qu'autour d'un signe : « 1d8 4 » ne doit pas devenir « 1d84 ».
  const collee = /[\w%]\s+[\w%]/.exec(brut);
  if (collee) return echec(`Formule de dés incompréhensible près de « ${collee[0]} ».`);
  const texte = brut.replace(/\s+/g, '');

  const termes: Terme[] = [];
  let reste = texte;
  while (reste !== '') {
    const trouve = TERME.exec(reste);
    const premier = termes.length === 0;
    if (!trouve || (!premier && trouve[1] === '')) {
      return echec(`Formule de dés incompréhensible près de « ${reste} ».`);
    }
    const [lu, signeTexte, nombreTexte, facesTexte, sensGarder, nombreGarder, fixeTexte] = trouve;
    const signe = signeTexte === '-' ? -1 : 1;

    if (fixeTexte !== undefined) {
      const valeur = Number(fixeTexte);
      if (valeur > LIMITES_DES.fixe) return echec(`La valeur ${valeur} est trop grande.`);
      termes.push({ type: 'fixe', valeur: signe * valeur });
    } else {
      const nombre = nombreTexte === '' || nombreTexte === undefined ? 1 : Number(nombreTexte);
      const faces = facesTexte === '%' ? 100 : Number(facesTexte);
      if (nombre < 1 || nombre > LIMITES_DES.nombre) {
        return echec(`Le nombre de dés doit aller de 1 à ${LIMITES_DES.nombre}.`);
      }
      if (faces < 2 || faces > LIMITES_DES.faces) {
        return echec(`Un dé doit avoir de 2 à ${LIMITES_DES.faces} faces.`);
      }
      const terme: TermeDes = { type: 'des', signe, nombre, faces };
      if (sensGarder !== undefined) {
        const garde = Number(nombreGarder);
        if (garde < 1 || garde > nombre) {
          return echec(`On ne peut garder que de 1 à ${nombre} dés sur ${nombre}d${faces}.`);
        }
        termes.push({
          ...terme,
          garder: { sens: sensGarder === 'h' ? 'haut' : 'bas', nombre: garde },
        });
      } else {
        termes.push(terme);
      }
    }
    reste = reste.slice(lu.length);
  }
  return succes({ termes });
}

/** Réécrit une expression sous sa forme normale (`1d8+4`, `2d20kh1-1`). */
export function ecrireDes(expression: ExpressionDes): string {
  return expression.termes
    .map((terme, index) => {
      const corps =
        terme.type === 'fixe'
          ? String(Math.abs(terme.valeur))
          : `${terme.nombre}d${terme.faces}${
              terme.garder
                ? `k${terme.garder.sens === 'haut' ? 'h' : 'l'}${terme.garder.nombre}`
                : ''
            }`;
      const negatif = terme.type === 'fixe' ? terme.valeur < 0 : terme.signe < 0;
      if (negatif) return `-${corps}`;
      return index === 0 ? corps : `+${corps}`;
    })
    .join('');
}
