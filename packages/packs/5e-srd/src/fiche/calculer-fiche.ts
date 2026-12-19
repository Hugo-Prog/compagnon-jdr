/**
 * Calcul de la fiche d'un personnage 5e (règles 2024, SRD 5.2.1).
 *
 * C'est l'équivalent de `derive()` du prototype, sans effets actifs ni états : la v1.0 les
 * ajoutera. Fonction pure : elle reçoit le personnage (ses choix et ses compteurs) et les
 * données (le SRD, plus les packs perso), et recalcule tout le reste. Rien de ce qu'elle
 * rend n'est stocké.
 */
import { calculer, type Contexte } from '@compagnon/moteur';
import { valeurAuNiveau } from '../donnees/echelles.ts';
import type { Classe, Donnees5e, Espece, Objet } from '../donnees/schemas.ts';
import { estPerso } from '../pack-perso/pack-perso-5e.ts';
import { COMPTEURS_5E, PERSO, type Personnage5e } from '../personnage/personnage-5e.ts';
import { attaqueArme, attaqueSorts, ddSorts, notationDegats } from '../regles/attaques.ts';
import { bonusMaitrise, bornerNiveau, modificateur } from '../regles/caracteristiques.ts';
import { classeArmure, type CategorieArmure } from '../regles/classe-armure.ts';
import { emplacementsDeSorts, niveauSortMax, type Emplacements } from '../regles/emplacements.ts';
import { pvMax, type DeVie } from '../regles/points-de-vie.ts';
import { bonusTest, initiative, valeurPassive } from '../regles/tests-d20.ts';

/** Les six caractéristiques, codes des données. */
export const CODES_CARACS = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type CodeCarac = (typeof CODES_CARACS)[number];

/** Les 18 compétences et leur caractéristique. */
export const CARAC_DE_COMPETENCE = {
  acr: 'dex',
  ani: 'wis',
  arc: 'int',
  ath: 'str',
  dec: 'cha',
  his: 'int',
  ins: 'wis',
  itm: 'cha',
  inv: 'int',
  med: 'wis',
  nat: 'int',
  prc: 'wis',
  prf: 'cha',
  per: 'cha',
  rel: 'int',
  slt: 'dex',
  ste: 'dex',
  sur: 'wis',
} as const satisfies Record<string, CodeCarac>;
export type CodeCompetence = keyof typeof CARAC_DE_COMPETENCE;

/** Identifiants du SRD qui changent un calcul de la fiche. */
const SRD = {
  defense: 'phbfstDefense000',
  archerie: 'phbfstArchery000',
  vigilant: 'phbftAlert000000',
  robustesseNaine: 'phbsptDwarvenTou',
  elfeSylvestre: 'phbsptWoodElfLin',
  auraDeProtection: 'phbpdnProtection',
} as const;

/** Ce qui donne la maîtrise d'une compétence. */
export type SourceMaitrise = 'historique' | 'classe' | 'espece' | 'aptitude';

/** Une aptitude acquise, avec ce qui l'a donnée. */
export interface AptitudeAcquise {
  /** Identifiant dans les données ; absent pour une aptitude saisie dans le personnage. */
  readonly id?: string;
  readonly nom: string;
  /** Niveau d'acquisition ; 0 pour un trait ou un don. */
  readonly niveau: number;
  readonly source: string;
  /** Vrai pour un contenu hors SRD (pack perso ou saisi) : badge « perso ». */
  readonly perso: boolean;
  /** Texte saisi, pour une aptitude perso sans identifiant. */
  readonly texte?: string;
}

/** Une ressource à décompter : `ressource.<id>` ou `lancementGratuit.<sort>`. */
export interface Ressource {
  /** Clé du compteur des utilisations dépensées. */
  readonly cle: string;
  readonly id: string;
  readonly nom: string;
  readonly max: number;
  /** Recharge : `lr` (repos long), `sr` (repos court). */
  readonly recharges: readonly string[];
  /** Vrai pour une réserve de points (Imposition des mains) plutôt que des cases. */
  readonly reserve: boolean;
  /**
   * Ce qu'un repos court rend : tout, un nombre d'utilisations (Conduit divin : 1), ou
   * rien. Un repos long rend toujours tout.
   */
  readonly recuperationCourte: 'tout' | number | null;
}

