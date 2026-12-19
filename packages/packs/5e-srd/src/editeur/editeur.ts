/**
 * L'éditeur de personnage de la 5e : assistant et résumé, tels que le contrat
 * `EditeurPersonnage` les décrit. Les données (SRD et packs perso) sont déjà chargées.
 */
import type { EditeurPersonnage, Personnage } from '@compagnon/moteur';
import type { Donnees5e } from '../donnees/schemas.ts';
import type { Personnage5e } from '../personnage/personnage-5e.ts';
import { appliquerAction, terminerPersonnage } from './actions.ts';
import { ETAPES } from './regles-assistant.ts';
import { vueResume } from './resume.ts';
import { vueEtape } from './vues-etapes.ts';
import { actionJeu, vueJeu } from '../jeu/vue-jeu.ts';

/**
 * Les cas d'usage ne passent ici qu'un personnage déjà validé par `validerPersonnage5e` :
 * la conversion de type ne fait que le rappeler.
 */
const en5e = (p: Personnage) => p as Personnage5e;

export function creerEditeur5e(d: Donnees5e): EditeurPersonnage {
  const visibles = (p: Personnage5e) => ETAPES.filter((e) => e.visible(p, d));
  return {
    etapes: (p) =>
      visibles(en5e(p)).map((e) => ({ id: e.id, titre: e.titre, manque: e.manque(en5e(p), d) })),
    etape(p, etapeId) {
      // Une étape masquée (sous-classe avant son niveau…) ne s'ouvre pas : on montre la classe.
      const visible = visibles(en5e(p)).some((e) => e.id === etapeId);
      return vueEtape(en5e(p), d, visible ? etapeId : 'classe');
    },
    resume: (p) => vueResume(en5e(p), d),
    jeu: (p) => vueJeu(en5e(p), d),
    appliquer: (p, action) =>
      action.cle.startsWith('jeu.')
        ? actionJeu(en5e(p), d, action)
        : appliquerAction(en5e(p), action, d),
    terminer: (p) => terminerPersonnage(en5e(p), d),
  };
}
