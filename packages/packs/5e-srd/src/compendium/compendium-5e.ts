/**
 * Le compendium de la 5e : les données du SRD et des packs perso de l'utilisateur, décrites
 * pour le contrat générique (`Compendium`). Fonction pure : elle lit les données et rend
 * les entrées, triées par nom.
 */
import type { Compendium, EntreeCompendium, FiltreCompendium } from '@compagnon/moteur';
import type { Donnees5e, Objet, Sort } from '../donnees/schemas.ts';
import { ABREGE_CARAC, NOM_COMPETENCE, NOM_ECOLE, NOM_TAILLE } from '../editeur/libelles.ts';
import { enMetres, type CodeCompetence } from '../fiche/calculer-fiche.ts';
import { marquePerso } from '../pack-perso/pack-perso-5e.ts';
import { nomOutil, TYPE_DEGATS } from '../impression/libelles.ts';

export const FAMILLES_5E = [
  { id: 'sorts', libelle: 'Sorts' },
  { id: 'aptitudes', libelle: 'Aptitudes' },
  { id: 'dons', libelle: 'Dons' },
  { id: 'objets', libelle: 'Objets' },
  { id: 'especes', libelle: 'Espèces' },
  { id: 'historiques', libelle: 'Historiques' },
] as const;

const CATEGORIE_DON: Readonly<Record<string, string>> = {
  origin: 'Don d’origine',
  general: 'Don général',
  fightingStyle: 'Style de combat',
  epicBoon: 'Faveur épique',
};

const TYPE_OBJET: Readonly<Record<string, string>> = {
  weapon: 'Arme',
  armor: 'Armure',
  equipment: 'Équipement',
  tool: 'Outil',
  consumable: 'Consommable',
  container: 'Contenant',
  loot: 'Trésor',
};

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** Temps d'incantation en clair : « 1 action bonus », « 10 minutes ». */
export function incantation(s: Sort): string {
  const [unite, valeur, texte] = s.time;
  const n = valeur ?? 1;
  const base =
    {
      action: '1 action',
      bonus: '1 action bonus',
      reaction: '1 réaction',
      minute: pluriel(n, 'minute'),
      hour: pluriel(n, 'heure'),
    }[unite] ?? texte;
  return unite !== 'special' && texte ? `${base}, ${texte}` : base || texte;
}

/** Portée en clair : « 18 m », « Contact », « Personnelle ». */
export function portee(s: Sort): string {
  const [unite, valeur, texte] = s.range;
  switch (unite) {
    case 'self':
      return texte ? `Personnelle (${texte})` : 'Personnelle';
    case 'touch':
      return 'Contact';
    case 'ft':
      return enMetres(Number(valeur) || 0);
    case 'mi':
      return `${((Number(valeur) || 0) * 1.5).toLocaleString('fr-FR')} km`;
    case 'any':
      return 'Illimitée';
    default:
      return texte || 'Spéciale';
  }
}

/** Durée en clair : « Concentration, jusqu'à 10 minutes ». */
export function duree(s: Sort): string {
  const [unite, valeur] = s.dur;
  const n = Number(valeur) || 1;
  const base =
    {
      inst: 'Instantanée',
      round: pluriel(n, 'round'),
      minute: pluriel(n, 'minute'),
      hour: pluriel(n, 'heure'),
      day: pluriel(n, 'jour'),
      disp: 'Jusqu’à dissipation',
      dstr: 'Jusqu’à dissipation ou déclenchement',
    }[unite] ??
    (valeur || 'Spéciale');
  return s.conc ? `Concentration, jusqu’à ${base.toLowerCase()}` : base;
}

function composantes(s: Sort): string {
  return [s.v && 'V', s.s && 'S', s.m && `M (${s.m})`].filter(Boolean).join(', ') || '—';
}

/** Le texte d'un élément du SRD ou d'un pack, avec son drapeau « VO » et son badge perso. */
function commun(d: Donnees5e, id: string, e: { name: string; en: string; fr: boolean }) {
  const perso = marquePerso(d, id);
  return {
    id,
    nom: e.name,
    autresNoms: e.en && e.en !== e.name ? [e.en] : [],
    ...perso,
    ...(!e.fr && !perso.perso ? { vo: true } : {}),
  };
}

function entreeSort(d: Donnees5e, id: string, s: Sort): EntreeCompendium {
  const classes = s.cls.map((c) => d.classes.find((x) => x.id === c)?.name ?? c);
  return {
    ...commun(d, id, s),
    famille: 'sorts',
    resume: [
      s.lvl === 0 ? 'Sort mineur' : `Niveau ${s.lvl}`,
      NOM_ECOLE[s.school] ?? s.school,
      ...(s.rit ? ['rituel'] : []),
      ...(s.conc ? ['concentration'] : []),
    ].join(' · '),
    details: [
      { terme: 'Incantation', definition: incantation(s) },
      { terme: 'Portée', definition: portee(s) },
      { terme: 'Composantes', definition: composantes(s) },
      { terme: 'Durée', definition: duree(s) },
      { terme: 'Classes', definition: classes.join(', ') || '—' },
    ],
    html: s.higher ? `${s.desc}<p><strong>Aux niveaux supérieurs.</strong></p>${s.higher}` : s.desc,
    filtres: {
      niveau: String(s.lvl),
      ecole: s.school,
      classes: s.cls,
      rituel: s.rit ? 'oui' : 'non',
      concentration: s.conc ? 'oui' : 'non',
    },
  };
}