export interface Attaque {
  readonly objetId: string;
  readonly nom: string;
  readonly toucher: number;
  /** Notation des dégâts : `1d8+4`. */
  readonly degats: string;
  /** Type de dégâts, code des données (`slashing`…). */
  readonly type: string;
  /**
   * Dégâts en plus d'une aptitude passive, en notation de dés avec leur type en code des
   * données : `1d8 radiant` (Frappes radieuses du paladin, niveau 11).
   */
  readonly degatsEnPlus: readonly string[];
}

export interface Incantation {
  readonly carac: CodeCarac;
  readonly dd: number;
  readonly attaque: number;
  readonly emplacements: Emplacements;
  readonly niveauMax: number;
  /** Nombre de sorts à préparer (hors sorts toujours préparés). */
  readonly sortsPrepares: number;
  /** Nombre de sorts mineurs, s'il y en a. */
  readonly sortsMineurs: number;
}

export interface Fiche5e {
  readonly classe: Classe | undefined;
  readonly niveau: number;
  readonly maitrise: number;
  readonly caracteristiques: Readonly<
    Record<CodeCarac, { readonly score: number; readonly mod: number }>
  >;
  readonly sauvegardes: Readonly<
    Record<CodeCarac, { readonly bonus: number; readonly maitrise: boolean }>
  >;
  /** Bonus de l'Aura de protection, compris dans les sauvegardes (0 sans elle). */
  readonly aura: number;
  readonly competences: Readonly<
    Record<
      CodeCompetence,
      {
        readonly bonus: number;
        readonly maitrise: SourceMaitrise | null;
        /** Vrai si la maîtrise est doublée (expertise d'un pack perso). */
        readonly expertise: boolean;
      }
    >
  >;
  readonly perceptionPassive: number;
  readonly initiative: number;
  /** Vitesse en pieds (la fiche l'affiche en mètres : 30 pieds = 9 m). */
  readonly vitesse: number;
  readonly taille: string;
  /** Portée de la vision dans le noir, en pieds (0 sans elle). */
  readonly visionDansLeNoir: number;
  /** Résistances aux dégâts (codes des données : `fire`…), venues des packs perso. */
  readonly resistances: readonly string[];
  /** Maîtrises données par les packs perso, en plus de la classe et de l'historique. */
  readonly maitrisesPerso: {
    /** Outils, en texte libre. */
    readonly outils: readonly string[];
    /** `sim`, `mar`. */
    readonly armes: readonly string[];
    /** `lgt`, `med`, `hvy`, `shl`. */
    readonly armures: readonly string[];
  };
  readonly aptitudes: readonly AptitudeAcquise[];
  readonly ressources: readonly Ressource[];
  readonly incantation: Incantation | null;
  /** Sorts toujours préparés, non comptés dans la limite. */
  readonly sortsToujoursPrepares: readonly { readonly id: string; readonly source: string }[];
  readonly deVie: DeVie;
  readonly pvMax: number;
  readonly ca: number;
  readonly armure: Objet | undefined;
  readonly bouclier: boolean;
  readonly attaques: readonly Attaque[];
}

/** Vitesse en mètres, comme sur la fiche : 30 pieds → « 9 m ». */
export function enMetres(pieds: number): string {
  return `${((pieds / 5) * 1.5).toLocaleString('fr-FR')} m`;
}

const CATEGORIES: Readonly<Record<string, CategorieArmure>> = {
  light: 'legere',
  medium: 'intermediaire',
  heavy: 'lourde',
};

/**
 * Conditions d'une aptitude passive que les effets des données ne portent pas.
 * Hypothèse : on les code par identifiant, comme le prototype le faisait pour la Défense.
 */
const CONDITIONS_PASSIVES: Readonly<
  Record<string, (porte: { armure: Objet | undefined; bouclier: boolean }) => boolean>
