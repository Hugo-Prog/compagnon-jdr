import { echec, succes, type Resultat } from '../resultat.ts';

/**
 * Langage de formules sûr, sans `eval` : un pack importé peut en contenir sans risque.
 *
 * - nombres (`8`, `1.5`), opérations `+ - * /`, parenthèses, signe plus ou moins
 *   (`+@scale.barbarian.rage-damage` : le « + » des effets qui s'ajoutent) ;
 * - fonctions `min`, `max`, `floor`, `ceil` ;
 * - références `@chemin` lues dans un contexte : `@carac.for.mod`, `@prof`,
 *   `@scale.paladin.channel-divinity` (un tiret suivi d'une lettre fait partie du nom).
 *
 * Une formule s'analyse une fois (`analyserFormule`) puis s'évalue autant de fois que nécessaire.
 */

export type Noeud =
  | { readonly type: 'nombre'; readonly valeur: number }
  | { readonly type: 'reference'; readonly chemin: string }
  | { readonly type: 'oppose'; readonly operande: Noeud }
  | {
      readonly type: 'operation';
      readonly op: '+' | '-' | '*' | '/';
      readonly gauche: Noeud;
      readonly droite: Noeud;
    }
  | { readonly type: 'fonction'; readonly nom: NomFonction; readonly arguments: readonly Noeud[] };

/** Une formule analysée. */
export interface Formule {
  readonly source: string;
  readonly racine: Noeud;
}

/** Donne la valeur d'une référence, ou `undefined` si elle est inconnue. */
export type Contexte = (chemin: string) => number | undefined;

const FONCTIONS = {
  min: (args: number[]) => Math.min(...args),
  max: (args: number[]) => Math.max(...args),
  floor: (args: number[]) => Math.floor(args[0] ?? 0),
  ceil: (args: number[]) => Math.ceil(args[0] ?? 0),
} as const;
type NomFonction = keyof typeof FONCTIONS;
const ARITE: Record<NomFonction, [number, number]> = {
  min: [1, Infinity],
  max: [1, Infinity],
  floor: [1, 1],
  ceil: [1, 1],
};

const LONGUEUR_MAX = 500;

type Jeton =
  | { type: 'nombre'; valeur: number }
  | { type: 'reference'; chemin: string }
  | { type: 'nom'; nom: string }
  | { type: 'symbole'; symbole: string };

const MOTIFS: [RegExp, (texte: string) => Jeton][] = [
  [/^\d+(?:\.\d+)?/, (t) => ({ type: 'nombre', valeur: Number(t) })],
  [
    /^@[A-Za-z_]\w*(?:-[A-Za-z]\w*)*(?:\.\w+(?:-[A-Za-z]\w*)*)*/,
    (t) => ({ type: 'reference', chemin: t.slice(1) }),
  ],
  [/^[A-Za-z_]\w*/, (t) => ({ type: 'nom', nom: t })],
  [/^[-+*/(),]/, (t) => ({ type: 'symbole', symbole: t })],
];

function decouper(source: string): Resultat<Jeton[]> {
  const jetons: Jeton[] = [];
  let reste = source;
  while (reste !== '') {
    const espaces = /^\s+/.exec(reste);
    if (espaces) {
      reste = reste.slice(espaces[0].length);
      continue;
    }
    const motif = MOTIFS.find(([regex]) => regex.test(reste));
    if (!motif) return echec(`Caractère inattendu « ${reste[0]} » dans la formule.`);
    const lu = motif[0].exec(reste)?.[0] ?? '';
    jetons.push(motif[1](lu));
    reste = reste.slice(lu.length);
  }
  return succes(jetons);
}

