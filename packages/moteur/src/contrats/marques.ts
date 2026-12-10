/**
 * Garde-fou juridique : aucun nom de jeu protégé dans les noms affichés.
 * La formule descriptive « compatible avec la 5e édition (règles 2024) » reste permise.
 */
const MARQUES_INTERDITES: readonly RegExp[] = [
  /d\s*&\s*d/i,
  /dungeons?\s*(&|and|et)\s*dragons?/i,
  /donjons?\s*(&|and|et)\s*dragons?/i,
  /star\s*wars/i,
  /cyberpunk\s*red/i,
];

/** Renvoie les marques protégées trouvées dans un texte (vide si le texte est sûr). */
export function marquesTrouvees(texte: string): string[] {
  return MARQUES_INTERDITES.flatMap((motif) => {
    const trouve = motif.exec(texte);
    return trouve ? [trouve[0]] : [];
  });
}