> = {
  // Déplacement rapide du barbare : sans armure lourde.
  phbbrbFastMoveme: ({ armure }) => !(armure?.k === 'armor' && armure.cat === 'heavy'),
  // Déplacement sans armure du moine : ni armure ni bouclier.
  phbmnkUnarmoredM: ({ armure, bouclier }) => !armure && !bouclier,
};

/** Aptitudes passives déjà calculées à part (Défense, Archerie, Aura de protection). */
const PASSIVES_A_PART = new Set<string>([SRD.defense, SRD.archerie, SRD.auraDeProtection]);

/**
 * Maîtrise d'une arme : catégorie courante (`sim`) ou de guerre (`mar`), ou arme nommée
 * (`mar:rapier`, d'après le nom anglais sans espaces : « Hand Crossbow » → `handcrossbow`).
 */
function armeMaitrisee(maitrises: readonly string[], arme: Extract<Objet, { k: 'weapon' }>) {
  const categorie = arme.cat.startsWith('simple')
    ? 'sim'
    : arme.cat.startsWith('martial')
      ? 'mar'
      : '';
  if (!categorie) return false;
  const nom = arme.en.toLowerCase().replace(/[^a-z]/g, '');
  return maitrises.includes(categorie) || maitrises.includes(`${categorie}:${nom}`);
}

/**
 * Clé, dans `choix.choixAptitudes`, des options retenues pour un apport « au choix » d'une
 * aptitude ou d'un don perso (caractéristique, maîtrise) : `apport:<identifiant>:<rang>`.
 */
export const cleChoixApport = (aptitude: string, rang: number) => `apport:${aptitude}:${rang}`;

