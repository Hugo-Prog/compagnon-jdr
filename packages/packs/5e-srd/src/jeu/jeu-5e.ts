/**
 * La partie en cours (fiche de jeu, v1.0) : points de vie, ressources, dés de vie et repos.
 *
 * Fonctions pures : elles reçoivent un personnage et rendent une copie modifiée. Seuls les
 * compteurs changent (PV, PV temporaires, utilisations dépensées…) ; tout le reste se
 * recalcule. Aucun hasard ici : le résultat d'un dé est fourni (dé physique ou numérique).
 */
import type { Donnees5e } from '../donnees/schemas.ts';
import { calculerFiche, type Fiche5e } from '../fiche/calculer-fiche.ts';
import { COMPTEURS_5E, type Personnage5e } from '../personnage/personnage-5e.ts';

/** Nombre de jets contre la mort (succès ou échecs) qui décident du sort. */
export const JETS_CONTRE_LA_MORT = 3;

/** Épuisement maximal (règles 2024) : au niveau 6, le personnage meurt. */
export const EPUISEMENT_MAX = 6;

const borner = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const copier = (p: Personnage5e): Personnage5e => JSON.parse(JSON.stringify(p)) as Personnage5e;

/** L'état des points de vie : actuels (le maximum si rien n'est noté), maximum, temporaires. */
export function etatPv(p: Personnage5e, fiche: Fiche5e) {
  const max = fiche.pvMax;
  return {
    pv: borner(Math.trunc(p.compteurs[COMPTEURS_5E.pv] ?? max), 0, max),
    max,
    temporaires: Math.max(0, Math.trunc(p.compteurs[COMPTEURS_5E.pvTemporaires] ?? 0)),
  };
}

/** Les compteurs qu'on remet à zéro quand le personnage revient à au moins 1 PV. */
function sansJetsContreLaMort(p: Personnage5e) {
  delete p.compteurs[COMPTEURS_5E.succesMort];
  delete p.compteurs[COMPTEURS_5E.echecsMort];
}

/** Dégâts : ils entament d'abord les PV temporaires, puis les PV, jamais sous 0. */
export function infligerDegats(p: Personnage5e, d: Donnees5e, montant: number): Personnage5e {
  const n = Math.max(0, Math.trunc(montant));
  // Aucun dégât (montant vide ou nul) : rien ne change.
  if (n === 0) return p;
  const { pv, temporaires } = etatPv(p, calculerFiche(p, d));
  const absorbes = Math.min(temporaires, n);
  const resultat = copier(p);
  resultat.compteurs[COMPTEURS_5E.pvTemporaires] = temporaires - absorbes;
  resultat.compteurs[COMPTEURS_5E.pv] = Math.max(0, pv - (n - absorbes));
  return resultat;
}

/** Soins : les PV remontent jusqu'au maximum ; au-dessus de 0, les jets contre la mort cessent. */
export function soigner(p: Personnage5e, d: Donnees5e, montant: number): Personnage5e {
  const n = Math.max(0, Math.trunc(montant));
  if (n === 0) return p;
  const { pv, max } = etatPv(p, calculerFiche(p, d));
  const resultat = copier(p);
  resultat.compteurs[COMPTEURS_5E.pv] = Math.min(max, pv + n);
  if (resultat.compteurs[COMPTEURS_5E.pv]! > 0) sansJetsContreLaMort(resultat);
  return resultat;
}

/** PV temporaires : ils ne se cumulent pas, la nouvelle valeur remplace l'ancienne. */
export function fixerPvTemporaires(p: Personnage5e, montant: number): Personnage5e {
  const resultat = copier(p);
  resultat.compteurs[COMPTEURS_5E.pvTemporaires] = Math.max(0, Math.trunc(montant));
  return resultat;
}

/** Dés de vie encore disponibles (un par niveau). */
export function desDeVieRestants(p: Personnage5e, fiche: Fiche5e): number {
  return Math.max(0, fiche.niveau - Math.trunc(p.compteurs[COMPTEURS_5E.desDeVieDepenses] ?? 0));
}

/**
 * Dépense un dé de vie (pendant un repos court) : le résultat du dé, plus le modificateur
 * de Constitution, rend des PV (au moins 0). Sans dé disponible, rien ne change.
 */
