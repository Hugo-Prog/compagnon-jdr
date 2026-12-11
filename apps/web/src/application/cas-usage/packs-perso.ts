import {
  echec,
  lireEnveloppePackPerso,
  succes,
  type PackPersoLu,
  type Resultat,
} from '@compagnon/moteur';
import type { CatalogueSystemes } from '../ports/catalogue-systemes.ts';
import type { DepotPacksPerso, LignePackPerso } from '../ports/depot-packs-perso.ts';
import type { Horloge } from '../ports/horloge.ts';

/** Taille maximale d'un fichier importé : bien au-delà d'un pack écrit à la main. */
export const TAILLE_MAX_PACK_PERSO = 5_000_000;

/** Un pack perso installé sur l'appareil. */
export interface PackPersoInstalle extends PackPersoLu {
  readonly cle: string;
  readonly importeLe: string;
}

export interface ListePacksPerso {
  /** Packs valides, triés par nom. */
  readonly packs: readonly PackPersoInstalle[];
  /** Packs stockés qui ne passent plus la validation (format changé, fichier abîmé). */
  readonly illisibles: number;
}

export interface ImportPackPerso {
  readonly pack: PackPersoInstalle;
  /** Vrai si un pack de même identifiant existait : il est remplacé. */
  readonly remplace: boolean;
}

/** Cas d'usage des packs perso, génériques : chaque système valide son contenu. */
export interface ServicesPacksPerso {
  /** Vrai si le système accepte des packs perso. */
  accepte(systeme: string): boolean;
  lister(systeme: string): Promise<ListePacksPerso>;
  /** Importe le texte d'un fichier JSON pour ce système, après validation complète. */
  importer(systeme: string, texte: string): Promise<Resultat<ImportPackPerso>>;
  /** Le modèle de fichier du système, prêt à enregistrer, ou undefined. */
  modele(systeme: string): string | undefined;
  supprimer(cle: string): Promise<void>;
}

const cleDe = (systeme: string, id: string) => `${systeme}:${id}`;

export function creerServicesPacksPerso(dependances: {
  catalogue: CatalogueSystemes;
  depot: DepotPacksPerso;
  horloge: Horloge;
}): ServicesPacksPerso {
  const { catalogue, depot, horloge } = dependances;

  const packsDu = (systeme: string) =>
    catalogue.lister().find((s) => s.manifeste.id === systeme)?.packsPerso;

  /** Valide le contenu d'une ligne stockée avec son système. */
  const relire = async (brut: unknown): Promise<PackPersoInstalle | undefined> => {
    const ligne = brut as Partial<LignePackPerso> | undefined;
    if (!ligne || typeof ligne.systeme !== 'string' || typeof ligne.cle !== 'string') return;
    const lu = await packsDu(ligne.systeme)?.lire(ligne.contenu);
    if (!lu?.ok) return;
    return { ...lu.valeur, cle: ligne.cle, importeLe: String(ligne.importeLe) };
  };

  return {
    accepte: (systeme) => packsDu(systeme) !== undefined,

    async lister(systeme) {
      const packs: PackPersoInstalle[] = [];
      let illisibles = 0;
      for (const brut of await depot.lister()) {
        const pack = await relire(brut);
        if (!pack) illisibles++;
        else if (pack.systeme === systeme) packs.push(pack);
      }
      packs.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
      return { packs, illisibles };
    },

    async importer(systeme, texte) {
      const packs = packsDu(systeme);
      if (!packs) return echec('Cet univers n’accepte pas de pack perso.');
      if (texte.length > TAILLE_MAX_PACK_PERSO)
        return echec('Ce fichier est trop gros pour un pack perso (5 Mo au plus).');

      let brut: unknown;
      try {
        brut = JSON.parse(texte);
      } catch (erreur) {
        return echec(
          `Ce fichier n’est pas un JSON valide : ${erreur instanceof Error ? erreur.message : String(erreur)}`,
        );
      }

      const enveloppe = lireEnveloppePackPerso(brut);
      if (!enveloppe.ok) return enveloppe;
      if (enveloppe.valeur.systeme !== systeme)
        return echec(
          `Ce pack perso est prévu pour le système « ${enveloppe.valeur.systeme} », pas pour celui-ci.`,
        );

      const lu = await packs.lire(brut);
      if (!lu.ok) return lu;

      const cle = cleDe(systeme, lu.valeur.id);
      const remplace = (await depot.lire(cle)) !== undefined;
      const importeLe = horloge.maintenant().toISOString();
      await depot.enregistrer({ cle, systeme, id: lu.valeur.id, importeLe, contenu: brut });
      return succes({ pack: { ...lu.valeur, cle, importeLe }, remplace });
    },

    modele(systeme) {
      const modele = packsDu(systeme)?.modele;
      return modele === undefined ? undefined : `${JSON.stringify(modele, null, 2)}\n`;
    },

    supprimer: (cle) => depot.supprimer(cle),
  };
}
