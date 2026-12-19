import {
  echec,
  succes,
  VERSION_SCHEMA_PERSONNAGE,
  type EditeurPersonnage,
  type Personnage,
  type RapportImport,
  type Resultat,
} from '@compagnon/moteur';
import type { CatalogueSystemes } from '../ports/catalogue-systemes.ts';
import type { DepotPacksPerso } from '../ports/depot-packs-perso.ts';
import { contenusPacksPerso } from './contenus-packs-perso.ts';
import type { DepotPersonnages } from '../ports/depot-personnages.ts';
import type { GenerateurIdentifiants, Horloge } from '../ports/horloge.ts';

/** Ce que la liste des personnages d'un univers montre. */
export interface ListePersonnages {
  /** Personnages valides, du plus récemment modifié au plus ancien. */
  readonly personnages: readonly Personnage[];
  /** Nombre de personnages stockés mais illisibles (abîmés ou d'un format inconnu). */
  readonly illisibles: number;
  /** Chaque personnage illisible de cet univers (ou d'un système inconnu), avec la raison. */
  readonly detailsIllisibles: readonly PersonnageIllisible[];
}

/** Un personnage stocké que la validation refuse : de quoi comprendre et le récupérer. */
export interface PersonnageIllisible {
  /** Identifiant, s'il en a un (sans lui, ni téléchargement ni suppression possibles). */
  readonly id: string | null;
  /** Son nom, ou à défaut son identifiant. */
  readonly nom: string;
  /** Le message de validation : quel champ pose problème. */
  readonly erreur: string;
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

/** Un personnage mis en fichier JSON, prêt à télécharger. */
export interface PersonnageExporte {
  /** Nom proposé, sans accents : « Personnage Sire Aldric.json ». */
  readonly nomFichier: string;
  readonly texte: string;
  /** Contenu perso qui part dans le fichier (vide s'il n'y en a pas), à signaler. */
  readonly contenuPerso: readonly string[];
}

/** Personnages enregistrés depuis un fichier JSON (export de l'appli ou du prototype). */
export interface ImportJson {
  readonly personnages: readonly Personnage[];
  /** Ce que l'utilisateur doit savoir : migration, copie à côté d'un personnage existant… */
  readonly remarques: readonly string[];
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
  /** Vrai si le système a des personnages, donc l'export et l'import JSON. */
  proposeJson(packId: string): boolean;
  /** Met un personnage dans un fichier JSON (schéma actuel, contenu perso compris). */
  exporter(id: string): Promise<Resultat<PersonnageExporte>>;
  /**
   * Importe un fichier JSON : un export de l'appli (schéma actuel), ou un ancien format que
   * le système sait migrer (export du prototype). Tout ou rien : si une entrée est refusée,
   * rien n'est enregistré. Rien n'est jamais écrasé : un personnage déjà présent sur
   * l'appareil est ajouté à côté, sous un nouvel identifiant.
   */
  importerJson(packId: string, texte: string): Promise<Resultat<ImportJson>>;
  supprimer(id: string): Promise<void>;
  /**
   * Les données stockées d'un personnage, telles quelles, même illisible : pour les garder
   * ou les faire analyser avant de le supprimer. Undefined s'il n'existe pas.
   */
  donneesBrutes(id: string): Promise<string | undefined>;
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

/**
 * Nom de fichier sûr : « Personnage Sire Aldric.json ». Les accents sont retirés : certains
 * navigateurs ignorent sinon le nom proposé.
 */
export function nomFichierPersonnage(nom: string): string {
  const propre =
    nom
      .normalize('NFD')
      .replace(/[^A-Za-z0-9 ._-]/g, '')
      .replace(/\s+/g, ' ')
      .trim() || 'sans nom';
  return `Personnage ${propre}.json`;
}

/** Lit un champ d'un objet inconnu sans planter. */
const champ = (brut: unknown, cle: string): unknown =>
  typeof brut === 'object' && brut !== null ? (brut as Record<string, unknown>)[cle] : undefined;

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
    contenusPacksPerso(await packsPerso.lister(), packId, catalogue);

  const lire = async (id: string) => {
    const brut = await depot.lireBrut(id);
    if (brut === undefined) return echec<Personnage>('Ce personnage n’existe plus.');
    return valider(brut);
  };

