import {
  echec,
  succes,
  type EditeurPersonnage,
  type Personnage,
  type RapportImport,
  type Resultat,
} from '@compagnon/moteur';
import type { CatalogueSystemes } from '../ports/catalogue-systemes.ts';
import type { DepotPacksPerso, LignePackPerso } from '../ports/depot-packs-perso.ts';
import type { DepotPersonnages } from '../ports/depot-personnages.ts';
import type { GenerateurIdentifiants, Horloge } from '../ports/horloge.ts';

/** Ce que la liste des personnages d'un univers montre. */
export interface ListePersonnages {
  /** Personnages valides, du plus récemment modifié au plus ancien. */
  readonly personnages: readonly Personnage[];
  /** Nombre de personnages stockés mais illisibles (abîmés ou d'un format inconnu). */
  readonly illisibles: number;
}

/** Un format d'une autre appli que le système sait importer. */
export interface FormatImport {
  readonly id: string;
  readonly libelle: string;
  readonly accepte: string;
}

/** Un personnage importé d'une autre appli, déjà enregistré, et son rapport. */
export interface PersonnageImporte {
  readonly personnage: Personnage;
  readonly rapport: RapportImport;
}

/** Un personnage ouvert dans l'assistant ou le résumé, avec l'éditeur de son système. */
export interface PersonnageOuvert {
  readonly personnage: Personnage;
  readonly editeur: EditeurPersonnage;
}

/** Une modification : reçoit le personnage, rend sa nouvelle version. */
export type Modification = (personnage: Personnage) => Personnage;

/** Cas d'usage des personnages, génériques : ils passent par le système du personnage. */
export interface ServicesPersonnages {
  lister(packId: string): Promise<ListePersonnages>;
  lire(id: string): Promise<Resultat<Personnage>>;
  creer(packId: string, nom: string): Promise<Resultat<Personnage>>;
  /**
   * Applique une modification et l'enregistre tout de suite (sauvegarde automatique).
   * Rien n'est écrit si le résultat n'est pas valide pour son système.
   */
  modifier(id: string, modification: Modification): Promise<Resultat<Personnage>>;
  /** Enregistre des personnages venus d'ailleurs (migration, import), après validation. */
  enregistrerImportes(bruts: readonly unknown[]): Promise<Resultat<readonly Personnage[]>>;
  supprimer(id: string): Promise<void>;
  /**
   * Ouvre un personnage pour l'assistant ou le résumé : le système prépare son éditeur,
   * avec les packs perso de l'utilisateur.
   */
  ouvrir(id: string): Promise<Resultat<PersonnageOuvert>>;
  /** Vrai si le système propose l'assistant et le résumé de ses personnages. */
  proposeAssistant(packId: string): boolean;
  /** Formats d'autres applis que le système sait importer (aide-dd…). */
  formatsImport(packId: string): readonly FormatImport[];
  /**
   * Convertit le fichier d'une autre appli avec le système (et les packs perso de
   * l'utilisateur), puis enregistre le personnage s'il est valide. Rien n'est écrasé :
   * le personnage importé a toujours un nouvel identifiant.
   */
  importer(packId: string, formatId: string, texte: string): Promise<Resultat<PersonnageImporte>>;
}

