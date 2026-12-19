/**
 * Les valeurs imprimées sur la fiche d'un personnage 5e : l'équivalent de `sheetData()`
 * du prototype.
 *
 * Fonction pure : elle part de la fiche calculée (`calculerFiche`), sans effets actifs ni
 * états en cours, et rend du texte prêt à écrire. La fiche officielle et la fiche maison
 * impriment exactement les mêmes valeurs. Les PV actuels ne sont jamais remplis : ils se
 * notent au crayon.
 */
import type { Donnees5e, Sort } from '../donnees/schemas.ts';
import {
  calculerFiche,
  CARAC_DE_COMPETENCE,
  CODES_CARACS,
  type CodeCarac,
  type CodeCompetence,
} from '../fiche/calculer-fiche.ts';
import type { Emplacements } from '../regles/emplacements.ts';
import { COMPTEURS_5E, PERSO, type Personnage5e } from '../personnage/personnage-5e.ts';
import {
  metres,
  NOM_CARAC,
  NOM_COMPETENCE,
  nomMaitriseArme,
  nomOutil,
  signe,
  TYPE_DEGATS,
} from './libelles.ts';

export const PIECES = ['pc', 'pa', 'pe', 'po', 'pp'] as const;
export type Piece = (typeof PIECES)[number];

/** Une ligne du tableau des attaques : nom, bonus (ou DD), dégâts et type, notes. */
export type LigneAttaque = readonly [string, string, string, string];

/** Une ligne du tableau des sorts : niveau, nom, temps, portée, composantes, notes. */
export type LigneSort = readonly [string, string, string, string, string, string];

export interface ValeursFiche5e {
  // --- Identité -----------------------------------------------------------------------
  readonly name: string;
  readonly bg: string;
  readonly cls: string;
  readonly species: string;
  readonly sub: string;
  readonly level: string;
  readonly xp: string;
  // --- Combat -------------------------------------------------------------------------
  readonly ac: string;
  readonly shield: boolean;
  /** PV temporaires, s'il y en a. Les PV actuels restent vides, pour le crayon. */
  readonly hpTemp: string;
  readonly hpMax: string;
  readonly hdSpent: string;
  readonly hdMax: string;
  readonly prof: string;
  readonly init: string;
  readonly speed: string;
  readonly size: string;
  readonly passive: string;
  readonly insp: boolean;
  // --- Caractéristiques, sauvegardes, compétences -------------------------------------
  readonly abil: Readonly<Record<CodeCarac, { readonly score: string; readonly mod: string }>>;
  readonly saves: Readonly<Record<CodeCarac, { readonly p: boolean; readonly v: string }>>;
  readonly skills: Readonly<Record<CodeCompetence, { readonly p: boolean; readonly v: string }>>;
  readonly attacks: readonly LigneAttaque[];
  // --- Aptitudes et maîtrises ---------------------------------------------------------
  /** Aptitudes de classe et de sous-classe, par niveau, avec leurs ressources. */
  readonly features: string;
  /** Traits d'espèce. */
  readonly spTraits: string;
  readonly feats: string;
  readonly armor: Readonly<Partial<Record<'lgt' | 'med' | 'hvy' | 'shl', boolean>>>;
  readonly weapons: string;
  readonly tools: string;
  // --- Sorts --------------------------------------------------------------------------
  readonly spAbility: string;
  readonly spMod: string;
  readonly spDc: string;
  readonly spAtk: string;
  /** Emplacements par niveau de sort, du 1er au 9e. */
  readonly slots: readonly number[];
  readonly spells: readonly LigneSort[];
  // --- Histoire et équipement ---------------------------------------------------------
  readonly aspect: string;
  readonly story: string;
  readonly align: string;
  readonly langs: string;
  readonly equip: string;
  readonly coins: Readonly<Record<Piece, string>>;
  readonly notes: string;
}

const TAILLES: Readonly<Record<string, string>> = { sm: 'Petite', med: 'Moyenne' };

/** Nombre de lignes du tableau des attaques. */
const LIGNES_ATTAQUES = 6;

