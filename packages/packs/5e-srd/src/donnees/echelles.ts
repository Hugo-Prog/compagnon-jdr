/**
 * Valeurs par niveau (« échelles ») : nombre de rages, dé d'attaque sournoise, sorts préparés…
 *
 * Une échelle donne une valeur à certains paliers ; entre deux paliers, la valeur du palier
 * précédent s'applique. Les formules les lisent par `@scale.<id>.<clé>`.
 */
import type { Donnees5e, Echelle } from './schemas.ts';

export type ValeurEchelle = Echelle[string];

/**
 * Valeur d'une échelle au niveau donné, ou `undefined` avant le premier palier
 * (le Sursaut d'action n'existe qu'à partir du niveau 2 de guerrier).
 */
export function valeurAuNiveau(echelle: Echelle, niveau: number): ValeurEchelle | undefined {
  let valeur: ValeurEchelle | undefined;
  const paliers = Object.keys(echelle)
    .map(Number)
    .sort((a, b) => a - b);
  for (const palier of paliers) {
    if (palier <= niveau) valeur = echelle[String(palier)];
  }
  return valeur;
}

/** Une échelle trouvée dans les données, avec la classe dont le niveau la fait avancer. */
export interface EchelleConnue {
  /** Chemin lu par les formules, sans le `@` : `scale.barbarian.rages`. */
  readonly chemin: string;
  readonly classe: string;
  readonly echelle: Echelle;
}

/**
 * Toutes les échelles des données : celles des classes (`scale.<classe>.<clé>`) et celles
 * portées par une aptitude de classe ou de sous-classe (`scale.action-surge.uses`).
 */
export function echellesConnues(donnees: Donnees5e): EchelleConnue[] {
  const resultat: EchelleConnue[] = [];
  for (const classe of donnees.classes) {
    for (const [cle, echelle] of Object.entries(classe.scales)) {
      resultat.push({ chemin: `scale.${classe.id}.${cle}`, classe: classe.id, echelle });
    }
    const aptitudes = [
      ...classe.features,
      ...classe.subclasses.flatMap((sousClasse) => sousClasse.features),
    ];
    for (const { id } of aptitudes) {
      const porteuse = donnees.aptitudes[id]?.scale;
      if (!porteuse) continue;
      for (const [cle, echelle] of Object.entries(porteuse.values)) {
        resultat.push({ chemin: `scale.${porteuse.id}.${cle}`, classe: classe.id, echelle });
      }
    }
  }
  return resultat;
}
