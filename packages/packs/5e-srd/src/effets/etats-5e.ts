/**
 * Les 15 états de la 5e (SRD 5.2.1, CC-BY-4.0). Les résumés sont écrits pour l'appli, en une
 * phrase : aucune tournure d'un livre commercial. Les changements utilisent le vocabulaire des
 * clés du pack (voir `cles-5e.ts`) ; une règle qui dépend de la situation (la créature qui
 * agrippe, l'attaquant à moins de 1,50 m) reste dans le résumé, sans changement chiffré.
 */
import type { Changement } from '@compagnon/moteur';

export const IDS_ETATS = [
  'blinded',
  'charmed',
  'deafened',
  'exhaustion',
  'frightened',
  'grappled',
  'incapacitated',
  'invisible',
  'paralyzed',
  'petrified',
  'poisoned',
  'prone',
  'restrained',
  'stunned',
  'unconscious',
] as const;

export type IdEtat = (typeof IDS_ETATS)[number];

export interface Etat5e {
  readonly id: IdEtat;
  readonly nom: string;
  readonly en: string;
  /** Une phrase, écrite pour l'appli. */
  readonly resume: string;
  /** États entraînés par celui-ci (Paralysé entraîne Neutralisé). */
  readonly implique: readonly IdEtat[];
  readonly changements: readonly Changement[];
}

const av = (cle: string): Changement => ({ cle, mode: 'avantage', valeur: 1 });
const desav = (cle: string): Changement => ({ cle, mode: 'desavantage', valeur: 1 });
const immobile: Changement = { cle: 'speedMult', mode: 'multiplie', valeur: 0 };
const echecForDex: Changement[] = [
  { cle: 'fail.save.str', mode: 'ajout', valeur: 1 },
  { cle: 'fail.save.dex', mode: 'ajout', valeur: 1 },
];

