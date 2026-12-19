/**
 * Schémas zod des données du SRD 5.2.1 livrées avec le pack 5e.
 *
 * Les fichiers de `donnees/` sont produits par `scripts/build_srd.py` à partir de
 * foundryvtt/dnd5e. Leurs clés courtes (en anglais) sont celles du script : les schémas
 * les décrivent une à une. Les objets sont stricts : une clé inconnue fait échouer la
 * validation, ce qui signale en CI tout changement du script ou de Foundry.
 */
import { z } from 'zod';

/** Les six caractéristiques, codes de Foundry. */
export const codeCarac = z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']);

/** Les 18 compétences, codes de Foundry. */
export const codeCompetence = z.enum([
  'acr',
  'ani',
  'arc',
  'ath',
  'dec',
  'his',
  'ins',
  'itm',
  'inv',
  'med',
  'nat',
  'prc',
  'prf',
  'per',
  'rel',
  'slt',
  'ste',
  'sur',
]);

/** Identifiant d'un élément de Foundry (16 caractères, ex. « phbpdnLayOnHands »). */
const idFoundry = z.string().regex(/^[A-Za-z0-9]{16}$/, 'identifiant Foundry de 16 caractères');

/** Champs communs : nom anglais, nom français, et `fr` vrai quand le texte est traduit. */
const nomme = {
  en: z.string().min(1),
  name: z.string().min(1),
  fr: z.boolean(),
};

/** Une formule de données (`@prof`, `max(1, @abilities.cha.mod)`…), lue par le moteur. */
const formule = z.string().min(1);

/**
 * Valeurs qui changent avec le niveau : `{ "niveau": valeur }`. Une valeur est un nombre,
 * un dé (« d8 », « 2d6 ») ou, pour une recharge, une période (`lr` repos long, `sr` court).
 */
export const echelle = z.record(
  z.string().regex(/^\d+$/),
  z.union([z.number(), z.string().regex(/^\d*d\d+$/), z.enum(['lr', 'sr'])]),
);

/** Équipement de départ : une option = des objets (ou un focaliseur) et des pièces d'or. */
const optionEquipement = z.strictObject({
  items: z.array(
    z.union([
      z.strictObject({ id: idFoundry, n: z.number().int().positive() }),
      z.strictObject({ focus: z.string().min(1), n: z.number().int().positive() }),
      /** Objet au choix d'une catégorie, ex. un instrument de musique. */
      z.strictObject({
        other: z.literal('tool'),
        key: z.string().min(1),
        n: z.number().int().positive(),
      }),
    ]),
  ),
  gold: z.number().int().nonnegative(),
});

/** Une aptitude obtenue à un niveau donné. */
const aptitudeAuNiveau = z.strictObject({
  lvl: z.number().int().min(1).max(20),
  id: idFoundry,
});

export const sousClasse = z.strictObject({
  id: idFoundry,
  ...nomme,
  desc: z.string(),
  features: z.array(aptitudeAuNiveau),
});