/** Analyse une formule ; renvoie une erreur lisible si elle est mal écrite. */
export function analyserFormule(source: string): Resultat<Formule> {
  if (source.trim() === '') return echec('La formule est vide.');
  if (source.length > LONGUEUR_MAX) return echec('La formule est trop longue.');
  const decoupe = decouper(source);
  if (!decoupe.ok) return decoupe;
  const jetons = decoupe.valeur;
  let position = 0;

  class ErreurSyntaxe extends Error {}
  const voir = () => jetons[position];
  const estSymbole = (symbole: string) => {
    const j = voir();
    return j?.type === 'symbole' && j.symbole === symbole;
  };
  const attendre = (symbole: string) => {
    if (!estSymbole(symbole)) throw new ErreurSyntaxe(`« ${symbole} » attendu dans la formule.`);
    position++;
  };

  const expression = (): Noeud => {
    let noeud = terme();
    while (estSymbole('+') || estSymbole('-')) {
      const op = (jetons[position++] as { symbole: '+' | '-' }).symbole;
      noeud = { type: 'operation', op, gauche: noeud, droite: terme() };
    }
    return noeud;
  };
  const terme = (): Noeud => {
    let noeud = facteur();
    while (estSymbole('*') || estSymbole('/')) {
      const op = (jetons[position++] as { symbole: '*' | '/' }).symbole;
      noeud = { type: 'operation', op, gauche: noeud, droite: facteur() };
    }
    return noeud;
  };
  const facteur = (): Noeud => {
    const jeton = voir();
    if (!jeton) throw new ErreurSyntaxe('La formule se termine trop tôt.');
    position++;
    switch (jeton.type) {
      case 'nombre':
        return { type: 'nombre', valeur: jeton.valeur };
      case 'reference':
        return { type: 'reference', chemin: jeton.chemin };
      case 'nom': {
        if (!(jeton.nom in FONCTIONS)) {
          throw new ErreurSyntaxe(`Fonction inconnue « ${jeton.nom} ».`);
        }
        const nom = jeton.nom as NomFonction;
        attendre('(');
        const args = [expression()];
        while (estSymbole(',')) {
          position++;
          args.push(expression());
        }
        attendre(')');
        const [mini, maxi] = ARITE[nom];
        if (args.length < mini || args.length > maxi) {
          throw new ErreurSyntaxe(`Mauvais nombre d'arguments pour « ${nom} ».`);
        }
        return { type: 'fonction', nom, arguments: args };
      }
      case 'symbole':
        if (jeton.symbole === '-') return { type: 'oppose', operande: facteur() };
        if (jeton.symbole === '+') return facteur();
        if (jeton.symbole === '(') {
          const noeud = expression();
          attendre(')');
          return noeud;
        }
        throw new ErreurSyntaxe(`Symbole inattendu « ${jeton.symbole} » dans la formule.`);
    }
  };

  try {
    const racine = expression();
    if (position < jetons.length)
      throw new ErreurSyntaxe('Éléments en trop à la fin de la formule.');
    return succes({ source, racine });
  } catch (erreur) {
    if (erreur instanceof ErreurSyntaxe) return echec(erreur.message);
    throw erreur;
  }
}

/** Évalue une formule analysée avec les valeurs du contexte. */
export function evaluerFormule(formule: Formule, contexte: Contexte): Resultat<number> {
  const evaluer = (noeud: Noeud): Resultat<number> => {
    switch (noeud.type) {
      case 'nombre':
        return succes(noeud.valeur);
      case 'reference': {
        const valeur = contexte(noeud.chemin);
        return valeur === undefined || Number.isNaN(valeur)
          ? echec(`Valeur inconnue : @${noeud.chemin}.`)
          : succes(valeur);
      }
      case 'oppose': {
        const r = evaluer(noeud.operande);
        return r.ok ? succes(-r.valeur) : r;
      }
      case 'operation': {
        const g = evaluer(noeud.gauche);
        if (!g.ok) return g;
        const d = evaluer(noeud.droite);
        if (!d.ok) return d;
        if (noeud.op === '/' && d.valeur === 0) return echec('Division par zéro dans la formule.');
        const valeur =
          noeud.op === '+'
            ? g.valeur + d.valeur
            : noeud.op === '-'
              ? g.valeur - d.valeur
              : noeud.op === '*'
                ? g.valeur * d.valeur
                : g.valeur / d.valeur;
        return succes(valeur);
      }
      case 'fonction': {
        const valeurs: number[] = [];
        for (const argument of noeud.arguments) {
          const r = evaluer(argument);
          if (!r.ok) return r;
          valeurs.push(r.valeur);
        }
        return succes(FONCTIONS[noeud.nom](valeurs));
      }
    }
  };
  return evaluer(formule.racine);
}

/** Analyse puis évalue une formule en une fois. */
export function calculer(source: string, contexte: Contexte): Resultat<number> {
  const formule = analyserFormule(source);
  return formule.ok ? evaluerFormule(formule.valeur, contexte) : formule;
}

/** Les références utilisées par une formule (pour vérifier un pack avant de l'utiliser). */
export function references(formule: Formule): string[] {
  const trouvees = new Set<string>();
  const parcourir = (noeud: Noeud): void => {
    if (noeud.type === 'reference') trouvees.add(noeud.chemin);
    else if (noeud.type === 'oppose') parcourir(noeud.operande);
    else if (noeud.type === 'operation') {
      parcourir(noeud.gauche);
      parcourir(noeud.droite);
    } else if (noeud.type === 'fonction') noeud.arguments.forEach(parcourir);
  };
  parcourir(formule.racine);
  return [...trouvees];
}

/** Contexte simple à partir d'un objet `{ chemin: valeur }`. */
export function contexteDepuis(valeurs: Readonly<Record<string, number>>): Contexte {
  return (chemin) => (Object.hasOwn(valeurs, chemin) ? valeurs[chemin] : undefined);
}