function detailsObjet(o: Objet): { terme: string; definition: string }[] {
  if (o.k === 'weapon')
    return [
      ...(o.dmg
        ? [{ terme: 'Dégâts', definition: `${o.dmg} ${TYPE_DEGATS[o.dt] ?? o.dt}`.trim() }]
        : []),
    ];
  if (o.k === 'armor')
    return o.ac === null
      ? []
      : [{ terme: 'CA', definition: o.cat === 'shield' ? `+${o.ac}` : String(o.ac) }];
  return [];
}

/** Le compendium complet de la 5e, à partir des données (SRD et packs perso fusionnés). */
export function compendium5e(d: Donnees5e): Compendium {
  const entrees: EntreeCompendium[] = [];

  for (const [id, s] of Object.entries(d.sorts)) entrees.push(entreeSort(d, id, s));

  for (const [id, a] of Object.entries(d.aptitudes)) {
    // Les aptitudes créées par l'appli pour un pack perso (sorts d'une sous-classe, choix
    // d'une espèce) n'ont pas de texte à lire.
    if (id.includes('--')) continue;
    entrees.push({
      ...commun(d, id, a),
      famille: 'aptitudes',
      resume: 'Aptitude',
      details: [],
      html: a.desc,
      filtres: {},
    });
  }

  for (const [id, don] of Object.entries(d.dons))
    entrees.push({
      ...commun(d, id, don),
      famille: 'dons',
      resume: CATEGORIE_DON[don.cat] ?? don.cat,
      details: [],
      html: don.desc,
      filtres: { categorie: don.cat },
    });

  for (const [id, o] of Object.entries(d.objets))
    entrees.push({
      ...commun(d, id, o),
      famille: 'objets',
      resume: TYPE_OBJET[o.k] ?? o.k,
      details: detailsObjet(o),
      html: '',
      filtres: { type: o.k },
    });

  for (const e of d.especes)
    entrees.push({
      ...commun(d, e.id, e),
      famille: 'especes',
      resume: e.sum,
      details: [
        { terme: 'Taille', definition: e.size.map((t) => NOM_TAILLE[t] ?? t).join(' ou ') },
        { terme: 'Vitesse', definition: enMetres(e.speed) },
        ...(e.dark ? [{ terme: 'Vision dans le noir', definition: enMetres(e.dark) }] : []),
      ],
      html: e.desc,
      filtres: {},
    });

  for (const h of d.historiques)
    entrees.push({
      ...commun(d, h.id, h),
      famille: 'historiques',
      resume: h.sum,
      details: [
        {
          terme: 'Caractéristiques',
          definition: h.abilities.map((k) => ABREGE_CARAC[k]).join(', '),
        },
        {
          terme: 'Compétences',
          definition: h.skills.map((c) => NOM_COMPETENCE[c as CodeCompetence] ?? c).join(', '),
        },
        { terme: 'Outil', definition: nomOutil(h.tool) },
        { terme: 'Don d’origine', definition: d.dons[h.feat]?.name ?? h.feat },
      ],
      html: h.desc,
      filtres: {},
    });

  entrees.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

  const classesAvecSorts = d.classes.filter((c) => c.caster);
  const filtres: FiltreCompendium[] = [
    {
      cle: 'niveau',
      libelle: 'Niveau',
      famille: 'sorts',
      options: Array.from({ length: 10 }, (_, n) => ({
        valeur: String(n),
        libelle: n === 0 ? 'Sort mineur' : `Niveau ${n}`,
      })),
    },
    {
      cle: 'classes',
      libelle: 'Classe',
      famille: 'sorts',
      options: classesAvecSorts.map((c) => ({ valeur: c.id, libelle: c.name })),
    },
    {
      cle: 'ecole',
      libelle: 'École',
      famille: 'sorts',
      options: Object.entries(NOM_ECOLE)
        .map(([valeur, libelle]) => ({ valeur, libelle }))
        .sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr')),
    },
    {
      cle: 'rituel',
      libelle: 'Rituel',
      famille: 'sorts',
      options: [{ valeur: 'oui', libelle: 'Rituel' }],
    },
    {
      cle: 'concentration',
      libelle: 'Concentration',
      famille: 'sorts',
      options: [
        { valeur: 'oui', libelle: 'Avec concentration' },
        { valeur: 'non', libelle: 'Sans concentration' },
      ],
    },
    {
      cle: 'categorie',
      libelle: 'Catégorie',
      famille: 'dons',
      options: Object.entries(CATEGORIE_DON).map(([valeur, libelle]) => ({ valeur, libelle })),
    },
    {
      cle: 'type',
      libelle: 'Type',
      famille: 'objets',
      options: Object.entries(TYPE_OBJET).map(([valeur, libelle]) => ({ valeur, libelle })),
    },
  ];

  return { familles: FAMILLES_5E, filtres, entrees };
}
