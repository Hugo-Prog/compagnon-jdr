/**
 * Migration du schéma 1 (personnage du prototype) vers le schéma 2.
 *
 * Le prototype exporte une liste de personnages (bouton « Exporter ou importer »). Chaque
 * champ trouve sa place dans `choix`, `compteurs`, `etats` ou `inventaire` ; rien n'est
 * calculé, rien n'est perdu. Les écarts sont décrits dans des remarques à montrer à
 * l'utilisateur.
 */
import { echec, succes, VERSION_SCHEMA_PERSONNAGE, type Resultat } from '@compagnon/moteur';
import { z } from 'zod';
import { manifeste5e } from '../manifeste.ts';
import { codeCarac } from '../donnees/schemas.ts';
import {
  COMPTEURS_5E,
  PERSO,
  validerPersonnage5e,
  type AptitudePerso,
  type Choix5e,
  type Personnage5e,
} from './personnage-5e.ts';

/** Ce qu'on lit d'un personnage du prototype. Les champs absents prennent leur valeur vide. */
const nombre = z.coerce.number().catch(0);
const texte = z.string().catch('');
const liste = <T extends z.ZodType>(element: T) => z.array(element).catch([]);
const dico = <T extends z.ZodType>(valeur: T) => z.record(z.string(), valeur).catch({});
const textes = liste(z.string());
const aptitudeProto = z.object({ lvl: nombre, name: texte, text: texte });

const personnageProto = z.object({
  id: z.string().min(1),
  name: texte,
  cls: z.string().nullable().catch(null),
  level: nombre,
  sub: z.string().nullable().catch(null),
  customSub: z
    .object({ name: texte, feats: liste(aptitudeProto), spells: textes })
    .catch({ name: '', feats: [], spells: [] }),
  bg: z.string().nullable().catch(null),
  customBg: z
    .object({ name: texte, abilities: textes, skills: textes, feat: texte, tool: texte })
    .catch({ name: '', abilities: [], skills: [], feat: '', tool: '' }),
  species: z.string().nullable().catch(null),
  size: texte,
  spChoices: dico(textes),
  abMethod: texte,
  std: dico(nombre),
  base: dico(nombre),
  bonusMode: texte,
  bgBonus: dico(nombre),
  asi: dico(dico(nombre)),
  skills: textes,
  choices: dico(textes),
  cantripPicks: dico(textes),
  cantrips: textes,
  prepared: textes,
  equipClass: z.unknown().optional(),
  equipBg: z.unknown().optional(),
  align: texte,
  looks: texte,
  story: texte,
  xp: nombre,
  hpGains: liste(nombre),
  hpAdjust: nombre,
  hp: z.object({ cur: nombre, temp: nombre }).catch({ cur: 0, temp: 0 }),
  hdSpent: nombre,
  death: z.object({ s: nombre, f: nombre }).catch({ s: 0, f: 0 }),
  exh: nombre,
  cond: textes,
  insp: z.boolean().catch(false),
  slotsUsed: liste(nombre),
  uses: dico(nombre),
  inventory: liste(
    z.object({
      id: z.string().optional().catch(undefined),
      name: texte,
      q: nombre,
      eq: z.boolean().optional().catch(undefined),
    }),
  ),
  coins: dico(nombre),
  customFeats: liste(aptitudeProto),
  notes: texte,
  fx: liste(z.unknown()),
  fxLib: liste(z.unknown()),
});

type PersonnageProto = z.infer<typeof personnageProto>;

export interface Migration {
  readonly personnage: Personnage5e;
  /** Ce que l'utilisateur doit savoir : champs ajustés, effets mis de côté… */
  readonly remarques: string[];
}

/** Les six caractéristiques, codes des données (`str`, `dex`…). */
const CARACS = codeCarac.options;
type CodeCarac = (typeof CARACS)[number];

const estCarac = (cle: string): cle is CodeCarac => (CARACS as readonly string[]).includes(cle);

