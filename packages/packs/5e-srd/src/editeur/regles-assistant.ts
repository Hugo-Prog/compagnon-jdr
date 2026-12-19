/**
 * Règles de l'assistant de la 5e : ce que chaque étape demande et ce qui y manque.
 *
 * Reprend `STEPS`, `classChoices`, `bonusOk` et `spellOk` du prototype. Fonctions pures :
 * elles lisent le personnage et les données, sans rien modifier.
 */
import type { Classe, Donnees5e, Historique } from '../donnees/schemas.ts';
import {
  calculerFiche,
  cleChoixApport,
  CODES_CARACS,
  type CodeCarac,
  type Fiche5e,
} from '../fiche/calculer-fiche.ts';
import { PERSO, type Choix5e, type Personnage5e } from '../personnage/personnage-5e.ts';
import { familleOutilAuChoix, NOM_CARAC, pluriel } from './libelles.ts';

/** Tableau standard des règles 2024. */
export const TABLEAU_STANDARD = [15, 14, 13, 12, 10, 8] as const;

/** Achat de points : coût de chaque valeur, 27 points au total. */
export const COUT_POINTS: Readonly<Record<number, number>> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};
export const POINTS_A_DEPENSER = 27;

/** Options de style de combat qui font choisir 2 sorts mineurs, et dans quelle liste. */
export const SORTS_MINEURS_D_OPTION: Readonly<Record<string, string>> = {
  phbfstBlessedWar: 'cleric',
  phbfstDruidicWar: 'druid',
};

/** Ce que le personnage a choisi comme historique, quelle qu'en soit la source. */
export interface HistoriqueRetenu {
  readonly nom: string;
  readonly caracs: readonly CodeCarac[];
  readonly competences: readonly string[];
  readonly don: string;
  readonly perso: boolean;
  /** L'historique des données (SRD ou pack perso), absent pour une saisie minimale. */
  readonly donnees?: Historique;
}

export function historiqueRetenu(choix: Choix5e, d: Donnees5e): HistoriqueRetenu | undefined {
  if (choix.historique === PERSO) {
    const h = choix.historiquePerso;
    return {
      nom: h.nom || 'Historique perso',
      caracs: h.caracteristiques,
      competences: h.competences.filter(Boolean),
      don: h.don,
      perso: true,
    };
  }
  const h = d.historiques.find((x) => x.id === choix.historique);
  return (
    h && {
      nom: h.name,
      caracs: h.abilities,
      competences: h.skills,
      don: h.feat,
      perso: h.id.startsWith('perso:'),
      donnees: h,
    }
  );
}

export const classeDe = (choix: Choix5e, d: Donnees5e): Classe | undefined =>
  d.classes.find((c) => c.id === choix.classe);

/** Nom d'un élément des données, quel qu'il soit. */
export const nomDe = (d: Donnees5e, id: string): string =>
  (d.dons[id] ?? d.aptitudes[id] ?? d.sorts[id] ?? d.objets[id])?.name ?? id;

/** Un choix d'option offert par une aptitude de classe ou de sous-classe. */
export interface ChoixDeClasse {
  /** Clé dans `choixAptitudes` : `aptitude@niveau`. */
  readonly cle: string;
  readonly aptitude: string;
  readonly n: number;
  readonly options: readonly string[];
  readonly niveau: number;
}

/** Les choix d'options que la classe et la sous-classe demandent jusqu'à ce niveau. */
export function choixDeClasse(choix: Choix5e, d: Donnees5e): ChoixDeClasse[] {
  const classe = classeDe(choix, d);
  if (!classe) return [];
  const niveau = choix.niveau;
  const aptitudes = classe.features.filter((f) => f.lvl <= niveau).map((f) => f.id);
  if (choix.sousClasse !== PERSO)
    classe.subclasses
      .find((s) => s.id === choix.sousClasse)
      ?.features.filter((f) => f.lvl <= niveau)
      .forEach((f) => aptitudes.push(f.id));
  const styles = Object.entries(d.dons)
    .filter(([, don]) => don.cat === 'fightingStyle')
    .map(([id]) => id);
  const resultat: ChoixDeClasse[] = [];
  for (const aptitude of aptitudes)
    for (const c of d.aptitudes[aptitude]?.choices ?? []) {
      if (c.lvl > niveau) continue;
      const options = (c.sub === 'fightingStyle' ? [...styles, ...c.pool] : c.pool).filter(
        (id) => d.aptitudes[id] ?? d.dons[id],
      );
      // Choix dont les options ne sont pas dans le SRD (manifestations occultes…) : ignoré.
      if (options.length)
        resultat.push({ cle: `${aptitude}@${c.lvl}`, aptitude, n: c.n, options, niveau: c.lvl });
    }
  return resultat;
}