export const ETATS_5E: readonly Etat5e[] = [
  {
    id: 'blinded',
    nom: 'Aveuglé',
    en: 'Blinded',
    resume:
      'Tu ne vois rien : tes attaques ont un désavantage, celles qui te visent un avantage, et tout test qui demande la vue échoue.',
    implique: [],
    changements: [desav('mode.atk'), av('vs')],
  },
  {
    id: 'charmed',
    nom: 'Charmé',
    en: 'Charmed',
    resume:
      'Tu ne peux ni attaquer ni viser avec un effet nuisible la créature qui te charme, et elle a l’avantage pour interagir socialement avec toi.',
    implique: [],
    changements: [],
  },
  {
    id: 'deafened',
    nom: 'Assourdi',
    en: 'Deafened',
    resume: 'Tu n’entends rien, et tout test qui demande l’ouïe échoue.',
    implique: [],
    changements: [],
  },
  {
    id: 'exhaustion',
    nom: 'Épuisement',
    en: 'Exhaustion',
    resume:
      'Chaque niveau retire 2 à tes tests de d20 et 1,50 m à ta vitesse ; un repos long en efface un, et le sixième est mortel.',
    implique: [],
    changements: [],
  },
  {
    id: 'frightened',
    nom: 'Effrayé',
    en: 'Frightened',
    resume:
      'Tant que tu vois la source de ta peur, tes tests de caractéristique et tes attaques ont un désavantage, et tu ne peux pas t’en approcher volontairement.',
    implique: [],
    changements: [desav('mode.atk'), desav('mode.check')],
  },
  {
    id: 'grappled',
    nom: 'Agrippé',
    en: 'Grappled',
    resume:
      'Ta vitesse tombe à 0, tes attaques contre une autre cible que celle qui t’agrippe ont un désavantage, et elle peut te déplacer avec elle.',
    implique: [],
    changements: [immobile],
  },
  {
    id: 'incapacitated',
    nom: 'Neutralisé',
    en: 'Incapacitated',
    resume:
      'Tu ne peux ni agir, ni réagir, ni parler ; ta concentration est rompue, et tu tires l’initiative avec un désavantage.',
    implique: [],
    changements: [{ cle: 'incap', mode: 'ajout', valeur: 1 }, desav('mode.init')],
  },
  {
    id: 'invisible',
    nom: 'Invisible',
    en: 'Invisible',
    resume:
      'On ne te voit pas : tu tires l’initiative et attaques avec un avantage, et les attaques qui te visent ont un désavantage.',
    implique: [],
    changements: [av('mode.init'), av('mode.atk'), desav('vs')],
  },
  {
    id: 'paralyzed',
    nom: 'Paralysé',
    en: 'Paralyzed',
    resume:
      'Tu es neutralisé et immobile, tu rates tes sauvegardes de Force et de Dextérité, et un coup porté à moins de 1,50 m devient critique.',
    implique: ['incapacitated'],
    changements: [immobile, ...echecForDex, av('vs')],
  },
  {
    id: 'petrified',
    nom: 'Pétrifié',
    en: 'Petrified',
    resume:
      'Changé en matière inerte, tu es neutralisé et immobile, tu rates tes sauvegardes de Force et de Dextérité et tu résistes à tous les dégâts.',
    implique: ['incapacitated'],
    changements: [
      immobile,
      ...echecForDex,
      av('vs'),
      { cle: 'dr', mode: 'ajout', valeur: 'all' },
      { cle: 'ci', mode: 'ajout', valeur: 'poisoned' },
    ],
  },
  {
    id: 'poisoned',
    nom: 'Empoisonné',
    en: 'Poisoned',
    resume: 'Tes attaques et tes tests de caractéristique ont un désavantage.',
    implique: [],
    changements: [desav('mode.atk'), desav('mode.check')],
  },
  {
    id: 'prone',
    nom: 'À terre',
    en: 'Prone',
    resume:
      'Tu rampes ou te relèves avec la moitié de ta vitesse ; tes attaques ont un désavantage, et on t’attaque avec un avantage de près, un désavantage de loin.',
    implique: [],
    changements: [desav('mode.atk')],
  },
  {
    id: 'restrained',
    nom: 'Entravé',
    en: 'Restrained',
    resume:
      'Ta vitesse tombe à 0 ; tes attaques et tes sauvegardes de Dextérité ont un désavantage, et celles qui te visent un avantage.',
    implique: [],
    changements: [immobile, desav('mode.atk'), desav('mode.save.dex'), av('vs')],
  },
  {
    id: 'stunned',
    nom: 'Étourdi',
    en: 'Stunned',
    resume:
      'Tu es neutralisé, tu rates tes sauvegardes de Force et de Dextérité, et les attaques qui te visent ont un avantage.',
    implique: ['incapacitated'],
    changements: [...echecForDex, av('vs')],
  },
  {
    id: 'unconscious',
    nom: 'Inconscient',
    en: 'Unconscious',
    resume:
      'Tu es neutralisé, à terre et immobile, tu lâches ce que tu tiens, tu rates tes sauvegardes de Force et de Dextérité, et un coup porté à moins de 1,50 m devient critique.',
    implique: ['incapacitated', 'prone'],
    changements: [immobile, ...echecForDex, av('vs')],
  },
];

const PAR_ID = new Map(ETATS_5E.map((e) => [e.id, e]));
const PAR_NOM = new Map(
  ETATS_5E.flatMap((e) => [
    [normaliser(e.nom), e.id],
    [normaliser(e.en), e.id],
    [e.id, e.id],
  ]),
);

function normaliser(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** L'état d'un identifiant. */
export function etat5e(id: string): Etat5e | undefined {
  return PAR_ID.get(id as IdEtat);
}

/** L'identifiant d'un état depuis son id, son nom français (prototype) ou anglais. */
export function idEtat(nomOuId: string): IdEtat | undefined {
  return PAR_NOM.get(normaliser(nomOuId));
}

/** Ajoute les états impliqués (Inconscient entraîne Neutralisé et À terre), sans doublon. */
export function avecImplications(ids: Iterable<string>): IdEtat[] {
  const vus = new Set<IdEtat>();
  const pile = [...ids].map(idEtat).filter((x): x is IdEtat => !!x);
  while (pile.length) {
    const id = pile.pop()!;
    if (vus.has(id)) continue;
    vus.add(id);
    pile.push(...(PAR_ID.get(id)?.implique ?? []));
  }
  return IDS_ETATS.filter((id) => vus.has(id));
}

/** Neutralisé, directement ou par un autre état : l'aura et la concentration s'arrêtent. */
export function estNeutralise(ids: Iterable<string>): boolean {
  return avecImplications(ids).includes('incapacitated');
}