export const classe = z.strictObject({
  /** Identifiant court, ex. « paladin ». */
  id: z.string().regex(/^[a-z]+$/),
  ...nomme,
  /** Dé de vie. */
  hd: z.union([z.literal(6), z.literal(8), z.literal(10), z.literal(12)]),
  /** Caractéristiques principales ; `primaryAll` : il les faut toutes (multiclassage). */
  primary: z.array(codeCarac).min(1),
  primaryAll: z.boolean(),
  saves: z.array(codeCarac).length(2),
  /** Compétences : `n` au choix dans `pool` (`*` : n'importe laquelle). */
  skills: z.strictObject({
    n: z.number().int().positive(),
    pool: z.array(z.union([codeCompetence, z.literal('*')])).min(1),
  }),
  /** Maîtrises d'armes et d'armures, codes de Foundry (`sim`, `mar:rapier`, `lgt`…). */
  weapons: z.array(z.string().min(1)),
  armor: z.array(z.enum(['lgt', 'med', 'hvy', 'shl'])),
  tools: z.array(z.string().min(1)),
  /** Incantation : progression (complète, demi, pacte) et caractéristique. */
  caster: z.strictObject({ prog: z.enum(['full', 'half', 'pact']), ab: codeCarac }).nullable(),
  /** Valeurs par niveau, lues par `@scale.<classe>.<clé>`. */
  scales: z.record(z.string().min(1), echelle),
  features: z.array(aptitudeAuNiveau),
  /** Niveaux d'amélioration de caractéristiques (ou de don). */
  asi: z.array(z.number().int().min(1).max(20)),
  /** Niveau d'accès à la sous-classe. */
  subLvl: z.number().int().min(1).max(20),
  choices: z.array(z.never()),
  equip: z.array(optionEquipement),
  /** Variante « or seulement » de l'équipement de départ, en po. */
  wealth: z.string().regex(/^\d+$/),
  subclasses: z.array(sousClasse),
  /** Résumé d'une ligne pour l'assistant. */
  role: z.string().min(1),
});

/** Un choix offert par une espèce (lignée, sens aiguisés…). */
const choixEspece = z.union([
  z.strictObject({
    from: idFoundry,
    type: z.literal('item'),
    n: z.number().int().positive(),
    pool: z.array(idFoundry).min(1),
    /** Nature du choix, ex. « lineage ». */
    sub: z.string(),
  }),
  z.strictObject({
    from: idFoundry,
    type: z.literal('skill'),
    n: z.number().int().positive(),
    pool: z.array(z.union([codeCompetence, z.literal('*')])).min(1),
  }),
]);

export const espece = z.strictObject({
  id: idFoundry,
  ...nomme,
  desc: z.string(),
  /** Tailles possibles : `sm` (petite), `med` (moyenne). */
  size: z.array(z.enum(['tiny', 'sm', 'med', 'lg'])).min(1),
  /** Vitesse et vision dans le noir, en pieds. */
  speed: z.number().int().positive(),
  dark: z.number().int().nonnegative(),
  traits: z.array(idFoundry),
  choices: z.array(choixEspece),
  /** Résumé d'une ligne pour l'assistant. */
  sum: z.string().min(1),
});

export const historique = z.strictObject({
  id: idFoundry,
  ...nomme,
  desc: z.string(),
  abilities: z.array(codeCarac).length(3),
  skills: z.array(codeCompetence).length(2),
  /** Outil maîtrisé, ou `choice:…` quand il est au choix. */
  tool: z.string().min(1),
  /** Don d'origine. */
  feat: idFoundry,
  equip: z.array(optionEquipement),
  wealth: z.string().regex(/^\d+$/),
  sum: z.string().min(1),
});

/** Niveau d'acquisition ; 0 pour un trait d'espèce, acquis dès la création. */
const niveauAcquis = z.number().int().min(0).max(20);

/** Une ressource d'aptitude : maximum (formule) et règles de recharge. */
const utilisations = z.strictObject({
  max: formule,
  rec: z
    .array(
      z.strictObject({
        /** Période : repos long `lr`, court `sr`, `turn`, ou formule. */
        p: z.string().min(1),
        t: z.enum(['recoverAll', 'formula', 'loseAll']),
        f: z.string().nullable(),
      }),
    )
    .min(1),
});

/**
 * Un effet actif (prévu pour la v1.0, voir `docs/prototype.md`).
 * `ch` : changements [clé, mode, valeur] ; `d` : durée en secondes, ou null.
 */
const effet = z.strictObject({
  n: z.string().min(1),
  d: z.number().int().positive().nullable(),
  tr: z.boolean(),
  dis: z.boolean(),
  lk: z.boolean(),
  st: z.array(z.string().min(1)),
  ch: z.array(
    z.tuple([
      z.string().min(1),
      z.enum([
        'add',
        'upgrade',
        'downgrade',
        'override',
        'subtract',
        'multiply',
        'dnd5e.advantage',
      ]),
      z.union([z.number(), z.string()]),
    ]),
  ),
  /** Ressource consommée (id d'aptitude), ou chaîne vide. */
  c: z.string(),
});

