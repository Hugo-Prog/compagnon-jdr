/**
 * Pack perso de la 5e : le contenu des livres de l'utilisateur, dans un fichier à lui.
 *
 * Le fichier est écrit en français (clés, compétences, écoles) et vérifié en trois temps :
 *   1. l'enveloppe commune à tous les systèmes (`@compagnon/moteur`) ;
 *   2. la forme du contenu (schéma zod ci-dessous, messages en français) ;
 *   3. les références : la classe d'une sous-classe, les aptitudes, sorts, dons et objets
 *      nommés existent, dans le pack lui-même ou dans le SRD.
 *
 * Il est ensuite converti dans la forme des données du pack (`Donnees5e`) : le calcul de
 * la fiche, l'assistant et l'import aide-dd s'en servent comme du SRD. Les identifiants
 * deviennent `perso:<pack>:<id>`, ce qui évite toute collision et donne le badge « perso ».
 *
 * Les textes sont du texte brut : ils sont échappés avant de devenir du HTML, pour qu'un
 * fichier ne puisse jamais injecter de balise dans l'appli.
 */
import { z } from 'zod';
import {
  analyserFormule,
  echec,
  identifiantPerso,
  type ElementPackPerso,
  lireEnveloppePackPerso,
  retirerCommentaires,
  succes,
  type PackPersoLu,
  type Resultat,
} from '@compagnon/moteur';
import { manifeste5e } from '../manifeste.ts';
import { ABREGE_CARAC, NOM_COMPETENCE, NOM_ECOLE } from '../editeur/libelles.ts';
import type { Aptitude, Donnees5e, Don, Historique, Sort, SousClasse } from '../donnees/schemas.ts';
import {
  CARACS_PERSO,
  CATEGORIES_DON_PERSO,
  COMPETENCES_PERSO,
  ECOLES_PERSO,
  normaliser,
  RECUPERATIONS_PERSO,
} from './noms.ts';

/** Messages de validation en français, sans changer la configuration globale de zod. */
const FRANCAIS = z.locales.fr();

/** Nombre maximal d'erreurs montrées : au-delà, l'utilisateur corrige d'abord celles-ci. */
const MAX_ERREURS = 15;

// ---------------------------------------------------------------------------------------
// 2. Forme du contenu
// ---------------------------------------------------------------------------------------

/** Choix dans une table de noms français ; l'erreur (« compétence inconnue ») liste les valeurs acceptées. */
function nomDans<T extends Record<string, string>>(table: T, inconnu: string) {
  return z.string().transform((texte, ctx) => {
    const code = table[normaliser(texte).replace(/ /g, '-') as keyof T];
    if (code !== undefined) return code as T[keyof T];
    ctx.issues.push({
      code: 'custom',
      input: texte,
      message: `${inconnu} « ${texte} » ; valeurs possibles : ${Object.keys(table).join(', ')}`,
    });
    return z.NEVER;
  });
}

/** Référence à un élément : identifiant du pack, identifiant du SRD, ou nom exact. */
const reference = z.string().trim().min(1, 'référence vide');

/** Nombre d'utilisations : un entier, ou une formule du langage sûr (`@prof`…). */
const maximum = z.union([z.number().int().positive(), z.string()]).superRefine((valeur, ctx) => {
  if (typeof valeur !== 'string') return;
  const analyse = analyserFormule(valeur);
  if (!analyse.ok)
    ctx.addIssue({ code: 'custom', message: `formule invalide : ${analyse.erreur}` });
});

const utilisations = z.strictObject({
  max: maximum,
  recuperation: nomDans(RECUPERATIONS_PERSO, 'récupération inconnue'),
});

const niveau = z.number().int().min(1).max(20);

const aptitudePack = z.strictObject({
  nom: z.string().trim().min(1),
  texte: z.string(),
  utilisations: utilisations.optional(),
});

