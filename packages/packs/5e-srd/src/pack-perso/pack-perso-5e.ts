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
 * Format 2 (v0.3.0) : espèces, objets, options de classe, et pour les aptitudes et les dons
 * des apports (effets permanents chiffrés), des sorts accordés, des choix et des échelles.
 * Un fichier au format 1 est lu tel quel : le format 2 n'ajoute que des clés facultatives.
 *
 * Les textes sont du texte brut : ils sont échappés avant de devenir du HTML, pour qu'un
 * fichier ne puisse jamais injecter de balise dans l'appli.
 */
import { z } from 'zod';
import {
  analyserFormule,
  echec,
  identifiantPerso,
  lireEnveloppePackPerso,
  retirerCommentaires,
  succes,
  type ElementPackPerso,
  type PackPersoLu,
  type Resultat,
} from '@compagnon/moteur';
import { manifeste5e } from '../manifeste.ts';
import { ABREGE_CARAC, NOM_CARAC, NOM_COMPETENCE, NOM_ECOLE } from '../editeur/libelles.ts';
import type {
  Apport,
  Aptitude,
  Donnees5e,
  Don,
  Espece,
  Historique,
  Objet,
  Sort,
  SousClasse,
} from '../donnees/schemas.ts';
import {
  ARMES_PERSO,
  ARMURES_PERSO,
  CARACS_PERSO,
  CATEGORIES_ARME_PERSO,
  CATEGORIES_ARMURE_PERSO,
  CATEGORIES_DON_PERSO,
  CIBLES_BONUS_PERSO,
  COMPETENCES_PERSO,
  CONDITIONS_PERSO,
  ECOLES_PERSO,
  normaliser,
  OUTILS_AU_CHOIX_PERSO,
  PROPRIETES_ARME_PERSO,
  RECUPERATIONS_PERSO,
  TAILLES_PERSO,
  TYPES_DEGATS_PERSO,
  TYPES_OBJET_PERSO,
} from './noms.ts';

/** Messages de validation en français, sans changer la configuration globale de zod. */
const FRANCAIS = z.locales.fr();

/** Nombre maximal d'erreurs montrées : au-delà, l'utilisateur corrige d'abord celles-ci. */
const MAX_ERREURS = 15;

// ---------------------------------------------------------------------------------------
// 2. Forme du contenu
// ---------------------------------------------------------------------------------------

/**
 * Choix dans une table de noms français ; l'erreur (« compétence inconnue ») liste les
 * valeurs acceptées. Le schéma JSON propose ces valeurs à l'éditeur de texte.
 */
function nomDans<T extends Readonly<Record<string, string>>>(table: T, inconnu: string) {
  return z
    .string()
    .transform((texte, ctx) => {
      const code = table[normaliser(texte).replace(/ /g, '-') as keyof T];
      if (code !== undefined) return code as T[keyof T];
      ctx.issues.push({
        code: 'custom',
        input: texte,
        message: `${inconnu} « ${texte} » ; valeurs possibles : ${Object.keys(table).join(', ')}`,
      });
      return z.NEVER;
    })
    .meta({ enum: Object.keys(table) });
}

/** Référence à un élément : identifiant du pack, identifiant du SRD, ou nom exact. */
const reference = z.string().trim().min(1, 'référence vide');

/** Une formule du langage sûr (`@prof`, `max(1, @abilities.cha.mod)`…), vérifiée. */
const formule = z.string().superRefine((valeur, ctx) => {
  const analyse = analyserFormule(valeur);
  if (!analyse.ok)
    ctx.addIssue({ code: 'custom', message: `formule invalide : ${analyse.erreur}` });
});

/** Nombre d'utilisations : un entier, ou une formule du langage sûr (`@prof`…). */
const maximum = z.union([z.number().int().positive(), formule]);

const utilisations = z.strictObject({
  max: maximum,
  recuperation: nomDans(RECUPERATIONS_PERSO, 'récupération inconnue'),
});

const niveau = z.number().int().min(1).max(20);
/** Niveau d'acquisition, 0 compris (trait d'espèce, don). */
const niveauOuZero = z.number().int().min(0).max(20);

/** Une distance en mètres, multiple de 1,5 (1,5 m = 5 pieds) ; convertie en pieds. */
const metres = z
  .number()
  .positive()
  .refine((m) => Number.isInteger(Math.round(m * 10) / 15), 'multiple de 1,5 m attendu')
  .transform((m) => Math.round((m / 1.5) * 5));

const carac = nomDans(CARACS_PERSO, 'caractéristique inconnue');
const competence = nomDans(COMPETENCES_PERSO, 'compétence inconnue');

/** Un effet permanent, écrit en français (format 2). */
const apportPack = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('bonus'),
    cible: nomDans(CIBLES_BONUS_PERSO, 'cible de bonus inconnue'),
    /** Nombre, formule, ou dés pour des dégâts (« 1d4 »). Vitesse en mètres. */
    valeur: z.union([z.number(), z.string().trim().min(1)]),
    si: nomDans(CONDITIONS_PERSO, 'condition inconnue').optional(),
  }),
  z.strictObject({
    type: z.literal('maitrise'),
    genre: z.enum(['competence', 'expertise', 'sauvegarde', 'outil', 'arme', 'armure']),
    valeurs: z.array(z.string().trim().min(1)).default([]),
    parmi: z.array(z.string().trim().min(1)).default([]),
    nombre: z.number().int().positive().optional(),
  }),
  z.strictObject({
    type: z.literal('caracteristique'),
    parmi: z.array(carac).min(1),
    valeur: z.number().int().min(1).max(4).default(1),
    max: z.number().int().min(20).max(30).default(20),
  }),
  z.strictObject({ type: z.literal('vision-dans-le-noir'), portee: metres }),
  z.strictObject({
    type: z.literal('resistance'),
    degats: z.array(nomDans(TYPES_DEGATS_PERSO, 'type de dégâts inconnu')).min(1),
  }),
]);

