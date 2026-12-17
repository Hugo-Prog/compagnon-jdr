/**
 * Le contenu des packs perso tel que les autres cas d'usage le voient : le fichier importé,
 * avec les textes que l'utilisateur a collés dans l'appli (page « Contenu du pack »).
 *
 * Les textes collés vivent dans la même ligne que le fichier, sur l'appareil : ils survivent
 * à un réimport du même pack, et le système les replace dans une copie du fichier.
 */
import type { PacksPersoDuSysteme } from '@compagnon/moteur';
import type { CatalogueSystemes } from '../ports/catalogue-systemes.ts';
import type { LignePackPerso } from '../ports/depot-packs-perso.ts';

/** Ce qu'on lit d'une ligne stockée, sans faire confiance à sa forme. */
export type LignePackPersoLue = Partial<LignePackPerso> | null | undefined;

/** Les textes collés d'une ligne, s'ils ont la bonne forme ; sinon aucun. */
export function textesDe(ligne: LignePackPersoLue): Readonly<Record<string, string>> {
  const textes = ligne?.textes;
  if (typeof textes !== 'object' || textes === null) return {};
  return Object.fromEntries(
    Object.entries(textes).filter((e): e is [string, string] => typeof e[1] === 'string'),
  );
}

/** Le fichier d'une ligne, textes collés compris quand le système sait les replacer. */
export function contenuAvecTextes(
  ligne: LignePackPersoLue,
  packs: PacksPersoDuSysteme | undefined,
): unknown {
  const textes = textesDe(ligne);
  if (!packs?.appliquerTextes || Object.keys(textes).length === 0) return ligne?.contenu;
  return packs.appliquerTextes(ligne?.contenu, textes);
}

/** Les fichiers des packs perso d'un système, textes collés compris. */
export function contenusPacksPerso(
  lignes: readonly unknown[],
  systeme: string,
  catalogue: CatalogueSystemes,
): unknown[] {
  const packs = catalogue.lister().find((s) => s.manifeste.id === systeme)?.packsPerso;
  return lignes
    .map((ligne) => ligne as LignePackPersoLue)
    .filter((ligne) => ligne?.systeme === systeme)
    .map((ligne) => contenuAvecTextes(ligne, packs));
}