const sousClassePack = z.strictObject({
  id: identifiantPerso,
  /** Classe du SRD à laquelle la sous-classe se rattache (« paladin »). */
  classe: reference,
  nom: z.string().trim().min(1),
  description: z.string().default(''),
  aptitudes: z.array(z.strictObject({ niveau, aptitude: reference })),
  /** Sorts toujours préparés, par niveau de classe. */
  sorts: z.array(z.strictObject({ niveau, sorts: z.array(reference).min(1) })).default([]),
});

const historiquePack = z.strictObject({
  id: identifiantPerso,
  nom: z.string().trim().min(1),
  description: z.string().default(''),
  /** Les trois caractéristiques qui reçoivent +2/+1 ou +1/+1/+1. */
  caracteristiques: z.array(nomDans(CARACS_PERSO, 'caractéristique inconnue')).length(3),
  competences: z.array(nomDans(COMPETENCES_PERSO, 'compétence inconnue')).length(2),
  /** Outil maîtrisé, en texte libre (« outils de menuisier »). */
  outil: z.string().trim().min(1),
  /** Don d'origine : du pack ou du SRD. */
  don: reference,
  /** Option A : des objets du SRD et des pièces d'or. Absent : pas d'option A. */
  equipement: z
    .strictObject({
      objets: z.array(
        z.strictObject({ objet: reference, quantite: z.number().int().positive().default(1) }),
      ),
      or: z.number().int().nonnegative().default(0),
    })
    .optional(),
  /** Option B : des pièces d'or seulement (50 po dans les règles 2024). */
  richesse: z.number().int().nonnegative().default(50),
});

const donPack = z.strictObject({
  nom: z.string().trim().min(1),
  categorie: nomDans(CATEGORIES_DON_PERSO, 'catégorie de don inconnue'),
  prerequis: z.string().default(''),
  texte: z.string(),
  utilisations: utilisations.optional(),
});

const sortPack = z.strictObject({
  nom: z.string().trim().min(1),
  niveau: z.number().int().min(0).max(9),
  ecole: nomDans(ECOLES_PERSO, 'école inconnue'),
  /** Classes du SRD qui ont ce sort dans leur liste. */
  classes: z.array(reference).min(1),
  incantation: z.string().trim().min(1),
  portee: z.string().trim().min(1),
  duree: z.string().trim().min(1),
  composantes: z.strictObject({
    verbale: z.boolean(),
    somatique: z.boolean(),
    materielle: z.string().default(''),
  }),
  concentration: z.boolean().default(false),
  rituel: z.boolean().default(false),
  texte: z.string(),
  niveauxSuperieurs: z.string().default(''),
});

const dictionnaire = <T extends z.ZodType>(valeur: T) =>
  z.record(identifiantPerso, valeur).default({});

/** Le fichier entier, enveloppe comprise, commentaires « _ » déjà retirés. */
export const packPerso5e = z.strictObject({
  format: z.string(),
  version: z.number(),
  systeme: z.literal(manifeste5e.id),
  id: identifiantPerso,
  nom: z.string().trim().min(1),
  description: z.string().default(''),
  sousClasses: z.array(sousClassePack).default([]),
  historiques: z.array(historiquePack).default([]),
  aptitudes: dictionnaire(aptitudePack),
  dons: dictionnaire(donPack),
  sorts: dictionnaire(sortPack),
});

export type FichierPackPerso5e = z.infer<typeof packPerso5e>;

// ---------------------------------------------------------------------------------------
// Résultat : le pack converti dans la forme des données du SRD
// ---------------------------------------------------------------------------------------

/** Un pack perso lu, résolu et converti : prêt à s'ajouter aux données du SRD. */
export interface PackPerso5e {
  readonly id: string;
  readonly nom: string;
  readonly description: string;
  /** Chaque sous-classe, avec l'identifiant de sa classe du SRD. */
  readonly sousClasses: readonly { readonly classe: string; readonly sousClasse: SousClasse }[];
  readonly historiques: readonly Historique[];
  readonly aptitudes: Readonly<Record<string, Aptitude>>;
  readonly dons: Readonly<Record<string, Don>>;
  readonly sorts: Readonly<Record<string, Sort>>;
  /** Chaque élément, texte brut compris, pour la page « Contenu du pack » et l'aperçu. */
  readonly elements: readonly ElementPackPerso[];
}