/** Un choix demandé par un apport d'aptitude ou de don perso (+1 au choix, maîtrise…). */
export interface ChoixDApport {
  /** Clé dans `choix.choixAptitudes` : `apport:<identifiant>:<rang>`. */
  readonly cle: string;
  /** L'aptitude ou le don qui demande le choix. */
  readonly source: string;
  readonly genre:
    'caracteristique' | 'competence' | 'expertise' | 'sauvegarde' | 'outil' | 'arme' | 'armure';
  readonly n: number;
  readonly options: readonly string[];
}

/** Les choix que demandent les apports des aptitudes et dons acquis (packs perso). */
export function choixDApports(p: Personnage5e, d: Donnees5e): ChoixDApport[] {
  const resultat: ChoixDApport[] = [];
  const vus = new Set<string>();
  for (const a of calculerFiche(p, d).aptitudes) {
    if (!a.id || vus.has(a.id)) continue;
    vus.add(a.id);
    ((d.dons[a.id] ?? d.aptitudes[a.id])?.apports ?? []).forEach((apport, rang) => {
      const cle = cleChoixApport(a.id!, rang);
      if (apport.t === 'caracteristique' && apport.parmi.length > 1)
        resultat.push({
          cle,
          source: a.id!,
          genre: 'caracteristique',
          n: 1,
          options: apport.parmi,
        });
      else if (apport.t === 'maitrise' && apport.nombre > 0)
        resultat.push({
          cle,
          source: a.id!,
          genre: apport.genre,
          n: apport.nombre,
          options: apport.parmi,
        });
    });
  }
  return resultat;
}

/** Niveaux d'amélioration de caractéristique atteints (le 19 est une faveur épique). */
export function niveauxAmelioration(choix: Choix5e, d: Donnees5e): number[] {
  const classe = classeDe(choix, d);
  return (classe?.asi ?? []).filter((l) => l <= choix.niveau && l !== 19).sort((a, b) => a - b);
}

/** Les dons d'origine des données, pour un historique perso ou le trait Polyvalent. */
export const donsDOrigine = (d: Donnees5e) =>
  Object.entries(d.dons)
    .filter(([, don]) => don.cat === 'origin')
    .map(([id]) => id);

/** Points dépensés en achat de points. */
export const pointsDepenses = (choix: Choix5e) =>
  CODES_CARACS.reduce((total, k) => total + (COUT_POINTS[choix.base[k] ?? 8] ?? 99), 0);

/** Sorts préparés qui comptent dans la limite : ni toujours préparés, ni trop hauts. */
export function sortsPreparesComptes(p: Personnage5e, d: Donnees5e, fiche: Fiche5e): string[] {
  const toujours = new Set(fiche.sortsToujoursPrepares.map((s) => s.id));
  const max = fiche.incantation?.niveauMax ?? 0;
  return p.choix.sortsPrepares.filter((id) => {
    const sort = d.sorts[id];
    return sort && !toujours.has(id) && sort.lvl >= 1 && sort.lvl <= max;
  });
}

/** Une étape, ce qui la rend visible et ce qui lui manque. */
interface DefinitionEtape {
  readonly id: string;
  readonly titre: string;
  readonly visible: (p: Personnage5e, d: Donnees5e) => boolean;
  readonly manque: (p: Personnage5e, d: Donnees5e) => string;
}

const toujours = () => true;

/**
 * Un choix qui désigne un élément de pack perso absent des données (pack supprimé, élément
 * retiré du fichier) : le message dit quel pack réimporter. Vide sinon.
 */
