/**
 * Description d'un écran, que l'interface affiche sans connaître le système.
 *
 * L'assistant et le résumé d'un personnage sont propres à chaque système (la 5e a ses
 * classes, Fate ses aspects). Plutôt que d'écrire un écran React par système, le pack
 * décrit l'écran en blocs simples (un choix, une liste, un champ…), et l'interface les
 * dessine tous de la même façon.
 *
 * Chaque contrôle porte une `cle` choisie par le pack. Quand l'utilisateur s'en sert,
 * l'interface renvoie une `Action` (cette clé et la nouvelle valeur) au pack, qui sait
 * seul ce qu'elle veut dire.
 */

/** Valeur que renvoie un contrôle. */
export type ValeurAction = string | number | boolean | readonly string[];

/** Ce que l'utilisateur vient de faire sur un contrôle. */
export interface Action {
  readonly cle: string;
  readonly valeur: ValeurAction;
}

/** Une option d'un choix ou d'une liste. */
export interface OptionVue {
  readonly valeur: string;
  readonly libelle: string;
  /** Une phrase sous le libellé (résumé d'une classe, d'un historique…). */
  readonly detail?: string;
  /** Petites étiquettes (« d10 », « sorts »). */
  readonly etiquettes?: readonly string[];
  /** Contenu hors licence ouverte : badge « perso ». */
  readonly perso?: boolean;
  /** Nom du pack perso d'où vient l'option, affiché avec le badge. */
  readonly pack?: string;
  /** Option visible mais impossible à prendre, avec sa raison dans `detail`. */
  readonly desactivee?: boolean;
  /** Pour une liste déroulante : nom du groupe d'options (« Sorts de niveau 1 »). */
  readonly groupe?: string;
}

/** Un élément de règles à lire (aptitude, sort, trait), avec son texte. */
export interface ElementVue {
  readonly nom: string;
  /** Niveau, source… */
  readonly precision?: string;
  /** Texte HTML fourni par le pack : déjà échappé ou issu de ses données. */
  readonly html?: string;
  readonly perso?: boolean;
  /** Nom du pack perso d'où vient l'élément, affiché avec le badge. */
  readonly pack?: string;
  /** Texte resté en anglais : badge « VO ». */
  readonly vo?: boolean;
}

/** Une ligne d'une caractéristique : sa sauvegarde ou une compétence. */
export interface LigneCaracteristiqueVue {
  readonly libelle: string;
  /** Bonus déjà signé : « +5 », « −1 ». */
  readonly bonus: string;
  readonly maitrise?: 'maitrise' | 'expertise';
  /** La sauvegarde, en gras, en tête du bloc. */
  readonly sauvegarde?: boolean;
}

/** Un encadré chiffré de la fiche (CA, initiative, points de vie…). */
export interface EncadreVue {
  readonly libelle: string;
  readonly valeur: string;
  /** Le maximum, écrit plus petit après la valeur (« / 46 »). */
  readonly sur?: string;
  /** Une précision sous la valeur (« bouclier compris »). */
  readonly detail?: string;
  /** D'autres lignes, pour un encadré large (dés de vie, jets contre la mort). */
  readonly lignes?: readonly string[];
  /** Encadré sur deux rangées (points de vie). */
  readonly large?: boolean;
}

/** Un sort du tableau des sorts, dépliable pour lire son détail. */
export interface SortVue {
  readonly nom: string;
  /** Niveau du sort : « 0 » pour un sort mineur. */
  readonly niveau: string;
  readonly temps: string;
  readonly portee: string;
  readonly concentration?: boolean;
  readonly rituel?: boolean;
  /** Composante matérielle. */
  readonly materiel?: boolean;
  /** « toujours préparé », « serment »… */
  readonly notes?: string;
  /** École, durée, composantes… */
  readonly details?: readonly { readonly terme: string; readonly definition: string }[];
  /** Texte HTML fourni par le pack. */
  readonly html?: string;
  readonly perso?: boolean;
  readonly pack?: string;
  readonly vo?: boolean;
  /** Identifiant de l'entrée du compendium, pour un lien « Ouvrir dans le compendium ». */
  readonly entreeCompendium?: string;
  /** Contrôles sous le détail (« Lancer »). */
  readonly actions?: readonly BlocVue[];
}