const PREFIXE_PERSO = 'perso:';

/** Identifiant d'un élément de pack perso dans les données fusionnées. */
export const idPerso = (pack: string, id: string) => `${PREFIXE_PERSO}${pack}:${id}`;

/** Vrai pour un élément venu d'un pack perso : il porte le badge « perso ». */
export const estPerso = (id: string) => id.startsWith(PREFIXE_PERSO);

/** Échappe les caractères spéciaux du HTML. */
export function echapperHtml(texte: string): string {
  return texte
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Texte brut → HTML sûr : caractères spéciaux échappés, un paragraphe par ligne vide. */
export function texteEnHtml(texte: string): string {
  return echapperHtml(texte)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

// ---------------------------------------------------------------------------------------
// 3. Références
// ---------------------------------------------------------------------------------------

/** Index d'une famille : identifiants connus et noms (français et anglais) normalisés. */
interface Famille {
  readonly quoi: string;
  readonly perso: ReadonlySet<string>;
  readonly ids: ReadonlySet<string>;
  readonly noms: ReadonlyMap<string, readonly string[]>;
}

function indexer(
  quoi: string,
  perso: Iterable<string>,
  elements: Iterable<readonly [string, { readonly name: string; readonly en: string }]>,
): Famille {
  const ids = new Set<string>();
  const noms = new Map<string, string[]>();
  for (const [id, element] of elements) {
    ids.add(id);
    for (const nom of new Set([normaliser(element.name), normaliser(element.en)])) {
      const liste = noms.get(nom) ?? [];
      liste.push(id);
      noms.set(nom, liste);
    }
  }
  return { quoi, perso: new Set(perso), ids, noms };
}

/**
 * Lit un fichier de pack perso pour la 5e. `srd` : les données livrées, pour vérifier les
 * références. Renvoie le pack converti, ou toutes les erreurs trouvées avec leur chemin.
 */
export function lirePackPerso5e(brut: unknown, srd: Donnees5e): Resultat<PackPerso5e> {
  const enveloppe = lireEnveloppePackPerso(brut);
  if (!enveloppe.ok) return enveloppe;
  if (enveloppe.valeur.systeme !== manifeste5e.id)
    return echec(
      `Ce pack perso est prévu pour le système « ${enveloppe.valeur.systeme} », pas pour « ${manifeste5e.id} ».`,
    );

  const forme = packPerso5e.safeParse(retirerCommentaires(brut), { error: FRANCAIS.localeError });
  if (!forme.success) {
    const lignes = forme.error.issues.map(
      (e) => `${e.path.length ? e.path.join('.') : '(fichier)'} : ${e.message}`,
    );
    return echec(rapport(lignes));
  }
  return convertir(forme.data, srd);
}

function rapport(lignes: readonly string[]): string {
  const montrees = lignes.slice(0, MAX_ERREURS);
  const reste = lignes.length - montrees.length;
  return [
    'Pack perso invalide :',
    ...montrees,
    ...(reste > 0 ? [`… et ${reste} autre(s) erreur(s).`] : []),
  ].join('\n');
}

function convertir(fichier: FichierPackPerso5e, srd: Donnees5e): Resultat<PackPerso5e> {
  const erreurs: string[] = [];
  const pid = fichier.id;
  const versId = (id: string) => idPerso(pid, id);

  const familles = {
    classe: indexer(
      'classe du SRD',
      [],
      srd.classes.map((c) => [c.id, c] as const),
    ),
    aptitude: indexer('aptitude', Object.keys(fichier.aptitudes), Object.entries(srd.aptitudes)),
    sort: indexer('sort', Object.keys(fichier.sorts), Object.entries(srd.sorts)),
    don: indexer('don', Object.keys(fichier.dons), Object.entries(srd.dons)),
    objet: indexer('objet du SRD', [], Object.entries(srd.objets)),
  };

  /** Trouve l'élément désigné, ou note une erreur à ce chemin. */
  const resoudre = (famille: Famille, ref: string, chemin: string): string => {
    if (famille.perso.has(ref)) return versId(ref);
    if (famille.ids.has(ref)) return ref;
    const trouves = famille.noms.get(normaliser(ref)) ?? [];
    if (trouves.length === 1) return trouves[0]!;
    erreurs.push(
      trouves.length > 1
        ? `${chemin} : plusieurs ${famille.quoi}s s'appellent « ${ref} » ; écrivez l'identifiant (${trouves.join(', ')})`
        : `${chemin} : ${famille.quoi} introuvable « ${ref} » (ni dans ce pack, ni dans le SRD)`,
    );
    return ref;
  };

  const doublons = (ids: readonly string[], famille: string) => {
    const vus = new Set<string>();
    ids.forEach((id, i) => {
      if (vus.has(id)) erreurs.push(`${famille}.${i}.id : « ${id} » est déjà utilisé plus haut`);
      vus.add(id);
    });
  };
  doublons(
    fichier.sousClasses.map((s) => s.id),
    'sousClasses',
  );
  doublons(
    fichier.historiques.map((h) => h.id),
    'historiques',
  );

  const usages = (u: z.infer<typeof utilisations> | undefined) =>
    u && {
      max: String(u.max),
      rec: [{ p: u.recuperation, t: 'recoverAll' as const, f: null }],
    };

  const aptitudes: Record<string, Aptitude> = {};
  for (const [id, a] of Object.entries(fichier.aptitudes)) {
    const uses = usages(a.utilisations);
    aptitudes[versId(id)] = {
      en: a.nom,
      name: a.nom,
      fr: true,
      desc: texteEnHtml(a.texte),
      ...(uses && { uses }),
    };
  }

  const sousClasses = fichier.sousClasses.map((sc, i) => {
    const chemin = `sousClasses.${i}`;
    const classe = resoudre(familles.classe, sc.classe, `${chemin}.classe`);
    const features = sc.aptitudes.map((a, j) => ({
      lvl: a.niveau,
      id: resoudre(familles.aptitude, a.aptitude, `${chemin}.aptitudes.${j}.aptitude`),
    }));
    if (sc.sorts.length > 0) {
      // Comme dans le SRD, les sorts de la sous-classe passent par une aptitude qui les accorde.
      const idSorts = versId(`${sc.id}--sorts`);
      aptitudes[idSorts] = {
        en: `${sc.nom} : sorts`,
        name: `Sorts : ${sc.nom}`,
        fr: true,
        desc: '',
        grants: sc.sorts.map((g, j) => ({
          lvl: g.niveau,
          spells: g.sorts.map((s, k) =>
            resoudre(familles.sort, s, `${chemin}.sorts.${j}.sorts.${k}`),
          ),
          free: '',
          per: '',
        })),
      };
      features.unshift({ lvl: Math.min(...sc.sorts.map((g) => g.niveau)), id: idSorts });
    }
    const sousClasse: SousClasse = {
      id: versId(sc.id),
      en: sc.nom,
      name: sc.nom,
      fr: true,
      desc: texteEnHtml(sc.description),
      features: features.sort((a, b) => a.lvl - b.lvl),
    };
    return { classe, sousClasse };
  });

  const dons: Record<string, Don> = {};
  for (const [id, d] of Object.entries(fichier.dons)) {
    const uses = usages(d.utilisations);
    const prerequis = d.prerequis.trim()
      ? `<p><em>Prérequis : ${echapperHtml(d.prerequis.trim())}</em></p>`
      : '';
    dons[versId(id)] = {
      en: d.nom,
      name: d.nom,
      fr: true,
      cat: d.categorie,
      desc: prerequis + texteEnHtml(d.texte),
      ...(uses && { uses }),
    };
  }

  const historiques = fichier.historiques.map((h, i): Historique => {
    const chemin = `historiques.${i}`;
    const feat = resoudre(familles.don, h.don, `${chemin}.don`);
    const equip = h.equipement
      ? [
          {
            items: h.equipement.objets.map((o, j) => ({
              id: resoudre(familles.objet, o.objet, `${chemin}.equipement.objets.${j}.objet`),
              n: o.quantite,
            })),
            gold: h.equipement.or,
          },
        ]
      : [];
    return {
      id: versId(h.id),
      en: h.nom,
      name: h.nom,
      fr: true,
      desc: texteEnHtml(h.description),
      abilities: h.caracteristiques,
      skills: h.competences,
      tool: h.outil,
      feat,
      equip,
      wealth: String(h.richesse),
      sum: h.description.trim().split('\n')[0] || h.nom,
    };
  });

  const sorts: Record<string, Sort> = {};
  for (const [id, s] of Object.entries(fichier.sorts)) {
    sorts[versId(id)] = {
      en: s.nom,
      name: s.nom,
      fr: true,
      lvl: s.niveau,
      school: s.ecole,
      time: ['special', null, s.incantation],
      range: ['special', null, s.portee],
      dur: ['special', s.duree],
      v: s.composantes.verbale,
      s: s.composantes.somatique,
      m: s.composantes.materielle,
      conc: s.concentration,
      rit: s.rituel,
      desc: texteEnHtml(s.texte),
      higher: texteEnHtml(s.niveauxSuperieurs),
      cls: s.classes.map((c, j) => resoudre(familles.classe, c, `sorts.${id}.classes.${j}`)),
    };
  }

  if (erreurs.length > 0) return echec(rapport(erreurs));
  return succes({
    id: pid,
    nom: fichier.nom,
    description: fichier.description,
    sousClasses,
    historiques,
    aptitudes,
    dons,
    sorts,
    elements: decrireElements(fichier, srd, { aptitudes, dons, sorts, sousClasses, historiques }),
  });
}

// ---------------------------------------------------------------------------------------
// Éléments montrés à l'utilisateur (page « Contenu du pack », aperçu d'un import)
// ---------------------------------------------------------------------------------------

const NOM_CATEGORIE_DON: Readonly<Record<string, string>> = {
  origin: 'Don d’origine',
  general: 'Don général',
  fightingStyle: 'Style de combat',
  epicBoon: 'Faveur épique',
};

const NOM_RECUPERATION: Readonly<Record<string, string>> = {
  lr: 'repos long',
  sr: 'repos court',
};

const ligneUtilisations = (u: z.infer<typeof utilisations> | undefined) =>
  u ? [`Utilisations : ${u.max} par ${NOM_RECUPERATION[u.recuperation] ?? u.recuperation}`] : [];

/**
 * Décrit chaque élément du pack avec le texte écrit par l'utilisateur. Les références sont
 * déjà résolues : on affiche le nom de l'élément désigné, du pack ou du SRD.
 */
function decrireElements(
  fichier: FichierPackPerso5e,
  srd: Donnees5e,
  pack: Pick<PackPerso5e, 'aptitudes' | 'dons' | 'sorts' | 'sousClasses' | 'historiques'>,
): ElementPackPerso[] {
  const pid = fichier.id;
  const nomDe = (id: string): string =>
    pack.aptitudes[id]?.name ??
    pack.dons[id]?.name ??
    pack.sorts[id]?.name ??
    srd.aptitudes[id]?.name ??
    srd.dons[id]?.name ??
    srd.sorts[id]?.name ??
    srd.objets[id]?.name ??
    srd.classes.find((c) => c.id === id)?.name ??
    id;
  const signature = (valeur: unknown) => JSON.stringify(valeur);
  const elements: ElementPackPerso[] = [];

  fichier.sousClasses.forEach((sc, i) => {
    const convertie = pack.sousClasses[i]!;
    const grants = pack.aptitudes[idPerso(pid, `${sc.id}--sorts`)]?.grants ?? [];
    elements.push({
      famille: 'Sous-classes',
      id: idPerso(pid, sc.id),
      nom: sc.nom,
      details: [
        `Classe : ${nomDe(convertie.classe)}`,
        ...convertie.sousClasse.features
          .filter((f) => !f.id.endsWith('--sorts'))
          .map((f) => `Niveau ${f.lvl} : ${nomDe(f.id)}`),
        ...grants.map(
          (g) => `Sorts toujours préparés (niveau ${g.lvl}) : ${g.spells.map(nomDe).join(', ')}`,
        ),
      ],
      texte: sc.description,
      signature: signature(sc),
    });
  });

  fichier.historiques.forEach((h, i) => {
    const converti = pack.historiques[i]!;
    // Un historique perso ne contient que des objets désignés par identifiant.
    const objets = (converti.equip[0]?.items ?? []).flatMap((o) => ('id' in o ? [o] : []));
    elements.push({
      famille: 'Historiques',
      id: idPerso(pid, h.id),
      nom: h.nom,
      details: [
        `Caractéristiques : ${h.caracteristiques.map((c) => ABREGE_CARAC[c]).join(', ')}`,
        `Compétences : ${h.competences.map((c) => NOM_COMPETENCE[c]).join(', ')}`,
        `Outil : ${h.outil}`,
        `Don d’origine : ${nomDe(converti.feat)}`,
        ...(h.equipement
          ? [
              `Équipement : ${[
                ...objets.map((o) => `${nomDe(o.id)}${o.n > 1 ? ` (${o.n})` : ''}`),
                ...(h.equipement.or > 0 ? [`${h.equipement.or} po`] : []),
              ].join(', ')}, ou ${h.richesse} po`,
            ]
          : [`Équipement : ${h.richesse} po`]),
      ],
      texte: h.description,
      signature: signature(h),
    });
  });

  for (const [id, d] of Object.entries(fichier.dons))
    elements.push({
      famille: 'Dons',
      id: idPerso(pid, id),
      nom: d.nom,
      details: [
        NOM_CATEGORIE_DON[d.categorie] ?? d.categorie,
        ...(d.prerequis.trim() ? [`Prérequis : ${d.prerequis.trim()}`] : []),
        ...ligneUtilisations(d.utilisations),
      ],
      texte: d.texte,
      signature: signature(d),
    });

  for (const [id, a] of Object.entries(fichier.aptitudes))
    elements.push({
      famille: 'Aptitudes',
      id: idPerso(pid, id),
      nom: a.nom,
      details: ligneUtilisations(a.utilisations),
      texte: a.texte,
      signature: signature(a),
    });

  for (const [id, s] of Object.entries(fichier.sorts)) {
    const converti = pack.sorts[idPerso(pid, id)];
    const composantes = [
      ...(s.composantes.verbale ? ['V'] : []),
      ...(s.composantes.somatique ? ['S'] : []),
      ...(s.composantes.materielle.trim() ? [`M (${s.composantes.materielle.trim()})`] : []),
    ];
    elements.push({
      famille: 'Sorts',
      id: idPerso(pid, id),
      nom: s.nom,
      details: [
        `${s.niveau === 0 ? 'Sort mineur' : `Niveau ${s.niveau}`} · ${NOM_ECOLE[s.ecole] ?? s.ecole}${s.rituel ? ' (rituel)' : ''}`,
        `Incantation : ${s.incantation} · Portée : ${s.portee}`,
        `Durée : ${s.concentration ? 'concentration, ' : ''}${s.duree}`,
        ...(composantes.length ? [`Composantes : ${composantes.join(', ')}`] : []),
        `Classes : ${(converti?.cls ?? []).map(nomDe).join(', ')}`,
      ],
      texte: s.niveauxSuperieurs.trim()
        ? `${s.texte}\n\nAux niveaux supérieurs. ${s.niveauxSuperieurs.trim()}`
        : s.texte,
      signature: signature(s),
    });
  }

  return elements;
}

// ---------------------------------------------------------------------------------------
// Utilisation dans l'appli
// ---------------------------------------------------------------------------------------

/**
 * Replace les textes collés dans l'appli dans une copie du fichier. La clé est l'identifiant
 * complet (`perso:<pack>:<id>`) ; le texte va dans `description` pour une sous-classe ou un
 * historique, dans `texte` pour une aptitude, un don ou un sort. Un fichier illisible ou un
 * identifiant inconnu sont rendus tels quels : la validation dira ce qui ne va pas.
 */
export function appliquerTextes5e(
  brut: unknown,
  textes: Readonly<Record<string, string>>,
): unknown {
  if (typeof brut !== 'object' || brut === null || Array.isArray(brut)) return brut;
  const fichier = JSON.parse(JSON.stringify(brut)) as Record<string, unknown>;
  const pid = fichier['id'];
  if (typeof pid !== 'string') return brut;
  const objet = (v: unknown): Record<string, unknown> | undefined =>
    typeof v === 'object' && v !== null && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : undefined;

  for (const [cle, texte] of Object.entries(textes)) {
    const prefixe = idPerso(pid, '');
    if (!cle.startsWith(prefixe)) continue;
    const id = cle.slice(prefixe.length);
    for (const famille of ['sousClasses', 'historiques'] as const) {
      const liste = fichier[famille];
      if (!Array.isArray(liste)) continue;
      for (const element of liste) {
        const e = objet(element);
        if (e?.['id'] === id) e['description'] = texte;
      }
    }
    for (const famille of ['aptitudes', 'dons', 'sorts'] as const) {
      const e = objet(objet(fichier[famille])?.[id]);
      if (e) e['texte'] = texte;
    }
  }
  return fichier;
}

/** Ce que la liste des packs perso montre. */
export function resumerPackPerso5e(pack: PackPerso5e): PackPersoLu {
  // On compte ce que l'utilisateur a écrit : l'aptitude créée pour les sorts d'une
  // sous-classe n'apparaît pas, comme sur la page « Contenu du pack ».
  const contenu = new Map<string, number>();
  for (const e of pack.elements) contenu.set(e.famille, (contenu.get(e.famille) ?? 0) + 1);
  return {
    id: pack.id,
    systeme: manifeste5e.id,
    nom: pack.nom,
    description: pack.description,
    contenu: [...contenu].map(([famille, nombre]) => ({ famille, nombre })),
    elements: pack.elements,
  };
}

/**
 * Ajoute des packs perso aux données du SRD, sans modifier ni les unes ni les autres.
 * Les sous-classes rejoignent leur classe, le reste s'ajoute à sa famille.
 */
export function fusionnerPacksPerso(srd: Donnees5e, packs: readonly PackPerso5e[]): Donnees5e {
  return {
    classes: srd.classes.map((classe) => {
      const ajoutees = packs.flatMap((p) =>
        p.sousClasses.filter((s) => s.classe === classe.id).map((s) => s.sousClasse),
      );
      return ajoutees.length
        ? { ...classe, subclasses: [...classe.subclasses, ...ajoutees] }
        : classe;
    }),
    especes: srd.especes,
    historiques: [...srd.historiques, ...packs.flatMap((p) => p.historiques)],
    aptitudes: reunir(
      srd.aptitudes,
      packs.map((p) => p.aptitudes),
    ),
    dons: reunir(
      srd.dons,
      packs.map((p) => p.dons),
    ),
    sorts: reunir(
      srd.sorts,
      packs.map((p) => p.sorts),
    ),
    objets: srd.objets,
  };
}

function reunir<T>(
  base: Readonly<Record<string, T>>,
  ajouts: readonly Readonly<Record<string, T>>[],
): Record<string, T> {
  return ajouts.reduce<Record<string, T>>((tout, ajout) => ({ ...tout, ...ajout }), { ...base });
}
