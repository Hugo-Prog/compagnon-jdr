/**
 * L'impression de la 5e, telle que les briques génériques la voient : la fiche officielle
 * (gabarit mesuré sur l'impression A4 d'aide-dd) et la fiche maison.
 */
import {
  echec,
  succes,
  type ContexteImpression,
  type ImpressionDuSysteme,
  type Personnage,
  type Resultat,
} from '@compagnon/moteur';
import type { Donnees5e } from '../donnees/schemas.ts';
import { validerPersonnage5e } from '../personnage/personnage-5e.ts';
import { donneesFiche, type ValeursFiche5e } from './donnees-fiche.ts';
import { planFicheMaison } from './fiche-maison.ts';
import { lireGabarit5e, type GabaritFiche5e } from './gabarit.ts';
import gabaritAideDD from './gabarit-fiche-dnd2024-aidedd.json';
import { planFiche } from './plan-fiche.ts';

/** Identifiant de la fiche officielle 2024 imprimée depuis aide-dd. */
export const FICHE_AIDEDD = 'dnd2024-aidedd';

/** Noms affichés des fiches officielles, sans marque (règle des noms du cahier). */
const NOMS: Readonly<Record<string, string>> = {
  [FICHE_AIDEDD]: 'fiche officielle 2024 imprimée en A4 depuis le créateur d’aide-dd',
};

/** Les gabarits des fiches officielles connues, validés une fois. */
export function gabaritsOfficiels(): Readonly<Record<string, GabaritFiche5e>> {
  const lu = lireGabarit5e(gabaritAideDD);
  // Le gabarit est livré avec l'appli et testé en CI : une erreur ici est un bogue.
  if (!lu.ok) throw new Error(lu.erreur);
  return { [FICHE_AIDEDD]: lu.valeur };
}

/** Crée l'impression de la 5e ; `donnees` charge le SRD et les packs perso. */
export function creerImpression5e(
  donnees: (packsPerso: readonly unknown[]) => Promise<Donnees5e>,
): ImpressionDuSysteme {
  const gabarits = gabaritsOfficiels();
  const valeurs = async (
    brut: Personnage,
    contexte: ContexteImpression,
  ): Promise<Resultat<ValeursFiche5e>> => {
    const personnage = validerPersonnage5e(brut);
    if (!personnage.ok) return personnage;
    return succes(donneesFiche(personnage.valeur, await donnees(contexte.packsPerso)));
  };

  return {
    fichesOfficielles: Object.entries(gabarits).map(([id, g]) => ({
      id,
      nom: NOMS[id] ?? id,
      pages: Math.max(...g.blank.map(([p]) => p), ...g.spells.map((s) => s.p)) + 1,
      empreintes: g.empreintes,
    })),
    async planFicheOfficielle(personnage, ficheId, contexte) {
      const gabarit = gabarits[ficheId];
      if (!gabarit) return echec(`Fiche officielle inconnue : ${ficheId}.`);
      const v = await valeurs(personnage, contexte);
      if (!v.ok) return v;
      return succes({
        pages: 3,
        format: { largeur: 595.32, hauteur: 841.92 },
        instructions: planFiche(v.valeur, gabarit),
      });
    },
    async planFicheMaison(personnage, contexte) {
      const v = await valeurs(personnage, contexte);
      return v.ok ? succes(planFicheMaison(v.valeur)) : v;
    },
  };
}
