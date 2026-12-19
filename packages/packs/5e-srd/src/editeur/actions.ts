/**
 * Actions de l'assistant et du résumé : ce que fait chaque contrôle décrit par les vues.
 *
 * `appliquer` rend un nouveau personnage, sans toucher à celui reçu. Un choix en amont
 * efface ce qu'il rend invalide en aval (US-17) : une autre classe efface les compétences
 * de classe, un autre historique son bonus et son équipement, un niveau plus bas les
 * améliorations des niveaux perdus…
 */
import type { Action, ObjetInventaire, ValeurAction } from '@compagnon/moteur';
import type { Donnees5e } from '../donnees/schemas.ts';
import { calculerFiche, CODES_CARACS, type CodeCarac } from '../fiche/calculer-fiche.ts';
import { COMPTEURS_5E, type Choix5e, type Personnage5e } from '../personnage/personnage-5e.ts';
import { bornerNiveau, XP_PAR_NIVEAU } from '../regles/caracteristiques.ts';
import { NOM_OBJET_AU_CHOIX } from './libelles.ts';
import {
  classeDe,
  historiqueRetenu,
  SORTS_MINEURS_D_OPTION,
  TABLEAU_STANDARD,
} from './regles-assistant.ts';

const copier = <T>(valeur: T): T => JSON.parse(JSON.stringify(valeur)) as T;

const texte = (v: ValeurAction) => (typeof v === 'string' ? v : String(v));
const entier = (v: ValeurAction) => {
  const n = typeof v === 'number' ? v : Number.parseInt(texte(v), 10);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
};
const liste = (v: ValeurAction): string[] =>
  Array.isArray(v) ? [...(v as readonly string[])] : texte(v) ? [texte(v)] : [];
const borner = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const estCarac = (k: string | undefined): k is CodeCarac =>
  (CODES_CARACS as readonly (string | undefined)[]).includes(k);

/** Un objet d'équipement de départ, prêt pour l'inventaire. */
interface ObjetDeKit {
  readonly elementId?: string;
  readonly nom: string;
  readonly qte: number;
}

/** Objets et or d'une option d'équipement de départ (`or` : l'or seulement). */
function kit(
  d: Donnees5e,
  options: Donnees5e['classes'][number]['equip'],
  richesse: string,
  choixKit: Choix5e['equipementClasse'],
): { objets: ObjetDeKit[]; or: number } {
  if (choixKit === 'or') return { objets: [], or: Number(richesse) };
  const option = typeof choixKit === 'number' ? options[choixKit] : undefined;
  if (!option) return { objets: [], or: 0 };
  const objets = option.items.map((x): ObjetDeKit => {
    if ('id' in x) return { elementId: x.id, nom: d.objets[x.id]?.name ?? x.id, qte: x.n };
    const cle = 'focus' in x ? x.focus : x.key;
    return { nom: NOM_OBJET_AU_CHOIX[cle] ?? cle, qte: x.n };
  });
  return { objets, or: option.gold };
}

/** Retire de l'inventaire ce qu'un kit y avait mis (ce qui en reste, si on l'a entamé). */
function retirerKit(p: Personnage5e, k: { objets: ObjetDeKit[]; or: number }) {
  for (const objet of k.objets) {
    const i = p.inventaire.findIndex((o) =>
      objet.elementId ? o.elementId === objet.elementId : !o.elementId && o.nom === objet.nom,
    );
    const present = p.inventaire[i];
    if (!present) continue;
    if (present.qte > objet.qte) present.qte -= objet.qte;
    else p.inventaire.splice(i, 1);
  }
  const po = COMPTEURS_5E.pieces('po');
  p.compteurs[po] = Math.max(0, (p.compteurs[po] ?? 0) - k.or);
}