/** Sorts accordés par une aptitude : toujours préparés, avec des lancements gratuits. */
const sortsAccordes = z.strictObject({
  niveau: niveauOuZero,
  sorts: z.array(reference).min(1),
  gratuit: z
    .strictObject({
      nombre: z.number().int().positive().default(1),
      recuperation: nomDans(RECUPERATIONS_PERSO, 'récupération inconnue'),
    })
    .optional(),
});

/** Valeurs d'une échelle par niveau : `{ "3": "d8", "10": "d10" }`. */
const valeursEchelle = z.record(
  z.string().regex(/^([1-9]|1\d|20)$/, 'niveau de 1 à 20 attendu'),
  z.union([z.number(), z.string().trim().min(1)]),
);

const aptitudePack = z.strictObject({
  nom: z.string().trim().min(1),
  texte: z.string().default(''),
  utilisations: utilisations.optional(),
  apports: z.array(apportPack).default([]),
  sorts: z.array(sortsAccordes).default([]),
  /** Options à choisir à un niveau (aptitudes de classe et de sous-classe). */
  choix: z
    .array(
      z.strictObject({
        niveau: niveauOuZero,
        nombre: z.number().int().positive().default(1),
        parmi: z.array(reference).min(1),
      }),
    )
    .default([]),
  /** Échelles lues par les formules : `@scale.<identifiant de l'aptitude>.<clé>`. */
  echelles: z.record(z.string().regex(/^[a-z0-9-]+$/), valeursEchelle).optional(),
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
  caracteristiques: z.array(carac).length(3),
  competences: z.array(competence).length(2),
  /** Outil maîtrisé : texte libre, ou un outil au choix (`{ "auChoix": "artisan" }`). */
  outil: z.union([
    z.string().trim().min(1),
    z.strictObject({ auChoix: nomDans(OUTILS_AU_CHOIX_PERSO, 'famille d’outils inconnue') }),
  ]),
  /** Don d'origine : du pack ou du SRD. */
  don: reference,
  /** Option A : des objets (du pack ou du SRD) et des pièces d'or. Absent : pas d'option A. */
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

const especePack = z.strictObject({
  id: identifiantPerso,
  nom: z.string().trim().min(1),
  description: z.string().default(''),
  /** Résumé d'une ligne pour l'assistant ; par défaut, la première ligne de la description. */
  resume: z.string().trim().optional(),
  tailles: z.array(nomDans(TAILLES_PERSO, 'taille inconnue')).min(1),
  vitesse: metres,
  visionDansLeNoir: z.union([z.literal(0), metres]).default(0),
  /** Traits : des aptitudes du pack ou du SRD. */
  traits: z.array(reference).default([]),
  /** Choix offerts par l'espèce : une option parmi des aptitudes, ou des compétences. */
  choix: z
    .array(
      z.union([
        z.strictObject({
          nom: z.string().trim().min(1),
          nombre: z.number().int().positive().default(1),
          parmi: z.array(reference).min(1),
        }),
        z.strictObject({
          nom: z.string().trim().min(1),
          nombre: z.number().int().positive().default(1),
          competences: z.union([z.literal('toutes'), z.array(competence).min(1)]),
        }),
      ]),
    )
    .default([]),
});

const donPack = z.strictObject({
  nom: z.string().trim().min(1),
  categorie: nomDans(CATEGORIES_DON_PERSO, 'catégorie de don inconnue'),
  prerequis: z.string().default(''),
  /** Vrai si le don peut être pris plusieurs fois. */
  repetable: z.boolean().default(false),
  texte: z.string().default(''),
  utilisations: utilisations.optional(),
  apports: z.array(apportPack).default([]),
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
  texte: z.string().default(''),
  niveauxSuperieurs: z.string().default(''),
});

const objetPack = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('arme'),
    nom: z.string().trim().min(1),
    categorie: nomDans(CATEGORIES_ARME_PERSO, 'catégorie d’arme inconnue'),
    degats: z.string().regex(/^\d+d\d+$/, 'dés attendus, par exemple « 1d8 »'),
    typeDegats: nomDans(TYPES_DEGATS_PERSO, 'type de dégâts inconnu'),
    proprietes: z.array(nomDans(PROPRIETES_ARME_PERSO, 'propriété d’arme inconnue')).default([]),
    texte: z.string().default(''),
  }),
  z.strictObject({
    type: z.literal('armure'),
    nom: z.string().trim().min(1),
    categorie: nomDans(CATEGORIES_ARMURE_PERSO, 'catégorie d’armure inconnue'),
    /** CA de base (bonus pour un bouclier). */
    ca: z.number().int().min(0).max(30),
    /** Plafond du modificateur de Dextérité ; null ou absent : sans plafond. */
    dexMax: z.number().int().min(0).nullable().optional(),
    texte: z.string().default(''),
  }),
  z.strictObject({
    type: z.enum(Object.keys(TYPES_OBJET_PERSO) as [keyof typeof TYPES_OBJET_PERSO]),
    nom: z.string().trim().min(1),
    texte: z.string().default(''),
  }),
]);

/** Des options qui rejoignent un choix existant (manifestations occultes, métamagie…). */
const optionsDeClassePack = z.strictObject({
  /** L'aptitude qui offre le choix, du SRD ou du pack (« Manifestations occultes »). */
  aptitude: reference,
  /** Les options à ajouter : des aptitudes ou des dons du pack ou du SRD. */
  options: z.array(reference).min(1),
});

const dictionnaire = <T extends z.ZodType>(valeur: T) =>
  z.record(identifiantPerso, valeur).default({});