/** Temps d'incantation abrégé, comme sur la fiche : « 1 A », « 1 AB », « 10 min ». */
function tempsCourt(s: Sort): string {
  const [unite, valeur] = s.time;
  const n = valeur || 1;
  switch (unite) {
    case 'action':
      return '1 A';
    case 'bonus':
      return '1 AB';
    case 'reaction':
      return '1 R';
    case 'minute':
      return `${n} min`;
    case 'hour':
      return `${n} h`;
    case 'special':
      return 'Spécial';
    default:
      return unite;
  }
}

/** Portée abrégée : « Contact », « 18 m »… */
function porteeCourte(s: Sort): string {
  const [unite, valeur] = s.range;
  switch (unite) {
    case 'self':
      return 'Personnelle';
    case 'touch':
      return 'Contact';
    case 'ft':
      return metres(Number(valeur) || 0);
    case 'mi':
      return `${valeur ?? ''} km`;
    case 'any':
      return 'Illimitée';
    default:
      return 'Spéciale';
  }
}

/** Composantes : « C · R · V,S,M ». */
function composantes(s: Sort): string {
  const vsm = [s.v && 'V', s.s && 'S', s.m && 'M'].filter(Boolean).join(',');
  return [s.conc && 'C', s.rit && 'R', vsm].filter(Boolean).join(' · ');
}

/** Emplacements du 1er au 9e niveau ; la magie de pacte n'en a qu'à un niveau. */
function emplacementsParNiveau(e: Emplacements): number[] {
  return Array.from({ length: 9 }, (_, i) =>
    e.type === 'pacte' ? (i + 1 === e.niveauSort ? e.nombre : 0) : (e.parNiveau[i] ?? 0),
  );
}

/** « 1d8 radiant » (type en code des données) → « 1d8 radiant » en français. */
function traduireTypeDegats(degats: string): string {
  const [des, ...type] = degats.split(' ');
  const code = type.join(' ');
  return code ? `${des} ${TYPE_DEGATS[code] ?? code}` : degats;
}

const nombre = (n: number | undefined): string => (n ? String(n) : '');