/** Ajoute un kit : armures équipées, et la première arme s'il n'y en a pas déjà une. */
function ajouterKit(p: Personnage5e, d: Donnees5e, k: { objets: ObjetDeKit[]; or: number }) {
  let armeEquipee = p.inventaire.some(
    (o) => o.equipe && d.objets[o.elementId ?? '']?.k === 'weapon',
  );
  for (const objet of k.objets) {
    const sorte = objet.elementId ? d.objets[objet.elementId]?.k : undefined;
    let equipe = sorte === 'armor';
    if (sorte === 'weapon' && !armeEquipee) {
      equipe = true;
      armeEquipee = true;
    }
    const nouveau: ObjetInventaire = {
      ...objet,
      ...(sorte === 'weapon' || sorte === 'armor' ? { equipe } : {}),
    };
    p.inventaire.push(nouveau);
  }
  const po = COMPTEURS_5E.pieces('po');
  p.compteurs[po] = (p.compteurs[po] ?? 0) + k.or;
}

/** Remplace l'équipement de départ de classe ou d'historique par une autre option. */
function changerKit(
  p: Personnage5e,
  d: Donnees5e,
  source: 'equipementClasse' | 'equipementHistorique',
  nouveau: Choix5e['equipementClasse'],
) {
  const avant = p.choix[source];
  const deQui = () => {
    if (source === 'equipementClasse') {
      const classe = classeDe(p.choix, d);
      return classe ? { options: classe.equip, richesse: classe.wealth } : undefined;
    }
    const h = historiqueRetenu(p.choix, d);
    if (!h) return undefined;
    return h.donnees
      ? { options: h.donnees.equip, richesse: h.donnees.wealth }
      : { options: [], richesse: '50' };
  };
  const origine = deQui();
  if (origine && avant !== 'import')
    retirerKit(p, kit(d, origine.options, origine.richesse, avant));
  p.choix[source] = nouveau;
  if (origine && nouveau !== null && nouveau !== 'import')
    ajouterKit(p, d, kit(d, origine.options, origine.richesse, nouveau));
}

/** Ce qu'un nouveau niveau rend invalide. */
function apresNiveau(p: Personnage5e, d: Donnees5e) {
  const c = p.choix;
  const classe = classeDe(c, d);
  if (classe && c.niveau < classe.subLvl) c.sousClasse = null;
  for (const palier of Object.keys(c.ameliorations))
    if (Number(palier) > c.niveau) delete c.ameliorations[palier];
  for (const cle of Object.keys(c.choixAptitudes)) {
    // Les choix d'apports (`apport:…`) ne dépendent pas du niveau : ils restent.
    if (cle.startsWith('apport:') || Number(cle.split('@')[1]) <= c.niveau) continue;
    for (const option of c.choixAptitudes[cle] ?? []) delete c.sortsAuChoix[option];
    delete c.choixAptitudes[cle];
  }
  c.pvParNiveau = c.pvParNiveau.slice(0, c.niveau - 1);
  const max = calculerFiche(p, d).incantation?.niveauMax ?? 0;
  c.sortsPrepares = c.sortsPrepares.filter((id) => (d.sorts[id]?.lvl ?? 0) <= max);
}

/** Efface ce qui dépend de la classe. */
function apresClasse(p: Personnage5e, d: Donnees5e, ancienneClasse: Choix5e['classe']) {
  const c = p.choix;
  const nouvelle = c.classe;
  c.classe = ancienneClasse;
  changerKit(p, d, 'equipementClasse', c.equipementClasse === 'import' ? 'import' : null);
  c.classe = nouvelle;
  for (const options of Object.values(c.choixAptitudes))
    for (const option of options) delete c.sortsAuChoix[option];
  // Les choix d'apports de l'espèce, de l'historique ou d'un don ne dépendent pas de la classe.
  const apports = Object.fromEntries(
    Object.entries(c.choixAptitudes).filter(([cle]) => cle.startsWith('apport:')),
  );
  Object.assign(c, {
    sousClasse: null,
    competences: [],
    choixAptitudes: apports,
    sortsMineurs: [],
    sortsPrepares: [],
    ameliorations: {},
    pvParNiveau: [],
  } satisfies Partial<Choix5e>);
}

