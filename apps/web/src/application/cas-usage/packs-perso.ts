import {
  echec,
  lireEnveloppePackPerso,
  succes,
  type ElementPackPerso,
  type PackPersoLu,
  type Resultat,
} from '@compagnon/moteur';
import type { CatalogueSystemes } from '../ports/catalogue-systemes.ts';
import type { DepotPacksPerso, LignePackPerso } from '../ports/depot-packs-perso.ts';
import type { DepotPersonnages } from '../ports/depot-personnages.ts';
import type { Horloge } from '../ports/horloge.ts';
import type { StockageAppareil } from '../ports/stockage-appareil.ts';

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
  /** État du stockage après la demande de protection (undefined : inconnu). */
  readonly stockageProtege: boolean | undefined;
}

/** Un personnage qui utilise des éléments d'un pack perso. */
export interface UtilisationPackPerso {
  readonly personnageId: string;
  readonly nom: string;
  /** Noms des éléments utilisés, dans l'ordre du pack. */
  readonly elements: readonly string[];
}

/** Ce qu'un import changerait, montré avant d'enregistrer quoi que ce soit. */
export interface ApercuImportPackPerso {
  readonly pack: PackPersoLu;
  /** Vrai si un pack de même identifiant est déjà installé : il serait remplacé. */
  readonly remplace: boolean;
  /** Éléments nouveaux (tous, pour un premier import). */
  readonly ajoutes: readonly ElementPackPerso[];
  /** Éléments présents dans les deux versions, mais écrits autrement. */
  readonly modifies: readonly ElementPackPerso[];
  /** Éléments de la version installée absents du nouveau fichier. */
  readonly retires: readonly ElementPackPerso[];
  /** Personnages qui utilisent un élément retiré : ils le perdraient. */
  readonly personnagesTouches: readonly UtilisationPackPerso[];
}

/** Cas d'usage des packs perso, génériques : chaque système valide son contenu. */
export interface ServicesPacksPerso {
  /** Vrai si le système accepte des packs perso. */
  accepte(systeme: string): boolean;
  lister(systeme: string): Promise<ListePacksPerso>;
  /** Valide le fichier et dit ce que son import changerait, sans rien enregistrer. */
  previsualiser(systeme: string, texte: string): Promise<Resultat<ApercuImportPackPerso>>;
  /**
   * Importe le texte d'un fichier JSON pour ce système, après validation complète, puis
   * demande au navigateur de protéger le stockage.
   */
  importer(systeme: string, texte: string): Promise<Resultat<ImportPackPerso>>;
  /** Le modèle de fichier du système, prêt à enregistrer, ou undefined. */
  modele(systeme: string): string | undefined;
  /** Le fichier importé, tel quel, prêt à enregistrer sur l'appareil ; undefined si absent. */
  fichier(cle: string): Promise<string | undefined>;
  /** Les personnages qui utilisent des éléments de ce pack. */
  utilisations(cle: string): Promise<UtilisationPackPerso[]>;
  /** Vrai si le navigateur protège le stockage ; undefined s'il ne le dit pas. */
  stockageProtege(): Promise<boolean | undefined>;
  supprimer(cle: string): Promise<void>;
}

const cleDe = (systeme: string, id: string) => `${systeme}:${id}`;

/** Toutes les chaînes d'une valeur JSON : un personnage y range les identifiants qu'il utilise. */
function chainesDe(valeur: unknown, chaines = new Set<string>()): Set<string> {
  if (typeof valeur === 'string') chaines.add(valeur);
  else if (Array.isArray(valeur)) for (const v of valeur) chainesDe(v, chaines);
  else if (typeof valeur === 'object' && valeur !== null)
    for (const v of Object.values(valeur)) chainesDe(v, chaines);
  return chaines;
}

/** Ce qu'on lit d'un personnage stocké, sans le valider : son identité et son système. */
function identiteDe(brut: unknown) {
  const p = brut as { id?: unknown; packId?: unknown; nom?: unknown } | null;
  if (!p || typeof p.id !== 'string' || typeof p.packId !== 'string') return undefined;
  return { id: p.id, packId: p.packId, nom: typeof p.nom === 'string' && p.nom ? p.nom : p.id };
}

