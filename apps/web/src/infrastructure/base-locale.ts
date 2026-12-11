/**
 * La base IndexedDB de l'appli (Dexie). Tout ce que l'utilisateur crée vit ici, sur son
 * appareil seulement : personnages, packs perso, fiches vierges, puis campagnes.
 *
 * Chaque changement de structure ajoute une version (`version(n).stores(…)`) : Dexie
 * met à niveau la base de l'utilisateur sans rien perdre.
 */
import Dexie, { type EntityTable } from 'dexie';

/** Ce que la table `personnages` indexe ; le reste de l'objet est rangé tel quel. */
export interface LignePersonnage {
  id: string;
  packId: string;
  majLe?: string;
}

/** Ce que la table `packsPerso` indexe ; le fichier importé est rangé tel quel. */
export interface LignePackPersoStockee {
  cle: string;
  systeme: string;
}

/** Ce que la table `fichesVierges` indexe : une fiche par système, rangée telle quelle. */
export interface LigneFicheVierge {
  systeme: string;
  nom: string;
  octets: Uint8Array;
  empreinte: string;
  ajouteeLe: string;
}

export class BaseLocale extends Dexie {
  personnages!: EntityTable<LignePersonnage, 'id'>;
  packsPerso!: EntityTable<LignePackPersoStockee, 'cle'>;
  fichesVierges!: EntityTable<LigneFicheVierge, 'systeme'>;

  constructor(nom = 'compagnon-jdr', options?: ConstructorParameters<typeof Dexie>[1]) {
    super(nom, options);
    this.version(1).stores({
      // clé primaire, puis index : lister par univers, trier par date de modification
      personnages: 'id, packId, majLe',
    });
    // Version 2 : les packs perso (contenu des livres de l'utilisateur, sur l'appareil).
    this.version(2).stores({
      packsPerso: 'cle, systeme',
    });
    // Version 3 : la fiche officielle vierge fournie par l'utilisateur, une par système.
    this.version(3).stores({
      fichesVierges: 'systeme',
    });
  }
}