export function messageIntrouvable(id: string | null, d: Donnees5e): string {
  const pack = id ? /^perso:([^:]+):/.exec(id)?.[1] : undefined;
  if (!id || !pack) return '';
  const connu =
    d.classes.some((c) => c.subclasses.some((s) => s.id === id)) ||
    d.historiques.some((h) => h.id === id) ||
    d.especes.some((e) => e.id === id) ||
    id in d.aptitudes ||
    id in d.dons ||
    id in d.sorts ||
    id in d.objets;
  return connu
    ? ''
    : `Élément introuvable : réimporte ton pack perso « ${pack} », ou choisis autre chose.`;
}

/** Les éléments de pack perso que le personnage désigne et que les données n'ont pas. */
export function elementsIntrouvables(c: Choix5e, d: Donnees5e): string[] {
  const ids = [
    c.sousClasse,
    c.historique,
    c.espece,
    ...Object.values(c.choixEspece).flat(),
    ...Object.values(c.choixAptitudes).flat(),
    ...Object.values(c.sortsAuChoix).flat(),
    ...c.sortsMineurs,
    ...c.sortsPrepares,
  ];
  return [...new Set(ids.filter((id): id is string => !!id && !!messageIntrouvable(id, d)))];
}

export const ETAPES: readonly DefinitionEtape[] = [
  {
    id: 'classe',
    titre: 'Classe',
    visible: toujours,
    manque: (p, d) => (classeDe(p.choix, d) ? '' : 'Choisis une classe.'),
  },
  {
    id: 'sous-classe',
    titre: 'Sous-classe',
    visible: (p, d) => {
      const classe = classeDe(p.choix, d);
      return !!classe && p.choix.niveau >= classe.subLvl;
    },
    manque: (p, d) => {
      const c = p.choix;
      if (c.sousClasse === PERSO)
        return c.sousClassePerso.nom.trim() ? '' : 'Donne un nom à ta sous-classe.';
      const classe = classeDe(c, d);
      return classe?.subclasses.some((s) => s.id === c.sousClasse)
        ? ''
        : messageIntrouvable(c.sousClasse, d) || 'Choisis une sous-classe.';
    },
  },
  {
    id: 'historique',
    titre: 'Historique',
    visible: toujours,
    manque: (p, d) => {
      const c = p.choix;
      const retenu = d.historiques.find((h) => h.id === c.historique);
      if (c.historique !== PERSO)
        return !retenu
          ? messageIntrouvable(c.historique, d) || 'Choisis un historique.'
          : familleOutilAuChoix(retenu.tool) && !c.outilHistorique
            ? 'Choisis ton outil.'
            : '';
      const h = c.historiquePerso;
      if (!h.nom.trim()) return 'Donne un nom à ton historique.';
      if (h.caracteristiques.length !== 3)
        return `Coche 3 caractéristiques (${h.caracteristiques.length} pour l’instant).`;
      const competences = h.competences.filter(Boolean);
      if (competences.length !== 2 || competences[0] === competences[1])
        return 'Choisis 2 compétences différentes.';
      if (!h.don) return 'Choisis le don d’origine.';
      return '';
    },
  },
  {
    id: 'espece',
    titre: 'Espèce',
    visible: toujours,
    manque: (p, d) => {
      const espece = d.especes.find((e) => e.id === p.choix.espece);
      if (!espece) return messageIntrouvable(p.choix.espece, d) || 'Choisis une espèce.';
      if (espece.size.length > 1 && !p.choix.taille) return 'Choisis ta taille.';
      for (const c of espece.choices)
        if ((p.choix.choixEspece[c.from] ?? []).length !== c.n)
          return `Fais le choix : ${nomDe(d, c.from)}.`;
      return '';
    },
  },
  {
    id: 'caracteristiques',
    titre: 'Caractéristiques',
    visible: toujours,
    manque: (p, d) => {
      const c = p.choix;
      if (c.methodeCaracs === 'standard' && CODES_CARACS.some((k) => !c.tableauStandard[k]))
        return 'Attribue les 6 valeurs du tableau standard.';
      if (c.methodeCaracs === 'point' && pointsDepenses(c) > POINTS_A_DEPENSER)
        return `Tu dépasses les ${POINTS_A_DEPENSER} points (${pointsDepenses(c)}).`;
      const historique = historiqueRetenu(c, d);
      if (!historique) return 'Choisis d’abord un historique.';
      if (c.modeBonus === '111') {
        if (historique.caracs.length !== 3)
          return 'Ton historique doit indiquer 3 caractéristiques.';
      } else {
        const deux = CODES_CARACS.find((k) => c.bonusHistorique[k] === 2);
        const un = CODES_CARACS.find((k) => c.bonusHistorique[k] === 1);
        if (!deux || !un || deux === un) return 'Répartis le bonus de ton historique : +2 et +1.';
      }
      for (const palier of niveauxAmelioration(c, d)) {
        const total = Object.values(c.ameliorations[String(palier)] ?? {}).reduce(
          (a, b) => a + (b ?? 0),
          0,
        );
        if (total !== 2) return `Niveau ${palier} : répartis ton amélioration (+2).`;
      }
      return '';
    },
  },
  {
    id: 'competences',
    titre: 'Compétences',
    visible: (p, d) => !!classeDe(p.choix, d),
    manque: (p, d) => {
      const n = classeDe(p.choix, d)?.skills.n ?? 0;
      const choisies = p.choix.competences.length;
      return choisies === n
        ? ''
        : `Choisis ${pluriel(n, 'compétence')} de classe (${choisies} pour l’instant).`;
    },
  },
  {
    id: 'options',
    titre: 'Options',
    visible: (p, d) => choixDeClasse(p.choix, d).length > 0 || choixDApports(p, d).length > 0,
    manque: (p, d) => {
      for (const c of choixDApports(p, d))
        if ((p.choix.choixAptitudes[c.cle] ?? []).length !== c.n)
          return `Fais le choix : ${nomDe(d, c.source)}.`;
      for (const c of choixDeClasse(p.choix, d)) {
        const pris = p.choix.choixAptitudes[c.cle] ?? [];
        if (pris.length !== c.n) return `Fais le choix : ${nomDe(d, c.aptitude)}.`;
        for (const option of pris)
          if (SORTS_MINEURS_D_OPTION[option] && (p.choix.sortsAuChoix[option] ?? []).length !== 2)
            return `Choisis les 2 sorts mineurs de ${nomDe(d, option)}.`;
      }
      return '';
    },
  },
  {
    id: 'equipement',
    titre: 'Équipement',
    // Un personnage importé a déjà son inventaire : l'équipement de départ ne le concerne pas.
    visible: (p, d) =>
      !!classeDe(p.choix, d) &&
      !(p.choix.equipementClasse === 'import' && p.choix.equipementHistorique === 'import'),
    manque: (p) => {
      if (p.choix.equipementClasse === null) return 'Choisis l’équipement de classe.';
      if (p.choix.equipementHistorique === null) return 'Choisis l’équipement d’historique.';
      return '';
    },
  },
  {
    id: 'sorts',
    titre: 'Sorts',
    visible: (p, d) => !!classeDe(p.choix, d)?.caster,
    manque: (p, d) => {
      const fiche = calculerFiche(p, d);
      const incantation = fiche.incantation;
      if (!incantation) return '';
      const mineurs = p.choix.sortsMineurs.length;
      if (incantation.sortsMineurs && mineurs !== incantation.sortsMineurs)
        return `Choisis ${pluriel(incantation.sortsMineurs, 'sort mineur', 'sorts mineurs')} (${mineurs} pour l’instant).`;
      const prepares = sortsPreparesComptes(p, d, fiche).length;
      if (prepares !== incantation.sortsPrepares)
        return `Prépare ${pluriel(incantation.sortsPrepares, 'sort')} (${prepares} pour l’instant).`;
      return '';
    },
  },
  {
    id: 'finaliser',
    titre: 'Finaliser',
    visible: toujours,
    manque: (p) => (p.nom.trim() ? '' : 'Donne un nom à ton personnage.'),
  },
];

/** Caractéristiques principales d'une classe, en toutes lettres (« Force ou Dextérité »). */
export const principales = (classe: Classe) =>
  classe.primary.map((k) => NOM_CARAC[k]).join(classe.primaryAll ? ' et ' : ' ou ');