export function creerServicesPacksPerso(dependances: {
  catalogue: CatalogueSystemes;
  depot: DepotPacksPerso;
  personnages: Pick<DepotPersonnages, 'listerBruts'>;
  stockage: StockageAppareil;
  horloge: Horloge;
}): ServicesPacksPerso {
  const { catalogue, depot, personnages, stockage, horloge } = dependances;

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

  /** Lit et valide un fichier pour ce système : tout ce que l'import vérifie. */
  const analyser = async (
    systeme: string,
    texte: string,
  ): Promise<Resultat<{ brut: unknown; lu: PackPersoLu; cle: string }>> => {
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
    return succes({ brut, lu: lu.valeur, cle: cleDe(systeme, lu.valeur.id) });
  };

  /**
   * Les personnages de ce système qui enregistrent l'identifiant d'un de ces éléments.
   * Un personnage range ses choix sous forme d'identifiants : on cherche parmi ses chaînes,
   * sans avoir besoin de connaître la forme de ses données.
   */
  const utilisateursDe = async (
    systeme: string,
    elements: readonly ElementPackPerso[],
  ): Promise<UtilisationPackPerso[]> => {
    if (elements.length === 0) return [];
    const utilisations: UtilisationPackPerso[] = [];
    for (const brut of await personnages.listerBruts()) {
      const identite = identiteDe(brut);
      if (!identite || identite.packId !== systeme) continue;
      const chaines = chainesDe(brut);
      const utilises = elements.filter((e) => chaines.has(e.id)).map((e) => e.nom);
      if (utilises.length > 0)
        utilisations.push({ personnageId: identite.id, nom: identite.nom, elements: utilises });
    }
    return utilisations.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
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

    async previsualiser(systeme, texte) {
      const analyse = await analyser(systeme, texte);
      if (!analyse.ok) return analyse;
      const { lu, cle } = analyse.valeur;
      const ligne = await depot.lire(cle);
      // Une version installée devenue illisible est remplacée : tout compte comme ajouté.
      const ancienne = await relire(ligne);
      const remplace = ligne !== undefined;
      const avant = new Map((ancienne?.elements ?? []).map((e) => [e.id, e]));
      const apres = new Set(lu.elements.map((e) => e.id));
      const retires = [...avant.values()].filter((e) => !apres.has(e.id));
      return succes({
        pack: lu,
        remplace,
        ajoutes: lu.elements.filter((e) => !avant.has(e.id)),
        modifies: lu.elements.filter((e) => {
          const ancien = avant.get(e.id);
          return ancien !== undefined && ancien.signature !== e.signature;
        }),
        retires,
        personnagesTouches: await utilisateursDe(systeme, retires),
      });
    },

    async importer(systeme, texte) {
      const analyse = await analyser(systeme, texte);
      if (!analyse.ok) return analyse;
      const { brut, lu, cle } = analyse.valeur;
      const remplace = (await depot.lire(cle)) !== undefined;
      const importeLe = horloge.maintenant().toISOString();
      await depot.enregistrer({ cle, systeme, id: lu.id, importeLe, contenu: brut });
      const stockageProtege = await stockage.demanderProtection();
      return succes({ pack: { ...lu, cle, importeLe }, remplace, stockageProtege });
    },

    modele(systeme) {
      const modele = packsDu(systeme)?.modele;
      return modele === undefined ? undefined : `${JSON.stringify(modele, null, 2)}\n`;
    },

    async fichier(cle) {
      const ligne = (await depot.lire(cle)) as Partial<LignePackPerso> | undefined;
      return ligne?.contenu === undefined
        ? undefined
        : `${JSON.stringify(ligne.contenu, null, 2)}\n`;
    },

    async utilisations(cle) {
      const pack = await relire(await depot.lire(cle));
      return pack ? utilisateursDe(pack.systeme, pack.elements) : [];
    },

    stockageProtege: () => stockage.estProtege(),

    supprimer: (cle) => depot.supprimer(cle),
  };
}