export function donneesFiche(personnage: Personnage5e, d: Donnees5e): ValeursFiche5e {
  const f = calculerFiche(personnage, d);
  const choix = personnage.choix;
  const compteur = (cle: string) => personnage.compteurs[cle] ?? 0;
  const classe = f.classe;
  const espece = d.especes.find((e) => e.id === choix.espece);
  const nomDe = (id: string) =>
    (d.dons[id] ?? d.aptitudes[id] ?? d.sorts[id] ?? d.objets[id])?.name ?? id;

  // --- Identité ---------------------------------------------------------------------------
  const historique =
    choix.historique === PERSO
      ? choix.historiquePerso.nom || 'Historique perso'
      : (d.historiques.find((h) => h.id === choix.historique)?.name ?? '');
  const sousClasse =
    choix.sousClasse === PERSO
      ? choix.sousClassePerso.nom || 'Sous-classe perso'
      : (classe?.subclasses.find((s) => s.id === choix.sousClasse)?.name ?? '');
  const xp = compteur(COMPTEURS_5E.xp);

  // --- Tests -------------------------------------------------------------------------------
  const abil = Object.fromEntries(
    CODES_CARACS.map((k) => [
      k,
      { score: String(f.caracteristiques[k].score), mod: signe(f.caracteristiques[k].mod) },
    ]),
  ) as Record<CodeCarac, { score: string; mod: string }>;
  const saves = Object.fromEntries(
    CODES_CARACS.map((k) => [
      k,
      { p: f.sauvegardes[k].maitrise, v: signe(f.sauvegardes[k].bonus) },
    ]),
  ) as Record<CodeCarac, { p: boolean; v: string }>;
  const skills = Object.fromEntries(
    (Object.keys(CARAC_DE_COMPETENCE) as CodeCompetence[]).map((k) => [
      k,
      { p: f.competences[k].maitrise !== null, v: signe(f.competences[k].bonus) },
    ]),
  ) as Record<CodeCompetence, { p: boolean; v: string }>;

  // --- Sorts du personnage : mineurs, toujours préparés, préparés ------------------------------
  const sourceToujours = new Map(f.sortsToujoursPrepares.map((s) => [s.id, s.source]));
  const mesSorts = [
    ...new Set([...choix.sortsMineurs, ...sourceToujours.keys(), ...choix.sortsPrepares]),
  ]
    .filter((id) => d.sorts[id])
    .sort((a, b) => {
      const sa = d.sorts[a]!;
      const sb = d.sorts[b]!;
      return sa.lvl - sb.lvl || sa.name.localeCompare(sb.name, 'fr');
    });

  // --- Attaques : armes équipées, puis sorts mineurs offensifs ------------------------------
  const attacks: LigneAttaque[] = f.attaques.map((a) => [
    a.nom,
    signe(a.toucher),
    `${a.degats} ${TYPE_DEGATS[a.type] ?? a.type}`.trim(),
    // Dégâts passifs en plus (Frappes radieuses…) : « +1d8 radiant », type traduit.
    a.degatsEnPlus.map((d) => `+${traduireTypeDegats(d)}`).join(', '),
  ]);
  const inc = f.incantation;
  if (inc)
    for (const id of mesSorts) {
      const s = d.sorts[id]!;
      const jet = s.lvl === 0 ? s.rolls?.find((r) => r.k === 'dmg') : undefined;
      if (!jet) continue;
      // Les sorts mineurs gagnent un dé aux niveaux 5, 11 et 17.
      const des = jet.n * (1 + [5, 11, 17].filter((n) => f.niveau >= n).length);
      attacks.push([
        s.name,
        jet.at ? signe(inc.attaque) : `DD ${inc.dd}`,
        `${des}d${jet.f} ${TYPE_DEGATS[jet.t] ?? jet.t}`.trim(),
        jet.sv && jet.sv in NOM_CARAC
          ? `sauvegarde de ${NOM_CARAC[jet.sv as CodeCarac]}`
          : 'sort mineur',
      ]);
    }

  // --- Aptitudes, traits d'espèce, dons -----------------------------------------------------
  const suffixeRessource = (id: string) => {
    const r = f.ressources.find((x) => x.cle === COMPTEURS_5E.ressource(id));
    if (!r) return '';
    return r.reserve ? ` (réserve ${r.max})` : ` (${r.max} utilisation${r.max > 1 ? 's' : ''})`;
  };
  const sourcesEspece = new Set(
    espece ? [espece.name, ...espece.choices.map((c) => nomDe(c.from))] : [],
  );
  const dons: string[] = [];
  const capacites: [number, string][] = [];
  for (const a of f.aptitudes) {
    if (sourcesEspece.has(a.source)) {
      // Seul le don d'origine choisi par l'espèce (Talentueux) va avec les dons.
      if (a.id && d.dons[a.id]?.cat === 'origin') dons.push(`${a.nom} (${a.source})`);
      continue;
    }
    if (!a.id && a.source === 'Perso') {
      dons.push(a.nom);
      continue;
    }
    if (a.id && d.dons[a.id]) {
      dons.push(a.nom + (a.source.startsWith('Don d') ? ' (origine)' : ''));
      continue;
    }
    capacites.push([
      a.niveau,
      `${a.nom}${a.niveau ? ` (niv. ${a.niveau})` : ''}${a.id ? suffixeRessource(a.id) : ''}`,
    ]);
  }
  const features = capacites
    .sort((a, b) => a[0] - b[0])
    .map(([, texte]) => texte)
    .join('\n');

  const traits: string[] = [];
  if (espece) {
    espece.traits.forEach((id) => traits.push(nomDe(id)));
    for (const c of espece.choices) {
      const retenus = choix.choixEspece[c.from] ?? [];
      if (c.type === 'skill')
        retenus.forEach((s) =>
          traits.push(`${nomDe(c.from)} : ${NOM_COMPETENCE[s as CodeCompetence] ?? s}`),
        );
      else if (c.sub !== 'origin')
        retenus.filter((id) => id !== PERSO).forEach((id) => traits.push(nomDe(id)));
    }
  }
  // Vision dans le noir de l'espèce, ou d'un apport de pack perso s'il porte plus loin.
  if (f.visionDansLeNoir) traits.push(`Vision dans le noir ${metres(f.visionDansLeNoir)}`);
  if (f.resistances.length)
    traits.push(`Résistance : ${f.resistances.map((t) => TYPE_DEGATS[t] ?? t).join(', ')}`);

  // --- Maîtrises ------------------------------------------------------------------------------
  const armor = Object.fromEntries(
    [...(classe?.armor ?? []), ...f.maitrisesPerso.armures].map((k) => [k, true]),
  );
  const outilHistorique =
    choix.historique === PERSO
      ? choix.historiquePerso.outil
      : d.historiques.find((h) => h.id === choix.historique)?.tool;
  const tools = [
    // L'outil retenu dans l'assistant, quand l'historique en laisse un au choix.
    outilHistorique?.startsWith('choice:') && choix.outilHistorique
      ? choix.outilHistorique
      : outilHistorique
        ? nomOutil(outilHistorique)
        : '',
    ...(classe?.tools ?? []).map(nomOutil),
    ...f.maitrisesPerso.outils,
  ]
    .filter(Boolean)
    .join(', ');

  // --- Tableau des sorts ----------------------------------------------------------------------
  const spells: LigneSort[] = mesSorts.map((id) => {
    const s = d.sorts[id]!;
    const source = sourceToujours.get(id);
    const gratuit = f.ressources.find((r) => r.cle === COMPTEURS_5E.lancementGratuit(id));
    const notes = [
      source !== undefined
        ? classe?.caster && s.cls.includes(classe.id)
          ? 'toujours préparé'
          : source
        : '',
      gratuit ? `gratuit ${gratuit.max}/RL` : '',
    ]
      .filter(Boolean)
      .join(', ');
    return [String(s.lvl), s.name, tempsCourt(s), porteeCourte(s), composantes(s), notes];
  });
  return {
    name: personnage.nom,
    bg: historique,
    cls: classe?.name ?? '',
    species: espece?.name ?? '',
    sub: sousClasse,
    level: String(f.niveau),
    xp: xp ? xp.toLocaleString('fr-FR') : '',
    ac: String(f.ca),
    shield: f.bouclier,
    hpTemp: nombre(compteur(COMPTEURS_5E.pvTemporaires)),
    hpMax: String(f.pvMax),
    hdSpent: nombre(compteur(COMPTEURS_5E.desDeVieDepenses)),
    hdMax: `${f.niveau}d${f.deVie}`,
    prof: signe(f.maitrise),
    init: signe(f.initiative),
    speed: metres(f.vitesse),
    size: TAILLES[f.taille] ?? '',
    passive: String(f.perceptionPassive),
    insp: compteur(COMPTEURS_5E.inspiration) > 0,
    abil,
    saves,
    skills,
    attacks: attacks.slice(0, LIGNES_ATTAQUES),
    features,
    spTraits: traits.join('\n'),
    feats: dons.join('\n'),
    armor,
    weapons: [...new Set([...(classe?.weapons ?? []), ...f.maitrisesPerso.armes])]
      .map(nomMaitriseArme)
      .join(', '),
    tools,
    spAbility: inc ? NOM_CARAC[inc.carac] : '',
    spMod: inc ? signe(f.caracteristiques[inc.carac].mod) : '',
    spDc: inc ? String(inc.dd) : '',
    spAtk: inc ? signe(inc.attaque) : '',
    slots: inc ? emplacementsParNiveau(inc.emplacements) : [],
    spells,
    aspect: choix.apparence,
    story: choix.histoire,
    align: choix.alignement,
    langs: '',
    equip: personnage.inventaire
      .map((o) => {
        const nom = (o.elementId && d.objets[o.elementId]?.name) || o.nom;
        return nom + (o.qte > 1 ? ` ×${o.qte}` : '');
      })
      .filter(Boolean)
      .join(', '),
    coins: Object.fromEntries(
      PIECES.map((p) => [p, String(compteur(COMPTEURS_5E.pieces(p)))]),
    ) as Record<Piece, string>,
    notes: personnage.notes,
  };
}