/**
 * Un effet permanent d'une aptitude ou d'un don perso (format 2 du pack perso), déjà
 * traduit en codes. Le SRD n'en a pas : ses effets passent par `eff`. Le calcul de la fiche
 * lit les deux.
 */
export const apport = z.discriminatedUnion('t', [
  z.strictObject({
    t: z.literal('bonus'),
    /** `ca`, `vitesse`, `initiative`, `pv-par-niveau`, `sauvegardes`, `sauvegarde:wis`,
     *  `competence:prc`, `attaque:mw`, `attaque:rw`, `degats:mw`, `degats:rw`. */
    cible: z.string().min(1),
    /** Nombre ou formule ; pour des dégâts, des dés (`1d4`). Vitesse en pieds. */
    valeur: z.string().min(1),
    si: z.enum(['sans-armure', 'sans-armure-lourde', 'avec-armure', 'avec-bouclier']).optional(),
  }),
  z.strictObject({
    t: z.literal('maitrise'),
    genre: z.enum(['competence', 'expertise', 'sauvegarde', 'outil', 'arme', 'armure']),
    /** Maîtrises acquises d'office (codes, ou texte libre pour un outil). */
    valeurs: z.array(z.string().min(1)),
    /** Maîtrises au choix : `nombre` parmi `parmi` (vide : aucun choix). */
    parmi: z.array(z.string().min(1)),
    nombre: z.number().int().nonnegative(),
  }),
  z.strictObject({
    t: z.literal('caracteristique'),
    parmi: z.array(codeCarac).min(1),
    valeur: z.number().int().positive(),
    max: z.number().int().min(20).max(30),
  }),
  z.strictObject({ t: z.literal('vision'), pieds: z.number().int().positive() }),
  z.strictObject({ t: z.literal('resistance'), degats: z.array(z.string().min(1)).min(1) }),
]);

export type Apport = z.infer<typeof apport>;

export const aptitude = z.strictObject({
  ...nomme,
  desc: z.string(),
  eff: z.array(effet).optional(),
  uses: utilisations.optional(),
  apports: z.array(apport).optional(),
  /** Sorts accordés à un niveau, avec lancements gratuits éventuels (`free` par `per`). */
  grants: z
    .array(
      z.strictObject({
        lvl: niveauAcquis,
        spells: z.array(idFoundry),
        free: z.string(),
        per: z.string(),
      }),
    )
    .optional(),
  /**
   * Valeurs par niveau portées par l'aptitude, lues par `@scale.<id>.<clé>`
   * (ex. `@scale.action-surge.uses`), au niveau de la classe qui l'accorde.
   */
  scale: z
    .strictObject({ id: z.string().regex(/^[a-z-]+$/), values: z.record(z.string(), echelle) })
    .optional(),
  /** Choix d'options à un niveau (ordre divin, expertise…). */
  choices: z
    .array(
      z.strictObject({
        lvl: niveauAcquis,
        n: z.number().int().positive(),
        pool: z.array(idFoundry),
        sub: z.string(),
      }),
    )
    .optional(),
});

export const don = z.strictObject({
  ...nomme,
  /** Catégorie : don d'origine, général, style de combat, faveur épique. */
  cat: z.enum(['origin', 'general', 'fightingStyle', 'epicBoon']),
  desc: z.string(),
  eff: z.array(effet).optional(),
  uses: utilisations.optional(),
  apports: z.array(apport).optional(),
});

/** Un jet de dégâts ou de soins d'un sort : `n`d`f` + `b`, `sc` dés en plus par niveau. */
const jetDeSort = z.strictObject({
  k: z.enum(['dmg', 'heal']),
  nm: z.string(),
  n: z.number().int().nonnegative(),
  f: z.number().int().nonnegative(),
  b: z.string(),
  sc: z.number().int().nonnegative(),
  t: z.string(),
  cm: z.string().optional(),
  sv: z.string().optional(),
  at: z.string().optional(),
});