/** Garde les caractéristiques connues et les valeurs non nulles. */
function parCarac(valeurs: Record<string, number>): Partial<Record<CodeCarac, number>> {
  return Object.fromEntries(Object.entries(valeurs).filter(([cle, v]) => estCarac(cle) && v !== 0));
}

const aptitudes = (liste: { lvl: number; name: string; text: string }[]): AptitudePerso[] =>
  liste.map((a) => ({
    niveau: Math.min(20, Math.max(0, Math.trunc(a.lvl))),
    nom: a.name,
    texte: a.text,
  }));

/** `custom` (prototype) devient `perso` ; `@perso` (choix d'espèce) aussi. */
const perso = (valeur: string | null) => (valeur === 'custom' ? PERSO : valeur || null);

function equipement(valeur: unknown): Choix5e['equipementClasse'] {
  if (typeof valeur === 'number' && Number.isInteger(valeur) && valeur >= 0) return valeur;
  if (valeur === 'gold') return 'or';
  if (valeur === 'import') return 'import';
  return null;
}

function choixDepuis(p: PersonnageProto): Choix5e {
  const base = Object.fromEntries(
    CARACS.map((c) => [c, Math.min(30, Math.max(1, Math.trunc(p.base[c] ?? 10)))]),
  ) as Choix5e['base'];
  return {
    classe: p.cls || null,
    niveau: Math.min(20, Math.max(1, Math.trunc(p.level) || 1)),
    sousClasse: perso(p.sub),
    sousClassePerso: {
      nom: p.customSub.name,
      aptitudes: aptitudes(p.customSub.feats),
      sorts: p.customSub.spells.filter(Boolean),
    },
    historique: perso(p.bg),
    // Le prototype ne gardait pas l'outil retenu d'un historique : à choisir dans l'assistant.
    outilHistorique: '',
    historiquePerso: {
      nom: p.customBg.name,
      caracteristiques: p.customBg.abilities.filter(estCarac).slice(0, 3),
      competences: p.customBg.skills.filter(Boolean).slice(0, 2),
      don: p.customBg.feat,
      outil: p.customBg.tool,
    },
    espece: p.species || null,
    taille: p.size === 'sm' || p.size === 'med' ? p.size : '',
    choixEspece: Object.fromEntries(
      Object.entries(p.spChoices).map(([trait, options]) => [
        trait,
        options.map((o) => (o === '@perso' ? PERSO : o)),
      ]),
    ),
    methodeCaracs: p.abMethod === 'point' || p.abMethod === 'manual' ? p.abMethod : 'standard',
    tableauStandard: parCarac(p.std),
    base,
    modeBonus: p.bonusMode === '111' ? '111' : '21',
    bonusHistorique: parCarac(p.bgBonus),
    ameliorations: Object.fromEntries(
      Object.entries(p.asi)
        .filter(([niveau]) => /^\d+$/.test(niveau))
        .map(([niveau, bonus]) => [niveau, parCarac(bonus)]),
    ),
    competences: p.skills.filter(Boolean),
    choixAptitudes: p.choices,
    sortsAuChoix: p.cantripPicks,
    sortsMineurs: p.cantrips.filter(Boolean),
    sortsPrepares: p.prepared.filter(Boolean),
    equipementClasse: equipement(p.equipClass),
    equipementHistorique: equipement(p.equipBg),
    pvParNiveau: p.hpGains.map((pv) => Math.max(1, Math.trunc(pv))),
    aptitudesPerso: aptitudes(p.customFeats),
    alignement: p.align,
    apparence: p.looks,
    histoire: p.story,
    ...(p.fx.length || p.fxLib.length
      ? { effetsPrototype: { actifs: p.fx, modeles: p.fxLib } }
      : {}),
  };
}

