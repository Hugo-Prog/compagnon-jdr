/**
 * Contenu perso d'un personnage 5e : ce qui vient d'un livre de l'utilisateur, hors SRD.
 *
 * L'export JSON s'en sert pour prévenir l'utilisateur : ce contenu part dans le fichier, et
 * c'est lui qui le garde ou le transmet, jamais l'appli.
 */
import type { Personnage } from '@compagnon/moteur';
import { PERSO, validerPersonnage5e } from './personnage-5e.ts';

/** Préfixe des identifiants d'un élément de pack perso (`perso:<pack>:<id>`). */
const PREFIXE_PACK_PERSO = 'perso:';

/** Toutes les chaînes d'une valeur JSON, en profondeur. */
function chaines(valeur: unknown): string[] {
  if (typeof valeur === 'string') return [valeur];
  if (Array.isArray(valeur)) return valeur.flatMap(chaines);
  if (typeof valeur === 'object' && valeur !== null) return Object.values(valeur).flatMap(chaines);
  return [];
}

/**
 * Noms du contenu perso du personnage, dans l'ordre de l'assistant. Un élément d'un pack
 * perso n'est pas copié dans le personnage (seul son identifiant y est) : il est signalé
 * à part, car le pack devra aussi être importé sur l'autre appareil.
 */
export function contenuPerso5e(personnage: Personnage): string[] {
  const lu = validerPersonnage5e(personnage);
  if (!lu.ok) return [];
  const { choix } = lu.valeur;
  const noms: string[] = [];
  const nomOuDefaut = (nom: string, defaut: string) => nom.trim() || defaut;

  if (choix.sousClasse === PERSO) {
    noms.push(`Sous-classe « ${nomOuDefaut(choix.sousClassePerso.nom, 'perso')} »`);
  }
  if (choix.historique === PERSO) {
    noms.push(`Historique « ${nomOuDefaut(choix.historiquePerso.nom, 'perso')} »`);
  }
  if (Object.values(choix.choixEspece).some((options) => options.includes(PERSO))) {
    noms.push('Choix d’espèce perso');
  }
  for (const aptitude of choix.aptitudesPerso) {
    noms.push(`Aptitude « ${nomOuDefaut(aptitude.nom, 'sans nom')} »`);
  }
  const duPack = new Set(chaines(choix).filter((texte) => texte.startsWith(PREFIXE_PACK_PERSO)))
    .size;
  if (duPack > 0) {
    noms.push(
      duPack === 1
        ? '1 élément de ton pack perso (importe aussi le pack sur l’autre appareil)'
        : `${duPack} éléments de ton pack perso (importe aussi le pack sur l’autre appareil)`,
    );
  }
  return noms;
}