/** Le fichier entier, enveloppe comprise, commentaires « _ » déjà retirés. */
export const packPerso5e = z.strictObject({
  /** Chemin du schéma JSON, pour l'éditeur de texte ; ignoré par l'appli. */
  $schema: z.string().optional(),
  format: z.string(),
  version: z.number(),
  systeme: z.literal(manifeste5e.id),
  id: identifiantPerso,
  nom: z.string().trim().min(1),
  description: z.string().default(''),
  especes: z.array(especePack).default([]),
  sousClasses: z.array(sousClassePack).default([]),
  historiques: z.array(historiquePack).default([]),
  aptitudes: dictionnaire(aptitudePack),
  dons: dictionnaire(donPack),
  sorts: dictionnaire(sortPack),
  objets: dictionnaire(objetPack),
  optionsDeClasse: z.array(optionsDeClassePack).default([]),
});

export type FichierPackPerso5e = z.infer<typeof packPerso5e>;
type ApportPack = z.infer<typeof apportPack>;

/**
 * Le schéma JSON du fichier, pour qu'un éditeur de texte (VS Code…) propose les clés et
 * les valeurs et souligne les erreurs pendant qu'on écrit. Il ne décrit que la structure.
 */
export function schemaJsonPackPerso5e(): unknown {
  return {
    ...z.toJSONSchema(packPerso5e, { io: 'input', unrepresentable: 'any' }),
    title: 'Pack perso 5e (Compagnon JdR, format 2)',
    description:
      'Le contenu de tes propres livres, sur ton appareil seulement. Mode d’emploi : docs/pack-perso.md.',
  };
}

// ---------------------------------------------------------------------------------------
// Résultat : le pack converti dans la forme des données du SRD
// ---------------------------------------------------------------------------------------

/** Un pack perso lu, résolu et converti : prêt à s'ajouter aux données du SRD. */
export interface PackPerso5e {
  readonly id: string;
  readonly nom: string;
  readonly description: string;
  readonly especes: readonly Espece[];
  /** Chaque sous-classe, avec l'identifiant de sa classe du SRD. */
  readonly sousClasses: readonly { readonly classe: string; readonly sousClasse: SousClasse }[];
  readonly historiques: readonly Historique[];
  readonly aptitudes: Readonly<Record<string, Aptitude>>;
  readonly dons: Readonly<Record<string, Don>>;
  readonly sorts: Readonly<Record<string, Sort>>;
  readonly objets: Readonly<Record<string, Objet>>;
  /** Options ajoutées aux choix d'une aptitude (identifiants résolus). */
  readonly optionsDeClasse: readonly { readonly aptitude: string; readonly options: string[] }[];
  /** Chaque élément, texte brut compris, pour la page « Contenu du pack » et l'aperçu. */
  readonly elements: readonly ElementPackPerso[];
}

const PREFIXE_PERSO = 'perso:';

/** Identifiant d'un élément de pack perso dans les données fusionnées. */
export const idPerso = (pack: string, id: string) => `${PREFIXE_PERSO}${pack}:${id}`;

/** Vrai pour un élément venu d'un pack perso : il porte le badge « perso ». */
export const estPerso = (id: string) => id.startsWith(PREFIXE_PERSO);

/** Suffixe des aptitudes créées par l'appli (sorts d'une sous-classe, choix d'espèce). */
const INTERNE = '--';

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

/** Pieds affichés en mètres, comme dans les livres en français. */
const enMetres = (pieds: number) => `${((pieds / 5) * 1.5).toLocaleString('fr-FR')} m`;