export function calculerFiche(personnage: Personnage5e, d: Donnees5e): Fiche5e {
  const choix = personnage.choix;
  const compteur = (cle: string) => personnage.compteurs[cle] ?? 0;
  const classe = d.classes.find((c) => c.id === choix.classe);
  const niveau = bornerNiveau(choix.niveau);
  const maitrise = bonusMaitrise(niveau);
  const espece: Espece | undefined = d.especes.find((e) => e.id === choix.espece);
  const nomDe = (id: string) =>
    (d.dons[id] ?? d.aptitudes[id] ?? d.sorts[id] ?? d.objets[id])?.name ?? id;

  // --- Historique (du SRD, d'un pack perso, ou saisi) ---------------------------------
  const historiqueDonnees = d.historiques.find((h) => h.id === choix.historique);
  const historique =
    choix.historique === PERSO
      ? {
          nom: choix.historiquePerso.nom || 'Historique perso',
          caracs: choix.historiquePerso.caracteristiques as readonly string[],
          competences: choix.historiquePerso.competences,
          don: choix.historiquePerso.don,
        }
      : historiqueDonnees && {
          nom: historiqueDonnees.name,
          caracs: historiqueDonnees.abilities as readonly string[],
          competences: historiqueDonnees.skills as readonly string[],
          don: historiqueDonnees.feat,
        };

  // --- Aptitudes acquises ----------------------------------------------------------------
  const aptitudes: AptitudeAcquise[] = [];
  const ajouter = (id: string, niv: number, source: string) =>
    aptitudes.push({ id, nom: nomDe(id), niveau: niv, source, perso: estPerso(id) });

  if (classe) {
    classe.features.filter((f) => f.lvl <= niveau).forEach((f) => ajouter(f.id, f.lvl, 'Classe'));
    if (choix.sousClasse === PERSO) {
      for (const a of choix.sousClassePerso.aptitudes)
        if (a.niveau <= niveau)
          aptitudes.push({
            nom: a.nom,
            niveau: a.niveau,
            source: choix.sousClassePerso.nom || 'Sous-classe perso',
            perso: true,
            texte: a.texte,
          });
    } else {
      const sousClasse = classe.subclasses.find((s) => s.id === choix.sousClasse);
      sousClasse?.features
        .filter((f) => f.lvl <= niveau)
        .forEach((f) => ajouter(f.id, f.lvl, sousClasse.name));
    }
    for (const [cle, options] of Object.entries(choix.choixAptitudes)) {
      const [aptitude, palier] = cle.split('@');
      if (Number(palier) <= niveau)
        options.forEach((id) => ajouter(id, Number(palier), `Option de ${nomDe(aptitude!)}`));
    }
  }
  if (espece) {
    espece.traits.forEach((id) => ajouter(id, 0, espece.name));
    for (const c of espece.choices)
      if (c.type === 'item')
        (choix.choixEspece[c.from] ?? [])
          .filter((id) => id !== PERSO)
          .forEach((id) => ajouter(id, 0, nomDe(c.from)));
  }
  if (historique?.don) ajouter(historique.don, 0, `Don d’origine (${historique.nom})`);
  for (const a of choix.aptitudesPerso)
    if (a.niveau <= niveau)
      aptitudes.push({
        nom: a.nom,
        niveau: a.niveau,
        source: 'Perso',
        perso: true,
        texte: a.texte,
      });
  const possede = (id: string) => aptitudes.some((a) => a.id === id);

  // --- Apports des packs perso (effets permanents chiffrés) ------------------------------
  /** Chaque apport des aptitudes et dons acquis, avec la clé de son choix éventuel. */
  const apports = aptitudes.flatMap((a) =>
    a.id
      ? ((d.dons[a.id] ?? d.aptitudes[a.id])?.apports ?? []).map((apport, rang) => ({
          apport,
          cle: cleChoixApport(a.id!, rang),
        }))
      : [],
  );
  /** Les options retenues dans l'assistant pour un choix, filtrées et limitées. */
  const retenus = (cle: string, parmi: readonly string[], nombre: number) =>
    (choix.choixAptitudes[cle] ?? []).filter((v) => parmi.includes(v)).slice(0, nombre);
  const bonusCaracs: { k: string; valeur: number; max: number }[] = [];
  const maitrisesPerso = {
    competence: new Set<string>(),
    expertise: new Set<string>(),
    sauvegarde: new Set<string>(),
    outil: [] as string[],
    arme: new Set<string>(),
    armure: new Set<string>(),
  };
  let visionApports = 0;
  const resistances = new Set<string>();
  for (const { apport, cle } of apports) {
    if (apport.t === 'caracteristique') {
      const k = apport.parmi.length === 1 ? apport.parmi[0] : retenus(cle, apport.parmi, 1)[0];
      if (k) bonusCaracs.push({ k, valeur: apport.valeur, max: apport.max });
    } else if (apport.t === 'maitrise') {
      const valeurs = [...apport.valeurs, ...retenus(cle, apport.parmi, apport.nombre)];
      const genre = apport.genre;
      if (genre === 'outil') maitrisesPerso.outil.push(...valeurs);
      else valeurs.forEach((v) => maitrisesPerso[genre].add(v));
    } else if (apport.t === 'vision') visionApports = Math.max(visionApports, apport.pieds);
    else if (apport.t === 'resistance') apport.degats.forEach((t) => resistances.add(t));
  }

  // --- Caractéristiques ---------------------------------------------------------------
  const scoreBase = (k: CodeCarac) =>
    (choix.methodeCaracs === 'standard' ? choix.tableauStandard[k] : choix.base[k]) || 8;
  const bonusHistorique: Partial<Record<string, number>> =
    choix.modeBonus === '111'
      ? Object.fromEntries((historique?.caracs ?? []).map((k) => [k, 1]))
      : choix.bonusHistorique;
  const score = (k: CodeCarac) => {
    let total = scoreBase(k) + (bonusHistorique[k] ?? 0);
    for (const [palier, ajouts] of Object.entries(choix.ameliorations))
      if (Number(palier) <= niveau) total += ajouts[k] ?? 0;
    // Un apport monte la valeur jusqu'à son propre plafond (20, ou plus pour une faveur).
    return bonusCaracs
      .filter((b) => b.k === k)
      .reduce(
        (valeur, b) => Math.max(valeur, Math.min(b.max, valeur + b.valeur)),
        Math.min(20, total),
      );
  };
  const caracteristiques = Object.fromEntries(
    CODES_CARACS.map((k) => [k, { score: score(k), mod: modificateur(score(k)) }]),
  ) as Record<CodeCarac, { score: number; mod: number }>;
  const mod = (k: CodeCarac) => caracteristiques[k].mod;

  // --- Formules des données (`@prof`, `@abilities.cha.mod`, `@scale.…`) -----------------
  /** Valeur d'une échelle au niveau du personnage : nombre, dé ou période (`lr`, `sr`). */
  const valeurEchelle = (chemin: string) => {
    const echelle = /^scale\.([\w-]+)\.([\w-]+)$/.exec(chemin);
    if (!echelle || !classe) return undefined;
    const [, porteur, cle] = echelle;
    const valeurs =
      porteur === classe.id
        ? classe.scales[cle!]
        : aptitudes
            .map((a) => (a.id ? d.aptitudes[a.id]?.scale : undefined))
            .find((s) => s?.id === porteur)?.values[cle!];
    return valeurs && valeurAuNiveau(valeurs, niveau);
  };
  const contexte: Contexte = (chemin) => {
    if (chemin === 'prof') return maitrise;
    if (chemin === 'details.level') return niveau;
    const carac = /^abilities\.(\w+)\.mod$/.exec(chemin)?.[1];
    if (carac)
      return (CODES_CARACS as readonly string[]).includes(carac)
        ? mod(carac as CodeCarac)
        : undefined;
    const classeNiveau = /^classes\.([\w-]+)\.levels$/.exec(chemin)?.[1];
    if (classeNiveau) return classeNiveau === classe?.id ? niveau : 0;
    if (chemin.startsWith('scale.') && classe) {
      const valeur = valeurEchelle(chemin);
      return typeof valeur === 'number' ? valeur : 0;
    }
    return undefined;
  };
  const evaluer = (formule: string) => {
    const resultat = calculer(formule, contexte);
    return resultat.ok ? resultat.valeur : 0;
  };

  // --- Ressources ---------------------------------------------------------------------------
  const ressources: Ressource[] = [];
  for (const a of aptitudes) {
    const element = a.id ? (d.aptitudes[a.id] ?? d.dons[a.id]) : undefined;
    const uses = element?.uses;
    // « 20 » : en Foundry, un nombre d'utilisations « illimité » de fait.
    if (!a.id || !uses || uses.max === '20') continue;
    // La période peut venir d'une échelle : l'Inspiration bardique se recharge au repos
    // long, puis au repos court à partir du niveau 5 (`@scale.bardic-inspiration.recovery`).
    const periodes = uses.rec.map((r) => ({
      ...r,
      p: r.p.startsWith('@') ? valeurEchelle(r.p.slice(1)) : r.p,
    }));
    const recharges = periodes
      .map((r) => r.p)
      .filter((p): p is 'lr' | 'sr' => p === 'lr' || p === 'sr');
    if (!recharges.length) continue;
    const max = evaluer(uses.max);
    if (max <= 0) continue;
    const courte = periodes.find((r) => r.p === 'sr');
    ressources.push({
      cle: COMPTEURS_5E.ressource(a.id),
      id: a.id,
      nom: a.nom,
      max,
      recharges,
      reserve: max > 10,
      recuperationCourte: !courte
        ? null
        : courte.t === 'formula'
          ? Math.max(0, evaluer(courte.f ?? '0'))
          : 'tout',
    });
  }

  // --- Sorts --------------------------------------------------------------------------------
  let incantation: Incantation | null = null;
  if (classe?.caster) {
    const emplacements = emplacementsDeSorts(classe.caster.prog, niveau);
    const echelle = (cle: string) => {
      const valeurs = classe.scales[cle];
      const v = valeurs && valeurAuNiveau(valeurs, niveau);
      return typeof v === 'number' ? v : 0;
    };
    const carac = classe.caster.ab;
    incantation = {
      carac,
      dd: ddSorts(mod(carac), maitrise),
      attaque: attaqueSorts(mod(carac), maitrise),
      emplacements,
      niveauMax: niveauSortMax(emplacements),
      sortsPrepares: echelle('max-prepared'),
      sortsMineurs: echelle('cantrips-known'),
    };
  }
  const sortsToujoursPrepares: { id: string; source: string }[] = [];
  for (const a of aptitudes) {
    const accordes = a.id ? d.aptitudes[a.id]?.grants : undefined;
    for (const g of accordes ?? []) {
      if (g.lvl > niveau) continue;
      for (const sort of g.spells) {
        if (!d.sorts[sort]) continue;
        sortsToujoursPrepares.push({ id: sort, source: a.nom });
        if (g.free) {
          const max = evaluer(g.free);
          if (max > 0)
            ressources.push({
              cle: COMPTEURS_5E.lancementGratuit(sort),
              id: sort,
              nom: `${d.sorts[sort].name} (gratuit)`,
              max,
              recharges: [g.per === 'sr' ? 'sr' : 'lr'],
              reserve: false,
              recuperationCourte: g.per === 'sr' ? 'tout' : null,
            });
        }
      }
    }
  }
  // Sous-classe saisie dans l'assistant : la saisie ne donne pas le niveau d'obtention. On
  // garde les sorts lançables avec les emplacements du personnage (décision d'Hugo du
  // 11 décembre 2026). Un pack perso, lui, donne ces niveaux.
  if (choix.sousClasse === PERSO)
    choix.sousClassePerso.sorts
      .filter((s) => {
        const sort = d.sorts[s];
        return sort !== undefined && sort.lvl <= (incantation?.niveauMax ?? 0);
      })
      .forEach((s) =>
        sortsToujoursPrepares.push({
          id: s,
          source: choix.sousClassePerso.nom || 'Sous-classe perso',
        }),
      );
  for (const [source, sorts] of Object.entries(choix.sortsAuChoix))
    if (possede(source))
      sorts
        .filter((s) => d.sorts[s])
        .forEach((s) => sortsToujoursPrepares.push({ id: s, source: nomDe(source) }));

  // --- CA -----------------------------------------------------------------------------------
  let armure: Objet | undefined;
  let bouclier = false;
  /** Bonus du bouclier porté : 2, ou la valeur d'un bouclier perso. */
  let bonusBouclier = 0;
  for (const o of personnage.inventaire) {
    const objet = o.elementId ? d.objets[o.elementId] : undefined;
    if (!o.equipe || objet?.k !== 'armor') continue;
    if (objet.cat === 'shield') {
      bouclier = true;
      bonusBouclier = objet.ac ?? 2;
    } else armure = objet;
  }
  const categorie = armure?.k === 'armor' ? CATEGORIES[armure.cat] : undefined;
  let ca: number;
  if (armure?.k === 'armor' && categorie && armure.ac !== null) {
    ca = classeArmure({
      modDex: mod('dex'),
      armure: { categorie, base: armure.ac },
      bouclier: bonusBouclier,
      bonus: possede(SRD.defense) ? [1] : [],
    });
  } else {
    // Défense sans armure : barbare (Con), moine sans bouclier (Sag).
    const sansArmure =
      classe?.id === 'barbarian' ? mod('con') : classe?.id === 'monk' && !bouclier ? mod('wis') : 0;
    ca = classeArmure({ modDex: mod('dex'), bouclier: bonusBouclier, bonus: [sansArmure] });
  }

  // --- Aptitudes passives chiffrées (effets « transfer » des données) ----------------------
  // Les autres (avantages, résistances, critique…) attendent les effets de la v1.0.
  const passifs = {
    sauvegardes: [] as number[],
    competences: {} as Partial<Record<string, number[]>>,
    vitesse: [] as number[],
    toucher: { mw: [] as number[], rw: [] as number[] },
    degats: { mw: [] as string[], rw: [] as string[] },
  };
  for (const a of aptitudes) {
    if (!a.id || PASSIVES_A_PART.has(a.id)) continue;
    const condition = CONDITIONS_PASSIVES[a.id];
    if (condition && !condition({ armure, bouclier })) continue;
    for (const effet of (d.dons[a.id] ?? d.aptitudes[a.id])?.eff ?? []) {
      if (!effet.tr || effet.dis || effet.lk) continue;
      for (const [cle, mode, valeur] of effet.ch) {
        if (mode !== 'add') continue;
        const des = typeof valeur === 'string' ? /^(\d*d\d+)(?:\[(\w+)\])?$/.exec(valeur) : null;
        const genre = /^(?:atk|dmg)\.(mw|rw)$/.exec(cle)?.[1] as 'mw' | 'rw' | undefined;
        if (des) {
          if (genre && cle.startsWith('dmg'))
            passifs.degats[genre].push(des[2] ? `${des[1]} ${des[2]}` : des[1]!);
          continue;
        }
        const n = typeof valeur === 'number' ? valeur : evaluer(valeur);
        const competence = /^skill\.(\w+)$/.exec(cle)?.[1];
        if (cle === 'save') passifs.sauvegardes.push(n);
        else if (cle === 'speed') passifs.vitesse.push(n);
        else if (genre && cle.startsWith('atk')) passifs.toucher[genre].push(n);
        else if (competence) (passifs.competences[competence] ??= []).push(n);
      }
    }
  }

  // --- Bonus des apports (packs perso), avec leur condition d'équipement ---------------
  const lourde = armure?.k === 'armor' && armure.cat === 'heavy';
  const conditionRemplie = (si: string | undefined) =>
    si === undefined ||
    (si === 'sans-armure' && !armure) ||
    (si === 'sans-armure-lourde' && !lourde) ||
    (si === 'avec-armure' && armure !== undefined) ||
    (si === 'avec-bouclier' && bouclier);
  const bonusSauvegarde: Partial<Record<string, number[]>> = {};
  const bonusInitiative: number[] = [];
  const bonusDegats = { mw: 0, rw: 0 };
  let bonusPvParNiveau = 0;
  for (const { apport } of apports) {
    if (apport.t !== 'bonus' || !conditionRemplie(apport.si)) continue;
    const [genre, code] = apport.cible.split(':') as [string, string | undefined];
    if (genre === 'degats' && (code === 'mw' || code === 'rw')) {
      if (/d/.test(apport.valeur)) passifs.degats[code].push(apport.valeur);
      else bonusDegats[code] += Number(apport.valeur) || 0;
      continue;
    }
    const n = evaluer(apport.valeur);
    if (genre === 'ca') ca += n;
    else if (genre === 'vitesse') passifs.vitesse.push(n);
    else if (genre === 'initiative') bonusInitiative.push(n);
    else if (genre === 'pv-par-niveau') bonusPvParNiveau += n;
    else if (genre === 'sauvegardes') passifs.sauvegardes.push(n);
    else if (genre === 'sauvegarde' && code) (bonusSauvegarde[code] ??= []).push(n);
    else if (genre === 'competence' && code) (passifs.competences[code] ??= []).push(n);
    else if (genre === 'attaque' && (code === 'mw' || code === 'rw')) passifs.toucher[code].push(n);
  }

  // --- PV -----------------------------------------------------------------------------------
  const deVie = (classe?.hd ?? 8) as DeVie;
  const pv = Math.max(
    1,
    pvMax({
      de: deVie,
      niveau,
      modCon: mod('con'),
      jets: choix.pvParNiveau,
      bonusParNiveau: (possede(SRD.robustesseNaine) ? 1 : 0) + bonusPvParNiveau,
    }) + compteur(COMPTEURS_5E.ajustementPvMax),
  );

  // --- Tests : sauvegardes, compétences, initiative -----------------------------------------
  const aura = possede(SRD.auraDeProtection) ? Math.max(1, mod('cha')) : 0;
  const sauvegardes = Object.fromEntries(
    CODES_CARACS.map((k) => {
      const maitrisee =
        ((classe?.saves as readonly string[] | undefined)?.includes(k) ?? false) ||
        maitrisesPerso.sauvegarde.has(k);
      return [
        k,
        {
          bonus: bonusTest({
            modCarac: mod(k),
            maitrise: maitrisee ? 'maitrise' : 'aucune',
            bonusMaitrise: maitrise,
            bonus: [aura, ...passifs.sauvegardes, ...(bonusSauvegarde[k] ?? [])],
          }),
          maitrise: maitrisee,
        },
      ];
    }),
  ) as Fiche5e['sauvegardes'];

  const sources = new Map<string, SourceMaitrise>();
  (historique?.competences ?? []).forEach((s) => s && sources.set(s, 'historique'));
  choix.competences.forEach((s) => sources.has(s) || sources.set(s, 'classe'));
  for (const c of espece?.choices ?? [])
    if (c.type === 'skill')
      (choix.choixEspece[c.from] ?? []).forEach((s) => sources.has(s) || sources.set(s, 'espece'));
  maitrisesPerso.competence.forEach((s) => sources.has(s) || sources.set(s, 'aptitude'));
  // L'expertise suppose la maîtrise : elle la donne si elle manque.
  maitrisesPerso.expertise.forEach((s) => sources.has(s) || sources.set(s, 'aptitude'));
  const competences = Object.fromEntries(
    (Object.keys(CARAC_DE_COMPETENCE) as CodeCompetence[]).map((code) => {
      const source = sources.get(code) ?? null;
      const expertise = maitrisesPerso.expertise.has(code);
      return [
        code,
        {
          bonus: bonusTest({
            modCarac: mod(CARAC_DE_COMPETENCE[code]),
            maitrise: expertise ? 'expertise' : source ? 'maitrise' : 'aucune',
            bonusMaitrise: maitrise,
            bonus: passifs.competences[code] ?? [],
          }),
          maitrise: source,
          expertise,
        },
      ];
    }),
  ) as Fiche5e['competences'];

  const vitesseBase =
    (possede(SRD.elfeSylvestre) ? 35 : (espece?.speed ?? 30)) +
    passifs.vitesse.reduce((a, b) => a + b, 0);
  const vitesse = Math.max(
    0,
    Math.floor((vitesseBase - 5 * compteur(COMPTEURS_5E.epuisement)) / 5) * 5,
  );
  const taille = choix.taille || (espece && espece.size.length === 1 ? (espece.size[0] ?? '') : '');

  // --- Attaques des armes équipées --------------------------------------------------------
  const maitrisesArmes = [...(classe?.weapons ?? []), ...maitrisesPerso.arme];
  const attaques: Attaque[] = [];
  for (const o of personnage.inventaire) {
    const objet = o.elementId ? d.objets[o.elementId] : undefined;
    if (!o.equipe || !o.elementId || objet?.k !== 'weapon') continue;
    const distance = objet.cat.endsWith('R');
    const maitrisee = armeMaitrisee(maitrisesArmes, objet);
    const genre = distance ? 'rw' : 'mw';
    const { toucher, modDegats } = attaqueArme({
      modFor: mod('str'),
      modDex: mod('dex'),
      finesse: objet.props.includes('fin'),
      distance,
      maitrisee,
      bonusMaitrise: maitrise,
      bonusToucher:
        (distance && possede(SRD.archerie) ? 2 : 0) +
        passifs.toucher[genre].reduce((a, b) => a + b, 0),
    });
    attaques.push({
      objetId: o.elementId,
      nom: objet.name,
      toucher,
      degats: notationDegats(objet.dmg || '1', modDegats + bonusDegats[genre]),
      type: objet.dt,
      degatsEnPlus: passifs.degats[genre],
    });
  }

  return {
    classe,
    niveau,
    maitrise,
    caracteristiques,
    sauvegardes,
    aura,
    competences,
    perceptionPassive: valeurPassive(competences.prc.bonus),
    initiative: initiative(mod('dex'), [
      ...(possede(SRD.vigilant) ? [maitrise] : []),
      ...bonusInitiative,
    ]),
    vitesse,
    taille,
    visionDansLeNoir: Math.max(espece?.dark ?? 0, visionApports),
    resistances: [...resistances],
    maitrisesPerso: {
      outils: maitrisesPerso.outil,
      armes: [...maitrisesPerso.arme],
      armures: [...maitrisesPerso.armure],
    },
    aptitudes,
    ressources,
    incantation,
    sortsToujoursPrepares,
    deVie,
    pvMax: pv,
    ca,
    armure,
    bouclier,
    attaques,
  };
}
