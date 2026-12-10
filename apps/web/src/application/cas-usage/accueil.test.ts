import { describe, expect, it } from 'vitest';
import type { ManifesteSysteme } from '@compagnon/moteur';
import type { DepotChoixAccueil } from '../ports/depot-choix-accueil.ts';
import {
  CHOIX_VIDE,
  creerServicesAccueil,
  nettoyerChoix,
  reprise,
  type ChoixAccueil,
} from './accueil.ts';

const manifeste = (id: string, nom: string): ManifesteSysteme => ({
  id,
  version: '1.0.0',
  nom,
  description: '',
  licence: { nom: 'CC-BY-4.0', url: '', attribution: '' },
  origine: 'livre-avec-appli',
});

const FATE = manifeste('fate', 'Fate');
const CINQ = manifeste('5e', '5e édition');

/** Faux dépôt en mémoire : on teste les cas d'usage sans navigateur. */
function depotEnMemoire(depart: ChoixAccueil = CHOIX_VIDE) {
  let choix = depart;
  const depot: DepotChoixAccueil = {
    lire: () => choix,
    enregistrer: (nouveau) => {
      choix = nouveau;
    },
  };
  return { depot, contenu: () => choix };
}

const services = (depart?: ChoixAccueil) => {
  const memoire = depotEnMemoire(depart);
  const catalogue = { lister: () => [{ manifeste: FATE }, { manifeste: CINQ }] };
  return { ...memoire, services: creerServicesAccueil({ catalogue, depot: memoire.depot }) };
};

describe('services de l’accueil', () => {
  it('liste les univers installés, triés par nom', () => {
    expect(services().services.univers.map((u) => u.id)).toEqual(['5e', 'fate']);
  });

  it('retient le dernier univers choisi', () => {
    const { services: s, contenu } = services();
    s.choisirUnivers('fate');
    expect(contenu().dernierUnivers).toBe('fate');
    expect(s.lireChoix().dernierUnivers).toBe('fate');
  });

  it('retient le rôle pour chaque univers, séparément', () => {
    const { services: s } = services();
    s.choisirRole('5e', 'joueur');
    s.choisirRole('fate', 'mj');
    expect(s.lireChoix()).toEqual({
      dernierUnivers: 'fate',
      roles: { '5e': 'joueur', fate: 'mj' },
    });
  });

  it('permet de changer de rôle à tout moment', () => {
    const { services: s } = services();
    s.choisirRole('5e', 'joueur');
    s.choisirRole('5e', 'mj');
    expect(s.lireChoix().roles['5e']).toBe('mj');
  });

  it('ignore un univers qui n’est pas installé', () => {
    const { services: s, contenu } = services();
    s.choisirUnivers('inconnu');
    s.choisirRole('inconnu', 'mj');
    expect(contenu()).toEqual(CHOIX_VIDE);
  });
});

describe('nettoyerChoix', () => {
  it('oublie les univers désinstallés et les rôles inconnus', () => {
    const abime = {
      dernierUnivers: 'ancien',
      roles: { ancien: 'mj', '5e': 'joueur', fate: 'pirate' },
    } as unknown as ChoixAccueil;
    expect(nettoyerChoix(abime, [CINQ, FATE])).toEqual({
      dernierUnivers: null,
      roles: { '5e': 'joueur' },
    });
  });
});

describe('reprise', () => {
  it('propose de reprendre quand univers et rôle sont connus', () => {
    expect(reprise({ dernierUnivers: '5e', roles: { '5e': 'mj' } }, [CINQ])).toEqual({
      univers: CINQ,
      role: 'mj',
    });
  });

  it('ne propose rien s’il manque le rôle ou l’univers', () => {
    expect(reprise({ dernierUnivers: '5e', roles: {} }, [CINQ])).toBeNull();
    expect(reprise(CHOIX_VIDE, [CINQ])).toBeNull();
    expect(reprise({ dernierUnivers: 'fate', roles: { fate: 'mj' } }, [CINQ])).toBeNull();
  });
});
