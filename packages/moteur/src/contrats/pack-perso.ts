/**
 * Contrat générique d'un pack perso.
 *
 * Un pack perso est un fichier JSON que l'utilisateur écrit à partir de ses propres
 * livres (sous-classes, historiques, dons, sorts hors licence ouverte). L'appli le garde
 * sur l'appareil seulement : elle ne le livre pas, ne le versionne pas, ne l'envoie nulle
 * part. Il ne contient jamais de code : des données et des formules du langage sûr.
 *
 * Le moteur ne connaît que l'enveloppe (format, version, système, identifiant, nom).
 * Le contenu est propre à chaque système, qui le valide avec ses propres schémas.
 */
import { z } from 'zod';
import { echec, succes, type Resultat } from '../resultat.ts';

/** Valeur de la clé `format`, pour reconnaître un pack perso parmi d'autres JSON. */
export const FORMAT_PACK_PERSO = 'compagnon-jdr/pack-perso';

/**
 * Version actuelle du format. Les versions plus anciennes restent lues : chaque système
 * convertit un ancien fichier à la lecture (le format 2 n'ajoute que des clés facultatives).
 */
export const VERSION_PACK_PERSO = 2;

/** Versions que l'appli sait lire. */
export const VERSIONS_PACK_PERSO_LUES = [1, 2] as const;

/** Identifiant écrit par l'utilisateur : minuscules, chiffres et tirets (« mes-livres »). */
export const identifiantPerso = z
  .string()
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    'minuscules, chiffres et tirets seulement (ex. « mes-livres »)',
  )
  .max(60);

/** L'enveloppe ; le reste du fichier est lu par le système désigné. */
export const enveloppePackPerso = z.looseObject({
  format: z.literal(FORMAT_PACK_PERSO, {
    error: `« ${FORMAT_PACK_PERSO} » attendu : ce fichier n'est pas un pack perso`,
  }),
  version: z.literal(VERSIONS_PACK_PERSO_LUES, {
    error: `version ${VERSIONS_PACK_PERSO_LUES.join(' ou ')} attendue (format plus récent que l’appli ?)`,
  }),
  /** Système auquel le pack s'ajoute, ex. « 5e-srd ». */
  systeme: z.string().min(1),
  id: identifiantPerso,
  nom: z.string().trim().min(1, 'nom obligatoire'),
  description: z.string().optional(),
});

export type EnveloppePackPerso = z.infer<typeof enveloppePackPerso>;

/**
 * Un élément d'un pack perso, tel que l'appli le montre et le compare : une sous-classe,
 * un don, un sort… Le texte reste celui que l'utilisateur a écrit (texte brut, jamais du
 * HTML), pour qu'il puisse le relire.
 */
export interface ElementPackPerso {
  /** Famille, au pluriel, telle qu'affichée (« Sous-classes »). */
  readonly famille: string;
  /**
   * Identifiant complet, celui que les personnages enregistrent. L'appli s'en sert pour
   * savoir quels personnages utilisent un élément.
   */
  readonly id: string;
  readonly nom: string;
  /** Lignes courtes sous le nom (« Paladin », « Niveau 3 : Lueur du veilleur »…). */
  readonly details: readonly string[];
  /** Le texte écrit par l'utilisateur ; une ligne vide sépare deux paragraphes. */
  readonly texte: string;
  /**
   * Empreinte de l'élément tel qu'écrit dans le fichier : deux versions d'un pack
   * comparent leurs signatures pour repérer les éléments modifiés.
   */
  readonly signature: string;
}

/** Ce que l'appli sait d'un pack perso valide, pour le lister et l'afficher. */
export interface PackPersoLu {
  readonly id: string;
  readonly systeme: string;
  readonly nom: string;
  readonly description: string;
  /** Contenu compté par famille, dans l'ordre d'affichage (« 2 sous-classes »…). */
  readonly contenu: readonly { readonly famille: string; readonly nombre: number }[];
  /** Chaque élément, dans l'ordre d'affichage des familles. */
  readonly elements: readonly ElementPackPerso[];
}

/** Ce qu'un système sait faire des packs perso. */
export interface PacksPersoDuSysteme {
  /**
   * Valide le contenu d'un pack perso dont l'enveloppe est déjà vérifiée. Les erreurs
   * donnent leur chemin dans le fichier (« sousClasses.0.aptitudes.2.niveau : … »).
   * Asynchrone : la validation peut charger les données du système (références).
   */
  lire(brut: unknown): Promise<Resultat<PackPersoLu>>;
  /**
   * Replace dans le fichier les textes que l'utilisateur a collés dans l'appli, rangés par
   * identifiant complet d'élément (`ElementPackPerso.id`). Rend une copie : le fichier
   * stocké ne change pas. Un identifiant inconnu est ignoré. Sans cette fonction, le
   * système n'accepte pas de texte collé.
   */
  appliquerTextes?(brut: unknown, textes: Readonly<Record<string, string>>): unknown;
  /** Un modèle de fichier à télécharger, avec des noms inventés et aucun texte de livre. */
  readonly modele: unknown;
  /** Le schéma JSON du fichier, pour l'éditeur de texte de l'utilisateur ; facultatif. */
  readonly schemaJson?: unknown;
}

/**
 * Retire les clés qui commencent par « _ » à toutes les profondeurs. Elles servent de
 * commentaires dans le fichier (le JSON n'en a pas) : « "_aide": "…" ».
 */
export function retirerCommentaires(valeur: unknown): unknown {
  if (Array.isArray(valeur)) return valeur.map(retirerCommentaires);
  if (typeof valeur !== 'object' || valeur === null) return valeur;
  return Object.fromEntries(
    Object.entries(valeur)
      .filter(([cle]) => !cle.startsWith('_'))
      .map(([cle, v]) => [cle, retirerCommentaires(v)]),
  );
}

/** Lit l'enveloppe d'un pack perso (commentaires déjà retirés ou non). */
export function lireEnveloppePackPerso(brut: unknown): Resultat<EnveloppePackPerso> {
  const resultat = enveloppePackPerso.safeParse(retirerCommentaires(brut));
  if (resultat.success) return succes(resultat.data);
  const lignes = resultat.error.issues
    .slice(0, 10)
    .map((e) => (e.path.length ? `${e.path.join('.')} : ${e.message}` : e.message));
  return echec(`Pack perso invalide :\n${lignes.join('\n')}`);
}
