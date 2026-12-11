/**
 * Import d'un personnage du créateur d'aide-dd (XML, format 0.8).
 *
 * Fonction pure : elle reçoit le texte du fichier et les données (SRD, plus les packs perso
 * de l'utilisateur), et rend un personnage au schéma 2 avec un rapport. Rien n'est
 * enregistré ici. Les règles sont celles du prototype validé par Hugo (`importAideDD`) :
 * le personnage « Personnage importé » de `personnage/exemples/export-prototype.json`
 * vient de ce même convertisseur, appliqué à `docs/exemples/aide-dd-guerrier-niveau1.xml`.
 *
 * Ce qui est reconnu dans un pack perso (sous-classe, historique, don d'origine) est repris
 * comme le SRD ; le reste du contenu hors SRD devient du contenu perso à compléter.
 */
import { echec, succes, type RapportImport, type Resultat } from '@compagnon/moteur';
import type { Classe, Donnees5e } from '../donnees/schemas.ts';
import { estPerso } from '../pack-perso/pack-perso-5e.ts';
import { normaliser } from '../pack-perso/noms.ts';
import {
  COMPTEURS_5E,
  nouveauPersonnage5e,
  PERSO,
  type Choix5e,
  type Personnage5e,
} from '../personnage/personnage-5e.ts';
import { modificateur } from '../regles/caracteristiques.ts';
import { pvMax, type DeVie } from '../regles/points-de-vie.ts';
import { lireXmlAideDD, type ChampsAideDD } from './xml-aidedd.ts';

/** Compétences dans l'ordre d'aide-dd (ordre alphabétique anglais), codes des données. */
const COMPETENCES_AIDEDD = [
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
] as const;

/** Classes dans l'ordre d'aide-dd (`class1` vaut 1 pour barbarian). */
const CLASSES_AIDEDD = [
  'barbarian',
  'bard',
  'cleric',
  'druid',
  'fighter',
  'monk',
  'paladin',
  'ranger',
  'rogue',
  'sorcerer',
  'warlock',
  'wizard',
] as const;

const CARACS = [
  ['str', 'For'],
  ['dex', 'Dex'],
  ['con', 'Con'],
  ['int', 'Int'],
  ['wis', 'Sag'],
  ['cha', 'Cha'],
] as const;
type CodeCarac = (typeof CARACS)[number][0];

/** Don d'Initié à la magie : ses sorts sont dans `option0` à `option6`. */
const INITIE_A_LA_MAGIE = 'phbftMagicInitia';

/** Le trait « Nain robuste » : +1 PV par niveau. */
const ROBUSTESSE_NAINE = 'phbsptDwarvenTou';

const TEXTE_DON_PERSO =
  'Importé depuis aide-dd. Ce don n’est pas dans le SRD : recopie son effet depuis ton manuel.';

export interface ImportAideDD {
  readonly personnage: Personnage5e;
  readonly rapport: RapportImport;
}

/** Nombre entier d'un champ (« +1 », « 19 », vide → 0). */
const entier = (texte: string | undefined) => {
  const n = Number.parseInt(String(texte ?? '').trim(), 10);
  return Number.isFinite(n) ? n : 0;
};

/** Champ laissé vide dans le créateur (aide-dd met « ... » dans certains). */
const estVide = (texte: string) => !texte || texte === '...' || texte === '…';

const borner = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function importerAideDD(
  texte: string,
  donnees: Donnees5e,
  contexte: { readonly id: string; readonly maintenant: Date },
): Resultat<ImportAideDD> {
  const lu = lireXmlAideDD(texte);
  if (!lu.ok) return lu;
  return convertir(lu.valeur, donnees, contexte);
}

