/**
 * Cas d'usage de l'impression, génériques : le système dit quoi dessiner (son plan
 * d'impression), l'infrastructure le dessine dans un PDF.
 *
 * Deux fiches :
 * - la fiche officielle que l'utilisateur fournit une fois : gardée sur son appareil,
 *   reconnue par son empreinte, jamais envoyée ni livrée avec l'appli ;
 * - la fiche maison, dessinée par l'appli quand aucune fiche n'est fournie.
 */
import {
  decalerPlan,
  echec,
  succes,
  type Decalage,
  type FicheOfficielle,
  type Personnage,
  type Resultat,
} from '@compagnon/moteur';
import type { CatalogueSystemes } from '../ports/catalogue-systemes.ts';
import type { DepotPacksPerso, LignePackPerso } from '../ports/depot-packs-perso.ts';
import type { Horloge } from '../ports/horloge.ts';
import type {
  CalculEmpreinte,
  DepotDecalages,
  DepotFichesVierges,
  GenerateurPdf,
} from '../ports/impression.ts';

/** Taille maximale d'une fiche vierge : une fiche de 3 pages pèse bien moins. */
export const TAILLE_MAX_FICHE = 20_000_000;

/** Décalage maximal, en mm : au-delà, c'est une erreur de saisie. */
export const DECALAGE_MAX = 30;

/** La fiche vierge enregistrée, telle que l'écran la montre. */
export interface FicheVierge {
  readonly nom: string;
  readonly empreinte: string;
  readonly ajouteeLe: string;
  /** Nom de la fiche officielle reconnue par son empreinte, ou null. */
  readonly reconnue: string | null;
}

export interface EtatImpression {
  /** Le système sait remplir une fiche officielle (et peut donc en recevoir une). */
  readonly ficheOfficielle: boolean;
  /** Nom de la fiche sur laquelle le placement est calibré. */
  readonly calibrage: string | null;
  readonly ficheVierge: FicheVierge | null;
  readonly decalage: Decalage;
}

export type ModeImpression = 'officielle' | 'maison';

export interface PdfImprime {
  readonly octets: Uint8Array;
  readonly nomFichier: string;
}

export interface ServicesImpression {
  /** Vrai si le système sait imprimer une fiche. */
  proposee(systeme: string): boolean;
  etat(systeme: string): Promise<EtatImpression>;
  /**
   * Enregistre la fiche vierge fournie par l'utilisateur, après vérification. Une fiche
   * trop courte ou illisible est refusée, et l'ancienne est gardée.
   */
  fournirFicheVierge(
    systeme: string,
    nom: string,
    octets: Uint8Array,
  ): Promise<Resultat<FicheVierge>>;
  oublierFicheVierge(systeme: string): Promise<void>;
  /** Mémorise le décalage (en mm) de la fiche officielle. */
  reglerDecalage(systeme: string, decalage: Decalage): Resultat<Decalage>;
  imprimer(personnageId: string, mode: ModeImpression): Promise<Resultat<PdfImprime>>;
}

/**
 * Nom de fichier sûr : « Fiche Sire Aldric.pdf ». Les accents sont retirés : certains
 * navigateurs ignorent sinon le nom proposé et enregistrent un fichier « download ».
 */
export function nomFichierFiche(nom: string, mode: ModeImpression): string {
  const propre =
    nom
      .normalize('NFD')
      .replace(/[^A-Za-z0-9 ._-]/g, '')
      .replace(/\s+/g, ' ')
      .trim() || 'personnage';
  return `Fiche ${mode === 'maison' ? 'maison ' : ''}${propre}.pdf`;
}

