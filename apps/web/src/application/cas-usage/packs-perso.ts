import {
  echec,
  lireEnveloppePackPerso,
  succes,
  type ElementPackPerso,
  type PackPersoLu,
  type Resultat,
} from '@compagnon/moteur';
import type { CatalogueSystemes } from '../ports/catalogue-systemes.ts';
import type { DepotPacksPerso } from '../ports/depot-packs-perso.ts';
import type { DepotPersonnages } from '../ports/depot-personnages.ts';
import type { Horloge } from '../ports/horloge.ts';
import type { StockageAppareil } from '../ports/stockage-appareil.ts';
import { contenuAvecTextes, textesDe, type LignePackPersoLue } from './contenus-packs-perso.ts';

/** Taille maximale d'un fichier importé : bien au-delà d'un pack écrit à la main. */
export const TAILLE_MAX_PACK_PERSO = 5_000_000;

/** Un pack perso installé sur l'appareil. */
export interface PackPersoInstalle extends PackPersoLu {
  readonly cle: string;
  readonly importeLe: string;
  /** Éléments dont le texte a été collé dans l'appli (identifiants complets). */
  readonly textesColles: readonly string[];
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
  /** Le schéma JSON du fichier, pour l'éditeur de texte de l'utilisateur, ou undefined. */
  schemaJson(systeme: string): string | undefined;
  /** Le fichier importé, tel quel, prêt à enregistrer sur l'appareil ; undefined si absent. */
  fichier(cle: string): Promise<string | undefined>;
  /** Les personnages qui utilisent des éléments de ce pack. */
  utilisations(cle: string): Promise<UtilisationPackPerso[]>;
  /** Vrai si le navigateur protège le stockage ; undefined s'il ne le dit pas. */
  stockageProtege(): Promise<boolean | undefined>;
  /** Vrai si le système accepte des textes collés dans l'appli. */
  accepteTextes(systeme: string): boolean;
  /**
   * Colle le texte d'un élément (identifiant complet), qui remplace celui du fichier. Un
   * texte vide revient au texte du fichier. Refusé si le pack ou l'élément n'existe pas.
   */
  enregistrerTexte(cle: string, element: string, texte: string): Promise<Resultat<void>>;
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

  /** Valide le contenu d'une ligne stockée avec son système, textes collés compris. */
  const relire = async (brut: unknown): Promise<PackPersoInstalle | undefined> => {
    const ligne = brut as LignePackPersoLue;
    if (!ligne || typeof ligne.systeme !== 'string' || typeof ligne.cle !== 'string') return;
    const packs = packsDu(ligne.systeme);
    const lu = await packs?.lire(contenuAvecTextes(ligne, packs));
    if (!lu?.ok) return;
    const ids = new Set(lu.valeur.elements.map((e) => e.id));
    return {
      ...lu.valeur,
      cle: ligne.cle,
      importeLe: String(ligne.importeLe),
      textesColles: Object.keys(textesDe(ligne)).filter((id) => ids.has(id)),
    };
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
      const { brut, cle } = analyse.valeur;
      let { lu } = analyse.valeur;
      const ligne = (await depot.lire(cle)) as LignePackPersoLue;
      // Une version installée devenue illisible est remplacée : tout compte comme ajouté.
      const ancienne = await relire(ligne);
      const remplace = ligne !== undefined;
      // Les textes collés restent après l'import : on compare les deux versions avec eux.
      if (Object.keys(textesDe(ligne)).length > 0) {
        const packs = packsDu(systeme);
        const avecTextes = await packs?.lire(contenuAvecTextes({ ...ligne, contenu: brut }, packs));
        if (avecTextes?.ok) lu = avecTextes.valeur;
      }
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
      const { brut, cle } = analyse.valeur;
      const ancienne = (await depot.lire(cle)) as LignePackPersoLue;
      const importeLe = horloge.maintenant().toISOString();
      // Les textes collés dans l'appli sont gardés : un fichier réimporté ne les efface pas.
      const textes = textesDe(ancienne);
      await depot.enregistrer({
        cle,
        systeme,
        id: analyse.valeur.lu.id,
        importeLe,
        contenu: brut,
        ...(Object.keys(textes).length > 0 && { textes }),
      });
      const stockageProtege = await stockage.demanderProtection();
      const pack = await relire(await depot.lire(cle));
      if (!pack) return echec('Le pack importé n’a pas pu être relu.');
      return succes({ pack, remplace: ancienne !== undefined, stockageProtege });
    },

    modele(systeme) {
      const modele = packsDu(systeme)?.modele;
      return modele === undefined ? undefined : `${JSON.stringify(modele, null, 2)}\n`;
    },

    schemaJson(systeme) {
      const schema = packsDu(systeme)?.schemaJson;
      return schema === undefined ? undefined : `${JSON.stringify(schema, null, 2)}\n`;
    },

    async fichier(cle) {
      const ligne = (await depot.lire(cle)) as LignePackPersoLue;
      if (ligne?.contenu === undefined) return undefined;
      // Les textes collés partent dans le fichier : il sert aussi de sauvegarde complète.
      const contenu = contenuAvecTextes(ligne, packsDu(String(ligne.systeme)));
      return `${JSON.stringify(contenu, null, 2)}\n`;
    },

    async utilisations(cle) {
      const pack = await relire(await depot.lire(cle));
      return pack ? utilisateursDe(pack.systeme, pack.elements) : [];
    },

    stockageProtege: () => stockage.estProtege(),

    accepteTextes: (systeme) => packsDu(systeme)?.appliquerTextes !== undefined,

    async enregistrerTexte(cle, element, texte) {
      const ligne = (await depot.lire(cle)) as LignePackPersoLue;
      const pack = await relire(ligne);
      if (!ligne || !pack) return echec('Ce pack perso n’est pas installé sur cet appareil.');
      if (!packsDu(pack.systeme)?.appliquerTextes)
        return echec('Ce système n’accepte pas de texte collé.');
      if (!pack.elements.some((e) => e.id === element))
        return echec('Cet élément n’existe pas dans le pack.');
      const textes: Record<string, string> = { ...textesDe(ligne) };
      if (texte.trim()) textes[element] = texte.replace(/\r\n?/g, '\n');
      else delete textes[element];
      await depot.enregistrer({
        cle: pack.cle,
        systeme: pack.systeme,
        id: pack.id,
        importeLe: pack.importeLe,
        contenu: ligne.contenu,
        textes,
      });
      return succes(undefined);
    },

    supprimer: (cle) => depot.supprimer(cle),
  };
}