/** Les compétences de classe déjà données par l'historique ou l'espèce sont rendues. */
function sansDoublons(p: Personnage5e, d: Donnees5e) {
  const ailleurs = new Set(historiqueRetenu(p.choix, d)?.competences ?? []);
  const espece = d.especes.find((e) => e.id === p.choix.espece);
  for (const c of espece?.choices ?? [])
    if (c.type === 'skill') (p.choix.choixEspece[c.from] ?? []).forEach((s) => ailleurs.add(s));
  p.choix.competences = p.choix.competences.filter((s) => !ailleurs.has(s));
}

/** Répartition conseillée du tableau standard : caractéristique principale d'abord. */
function suggestion(p: Personnage5e, d: Donnees5e): Partial<Record<CodeCarac, number>> {
  const classe = classeDe(p.choix, d);
  const ordre: CodeCarac[] = [...(classe?.primary ?? [])];
  for (const k of ['con', 'dex', 'wis', 'cha', 'str', 'int'] as const)
    if (!ordre.includes(k)) ordre.push(k);
  return Object.fromEntries(ordre.map((k, i) => [k, TABLEAU_STANDARD[i]]));
}

/** Applique une action de l'assistant ou du résumé. Une action inconnue ne change rien. */
export function appliquerAction(
  personnage: Personnage5e,
  action: Action,
  d: Donnees5e,
): Personnage5e {
  const p = copier(personnage);
  const c = p.choix;
  const v = action.valeur;
  const [racine, a, b] = action.cle.split('.');

  switch (racine) {
    case 'nom':
      p.nom = texte(v);
      break;
    case 'niveau':
      c.niveau = bornerNiveau(entier(v));
      apresNiveau(p, d);
      break;
    case 'classe':
      if (texte(v) !== c.classe && d.classes.some((k) => k.id === texte(v))) {
        const ancienne = c.classe;
        c.classe = texte(v);
        apresClasse(p, d, ancienne);
        sansDoublons(p, d);
      }
      break;
    case 'sousClasse':
      if (texte(v) !== c.sousClasse) {
        for (const cle of Object.keys(c.choixAptitudes)) {
          // Les options de l'ancienne sous-classe disparaissent avec elle.
          const aptitude = cle.split('@')[0] ?? '';
          if (classeDe(c, d)?.features.some((f) => f.id === aptitude)) continue;
          for (const option of c.choixAptitudes[cle] ?? []) delete c.sortsAuChoix[option];
          delete c.choixAptitudes[cle];
        }
        c.sousClasse = texte(v);
      }
      break;
    case 'sousClassePerso':
      appliquerSousClassePerso(c, a, b, v);
      break;
    case 'historique':
      if (texte(v) !== c.historique) {
        changerKit(
          p,
          d,
          'equipementHistorique',
          c.equipementHistorique === 'import' ? 'import' : null,
        );
        c.historique = texte(v);
        c.bonusHistorique = {};
        c.outilHistorique = '';
        sansDoublons(p, d);
      }
      break;
    case 'outilHistorique':
      c.outilHistorique = texte(v);
      break;
    case 'historiquePerso': {
      const h = c.historiquePerso;
      if (a === 'nom') h.nom = texte(v);
      else if (a === 'don') h.don = texte(v);
      else if (a === 'outil') h.outil = texte(v);
      else if (a === 'caracteristiques') {
        h.caracteristiques = liste(v).filter(estCarac).slice(0, 3);
        c.bonusHistorique = {};
      } else if (a === 'competence' && (b === '0' || b === '1')) {
        const competences = [h.competences[0] ?? '', h.competences[1] ?? ''];
        competences[Number(b)] = texte(v);
        h.competences = competences;
        sansDoublons(p, d);
      }
      break;
    }
    case 'espece': {
      const espece = d.especes.find((e) => e.id === texte(v));
      if (espece && espece.id !== c.espece) {
        c.espece = espece.id;
        c.choixEspece = {};
        const taille = espece.size.length === 1 ? espece.size[0] : '';
        c.taille = taille === 'sm' || taille === 'med' ? taille : '';
      }
      break;
    }
    case 'taille':
      if (v === 'sm' || v === 'med' || v === '') c.taille = v;
      break;
    case 'choixEspece':
      if (a) {
        c.choixEspece[a] = liste(v);
        sansDoublons(p, d);
      }
      break;
    case 'methodeCaracs':
      if (v === 'standard' || v === 'point' || v === 'manual') {
        if (v === 'point') CODES_CARACS.forEach((k) => (c.base[k] = 8));
        if (v === 'manual' && c.methodeCaracs === 'standard')
          CODES_CARACS.forEach((k) => (c.base[k] = c.tableauStandard[k] ?? 10));
        c.methodeCaracs = v;
      }
      break;
    case 'tableauStandard':
      if (estCarac(a)) {
        const valeur = entier(v);
        // Une valeur du tableau ne sert qu'une fois : elle quitte la caractéristique qui l'avait.
        for (const k of CODES_CARACS)
          if (k !== a && c.tableauStandard[k] === valeur) delete c.tableauStandard[k];
        if ((TABLEAU_STANDARD as readonly number[]).includes(valeur)) c.tableauStandard[a] = valeur;
        else delete c.tableauStandard[a];
      }
      break;
    case 'base':
      if (estCarac(a))
        c.base[a] =
          c.methodeCaracs === 'point' ? borner(entier(v), 8, 15) : borner(entier(v), 3, 20);
      break;
    case 'suggestion':
      c.tableauStandard = suggestion(p, d);
      break;
    case 'modeBonus':
      if (v === '21' || v === '111') {
        c.modeBonus = v;
        c.bonusHistorique = {};
      }
      break;
    case 'bonusHistorique':
      if (a === '2' || a === '1') {
        const bonus = Number(a);
        for (const k of CODES_CARACS)
          if (c.bonusHistorique[k] === bonus) delete c.bonusHistorique[k];
        if (estCarac(texte(v))) c.bonusHistorique[texte(v) as CodeCarac] = bonus;
      }
      break;
    case 'amelioration':
      if (a && (b === '0' || b === '1')) {
        // Deux listes : « +2 à X », ou « +1 à X et +1 à Y ».
        const actuel = c.ameliorations[a] ?? {};
        const cles = Object.keys(actuel).filter(estCarac);
        const deux = [cles[0] ?? '', actuel[cles[0] as CodeCarac] === 2 ? '' : (cles[1] ?? '')];
        deux[Number(b)] = texte(v);
        const [x, y] = deux;
        c.ameliorations[a] =
          x && y && x !== y ? { [x]: 1, [y]: 1 } : x || y ? { [(x || y)!]: 2 } : {};
      }
      break;
    case 'competences': {
      const n = classeDe(c, d)?.skills.n ?? 0;
      c.competences = liste(v).slice(0, n);
      break;
    }
    case 'choixAptitudes': {
      const cle = action.cle.slice('choixAptitudes.'.length);
      const avant = c.choixAptitudes[cle] ?? [];
      c.choixAptitudes[cle] = liste(v);
      for (const option of avant) if (!liste(v).includes(option)) delete c.sortsAuChoix[option];
      break;
    }
    case 'sortsAuChoix':
      if (a && SORTS_MINEURS_D_OPTION[a]) c.sortsAuChoix[a] = liste(v).slice(0, 2);
      break;
    case 'equipementClasse':
    case 'equipementHistorique':
      changerKit(p, d, racine, v === 'or' ? 'or' : entier(v));
      break;
    case 'sortsMineurs':
      c.sortsMineurs = liste(v);
      break;
    case 'sortsPrepares': {
      const niveauSort = entier(a ?? '');
      c.sortsPrepares = [
        ...c.sortsPrepares.filter((id) => d.sorts[id]?.lvl !== niveauSort),
        ...liste(v).filter((id) => d.sorts[id]?.lvl === niveauSort),
      ];
      break;
    }
    case 'alignement':
      c.alignement = texte(v);
      break;
    case 'apparence':
      c.apparence = texte(v);
      break;
    case 'histoire':
      c.histoire = texte(v);
      break;
    // --- Résumé (« Mon personnage ») ---------------------------------------------------
    case 'xp':
      p.compteurs[COMPTEURS_5E.xp] = Math.max(0, entier(v));
      break;
    case 'inspiration':
      p.compteurs[COMPTEURS_5E.inspiration] = v === true ? 1 : 0;
      break;
    case 'desDeVieDepenses':
      p.compteurs[COMPTEURS_5E.desDeVieDepenses] = borner(entier(v), 0, c.niveau);
      break;
    case 'pieces':
      if (a === 'pc' || a === 'pa' || a === 'pe' || a === 'po' || a === 'pp')
        p.compteurs[COMPTEURS_5E.pieces(a)] = Math.max(0, entier(v));
      break;
    case 'notes':
      p.notes = texte(v);
      break;
    case 'inventaire':
      appliquerInventaire(p, d, a, b, v);
      break;
  }
  return p;
}

