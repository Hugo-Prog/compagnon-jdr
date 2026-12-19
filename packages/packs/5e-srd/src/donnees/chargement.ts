/**
 * Chargement des données du SRD 5.2.1 livrées avec le pack.
 *
 * Les fichiers JSON sont importés à la demande (`import()`), pour que Vite les place
 * dans des morceaux à part : l'accueil s'ouvre sans attendre les 600 Ko de données.
 */
import { donnees5e, type Donnees5e } from './schemas.ts';
import { echec, succes, type Resultat } from '@compagnon/moteur';

/** Lit les fichiers bruts, sans validation. */
export async function lireDonneesBrutes(): Promise<
  Record<Exclude<keyof Donnees5e, 'packs'>, unknown>
> {
  const [classes, especes, historiques, aptitudes, dons, sorts, objets] = await Promise.all([
    import('../../donnees/classes.json'),
    import('../../donnees/especes.json'),
    import('../../donnees/historiques.json'),
    import('../../donnees/aptitudes.json'),
    import('../../donnees/dons.json'),
    import('../../donnees/sorts.json'),
    import('../../donnees/objets.json'),
  ]);
  return {
    classes: classes.default,
    especes: especes.default,
    historiques: historiques.default,
    aptitudes: aptitudes.default,
    dons: dons.default,
    sorts: sorts.default,
    objets: objets.default,
  };
}

/**
 * Valide des données brutes. Renvoie les erreurs lisibles (chemin et message) si
 * elles ne respectent pas les schémas.
 */
export function validerDonnees5e(brutes: unknown): Resultat<Donnees5e> {
  const resultat = donnees5e.safeParse(brutes);
  if (resultat.success) return succes(resultat.data);
  const erreurs = resultat.error.issues
    .slice(0, 10)
    .map((e) => `${e.path.join('.')} : ${e.message}`);
  return echec(`Données du pack 5e invalides :\n${erreurs.join('\n')}`);
}

let enCache: Promise<Donnees5e> | undefined;

/**
 * Charge les données du pack, une seule fois. Elles ne sont pas revalidées ici : la CI
 * les valide contre les schémas (`donnees.test.ts`), et elles sont livrées avec l'appli.
 */
export function chargerDonnees5e(): Promise<Donnees5e> {
  enCache ??= lireDonneesBrutes().then((brutes) => brutes as unknown as Donnees5e);
  return enCache;
}