export function depenserDeDeVie(p: Personnage5e, d: Donnees5e, resultatDe: number): Personnage5e {
  const fiche = calculerFiche(p, d);
  if (desDeVieRestants(p, fiche) === 0) return p;
  const de = borner(Math.trunc(resultatDe), 1, fiche.deVie);
  // Copie : avec 0 PV rendu, `soigner` rend le personnage d'origine, qu'on ne modifie pas.
  const soigne = copier(soigner(p, d, Math.max(0, de + fiche.caracteristiques.con.mod)));
  soigne.compteurs[COMPTEURS_5E.desDeVieDepenses] =
    Math.trunc(p.compteurs[COMPTEURS_5E.desDeVieDepenses] ?? 0) + 1;
  return soigne;
}

/** Ce qu'un repos rend, en clair, pour la confirmation. */
export function resumeRepos(p: Personnage5e, d: Donnees5e, genre: 'court' | 'long'): string[] {
  const fiche = calculerFiche(p, d);
  const lignes: string[] = [];
  if (genre === 'long') {
    lignes.push('PV au maximum, PV temporaires retirés');
    lignes.push('Tous les dés de vie récupérés');
    if (fiche.incantation) lignes.push('Tous les emplacements de sorts');
  } else if (fiche.incantation?.emplacements.type === 'pacte')
    lignes.push('Les emplacements de pacte');
  for (const r of fiche.ressources) {
    const rendu = genre === 'long' ? 'tout' : r.recuperationCourte;
    if (rendu === 'tout') lignes.push(r.nom);
    else if (typeof rendu === 'number' && rendu > 0)
      lignes.push(`${r.nom} : ${rendu} utilisation(s)`);
  }
  if (genre === 'long' && (p.compteurs[COMPTEURS_5E.epuisement] ?? 0) > 0)
    lignes.push('Épuisement réduit de 1');
  return lignes;
}

/** Repos court : rend ce qui se recharge au repos court (dont les emplacements de pacte). */
export function reposCourt(p: Personnage5e, d: Donnees5e): Personnage5e {
  const fiche = calculerFiche(p, d);
  const resultat = copier(p);
  const c = resultat.compteurs;
  for (const r of fiche.ressources) {
    const depense = Math.trunc(c[r.cle] ?? 0);
    if (r.recuperationCourte === 'tout') delete c[r.cle];
    else if (typeof r.recuperationCourte === 'number')
      c[r.cle] = Math.max(0, depense - r.recuperationCourte);
  }
  const e = fiche.incantation?.emplacements;
  if (e?.type === 'pacte') delete c[COMPTEURS_5E.emplacements(e.niveauSort)];
  return resultat;
}

/**
 * Repos long : PV au maximum, PV temporaires retirés, tous les dés de vie, emplacements et
 * ressources rendus, jets contre la mort effacés, épuisement réduit de 1.
 */
export function reposLong(p: Personnage5e, d: Donnees5e): Personnage5e {
  const fiche = calculerFiche(p, d);
  const resultat = copier(p);
  const c = resultat.compteurs;
  delete c[COMPTEURS_5E.pv];
  delete c[COMPTEURS_5E.pvTemporaires];
  delete c[COMPTEURS_5E.desDeVieDepenses];
  sansJetsContreLaMort(resultat);
  for (const r of fiche.ressources) delete c[r.cle];
  for (let n = 1; n <= 9; n++) delete c[COMPTEURS_5E.emplacements(n)];
  const epuisement = Math.trunc(c[COMPTEURS_5E.epuisement] ?? 0);
  if (epuisement > 1) c[COMPTEURS_5E.epuisement] = epuisement - 1;
  else delete c[COMPTEURS_5E.epuisement];
  return resultat;
}

/**
 * Fixe un compteur de la partie (utilisations dépensées, emplacements, jets contre la mort,
 * épuisement), borné entre 0 et `max`. Un compteur à 0 est retiré.
 */
export function fixerCompteur(p: Personnage5e, cle: string, valeur: number, max: number) {
  const resultat = copier(p);
  const n = borner(Math.trunc(valeur), 0, max);
  if (n === 0) delete resultat.compteurs[cle];
  else resultat.compteurs[cle] = n;
  return resultat;
}