export function creerServicesPersonnages(dependances: {
  catalogue: CatalogueSystemes;
  depot: DepotPersonnages;
  /** Les packs perso, pour que l'import reconnaisse le contenu de l'utilisateur. */
  packsPerso: Pick<DepotPacksPerso, 'lister'>;
  horloge: Horloge;
  identifiants: GenerateurIdentifiants;
}): ServicesPersonnages {
  const { catalogue, depot, packsPerso, horloge, identifiants } = dependances;

  const systeme = (packId: string) =>
    catalogue.lister().find((s) => s.manifeste.id === packId)?.personnages;

  /** Valide un objet stocké avec le système qu'il désigne. */
  const valider = (brut: unknown): Resultat<Personnage> => {
    const packId =
      typeof brut === 'object' && brut !== null && 'packId' in brut ? brut.packId : undefined;
    if (typeof packId !== 'string')
      return echec('Ce personnage ne dit pas à quel système il appartient.');
    const personnages = systeme(packId);
    if (!personnages) return echec(`Le système « ${packId} » n’est pas installé.`);
    return personnages.valider(brut);
  };

  /** Les fichiers des packs perso de l'utilisateur pour ce système. */
  const packsPersoDe = async (packId: string) =>
    (await packsPerso.lister())
      .map((ligne) => ligne as Partial<LignePackPerso> | undefined)
      .filter((ligne) => ligne?.systeme === packId)
      .map((ligne) => ligne?.contenu);

  const lire = async (id: string) => {
    const brut = await depot.lireBrut(id);
    if (brut === undefined) return echec<Personnage>('Ce personnage n’existe plus.');
    return valider(brut);
  };

  return {
    async lister(packId) {
      const bruts = await depot.listerBruts();
      const personnages: Personnage[] = [];
      let illisibles = 0;
      for (const brut of bruts) {
        const resultat = valider(brut);
        if (!resultat.ok) illisibles++;
        else if (resultat.valeur.packId === packId) personnages.push(resultat.valeur);
      }
      personnages.sort((a, b) => b.majLe.localeCompare(a.majLe));
      return { personnages, illisibles };
    },

    lire,

    async creer(packId, nom) {
      const personnages = systeme(packId);
      if (!personnages) return echec(`Ce système ne propose pas encore de personnages.`);
      const nouveau = personnages.nouveau(identifiants.nouveau(), horloge.maintenant(), nom.trim());
      await depot.enregistrer(nouveau);
      return succes(nouveau);
    },

    async modifier(id, modification) {
      const actuel = await lire(id);
      if (!actuel.ok) return actuel;
      const modifie = valider({
        ...modification(actuel.valeur),
        id,
        majLe: horloge.maintenant().toISOString(),
      });
      if (!modifie.ok) return modifie;
      await depot.enregistrer(modifie.valeur);
      return modifie;
    },

    async enregistrerImportes(bruts) {
      const valides: Personnage[] = [];
      for (const [i, brut] of bruts.entries()) {
        const resultat = valider(brut);
        if (!resultat.ok) return echec(`Personnage ${i + 1} : ${resultat.erreur}`);
        valides.push(resultat.valeur);
      }
      for (const personnage of valides) await depot.enregistrer(personnage);
      return succes(valides);
    },

    supprimer: (id) => depot.supprimer(id),

    proposeAssistant: (packId) => !!systeme(packId)?.editeur,

    async ouvrir(id) {
      const lu = await lire(id);
      if (!lu.ok) return lu;
      const preparer = systeme(lu.valeur.packId)?.editeur;
      if (!preparer) return echec('Ce système ne propose pas encore d’assistant.');
      const editeur = await preparer(await packsPersoDe(lu.valeur.packId));
      return succes({ personnage: lu.valeur, editeur });
    },

    formatsImport: (packId) =>
      (systeme(packId)?.importeurs ?? []).map(({ id, libelle, accepte }) => ({
        id,
        libelle,
        accepte,
      })),

    async importer(packId, formatId, texte) {
      const importeur = systeme(packId)?.importeurs?.find((i) => i.id === formatId);
      if (!importeur) return echec('Ce format d’import n’est pas proposé pour cet univers.');
      const converti = await importeur.importer(texte, {
        id: identifiants.nouveau(),
        maintenant: horloge.maintenant(),
        packsPerso: await packsPersoDe(packId),
      });
      if (!converti.ok) return converti;
      const valide = valider(converti.valeur.personnage);
      if (!valide.ok) return valide;
      await depot.enregistrer(valide.valeur);
      return succes({ personnage: valide.valeur, rapport: converti.valeur.rapport });
    },
  };
}