  return {
    async lister(packId) {
      const bruts = await depot.listerBruts();
      const personnages: Personnage[] = [];
      const detailsIllisibles: PersonnageIllisible[] = [];
      for (const brut of bruts) {
        const resultat = valider(brut);
        if (resultat.ok) {
          if (resultat.valeur.packId === packId) personnages.push(resultat.valeur);
          continue;
        }
        // Un personnage d'un autre système installé reste dans son univers ; un personnage
        // sans système reconnu apparaît partout, pour qu'on puisse le retrouver.
        const autre = champ(brut, 'packId');
        const installe = catalogue.lister().some((x) => x.manifeste.id === autre);
        if (typeof autre === 'string' && autre !== packId && installe) continue;
        const id = champ(brut, 'id');
        const nom = champ(brut, 'nom');
        detailsIllisibles.push({
          id: typeof id === 'string' ? id : null,
          nom: typeof nom === 'string' && nom ? nom : typeof id === 'string' ? id : '(sans nom)',
          erreur: resultat.erreur,
        });
      }
      personnages.sort((a, b) => b.majLe.localeCompare(a.majLe));
      return { personnages, illisibles: detailsIllisibles.length, detailsIllisibles };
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

    proposeJson: (packId) => !!systeme(packId),

    async exporter(id) {
      const lu = await lire(id);
      if (!lu.ok) return lu;
      const personnage = lu.valeur;
      return succes({
        nomFichier: nomFichierPersonnage(personnage.nom),
        texte: `${JSON.stringify(personnage, null, 2)}\n`,
        contenuPerso: systeme(personnage.packId)?.contenuPerso?.(personnage) ?? [],
      });
    },

    async importerJson(packId, texte) {
      const personnages = systeme(packId);
      if (!personnages) return echec('Ce système ne propose pas encore de personnages.');
      let brut: unknown;
      try {
        brut = JSON.parse(texte);
      } catch {
        return echec('Ce fichier n’est pas du JSON : ce n’est pas un personnage exporté.');
      }
      const entrees: unknown[] = Array.isArray(brut) ? brut : [brut];
      if (entrees.length === 0) return echec('Ce fichier ne contient aucun personnage.');

      const maintenant = horloge.maintenant();
      const remarques: string[] = [];
      const convertis: Personnage[] = [];
      for (const [i, entree] of entrees.entries()) {
        const prefixe = entrees.length > 1 ? `Personnage ${i + 1} : ` : '';
        const refus = (raison: string) =>
          echec<ImportJson>(`${prefixe}${raison}\nRien n’a été importé.`);
        const version = champ(entree, 'schemaVersion');
        let resultat: Resultat<Personnage>;
        if (version === VERSION_SCHEMA_PERSONNAGE) {
          if (champ(entree, 'packId') !== packId) {
            return refus('ce personnage appartient à un autre univers.');
          }
          resultat = personnages.valider({
            ...(entree as object),
            majLe: maintenant.toISOString(),
          });
        } else if (typeof version === 'number' && version > VERSION_SCHEMA_PERSONNAGE) {
          return refus('ce fichier vient d’une version plus récente de l’appli : mets-la à jour.');
        } else if (personnages.migrer) {
          const migre = personnages.migrer(entree, maintenant);
          resultat = migre.ok ? valider(migre.valeur.personnage) : migre;
          if (migre.ok) {
            const nom = migre.valeur.personnage.nom || 'Personnage sans nom';
            remarques.push(`« ${nom} » vient du prototype : il est passé au nouveau format.`);
            remarques.push(...migre.valeur.remarques.map((r) => `« ${nom} » : ${r}`));
          }
        } else {
          resultat = echec('ce n’est pas un personnage exporté par l’appli.');
        }
        if (!resultat.ok) return refus(resultat.erreur);
        convertis.push(resultat.valeur);
      }

      // Rien n'est écrasé : un personnage déjà là reçoit un nouvel identifiant.
      const pris = new Set<string>();
      const finaux: Personnage[] = [];
      for (const personnage of convertis) {
        let final = personnage;
        if (pris.has(personnage.id) || (await depot.lireBrut(personnage.id)) !== undefined) {
          final = { ...personnage, id: identifiants.nouveau() };
          remarques.push(
            `« ${personnage.nom || 'Personnage sans nom'} » existait déjà sur cet appareil : la version du fichier est ajoutée à côté, l’ancienne est gardée.`,
          );
        }
        pris.add(final.id);
        finaux.push(final);
      }
      for (const personnage of finaux) await depot.enregistrer(personnage);
      return succes({ personnages: finaux, remarques });
    },

    supprimer: (id) => depot.supprimer(id),

    async donneesBrutes(id) {
      const brut = await depot.lireBrut(id);
      return brut === undefined ? undefined : `${JSON.stringify(brut, null, 2)}\n`;
    },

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