function convertir(
  champs: ChampsAideDD,
  d: Donnees5e,
  contexte: { readonly id: string; readonly maintenant: Date },
): Resultat<ImportAideDD> {
  const g = (nom: string) => champs.get(nom) ?? '';
  const liste = (nom: string) =>
    g(nom)
      .split(',')
      .map((s) => s.trim());
  const memeNom = (a: string, b: string) => normaliser(a) === normaliser(b);
  const nomme = (element: { name: string; en: string }, nom: string) =>
    memeNom(element.name, nom) || memeNom(element.en, nom);

  /**
   * Nom affiché d'un identifiant, quelle que soit sa famille. Les dons d'abord : certains
   * existent aussi comme aptitude, sous leur nom anglais (« phbftSkilled0000 »).
   */
  const nomDe = (id: string) =>
    (d.dons[id] ?? d.aptitudes[id] ?? d.sorts[id] ?? d.objets[id])?.name ?? id;

  const repris: string[] = [];
  const perso: string[] = [];
  const aVerifier: string[] = [];

  const nom =
    estVide(g('name')) || g('name') === 'Character Name' ? 'Personnage importé' : g('name');
  const personnage = nouveauPersonnage5e(contexte.id, contexte.maintenant, nom);
  const choix: Choix5e = { ...personnage.choix };

  // --- Classe et niveau ---------------------------------------------------------------
  const parIndex = CLASSES_AIDEDD[entier(g('class1')) - 1];
  const classe: Classe | undefined =
    d.classes.find((c) => !estVide(g('className')) && nomme(c, g('className'))) ??
    d.classes.find((c) => c.id === parIndex);
  if (!classe) return echec(`Classe inconnue dans le fichier d’aide-dd : « ${g('className')} ».`);
  choix.classe = classe.id;
  choix.niveau = borner(entier(g('level1')) || 1, 1, 20);
  repris.push(`${classe.name} niveau ${choix.niveau}`);
  if (entier(g('level2')) > 0)
    aVerifier.push(
      'Le multiclassage n’est pas encore pris en charge : seule la première classe est importée.',
    );

  const nomSousClasse = g('subClassName');
  if (!estVide(nomSousClasse)) {
    const sousClasse = classe.subclasses.find((s) => nomme(s, nomSousClasse));
    if (sousClasse) {
      choix.sousClasse = sousClasse.id;
      repris.push(
        `Sous-classe : ${sousClasse.name}${estPerso(sousClasse.id) ? ' (pack perso)' : ''}`,
      );
    } else {
      choix.sousClasse = PERSO;
      choix.sousClassePerso = { ...choix.sousClassePerso, nom: nomSousClasse };
      perso.push(
        `Sous-classe « ${nomSousClasse} » : ses aptitudes et sorts toujours préparés sont à recopier depuis ton manuel`,
      );
    }
  }

  // --- Espèce ---------------------------------------------------------------------------
  const choixEspece: Record<string, string[]> = {};
  const espece = d.especes.find((e) => nomme(e, g('speciesName')));
  if (espece) {
    choix.espece = espece.id;
    const taille = espece.size.length === 1 ? espece.size[0] : 'med';
    choix.taille = taille === 'sm' || taille === 'med' ? taille : '';
    repris.push(`Espèce : ${espece.name}`);
    const lignee = g('lineage');
    if (!estVide(lignee))
      for (const c of espece.choices)
        if (c.type === 'item') {
          const option = c.pool.find((p) => memeNom(nomDe(p), lignee));
          if (option) choixEspece[c.from] = [option];
        }
  } else if (!estVide(g('speciesName'))) {
    aVerifier.push(
      `Espèce « ${g('speciesName')} » absente du SRD : choisis la plus proche dans l’assistant`,
    );
  }

  // --- Historique et caractéristiques ---------------------------------------------------
  const bonus: Partial<Record<CodeCarac, number>> = {};
  for (const [code] of CARACS) {
    const valeur = entier(g(`b${code}`));
    if (valeur) bonus[code] = valeur;
  }
  const dons = liste('feats').filter(Boolean);
  const donOrigine = (n: string) =>
    Object.keys(d.dons).find((id) => d.dons[id]!.cat === 'origin' && nomme(d.dons[id]!, n));

  const historique = d.historiques.find((h) => nomme(h, g('backName')));
  let caracsHistorique: readonly string[] = [];
  let donHistorique: string | undefined;
  if (historique) {
    choix.historique = historique.id;
    caracsHistorique = historique.abilities;
    donHistorique = historique.feat;
    repris.push(`Historique : ${historique.name}${estPerso(historique.id) ? ' (pack perso)' : ''}`);
  } else if (!estVide(g('backName'))) {
    const competences = liste('skillB')
      .filter((x) => x !== '')
      .map((i) => COMPETENCES_AIDEDD[entier(i)])
      .filter((c): c is (typeof COMPETENCES_AIDEDD)[number] => c !== undefined);
    caracsHistorique = Object.keys(bonus).slice(0, 3);
    choix.historique = PERSO;
    choix.historiquePerso = {
      nom: g('backName'),
      caracteristiques: caracsHistorique as CodeCarac[],
      competences: competences.slice(0, 2),
      don: (dons[0] && donOrigine(dons[0])) ?? '',
      outil: liste('tool').filter(Boolean)[0] ?? '',
    };
    donHistorique = choix.historiquePerso.don || undefined;
    perso.push(
      `Historique « ${g('backName')} » : vérifie ses 3 caractéristiques, ses compétences et son don d’origine dans l’assistant`,
    );
  }

  choix.methodeCaracs = 'manual';
  const score = (code: CodeCarac) => entier(g(code)) || 10;
  choix.base = {
    str: score('str'),
    dex: score('dex'),
    con: score('con'),
    int: score('int'),
    wis: score('wis'),
    cha: score('cha'),
  };
  const cles = Object.keys(bonus) as CodeCarac[];
  if (
    cles.length === 3 &&
    cles.every((k) => bonus[k] === 1) &&
    historique !== undefined &&
    cles.every((k) => caracsHistorique.includes(k))
  ) {
    choix.modeBonus = '111';
    choix.bonusHistorique = {};
  } else {
    choix.modeBonus = '21';
    choix.bonusHistorique = bonus;
  }
  repris.push(
    `Caractéristiques : ${CARACS.map(([code, abr]) => `${abr} ${choix.base[code]}${bonus[code] ? `+${bonus[code]}` : ''}`).join(', ')}`,
  );
  if (classe.asi.some((n) => n <= choix.niveau && n !== 19))
    aVerifier.push(
      'Améliorations de caractéristique : vérifie qu’elles ne sont pas déjà comptées dans les scores importés',
    );

  // --- Compétences de classe ------------------------------------------------------------
  // `skillC` : 0 veut dire « aucune », comme dans le prototype.
  const pool = classe.skills.pool as readonly string[];
  const competencesClasse = liste('skillC')
    .map(entier)
    .filter((i) => i > 0)
    .map((i) => COMPETENCES_AIDEDD[i])
    .filter((c): c is (typeof COMPETENCES_AIDEDD)[number] => !!c)
    .filter((c) => pool.includes('*') || pool.includes(c));
  choix.competences = [...new Set(competencesClasse)].slice(0, classe.skills.n);

  // --- Dons -----------------------------------------------------------------------------
  const choixAptitudes: Record<string, string[]> = {};
  const choixOrigineLibre = () =>
    espece?.choices.find(
      (c) => c.type === 'item' && c.sub === 'origin' && !(choixEspece[c.from] ?? []).length,
    );
  const optionsDeClasse = () => {
    const aptitudes = [
      ...classe.features,
      ...(classe.subclasses.find((s) => s.id === choix.sousClasse)?.features ?? []),
    ]
      .filter((f) => f.lvl <= choix.niveau)
      .map((f) => f.id);
    return aptitudes.flatMap((id) =>
      (d.aptitudes[id]?.choices ?? [])
        .filter((c) => c.lvl <= choix.niveau)
        .map((c) => ({
          cle: `${id}@${c.lvl}`,
          pool: [
            ...(c.sub === 'fightingStyle'
              ? Object.keys(d.dons).filter((k) => d.dons[k]!.cat === 'fightingStyle')
              : []),
            ...c.pool,
          ],
        })),
    );
  };
  const aptitudesPerso: Choix5e['aptitudesPerso'] = [];

  for (const n of dons) {
    if (donHistorique && memeNom(nomDe(donHistorique), n)) continue;
    let place = false;
    const origine = choixOrigineLibre();
    const id = donOrigine(n);
    if (origine && id) {
      choixEspece[origine.from] = [id];
      repris.push(`Don d’espèce : ${d.dons[id]!.name}${estPerso(id) ? ' (pack perso)' : ''}`);
      place = true;
    }
    if (!place)
      for (const option of optionsDeClasse()) {
        const trouve = option.pool.find((p) => memeNom(nomDe(p), n));
        if (trouve) {
          choixAptitudes[option.cle] = [trouve];
          repris.push(`Option de classe : ${nomDe(trouve)}`);
          place = true;
          break;
        }
      }
    if (!place) {
      aptitudesPerso.push({ niveau: 0, nom: n, texte: TEXTE_DON_PERSO });
      perso.push(`Don « ${n} » : recopie son effet depuis ton manuel`);
      const libre = choixOrigineLibre();
      if (libre) choixEspece[libre.from] = [PERSO];
    }
  }
  choix.choixEspece = choixEspece;
  choix.choixAptitudes = choixAptitudes;
  choix.aptitudesPerso = aptitudesPerso;

  // --- Sorts ----------------------------------------------------------------------------
  const sortNomme = (n: string) => Object.keys(d.sorts).find((id) => nomme(d.sorts[id]!, n));
  const nomsDeSorts = (prefixe: string, dernier: number) => {
    const noms: string[] = [];
    for (let i = 0; i <= dernier; i++) noms.push(...liste(`${prefixe}${i}`));
    return [...new Set(noms.filter((x) => x && x !== '0' && x !== 'RFU'))];
  };
  const aInitie = [
    donHistorique,
    ...Object.values(choixEspece).flat(),
    ...Object.values(choixAptitudes).flat(),
  ].includes(INITIE_A_LA_MAGIE);

  const horsListe: string[] = [];
  const sortsAuChoix: Record<string, string[]> = {};
  for (const n of nomsDeSorts('option', 6)) {
    const id = sortNomme(n);
    if (id && aInitie) (sortsAuChoix[INITIE_A_LA_MAGIE] ??= []).push(id);
    else horsListe.push(id ? d.sorts[id]!.name : n);
  }
  const sortsInitie = sortsAuChoix[INITIE_A_LA_MAGIE];
  if (sortsInitie?.length)
    repris.push(`Sorts d’Initié à la magie : ${sortsInitie.map(nomDe).join(', ')}`);
  choix.sortsAuChoix = sortsAuChoix;

  const sortsMineurs = new Set<string>();
  const sortsPrepares = new Set<string>();
  for (const n of nomsDeSorts('spells', 19)) {
    const id = sortNomme(n);
    const sort = id ? d.sorts[id] : undefined;
    if (id && sort && classe.caster && sort.cls.includes(classe.id))
      (sort.lvl === 0 ? sortsMineurs : sortsPrepares).add(id);
    else horsListe.push(sort ? sort.name : n);
  }
  choix.sortsMineurs = [...sortsMineurs];
  choix.sortsPrepares = [...sortsPrepares];
  if (horsListe.length)
    aVerifier.push(
      `Sorts venus d’un don ou hors de ta liste de classe, notés dans tes notes : ${horsListe.join(', ')}`,
    );

  // --- Équipement et pièces -------------------------------------------------------------
  const inventaire: Personnage5e['inventaire'] = [];
  const vus = new Set<string>();
  const ajouter = (brut: string, quantite: number, equipe: boolean) => {
    const n = brut.trim();
    if (estVide(n) || normaliser(n) === 'sans bouclier') return;
    const cle = normaliser(n).replace(/s$/, '');
    if (vus.has(cle)) return;
    vus.add(cle);
    const id = Object.keys(d.objets).find((k) => {
      const nomObjet = normaliser(d.objets[k]!.name);
      return nomObjet === normaliser(n) || nomObjet.replace(/s$/, '') === cle;
    });
    if (id) {
      const objet = d.objets[id]!;
      inventaire.push({
        elementId: id,
        nom: objet.name,
        qte: quantite || 1,
        equipe: equipe && (objet.k === 'weapon' || objet.k === 'armor'),
      });
    } else {
      inventaire.push({ nom: n.charAt(0).toUpperCase() + n.slice(1), qte: quantite || 1 });
    }
  };
  liste('armor').forEach((n) => ajouter(n, 1, true));
  const armes = liste('weapons');
  for (let i = 0; i < armes.length; i += 2) ajouter(armes[i]!, entier(armes[i + 1]) || 1, true);
  liste('tool').forEach((n) => ajouter(n, 1, false));
  for (const morceau of g('equipment').split(/[,\n]/)) {
    const t = morceau.trim();
    if (!t) continue;
    const avecQuantite = /^(\d+)\s+(.*)$/.exec(t);
    ajouter(avecQuantite ? avecQuantite[2]! : t, avecQuantite ? entier(avecQuantite[1]) : 1, false);
  }
  choix.equipementClasse = 'import';
  choix.equipementHistorique = 'import';

  // --- PV, XP, description --------------------------------------------------------------
  const pv = liste('hp');
  const moyenne = classe.hd / 2 + 1;
  choix.pvParNiveau = [];
  for (let n = 2; n <= choix.niveau; n++) {
    const jet = entier(pv[n]);
    choix.pvParNiveau.push(jet > 0 ? jet : moyenne);
  }
  if (!estVide(g('appearance'))) choix.apparence = g('appearance');
  if (!estVide(g('backstory'))) choix.histoire = g('backstory');

  const con =
    choix.base.con +
    (choix.modeBonus === '111' ? (caracsHistorique.includes('con') ? 1 : 0) : (bonus.con ?? 0));
  const robuste = espece?.traits.includes(ROBUSTESSE_NAINE) ? 1 : 0;
  const pieces = [
    ['pc', 'cp'],
    ['pa', 'sp'],
    ['pe', 'ep'],
    ['po', 'gp'],
    ['pp', 'pp'],
  ] as const;
  const compteurs: Record<string, number> = {
    [COMPTEURS_5E.xp]: entier(g('XP')),
    [COMPTEURS_5E.pv]: pvMax({
      de: classe.hd as DeVie,
      niveau: choix.niveau,
      modCon: modificateur(con),
      jets: choix.pvParNiveau,
      bonusParNiveau: robuste,
    }),
  };
  for (const [piece, champ] of pieces) {
    const quantite = entier(g(champ));
    if (quantite) compteurs[COMPTEURS_5E.pieces(piece)] = quantite;
  }

  return succes({
    personnage: {
      ...personnage,
      choix,
      compteurs,
      inventaire,
      notes: horsListe.length
        ? `Sorts importés d’aide-dd (hors liste de classe) : ${horsListe.join(', ')}`
        : '',
    },
    rapport: { repris, perso, aVerifier },
  });
}