export function creerServicesImpression(dependances: {
  catalogue: CatalogueSystemes;
  /** Lit et valide un personnage (cas d'usage des personnages). */
  lirePersonnage: (id: string) => Promise<Resultat<Personnage>>;
  packsPerso: Pick<DepotPacksPerso, 'lister'>;
  fichesVierges: DepotFichesVierges;
  decalages: DepotDecalages;
  pdf: GenerateurPdf;
  empreinte: CalculEmpreinte;
  horloge: Horloge;
}): ServicesImpression {
  const { catalogue, lirePersonnage, packsPerso, fichesVierges, decalages, pdf, empreinte } =
    dependances;

  const impressionDu = (systeme: string) =>
    catalogue.lister().find((s) => s.manifeste.id === systeme)?.impression;

  /** La fiche officielle qui correspond à l'empreinte, ou null. */
  const reconnaitre = (systeme: string, hash: string): FicheOfficielle | null =>
    impressionDu(systeme)?.fichesOfficielles.find((f) => f.empreintes.includes(hash)) ?? null;

  const decrire = (f: {
    systeme: string;
    nom: string;
    empreinte: string;
    ajouteeLe: string;
  }): FicheVierge => ({
    nom: f.nom,
    empreinte: f.empreinte,
    ajouteeLe: f.ajouteeLe,
    reconnue: reconnaitre(f.systeme, f.empreinte)?.nom ?? null,
  });

  const contenusPacksPerso = async (systeme: string) =>
    (await packsPerso.lister())
      .map((ligne) => ligne as Partial<LignePackPerso> | undefined)
      .filter((ligne) => ligne?.systeme === systeme)
      .map((ligne) => ligne?.contenu);

  return {
    proposee: (systeme) => impressionDu(systeme) !== undefined,

    async etat(systeme) {
      const officielles = impressionDu(systeme)?.fichesOfficielles ?? [];
      const fiche = officielles.length ? await fichesVierges.lire(systeme) : undefined;
      return {
        ficheOfficielle: officielles.length > 0,
        calibrage: officielles[0]?.nom ?? null,
        ficheVierge: fiche ? decrire(fiche) : null,
        decalage: decalages.lire(systeme),
      };
    },

    async fournirFicheVierge(systeme, nom, octets) {
      const officielles = impressionDu(systeme)?.fichesOfficielles ?? [];
      if (!officielles.length)
        return echec('Cet univers ne sait pas encore remplir de fiche officielle.');
      if (octets.length > TAILLE_MAX_FICHE)
        return echec('Ce fichier est trop gros pour une fiche vierge (20 Mo au plus).');
      const pages = await pdf.compterPages(octets);
      if (!pages.ok) return pages;
      const attendues = Math.min(...officielles.map((f) => f.pages));
      if (pages.valeur < attendues)
        return echec(
          `Cette fiche a ${pages.valeur} page${pages.valeur > 1 ? 's' : ''} : il en faut ${attendues}. Ta fiche précédente est gardée.`,
        );
      const fiche = {
        systeme,
        nom,
        octets,
        empreinte: await empreinte.sha256(octets),
        ajouteeLe: dependances.horloge.maintenant().toISOString(),
      };
      await fichesVierges.enregistrer(fiche);
      return succes(decrire(fiche));
    },

    oublierFicheVierge: (systeme) => fichesVierges.supprimer(systeme),

    reglerDecalage(systeme, decalage) {
      const valide = [decalage.x, decalage.y].every(
        (v) => Number.isFinite(v) && Math.abs(v) <= DECALAGE_MAX,
      );
      if (!valide)
        return echec(`Le décalage se règle entre −${DECALAGE_MAX} et ${DECALAGE_MAX} mm.`);
      decalages.enregistrer(systeme, decalage);
      return succes(decalage);
    },

    async imprimer(personnageId, mode) {
      const lu = await lirePersonnage(personnageId);
      if (!lu.ok) return lu;
      const personnage = lu.valeur;
      const impression = impressionDu(personnage.packId);
      if (!impression) return echec('Cet univers ne sait pas encore imprimer de fiche.');
      const contexte = { packsPerso: await contenusPacksPerso(personnage.packId) };
      const titre = `Fiche de ${personnage.nom || 'personnage'}`;
      const nomFichier = nomFichierFiche(personnage.nom, mode);

      if (mode === 'maison') {
        const plan = await impression.planFicheMaison(personnage, contexte);
        if (!plan.ok) return plan;
        return succes({ octets: await pdf.dessiner(plan.valeur, { titre }), nomFichier });
      }

      const fiche = await fichesVierges.lire(personnage.packId);
      if (!fiche)
        return echec('Fournis d’abord ta fiche vierge (PDF), ou imprime la fiche maison.');
      // Une fiche inconnue reste imprimable : on suit alors le premier gabarit.
      const officielle =
        reconnaitre(personnage.packId, fiche.empreinte) ?? impression.fichesOfficielles[0];
      if (!officielle) return echec('Cet univers ne sait pas encore remplir de fiche officielle.');
      const plan = await impression.planFicheOfficielle(personnage, officielle.id, contexte);
      if (!plan.ok) return plan;
      const decale = decalerPlan(plan.valeur, decalages.lire(personnage.packId));
      try {
        return succes({
          octets: await pdf.dessiner(decale, { fond: fiche.octets, titre }),
          nomFichier,
        });
      } catch {
        return echec('Ta fiche vierge n’a pas pu être remplie. Fournis-la à nouveau.');
      }
    },
  };
}