export const sort = z.strictObject({
  ...nomme,
  lvl: z.number().int().min(0).max(9),
  school: z.enum(['abj', 'con', 'div', 'enc', 'evo', 'ill', 'nec', 'trs']),
  /** Temps d'incantation : [unité, quantité, condition]. */
  time: z.tuple([z.string().min(1), z.number().int().nullable(), z.string()]),
  /** Portée : [unité, valeur, spécial]. */
  range: z.tuple([z.string().min(1), z.string().nullable(), z.string()]),
  /** Durée : [unité, valeur]. */
  dur: z.tuple([z.string().min(1), z.string()]),
  v: z.boolean(),
  s: z.boolean(),
  /** Composante matérielle, ou chaîne vide. */
  m: z.string(),
  conc: z.boolean(),
  rit: z.boolean(),
  desc: z.string(),
  higher: z.string(),
  /** Classes qui ont ce sort dans leur liste. */
  cls: z.array(z.string().regex(/^[a-z]+$/)),
  eff: z.array(effet).optional(),
  rolls: z.array(jetDeSort).optional(),
  /** Déclencheur d'une réaction ou d'une action bonus, en français. */
  tc: z.string().optional(),
});

/** Propriétés d'arme, codes de Foundry. */
const proprieteArme = z.enum([
  'amm',
  'fin',
  'foc',
  'hvy',
  'lgt',
  'lod',
  'mgc',
  'rch',
  'thr',
  'two',
  'ver',
]);

export const objet = z.union([
  z.strictObject({
    ...nomme,
    k: z.literal('weapon'),
    /** Catégorie : simple ou de guerre, corps à corps (`M`) ou distance (`R`). */
    cat: z.enum(['simpleM', 'simpleR', 'martialM', 'martialR', 'natural', '']),
    /** Dégâts (ex. « 1d8 ») et leur type ; vides pour l'arme magique générique. */
    dmg: z.string().regex(/^(\d+d\d+)?$/),
    dt: z.string(),
    props: z.array(proprieteArme),
  }),
  z.strictObject({
    ...nomme,
    k: z.literal('armor'),
    cat: z.enum(['light', 'medium', 'heavy', 'shield', 'natural']),
    /** CA de base, ou null pour les armures magiques à bonus variable. */
    ac: z.number().int().nullable(),
    /** Plafond du bonus de Dextérité, ou null. */
    dex: z.number().int().nullable(),
  }),
  z.strictObject({
    ...nomme,
    k: z.enum(['container', 'equipment', 'loot', 'tool', 'consumable']),
    cat: z.string().optional(),
  }),
]);

/** Toutes les données du pack, une famille par fichier de `donnees/`. */
export const donnees5e = z.strictObject({
  classes: z.array(classe),
  especes: z.array(espece),
  historiques: z.array(historique),
  aptitudes: z.record(idFoundry, aptitude),
  dons: z.record(idFoundry, don),
  sorts: z.record(idFoundry, sort),
  objets: z.record(idFoundry, objet),
  /** Noms des packs perso fusionnés, par identifiant de pack (absent pour le SRD seul). */
  packs: z.record(z.string(), z.string()).optional(),
});

export type Classe = z.infer<typeof classe>;
export type SousClasse = z.infer<typeof sousClasse>;
export type Espece = z.infer<typeof espece>;
export type Historique = z.infer<typeof historique>;
export type Aptitude = z.infer<typeof aptitude>;
export type Don = z.infer<typeof don>;
export type Sort = z.infer<typeof sort>;
export type Objet = z.infer<typeof objet>;
export type Echelle = z.infer<typeof echelle>;
export type Donnees5e = z.infer<typeof donnees5e>;