function convertir(fichier: FichierPackPerso5e, srd: Donnees5e): Resultat<PackPerso5e> {
  const erreurs: string[] = [];
  const pid = fichier.id;
  const versId = (id: string) => idPerso(pid, id);

  // --- Un identifiant ne sert qu'une fois dans tout le pack --------------------------------
  const vus = new Map<string, string>();
  const unique = (id: string, chemin: string) => {
    const deja = vus.get(id);
    if (deja) erreurs.push(`${chemin} : « ${id} » est déjà utilisé (${deja})`);
    else vus.set(id, chemin);
  };
  for (const famille of ['especes', 'sousClasses', 'historiques'] as const)
    fichier[famille].forEach((e, i) => unique(e.id, `${famille}.${i}.id`));
  for (const famille of ['aptitudes', 'dons', 'sorts', 'objets'] as const)
    for (const id of Object.keys(fichier[famille])) unique(id, `${famille}.${id}`);

  const familles = {
    classe: indexer(
      'classe du SRD',
      [],
      srd.classes.map((c) => [c.id, c] as const),
    ),
    aptitude: indexer('aptitude', Object.keys(fichier.aptitudes), Object.entries(srd.aptitudes)),
    sort: indexer('sort', Object.keys(fichier.sorts), Object.entries(srd.sorts)),
    don: indexer('don', Object.keys(fichier.dons), Object.entries(srd.dons)),
    objet: indexer('objet', Object.keys(fichier.objets), Object.entries(srd.objets)),
    option: indexer(
      'aptitude ou don',
      [...Object.keys(fichier.aptitudes), ...Object.keys(fichier.dons)],
      [...Object.entries(srd.aptitudes), ...Object.entries(srd.dons)],
    ),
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

  const usages = (u: z.infer<typeof utilisations> | undefined) =>
    u && {
      max: String(u.max),
      rec: [{ p: u.recuperation, t: 'recoverAll' as const, f: null }],
    };

  /** Apports du fichier → codes des données, avec leurs erreurs de valeur. */
  const traduireApports = (apports: readonly ApportPack[], chemin: string): Apport[] =>
    apports.flatMap((a, i): Apport[] => {
      const ici = `${chemin}.${i}`;
      switch (a.type) {
        case 'bonus': {
          const degats = a.cible.startsWith('degats:');
          let valeur = String(a.valeur);
          if (degats && !/^(\d+d\d+|\d+)$/.test(valeur)) {
            erreurs.push(`${ici}.valeur : des dés (« 1d4 ») ou un nombre attendus`);
            return [];
          }
          if (!degats) {
            const analyse = analyserFormule(valeur);
            if (!analyse.ok) {
              erreurs.push(`${ici}.valeur : formule invalide : ${analyse.erreur}`);
              return [];
            }
            // La vitesse s'écrit en mètres dans le fichier, en pieds dans les données.
            if (a.cible === 'vitesse') {
              if (
                typeof a.valeur !== 'number' ||
                !Number.isInteger(Math.round(a.valeur * 10) / 15)
              ) {
                erreurs.push(`${ici}.valeur : vitesse en mètres, multiple de 1,5 attendue`);
                return [];
              }
              valeur = String(Math.round((a.valeur / 1.5) * 5));
            }
          }
          return [{ t: 'bonus', cible: a.cible, valeur, ...(a.si && { si: a.si }) }];
        }
        case 'maitrise': {
          const table: Readonly<Record<string, string>> | undefined =
            a.genre === 'competence' || a.genre === 'expertise'
              ? COMPETENCES_PERSO
              : a.genre === 'sauvegarde'
                ? CARACS_PERSO
                : a.genre === 'arme'
                  ? ARMES_PERSO
                  : a.genre === 'armure'
                    ? ARMURES_PERSO
                    : undefined;
          const coder = (liste: readonly string[], champ: string) =>
            liste.map((v, j) => {
              if (!table) return v;
              const code = table[normaliser(v).replace(/ /g, '-')];
              if (code === undefined)
                erreurs.push(
                  `${ici}.${champ}.${j} : « ${v} » inconnu ; valeurs possibles : ${Object.keys(table).join(', ')}`,
                );
              return code ?? v;
            });
          if (a.valeurs.length === 0 && a.parmi.length === 0) {
            erreurs.push(`${ici} : « valeurs » ou « parmi » attendu`);
            return [];
          }
          const nombre = a.parmi.length ? (a.nombre ?? 1) : 0;
          if (nombre > a.parmi.length)
            erreurs.push(`${ici}.nombre : ${nombre} choix pour ${a.parmi.length} option(s)`);
          return [
            {
              t: 'maitrise',
              genre: a.genre,
              valeurs: coder(a.valeurs, 'valeurs'),
              parmi: coder(a.parmi, 'parmi'),
              nombre,
            },
          ];
        }
        case 'caracteristique':
          return [{ t: 'caracteristique', parmi: a.parmi, valeur: a.valeur, max: a.max }];
        case 'vision-dans-le-noir':
          return [{ t: 'vision', pieds: a.portee }];
        case 'resistance':
          return [{ t: 'resistance', degats: a.degats }];
      }
    });

  // --- Aptitudes ------------------------------------------------------------------------
  const aptitudes: Record<string, Aptitude> = {};
  for (const [id, a] of Object.entries(fichier.aptitudes)) {
    const chemin = `aptitudes.${id}`;
    const uses = usages(a.utilisations);
    const apports = traduireApports(a.apports, `${chemin}.apports`);
    aptitudes[versId(id)] = {
      en: a.nom,
      name: a.nom,
      fr: true,
      desc: a.texte.trim()
        ? texteEnHtml(a.texte)
        : resumeMecanique({ utilisations: a.utilisations, apports }),
      ...(uses && { uses }),
      ...(apports.length > 0 && { apports }),
      ...(a.sorts.length > 0 && {
        grants: a.sorts.map((g, j) => ({
          lvl: g.niveau,
          spells: g.sorts.map((s, k) =>
            resoudre(familles.sort, s, `${chemin}.sorts.${j}.sorts.${k}`),
          ),
          free: g.gratuit ? String(g.gratuit.nombre) : '',
          per: g.gratuit?.recuperation ?? '',
        })),
      }),
      ...(a.choix.length > 0 && {
        choices: a.choix.map((c, j) => {
          if (c.nombre > c.parmi.length)
            erreurs.push(
              `${chemin}.choix.${j}.nombre : ${c.nombre} choix pour ${c.parmi.length} option(s)`,
            );
          return {
            lvl: c.niveau,
            n: c.nombre,
            pool: c.parmi.map((o, k) =>
              resoudre(familles.option, o, `${chemin}.choix.${j}.parmi.${k}`),
            ),
            sub: '',
          };
        }),
      }),
      ...(a.echelles && {
        scale: {
          id,
          values: Object.fromEntries(
            Object.entries(a.echelles).map(([cle, valeurs]) => [cle, valeurs]),
          ),
        },
      }),
    };
  }

  // --- Sous-classes -----------------------------------------------------------------------
  /** Aptitudes « Sorts : <sous-classe> », décrites une fois les sorts du pack convertis. */
  const aptitudesDeSorts: string[] = [];
  const sousClasses = fichier.sousClasses.map((sc, i) => {
    const chemin = `sousClasses.${i}`;
    const classe = resoudre(familles.classe, sc.classe, `${chemin}.classe`);
    const features = sc.aptitudes.map((a, j) => ({
      lvl: a.niveau,
      id: resoudre(familles.aptitude, a.aptitude, `${chemin}.aptitudes.${j}.aptitude`),
    }));
    if (sc.sorts.length > 0) {
      // Comme dans le SRD, les sorts de la sous-classe passent par une aptitude qui les accorde.
      const idSorts = versId(`${sc.id}${INTERNE}sorts`);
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
      aptitudesDeSorts.push(idSorts);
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

  // --- Dons ----------------------------------------------------------------------------------
  const dons: Record<string, Don> = {};
  for (const [id, d] of Object.entries(fichier.dons)) {
    const uses = usages(d.utilisations);
    const apports = traduireApports(d.apports, `dons.${id}.apports`);
    const prerequis = d.prerequis.trim()
      ? `<p><em>Prérequis : ${echapperHtml(d.prerequis.trim())}</em></p>`
      : '';
    dons[versId(id)] = {
      en: d.nom,
      name: d.nom,
      fr: true,
      cat: d.categorie,
      desc:
        prerequis +
        (d.texte.trim()
          ? texteEnHtml(d.texte)
          : resumeMecanique({ utilisations: d.utilisations, apports })),
      ...(uses && { uses }),
      ...(apports.length > 0 && { apports }),
    };
  }

  // --- Objets ------------------------------------------------------------------------------
  const objets: Record<string, Objet> = {};
  for (const [id, o] of Object.entries(fichier.objets)) {
    const nomme = { en: o.nom, name: o.nom, fr: true };
    objets[versId(id)] =
      o.type === 'arme'
        ? {
            ...nomme,
            k: 'weapon',
            cat: o.categorie,
            dmg: o.degats,
            dt: o.typeDegats,
            props: o.proprietes,
          }
        : o.type === 'armure'
          ? { ...nomme, k: 'armor', cat: o.categorie, ac: o.ca, dex: o.dexMax ?? null }
          : { ...nomme, k: TYPES_OBJET_PERSO[o.type] };
  }

  // --- Historiques ---------------------------------------------------------------------------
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
      // Même forme que le SRD : « choice:tool:art:* » pour un outil d'artisan au choix.
      tool: typeof h.outil === 'string' ? h.outil : `choice:tool:${h.outil.auChoix}:*`,
      feat,
      equip,
      wealth: String(h.richesse),
      sum: h.description.trim().split('\n')[0] || h.nom,
    };
  });

  // --- Espèces -----------------------------------------------------------------------------
  const especes = fichier.especes.map((e, i): Espece => {
    const chemin = `especes.${i}`;
    const choices = e.choix.map((c, j): Espece['choices'][number] => {
      // Chaque choix passe par une aptitude créée par l'appli, qui lui donne son nom.
      const from = versId(`${e.id}${INTERNE}choix-${j + 1}`);
      aptitudes[from] = { en: c.nom, name: c.nom, fr: true, desc: '' };
      if ('parmi' in c)
        return {
          from,
          type: 'item',
          n: c.nombre,
          pool: c.parmi.map((o, k) =>
            resoudre(familles.aptitude, o, `${chemin}.choix.${j}.parmi.${k}`),
          ),
          sub: 'lineage',
        };
      return {
        from,
        type: 'skill',
        n: c.nombre,
        pool: c.competences === 'toutes' ? ['*'] : c.competences,
      };
    });
    return {
      id: versId(e.id),
      en: e.nom,
      name: e.nom,
      fr: true,
      desc: texteEnHtml(e.description),
      size: e.tailles,
      speed: e.vitesse,
      dark: e.visionDansLeNoir,
      traits: e.traits.map((t, j) => resoudre(familles.aptitude, t, `${chemin}.traits.${j}`)),
      choices,
      sum: e.resume || e.description.trim().split('\n')[0] || e.nom,
    };
  });

  // --- Sorts ---------------------------------------------------------------------------------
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

  // Les sorts accordés par une sous-classe, listés par niveau, pour la fiche.
  for (const id of aptitudesDeSorts) {
    const a = aptitudes[id]!;
    const lignes = (a.grants ?? []).map(
      (g) =>
        `Niveau ${g.lvl} : ${g.spells.map((s) => sorts[s]?.name ?? srd.sorts[s]?.name ?? s).join(', ')}.`,
    );
    a.desc = texteEnHtml(
      ['Toujours préparés, sans compter dans ta limite de sorts préparés.', ...lignes].join('\n\n'),
    );
  }

  // --- Options de classe -------------------------------------------------------------------
  const optionsDeClasse = fichier.optionsDeClasse.map((o, i) => {
    const chemin = `optionsDeClasse.${i}`;
    const aptitude = resoudre(familles.aptitude, o.aptitude, `${chemin}.aptitude`);
    const cible = aptitudes[aptitude] ?? srd.aptitudes[aptitude];
    if (cible && !cible.choices?.length)
      erreurs.push(`${chemin}.aptitude : « ${o.aptitude} » n’offre aucun choix d’option`);
    return {
      aptitude,
      options: o.options.map((x, j) => resoudre(familles.option, x, `${chemin}.options.${j}`)),
    };
  });

  if (erreurs.length > 0) return echec(rapport(erreurs));
  const converti = {
    id: pid,
    nom: fichier.nom,
    description: fichier.description,
    especes,
    sousClasses,
    historiques,
    aptitudes,
    dons,
    sorts,
    objets,
    optionsDeClasse,
  };
  return succes({ ...converti, elements: decrireElements(fichier, srd, converti) });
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

/** Codes des données → nom français, pour relire les apports. */
const inverser = (table: Readonly<Record<string, string>>) =>
  Object.fromEntries(Object.entries(table).map(([fr, code]) => [code, fr]));
const NOM_DEGATS = inverser(TYPES_DEGATS_PERSO);
const NOM_ARME = inverser(ARMES_PERSO);
const NOM_ARMURE = inverser(ARMURES_PERSO);
const NOM_TAILLE_PERSO = inverser(TAILLES_PERSO);
const NOM_PROPRIETE_LISIBLE: Readonly<Record<string, string>> = {
  'deux-mains': 'deux mains',
  legere: 'légère',
};

const NOM_PROPRIETE = Object.fromEntries(
  Object.entries(inverser(PROPRIETES_ARME_PERSO)).map(([code, fr]) => [
    code,
    NOM_PROPRIETE_LISIBLE[fr] ?? fr,
  ]),
);

const LIBELLE_CATEGORIE_ARME: Readonly<Record<string, string>> = {
  simpleM: 'Arme courante de corps à corps',
  simpleR: 'Arme courante à distance',
  martialM: 'Arme de guerre de corps à corps',
  martialR: 'Arme de guerre à distance',
};

const LIBELLE_CATEGORIE_ARMURE: Readonly<Record<string, string>> = {
  light: 'Armure légère',
  medium: 'Armure intermédiaire',
  heavy: 'Armure lourde',
  shield: 'Bouclier',
};

const LIBELLE_TYPE_OBJET: Readonly<Record<string, string>> = {
  equipement: 'Équipement',
  outil: 'Outil',
  consommable: 'Consommable',
  contenant: 'Contenant',
  tresor: 'Trésor',
};

const NOM_CONDITION: Readonly<Record<string, string>> = {
  'sans-armure': 'sans armure',
  'sans-armure-lourde': 'sans armure lourde',
  'avec-armure': 'avec une armure',
  'avec-bouclier': 'avec un bouclier',
};

/** La cible d'un bonus, en clair : « aux jets de sauvegarde de Sagesse ». */
function cibleEnClair(cible: string): string {
  const [genre, code] = cible.split(':');
  if (genre === 'sauvegarde') return `aux jets de sauvegarde de ${NOM_CARAC[code as 'str']}`;
  if (genre === 'competence') return `en ${NOM_COMPETENCE[code as 'ath']}`;
  return (
    {
      ca: 'à la CA',
      vitesse: 'de vitesse',
      initiative: 'à l’initiative',
      'pv-par-niveau': 'PV par niveau',
      sauvegardes: 'aux jets de sauvegarde',
      'attaque:mw': 'aux attaques au corps à corps',
      'attaque:rw': 'aux attaques à distance',
      'degats:mw': 'aux dégâts au corps à corps',
      'degats:rw': 'aux dégâts à distance',
    }[cible] ?? cible
  );
}

/** Un apport en une ligne lisible (« +3 m de vitesse (sans armure lourde) »). */
export function decrireApport(apport: Apport): string {
  switch (apport.t) {
    case 'bonus': {
      const valeur = apport.cible === 'vitesse' ? enMetres(Number(apport.valeur)) : apport.valeur;
      const signe = /^[-]/.test(valeur) ? '' : '+';
      const condition = apport.si ? ` (${NOM_CONDITION[apport.si]})` : '';
      return `${signe}${valeur} ${cibleEnClair(apport.cible)}${condition}`;
    }
    case 'maitrise': {
      const nom = (v: string) =>
        apport.genre === 'competence' || apport.genre === 'expertise'
          ? (NOM_COMPETENCE[v as 'ath'] ?? v)
          : apport.genre === 'sauvegarde'
            ? `sauvegardes de ${NOM_CARAC[v as 'str'] ?? v}`
            : apport.genre === 'arme'
              ? `armes ${NOM_ARME[v] ?? v}`
              : apport.genre === 'armure'
                ? `armures ${NOM_ARMURE[v] ?? v}`
                : v;
      const quoi = apport.genre === 'expertise' ? 'Expertise' : 'Maîtrise';
      return [
        ...(apport.valeurs.length ? [`${quoi} : ${apport.valeurs.map(nom).join(', ')}`] : []),
        ...(apport.nombre
          ? [`${quoi} au choix : ${apport.nombre} parmi ${apport.parmi.map(nom).join(', ')}`]
          : []),
      ].join(' ; ');
    }
    case 'caracteristique':
      return `+${apport.valeur} en ${apport.parmi.map((k) => NOM_CARAC[k]).join(' ou ')} (maximum ${apport.max})`;
    case 'vision':
      return `Vision dans le noir : ${enMetres(apport.pieds)}`;
    case 'resistance':
      return `Résistance : ${apport.degats.map((t) => NOM_DEGATS[t] ?? t).join(', ')}`;
  }
}

/** Une formule d'utilisations en clair : « @prof » devient « ton bonus de maîtrise ». */
export function formuleEnClair(formule: string | number): string {
  const f = String(formule).replace(/\s+/g, '');
  if (/^\d+$/.test(f)) return f;
  if (f === '@prof') return 'ton bonus de maîtrise';
  const mod = /^(?:max\(1,)?@abilities\.(str|dex|con|int|wis|cha)\.mod\)?$/.exec(f);
  if (mod) {
    const nom = `ton modificateur de ${NOM_CARAC[mod[1] as 'str']}`;
    return f.startsWith('max(1,') ? `${nom} (1 au moins)` : nom;
  }
  if (f.startsWith('@scale.')) return 'selon ton niveau';
  return String(formule);
}

const RECUPERATION_EN_CLAIR: Readonly<Record<string, string>> = {
  lr: 'après un repos long',
  sr: 'après un repos court ou long',
};

/**
 * Résumé lisible de la mécanique d'un élément du pack sans texte : utilisations, apports,
 * sorts accordés. Écrit par l'appli à partir des données, sans aucun texte de livre.
 */
function resumeMecanique(e: {
  readonly utilisations?: z.infer<typeof utilisations> | undefined;
  readonly apports?: readonly Apport[];
  readonly sorts?: readonly string[];
}): string {
  const lignes = [
    ...(e.utilisations
      ? [
          `Utilisations : ${formuleEnClair(e.utilisations.max)}, récupérées ${RECUPERATION_EN_CLAIR[e.utilisations.recuperation] ?? e.utilisations.recuperation}.`,
        ]
      : []),
    ...(e.apports ?? []).map((a) => `${decrireApport(a)}.`),
    ...(e.sorts?.length ? [`Sorts : ${e.sorts.join(', ')}.`] : []),
  ];
  return [
    ...lignes.map((l) => `<p>${echapperHtml(l.charAt(0).toUpperCase() + l.slice(1))}</p>`),
    `<p><em>${echapperHtml(TEXTE_A_COLLER)}</em></p>`,
  ].join('');
}

/** Rappel affiché quand un élément du pack n'a pas encore de texte. */
export const TEXTE_A_COLLER =
  'Pas encore de texte : colle celui de ton livre dans « Mes packs perso », « Voir le contenu ».';

const ligneUtilisations = (u: z.infer<typeof utilisations> | undefined) =>
  u ? [`Utilisations : ${u.max} par ${NOM_RECUPERATION[u.recuperation] ?? u.recuperation}`] : [];

/**
 * Décrit chaque élément du pack avec le texte écrit par l'utilisateur. Les références sont
 * déjà résolues : on affiche le nom de l'élément désigné, du pack ou du SRD.
 */
function decrireElements(
  fichier: FichierPackPerso5e,
  srd: Donnees5e,
  pack: Omit<PackPerso5e, 'elements'>,
): ElementPackPerso[] {
  const pid = fichier.id;
  const nomDe = (id: string): string =>
    pack.aptitudes[id]?.name ??
    pack.dons[id]?.name ??
    pack.sorts[id]?.name ??
    pack.objets[id]?.name ??
    srd.aptitudes[id]?.name ??
    srd.dons[id]?.name ??
    srd.sorts[id]?.name ??
    srd.objets[id]?.name ??
    srd.classes.find((c) => c.id === id)?.name ??
    id;
  const signature = (valeur: unknown) => JSON.stringify(valeur);
  const elements: ElementPackPerso[] = [];
  /** Options de classe que cet élément ajoute à un choix. */
  const optionDe = (id: string) =>
    pack.optionsDeClasse
      .filter((o) => o.options.includes(id))
      .map((o) => `Option de : ${nomDe(o.aptitude)}`);

  fichier.especes.forEach((e, i) => {
    const convertie = pack.especes[i]!;
    elements.push({
      famille: 'Espèces',
      id: idPerso(pid, e.id),
      nom: e.nom,
      details: [
        `Taille : ${convertie.size.map((t) => NOM_TAILLE_PERSO[t] ?? t).join(' ou ')}`,
        `Vitesse : ${enMetres(convertie.speed)}`,
        ...(convertie.dark ? [`Vision dans le noir : ${enMetres(convertie.dark)}`] : []),
        ...(convertie.traits.length ? [`Traits : ${convertie.traits.map(nomDe).join(', ')}`] : []),
        ...convertie.choices.map((c) =>
          c.type === 'item'
            ? `${nomDe(c.from)} : ${c.n} parmi ${c.pool.map(nomDe).join(', ')}`
            : `${nomDe(c.from)} : ${c.n} compétence(s) ${
                c.pool[0] === '*'
                  ? 'au choix'
                  : `parmi ${c.pool.map((s) => NOM_COMPETENCE[s as 'ath']).join(', ')}`
              }`,
        ),
      ],
      texte: e.description,
      signature: signature(e),
    });
  });

  fichier.sousClasses.forEach((sc, i) => {
    const convertie = pack.sousClasses[i]!;
    const grants = pack.aptitudes[idPerso(pid, `${sc.id}${INTERNE}sorts`)]?.grants ?? [];
    elements.push({
      famille: 'Sous-classes',
      id: idPerso(pid, sc.id),
      nom: sc.nom,
      details: [
        `Classe : ${nomDe(convertie.classe)}`,
        ...convertie.sousClasse.features
          .filter((f) => !f.id.includes(INTERNE))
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
        `Outil : ${typeof h.outil === 'string' ? h.outil : `au choix (${inverser(OUTILS_AU_CHOIX_PERSO)[h.outil.auChoix]})`}`,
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

  for (const [id, d] of Object.entries(fichier.dons)) {
    const converti = pack.dons[idPerso(pid, id)]!;
    elements.push({
      famille: 'Dons',
      id: idPerso(pid, id),
      nom: d.nom,
      details: [
        `${NOM_CATEGORIE_DON[d.categorie] ?? d.categorie}${d.repetable ? ' (répétable)' : ''}`,
        ...(d.prerequis.trim() ? [`Prérequis : ${d.prerequis.trim()}`] : []),
        ...ligneUtilisations(d.utilisations),
        ...(converti.apports ?? []).map(decrireApport),
        ...optionDe(idPerso(pid, id)),
      ],
      texte: d.texte,
      signature: signature(d),
    });
  }

  for (const [id, a] of Object.entries(fichier.aptitudes)) {
    const convertie = pack.aptitudes[idPerso(pid, id)]!;
    elements.push({
      famille: 'Aptitudes',
      id: idPerso(pid, id),
      nom: a.nom,
      details: [
        ...ligneUtilisations(a.utilisations),
        ...(convertie.apports ?? []).map(decrireApport),
        ...(convertie.grants ?? []).map(
          (g) =>
            `Sorts toujours préparés${g.lvl ? ` (niveau ${g.lvl})` : ''} : ${g.spells.map(nomDe).join(', ')}${
              g.free
                ? ` ; ${g.free} lancement(s) gratuit(s) par ${NOM_RECUPERATION[g.per] ?? g.per}`
                : ''
            }`,
        ),
        ...(convertie.choices ?? []).map(
          (c) =>
            `Choix${c.lvl ? ` (niveau ${c.lvl})` : ''} : ${c.n} parmi ${c.pool.map(nomDe).join(', ')}`,
        ),
        ...Object.entries(a.echelles ?? {}).map(
          ([cle, valeurs]) =>
            `Échelle @scale.${id}.${cle} : ${Object.entries(valeurs)
              .map(([n, v]) => `niveau ${n} → ${v}`)
              .join(', ')}`,
        ),
        ...optionDe(idPerso(pid, id)),
      ],
      texte: a.texte,
      signature: signature(a),
    });
  }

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

  for (const [id, o] of Object.entries(fichier.objets)) {
    const details =
      o.type === 'arme'
        ? [
            LIBELLE_CATEGORIE_ARME[o.categorie] ?? 'Arme',
            `Dégâts : ${o.degats} ${NOM_DEGATS[o.typeDegats] ?? o.typeDegats}`,
            ...(o.proprietes.length
              ? [`Propriétés : ${o.proprietes.map((p) => NOM_PROPRIETE[p] ?? p).join(', ')}`]
              : []),
          ]
        : o.type === 'armure'
          ? [
              LIBELLE_CATEGORIE_ARMURE[o.categorie] ?? 'Armure',
              `CA : ${o.categorie === 'shield' ? `+${o.ca}` : o.ca}${
                o.dexMax === undefined || o.dexMax === null
                  ? o.categorie === 'shield' || o.categorie === 'heavy'
                    ? ''
                    : ' + modificateur de Dextérité'
                  : ` + modificateur de Dextérité (maximum ${o.dexMax})`
              }`,
            ]
          : [LIBELLE_TYPE_OBJET[o.type] ?? o.type];
    elements.push({
      famille: 'Objets',
      id: idPerso(pid, id),
      nom: o.nom,
      details,
      texte: o.texte,
      signature: signature(o),
    });
  }

  return elements;
}

// ---------------------------------------------------------------------------------------
// Utilisation dans l'appli
// ---------------------------------------------------------------------------------------

/**
 * Replace les textes collés dans l'appli dans une copie du fichier. La clé est l'identifiant
 * complet (`perso:<pack>:<id>`) ; le texte va dans `description` pour une espèce, une
 * sous-classe ou un historique, dans `texte` pour une aptitude, un don, un sort ou un objet.
 * Un fichier illisible ou un identifiant inconnu sont rendus tels quels : la validation
 * dira ce qui ne va pas.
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
    for (const famille of ['especes', 'sousClasses', 'historiques'] as const) {
      const liste = fichier[famille];
      if (!Array.isArray(liste)) continue;
      for (const element of liste) {
        const e = objet(element);
        if (e?.['id'] === id) e['description'] = texte;
      }
    }
    for (const famille of ['aptitudes', 'dons', 'sorts', 'objets'] as const) {
      const e = objet(objet(fichier[famille])?.[id]);
      if (e) e['texte'] = texte;
    }
  }
  return fichier;
}

/** Ce que la liste des packs perso montre. */
export function resumerPackPerso5e(pack: PackPerso5e): PackPersoLu {
  // On compte ce que l'utilisateur a écrit : les aptitudes créées par l'appli (sorts d'une
  // sous-classe, choix d'espèce) n'apparaissent pas, comme sur la page « Contenu du pack ».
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
 * Les sous-classes rejoignent leur classe, les options de classe le choix de leur aptitude,
 * le reste s'ajoute à sa famille.
 */
export function fusionnerPacksPerso(srd: Donnees5e, packs: readonly PackPerso5e[]): Donnees5e {
  const aptitudes = reunir(
    srd.aptitudes,
    packs.map((p) => p.aptitudes),
  );
  // Options de classe : elles s'ajoutent à chaque choix de l'aptitude visée.
  for (const { aptitude, options } of packs.flatMap((p) => p.optionsDeClasse)) {
    const cible = aptitudes[aptitude];
    if (!cible?.choices) continue;
    aptitudes[aptitude] = {
      ...cible,
      choices: cible.choices.map((c) => ({ ...c, pool: [...new Set([...c.pool, ...options])] })),
    };
  }
  return {
    classes: srd.classes.map((classe) => {
      const ajoutees = packs.flatMap((p) =>
        p.sousClasses.filter((s) => s.classe === classe.id).map((s) => s.sousClasse),
      );
      return ajoutees.length
        ? { ...classe, subclasses: [...classe.subclasses, ...ajoutees] }
        : classe;
    }),
    especes: [...srd.especes, ...packs.flatMap((p) => p.especes)],
    historiques: [...srd.historiques, ...packs.flatMap((p) => p.historiques)],
    aptitudes,
    dons: reunir(
      srd.dons,
      packs.map((p) => p.dons),
    ),
    sorts: reunir(
      srd.sorts,
      packs.map((p) => p.sorts),
    ),
    objets: reunir(
      srd.objets,
      packs.map((p) => p.objets),
    ),
    ...(packs.length > 0 && {
      packs: { ...srd.packs, ...Object.fromEntries(packs.map((p) => [p.id, p.nom])) },
    }),
  };
}

/**
 * Le badge « perso » d'un élément des données : le nom de son pack si les données le
 * connaissent. Rien pour un élément du SRD.
 */
export function marquePerso(
  d: Pick<Donnees5e, 'packs'>,
  id: string,
): { perso?: true; pack?: string } {
  if (!estPerso(id)) return {};
  const pack = d.packs?.[id.split(':')[1] ?? ''];
  return pack ? { perso: true, pack } : { perso: true };
}

function reunir<T>(
  base: Readonly<Record<string, T>>,
  ajouts: readonly Readonly<Record<string, T>>[],
): Record<string, T> {
  return ajouts.reduce<Record<string, T>>((tout, ajout) => ({ ...tout, ...ajout }), { ...base });
}