function appliquerSousClassePerso(
  c: Choix5e,
  a: string | undefined,
  b: string | undefined,
  v: ValeurAction,
) {
  const s = c.sousClassePerso;
  if (a === 'nom') s.nom = texte(v);
  else if (a === 'ajouterAptitude') s.aptitudes.push({ niveau: 3, nom: '', texte: '' });
  else if (a === 'ajouterSort') {
    if (texte(v) && !s.sorts.includes(texte(v))) s.sorts.push(texte(v));
  } else if (a === 'retirerSort') s.sorts = s.sorts.filter((id) => id !== texte(v));
  else {
    // `aptitude-<i>` : une aptitude saisie, champ `b`.
    const i = /^aptitude-(\d+)$/.exec(a ?? '')?.[1];
    const aptitude = i === undefined ? undefined : s.aptitudes[Number(i)];
    if (!aptitude) return;
    if (b === 'niveau') aptitude.niveau = borner(entier(v), 1, 20);
    else if (b === 'nom') aptitude.nom = texte(v);
    else if (b === 'texte') aptitude.texte = texte(v);
    else if (b === 'retirer') s.aptitudes.splice(Number(i), 1);
  }
}

function appliquerInventaire(
  p: Personnage5e,
  d: Donnees5e,
  a: string | undefined,
  b: string | undefined,
  v: ValeurAction,
) {
  if (a === 'ajouterObjet') {
    const objet = d.objets[texte(v)];
    if (objet)
      p.inventaire.push({
        elementId: texte(v),
        nom: objet.name,
        qte: 1,
        ...(objet.k === 'weapon' || objet.k === 'armor' ? { equipe: false } : {}),
      });
    return;
  }
  if (a === 'ajouterLibre') {
    const nom = texte(v).trim();
    if (nom) p.inventaire.push({ nom, qte: 1 });
    return;
  }
  const i = Number(a);
  const objet = Number.isInteger(i) ? p.inventaire[i] : undefined;
  if (!objet) return;
  if (b === 'qte') objet.qte = Math.max(0, entier(v));
  else if (b === 'retirer') p.inventaire.splice(i, 1);
  else if (b === 'equipe') {
    objet.equipe = v === true;
    // Une seule armure et un seul bouclier portés à la fois.
    const sorte = d.objets[objet.elementId ?? ''];
    if (objet.equipe && sorte?.k === 'armor') {
      const bouclier = sorte.cat === 'shield';
      for (const autre of p.inventaire) {
        const s = d.objets[autre.elementId ?? ''];
        if (autre !== objet && s?.k === 'armor' && (s.cat === 'shield') === bouclier)
          autre.equipe = false;
      }
    }
  }
}

/**
 * Avant d'enregistrer la sortie de l'assistant : les PV actuels ne dépassent pas le
 * maximum (un personnage neuf commence au maximum), et un personnage créé à un niveau
 * supérieur à 1 sans XP reçoit le seuil de son niveau.
 */
export function terminerPersonnage(personnage: Personnage5e, d: Donnees5e): Personnage5e {
  const p = copier(personnage);
  const max = calculerFiche(p, d).pvMax;
  const pv = p.compteurs[COMPTEURS_5E.pv];
  p.compteurs[COMPTEURS_5E.pv] = pv === undefined ? max : Math.min(pv, max);
  if (!p.compteurs[COMPTEURS_5E.xp])
    p.compteurs[COMPTEURS_5E.xp] = XP_PAR_NIVEAU[p.choix.niveau - 1] ?? 0;
  return p;
}
