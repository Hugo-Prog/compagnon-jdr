import type { SystemeDeJeu } from '@compagnon/moteur';
import { chargerDonnees5e } from './donnees/chargement.ts';
import { creerImpression5e } from './impression/impression-5e.ts';
import { creerEditeur5e } from './editeur/editeur.ts';
import { compendium5e } from './compendium/compendium-5e.ts';
import { importerAideDD } from './import-aidedd/importer-aidedd.ts';
import { manifeste5e } from './manifeste.ts';
import modelePackPerso from './pack-perso/modele-pack-perso.json';
import {
  appliquerTextes5e,
  fusionnerPacksPerso,
  lirePackPerso5e,
  resumerPackPerso5e,
  schemaJsonPackPerso5e,
  type PackPerso5e,
} from './pack-perso/pack-perso-5e.ts';
import { contenuPerso5e } from './personnage/contenu-perso.ts';
import { migrerDepuisPrototype } from './personnage/migration-prototype.ts';
export { contenuPerso5e } from './personnage/contenu-perso.ts';
import { nouveauPersonnage5e, validerPersonnage5e } from './personnage/personnage-5e.ts';

export { manifeste5e } from './manifeste.ts';
export { chargerDonnees5e, validerDonnees5e } from './donnees/chargement.ts';
export { echellesConnues, valeurAuNiveau } from './donnees/echelles.ts';
export type { EchelleConnue, ValeurEchelle } from './donnees/echelles.ts';
export type * from './donnees/schemas.ts';
export * from './regles/attaques.ts';
export * from './regles/caracteristiques.ts';
export * from './regles/classe-armure.ts';
export * from './regles/emplacements.ts';
export * from './regles/points-de-vie.ts';
export * from './regles/tests-d20.ts';

/**
 * Les données du SRD, plus les packs perso de l'utilisateur. Un pack devenu illisible est
 * laissé de côté : la page « Mes packs perso » le signale déjà.
 */
async function donneesAvecPacksPerso(fichiers: readonly unknown[]) {
  const srd = await chargerDonnees5e();
  const packs = fichiers
    .map((fichier) => lirePackPerso5e(fichier, srd))
    .flatMap((lu): PackPerso5e[] => (lu.ok ? [lu.valeur] : []));
  return fusionnerPacksPerso(srd, packs);
}

/** Le système 5e tel que les briques génériques le voient. */
export const systeme5e: SystemeDeJeu = {
  manifeste: manifeste5e,
  personnages: {
    nouveau: nouveauPersonnage5e,
    valider: validerPersonnage5e,
    importeurs: [
      {
        id: 'aide-dd',
        libelle: 'Importer depuis aide-dd (XML)',
        accepte: '.xml,text/xml,application/xml',
        async importer(texte, contexte) {
          return importerAideDD(texte, await donneesAvecPacksPerso(contexte.packsPerso), contexte);
        },
      },
    ],
    migrer: migrerDepuisPrototype,
    contenuPerso: contenuPerso5e,
    async editeur(packsPerso) {
      return creerEditeur5e(await donneesAvecPacksPerso(packsPerso));
    },
  },
  packsPerso: {
    async lire(brut) {
      const lu = lirePackPerso5e(brut, await chargerDonnees5e());
      return lu.ok ? { ok: true, valeur: resumerPackPerso5e(lu.valeur) } : lu;
    },
    appliquerTextes: appliquerTextes5e,
    modele: modelePackPerso,
    schemaJson: schemaJsonPackPerso5e(),
  },
  impression: creerImpression5e(donneesAvecPacksPerso),
  compendium: {
    async charger(packsPerso) {
      return compendium5e(await donneesAvecPacksPerso(packsPerso));
    },
  },
};
export {
  aptitudePerso,
  choix5e,
  choixVides,
  COMPTEURS_5E,
  nouveauPersonnage5e,
  PERSO,
  personnage5e,
  validerPersonnage5e,
  type AptitudePerso,
  type Choix5e,
  type Personnage5e,
} from './personnage/personnage-5e.ts';
export {
  lireExportPrototype,
  migrerDepuisPrototype,
  type LectureExport,
  type Migration,
} from './personnage/migration-prototype.ts';
export {
  estPerso,
  fusionnerPacksPerso,
  idPerso,
  lirePackPerso5e,
  packPerso5e,
  resumerPackPerso5e,
  texteEnHtml,
  type FichierPackPerso5e,
  type PackPerso5e,
} from './pack-perso/pack-perso-5e.ts';
export { importerAideDD, type ImportAideDD } from './import-aidedd/importer-aidedd.ts';
export { lireXmlAideDD, PAS_UN_EXPORT_AIDEDD } from './import-aidedd/xml-aidedd.ts';
export {
  CARAC_DE_COMPETENCE,
  calculerFiche,
  CODES_CARACS,
  enMetres,
  type AptitudeAcquise,
  type Attaque,
  type CodeCarac,
  type CodeCompetence,
  type Fiche5e,
  type Incantation,
  type Ressource,
} from './fiche/calculer-fiche.ts';
export { donneesFiche, type ValeursFiche5e } from './impression/donnees-fiche.ts';
export { gabaritFiche5e, lireGabarit5e, type GabaritFiche5e } from './impression/gabarit.ts';
export { planFiche } from './impression/plan-fiche.ts';
export { gabaritFicheMaison, planFicheMaison } from './impression/fiche-maison.ts';
export { creerImpression5e, FICHE_AIDEDD, gabaritsOfficiels } from './impression/impression-5e.ts';
export { creerEditeur5e } from './editeur/editeur.ts';