export type BlocVue =
  /** Un intertitre, avec une précision discrète à côté (« Paladin 6 »). */
  | { readonly type: 'titre'; readonly texte: string; readonly detail?: string }
  /** Un paragraphe ; `note` pour une aide discrète, `alerte` pour un problème. */
  | { readonly type: 'paragraphe'; readonly texte: string; readonly ton?: 'note' | 'alerte' }
  /** Des paires terme et définition (« Dé de vie : d10 »). */
  | {
      readonly type: 'definitions';
      readonly titre?: string;
      readonly lignes: readonly { readonly terme: string; readonly definition: string }[];
    }
  /** Des éléments de règles, chacun dépliable pour lire son texte ; sur deux colonnes si `compact`. */
  | {
      readonly type: 'elements';
      readonly titre?: string;
      readonly elements: readonly ElementVue[];
      readonly compact?: boolean;
    }
  /** Le bandeau d'identité en tête de fiche (classe, espèce, niveau…). */
  | {
      readonly type: 'identite';
      readonly champs: readonly { readonly libelle: string; readonly valeur: string }[];
    }
  /** Une caractéristique : modificateur, valeur, puis sa sauvegarde et ses compétences. */
  | {
      readonly type: 'caracteristique';
      readonly nom: string;
      readonly mod: string;
      readonly score: string;
      readonly lignes: readonly LigneCaracteristiqueVue[];
    }
  /** Des encadrés chiffrés, en grille (CA, initiative, vitesse, PV…). */
  | { readonly type: 'encadres'; readonly elements: readonly EncadreVue[] }
  /** Des colonnes côte à côte, empilées sur un petit écran ; la première est étroite. */
  | { readonly type: 'colonnes'; readonly colonnes: readonly (readonly BlocVue[])[] }
  /** Le tableau des sorts, chaque ligne dépliable. */
  | {
      readonly type: 'sorts';
      readonly titre?: string;
      readonly detail?: string;
      readonly sorts: readonly SortVue[];
    }
  /** Un choix parmi des cartes (classe, historique…). */
  | {
      readonly type: 'choixUnique';
      readonly cle: string;
      readonly titre: string;
      readonly options: readonly OptionVue[];
      readonly valeur: string | null;
    }
  /** Plusieurs choix à cocher, au plus `max`. Renvoie la nouvelle liste. */
  | {
      readonly type: 'choixMultiple';
      readonly cle: string;
      readonly titre: string;
      readonly options: readonly OptionVue[];
      readonly valeurs: readonly string[];
      readonly max: number;
    }
  /** Une liste déroulante ; la valeur vide est « — ». */
  | {
      readonly type: 'liste';
      readonly cle: string;
      readonly libelle: string;
      readonly options: readonly OptionVue[];
      readonly valeur: string;
    }
  /** Un nombre entier, avec ses bornes. */
  | {
      readonly type: 'nombre';
      readonly cle: string;
      readonly libelle: string;
      readonly valeur: number;
      readonly min: number;
      readonly max: number;
      /** Boutons − et + autour de la valeur, plutôt qu'un champ. */
      readonly boutons?: boolean;
    }
  /** Une case à cocher. */
  | {
      readonly type: 'case';
      readonly cle: string;
      readonly libelle: string;
      readonly valeur: boolean;
    }
  /** Un texte libre. */
  | {
      readonly type: 'texte';
      readonly cle: string;
      readonly libelle: string;
      readonly valeur: string;
      readonly multiligne?: boolean;
      readonly indication?: string;
    }
  /** Un champ et son bouton : le texte saisi est envoyé au clic, puis le champ se vide. */
  | {
      readonly type: 'ajout';
      readonly cle: string;
      readonly libelle: string;
      readonly bouton: string;
      readonly indication?: string;
    }
  /** Un bouton qui envoie `valeur` (vrai par défaut). */
  | {
      readonly type: 'bouton';
      readonly cle: string;
      readonly libelle: string;
      readonly valeur?: ValeurAction;
      /** Libellé complet pour les lecteurs d'écran (« Retirer Épée longue »). */
      readonly libelleAccessible?: string;
      readonly danger?: boolean;
      /** Bouton mis en avant (action principale de la page). */
      readonly principal?: boolean;
      /** Demande confirmation avant d'envoyer l'action : ce texte dit ce qui va changer. */
      readonly confirmation?: string;
    }
  /** Une jauge (points de vie…) : la valeur sur le maximum, avec une barre. */
  | {
      readonly type: 'jauge';
      readonly libelle: string;
      readonly valeur: number;
      readonly max: number;
      /** Une précision à côté (« PV temporaires : 5 »). */
      readonly detail?: string;
    }
  /**
   * Un nombre à saisir et des boutons qui l'envoient, chacun à sa clé (« Dégâts »,
   * « Soins »). Le champ se vide après l'envoi.
   */
  | {
      readonly type: 'saisie';
      readonly libelle: string;
      readonly min: number;
      readonly max: number;
      readonly boutons: readonly {
        readonly cle: string;
        readonly libelle: string;
        readonly ton?: 'principal' | 'danger' | 'succes';
      }[];
      readonly indication?: string;
    }
  /** De grands chiffres à lire d'un coup d'œil (CA, initiative, vitesse…). */
  | {
      readonly type: 'chiffres';
      readonly elements: readonly { readonly libelle: string; readonly valeur: string }[];
    }
  /**
   * Un jet de dés à lancer d'un appui (compétence, sauvegarde, attaque, dégâts). L'interface
   * le lance (au hasard, ou avec les dés physiques saisis) et montre le résultat. Pour un
   * jet de d20 (`d20`), elle applique le mode choisi : avantage ou désavantage.
   */
  | {
      readonly type: 'jet';
      readonly libelle: string;
      /** Formule de dés : `1d20+6`, `1d8+4`. */
      readonly formule: string;
      readonly d20?: boolean;
    }
  /**
   * Des cases à cocher en série (utilisations, emplacements) : `valeur` cases cochées sur
   * `max`. Renvoie le nouveau nombre de cases cochées.
   */
  | {
      readonly type: 'cases';
      readonly cle: string;
      readonly libelle: string;
      readonly detail?: string;
      readonly valeur: number;
      readonly max: number;
    }
  /** Des blocs regroupés dans un cadre, côte à côte si `enLigne`. */
  | {
      readonly type: 'groupe';
      readonly titre?: string;
      readonly blocs: readonly BlocVue[];
      readonly enLigne?: boolean;
    }
  /** Un tableau ; une cellule est un texte ou un bloc (un contrôle). */
  | {
      readonly type: 'tableau';
      readonly titre?: string;
      readonly entetes: readonly string[];
      readonly lignes: readonly (readonly (string | BlocVue)[])[];
    };

/** Une page d'une fiche à onglets (« Feuille », « Sorts »…). */
export interface OngletVue {
  /** Identifiant stable, repris dans l'adresse (`?page=sorts`). */
  readonly id: string;
  readonly titre: string;
  /** Titre plus court pour la barre d'onglets d'un téléphone (« Sac et notes »). */
  readonly titreCourt?: string;
  readonly blocs: readonly BlocVue[];
}

/** Une page décrite par le pack. */
export interface VuePage {
  readonly titre: string;
  /** Pourquoi cette étape compte, en une ou deux phrases. */
  readonly intro?: string;
  /** Blocs toujours visibles (alertes), au-dessus des onglets s'il y en a. */
  readonly blocs: readonly BlocVue[];
  /** Les pages de la fiche, une seule visible à la fois. */
  readonly onglets?: readonly OngletVue[];
}