function compteursDepuis(p: PersonnageProto, remarques: string[]): Record<string, number> {
  const c = COMPTEURS_5E;
  const compteurs: Record<string, number> = {
    [c.xp]: p.xp,
    [c.pv]: p.hp.cur,
    [c.pvTemporaires]: p.hp.temp,
    [c.ajustementPvMax]: p.hpAdjust,
    [c.desDeVieDepenses]: p.hdSpent,
    [c.succesMort]: p.death.s,
    [c.echecsMort]: p.death.f,
    [c.epuisement]: p.exh,
    [c.inspiration]: p.insp ? 1 : 0,
  };
  p.slotsUsed.forEach((depenses, i) => {
    if (depenses) compteurs[c.emplacements(i + 1)] = depenses;
  });
  for (const [cle, depense] of Object.entries(p.uses)) {
    if (!depense) continue;
    if (cle.startsWith('u:')) compteurs[c.ressource(cle.slice(2))] = depense;
    else if (cle.startsWith('s:')) compteurs[c.lancementGratuit(cle.slice(2))] = depense;
    else {
      compteurs[`utilisations.${cle}`] = depense;
      remarques.push(`Ressource « ${cle} » reprise telle quelle.`);
    }
  }
  for (const piece of ['pc', 'pa', 'pe', 'po', 'pp'] as const) {
    const quantite = p.coins[piece] ?? 0;
    if (quantite) compteurs[c.pieces(piece)] = quantite;
  }
  return compteurs;
}

/**
 * Migre un personnage du prototype. `maintenant` date la migration (`majLe`).
 * L'identifiant du prototype est gardé : réimporter le même export met à jour le personnage.
 */
export function migrerDepuisPrototype(brut: unknown, maintenant: Date): Resultat<Migration> {
  const lu = personnageProto.safeParse(brut);
  if (!lu.success || !(lu.data.cls || lu.data.name)) {
    return echec('Ce n’est pas un personnage du prototype (ni identifiant, ni classe, ni nom).');
  }
  const p = lu.data;
  const remarques: string[] = [];
  if (p.fx.length || p.fxLib.length) {
    remarques.push(
      `${p.fx.length} effet(s) actif(s) et ${p.fxLib.length} modèle(s) d’effet gardés de côté : ils reviendront avec les effets (v1.0).`,
    );
  }
  const candidat: Personnage5e = {
    schemaVersion: VERSION_SCHEMA_PERSONNAGE,
    id: p.id,
    packId: manifeste5e.id,
    packVersion: manifeste5e.version,
    nom: p.name,
    choix: choixDepuis(p),
    compteurs: compteursDepuis(p, remarques),
    effetsActifs: [],
    etats: p.cond.filter(Boolean),
    inventaire: p.inventory
      .filter((o) => o.name.trim() !== '')
      .map((o) => ({
        ...(o.id ? { elementId: o.id } : {}),
        nom: o.name,
        qte: Math.max(0, Math.trunc(o.q)),
        ...(o.eq !== undefined ? { equipe: o.eq } : {}),
      })),
    notes: p.notes,
    majLe: maintenant.toISOString(),
  };
  const valide = validerPersonnage5e(candidat);
  if (!valide.ok) return valide;
  return succes({ personnage: valide.valeur, remarques });
}

/** Résultat de la lecture d'un export complet du prototype. */
export interface LectureExport {
  readonly migres: Migration[];
  /** Entrées refusées, avec leur position dans l'export (1 pour la première). */
  readonly refuses: { position: number; raison: string }[];
}

/** Lit le texte d'un export du prototype : une liste de personnages, ou un seul. */
export function lireExportPrototype(
  texteExport: string,
  maintenant: Date,
): Resultat<LectureExport> {
  let brut: unknown;
  try {
    brut = JSON.parse(texteExport);
  } catch {
    return echec('Ce fichier n’est pas du JSON : ce n’est pas un export du prototype.');
  }
  const entrees = Array.isArray(brut) ? brut : [brut];
  const migres: Migration[] = [];
  const refuses: LectureExport['refuses'] = [];
  entrees.forEach((entree, i) => {
    const resultat = migrerDepuisPrototype(entree, maintenant);
    if (resultat.ok) migres.push(resultat.valeur);
    else refuses.push({ position: i + 1, raison: resultat.erreur });
  });
  if (!migres.length) {
    return echec('Aucun personnage du prototype trouvé dans ce fichier : rien n’a été importé.');
  }
  return succes({ migres, refuses });
}
