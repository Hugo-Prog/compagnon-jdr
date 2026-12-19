import { beforeAll, describe, expect, it } from 'vitest';
import type { BlocVue } from '@compagnon/moteur';
import { chargerDonnees5e } from '../donnees/chargement.ts';
import type { Donnees5e } from '../donnees/schemas.ts';
import { creerEditeur5e } from '../editeur/editeur.ts';
import { calculerFiche } from '../fiche/calculer-fiche.ts';
import exportPrototype from '../personnage/exemples/export-prototype.json';
import { migrerDepuisPrototype } from '../personnage/migration-prototype.ts';
import { COMPTEURS_5E, type Personnage5e } from '../personnage/personnage-5e.ts';
import {
  depenserDeDeVie,
  desDeVieRestants,
  etatPv,
  fixerCompteur,
  fixerPvTemporaires,
  infligerDegats,
  reposCourt,
  reposLong,
  resumeRepos,
  soigner,
} from './jeu-5e.ts';
import { actionJeu, vueJeu } from './vue-jeu.ts';

let srd: Donnees5e;
let aldric: Personnage5e;

beforeAll(async () => {
  srd = await chargerDonnees5e();
  const migre = migrerDepuisPrototype(exportPrototype[0], new Date('2026-12-19T10:00:00Z'));
  if (!migre.ok) throw new Error(migre.erreur);
  aldric = migre.valeur.personnage as Personnage5e;
  // Partie neuve : aucun compteur de jeu.
  aldric = { ...aldric, compteurs: { [COMPTEURS_5E.xp]: 0 } };
});

const avec = (p: Personnage5e, compteurs: Record<string, number>): Personnage5e => ({
  ...p,
  compteurs: { ...p.compteurs, ...compteurs },
});
const pv = (p: Personnage5e) => etatPv(p, calculerFiche(p, srd));

describe('points de vie', () => {
  it('au départ, les PV sont au maximum', () => {
    expect(pv(aldric)).toEqual({ pv: 52, max: 52, temporaires: 0 });
  });

  it('les dégâts entament d’abord les PV temporaires, jamais sous 0', () => {
    const blesse = infligerDegats(fixerPvTemporaires(aldric, 5), srd, 7);
    expect(pv(blesse)).toEqual({ pv: 50, max: 52, temporaires: 0 });
    expect(pv(infligerDegats(aldric, srd, 999)).pv).toBe(0);
    expect(pv(infligerDegats(aldric, srd, -3)).pv).toBe(52);
    expect(aldric.compteurs[COMPTEURS_5E.pv]).toBeUndefined();
  });

  it('les soins s’arrêtent au maximum, et effacent les jets contre la mort', () => {
    const tombe = avec(infligerDegats(aldric, srd, 60), {
      [COMPTEURS_5E.succesMort]: 1,
      [COMPTEURS_5E.echecsMort]: 2,
    });
    const releve = soigner(tombe, srd, 4);
    expect(pv(releve).pv).toBe(4);
    expect(releve.compteurs[COMPTEURS_5E.succesMort]).toBeUndefined();
    expect(releve.compteurs[COMPTEURS_5E.echecsMort]).toBeUndefined();
    expect(pv(soigner(releve, srd, 100)).pv).toBe(52);
    // Des soins de 0 ne relèvent personne.
    expect(soigner(tombe, srd, 0).compteurs[COMPTEURS_5E.echecsMort]).toBe(2);
  });

  it('les PV temporaires ne se cumulent pas : la nouvelle valeur remplace', () => {
    expect(pv(fixerPvTemporaires(fixerPvTemporaires(aldric, 8), 3)).temporaires).toBe(3);
    expect(pv(fixerPvTemporaires(aldric, -2)).temporaires).toBe(0);
  });
});

describe('dés de vie et repos', () => {
  it('un dé de vie : son résultat plus la Constitution, un dé de moins', () => {
    const fiche = calculerFiche(aldric, srd);
    const blesse = infligerDegats(aldric, srd, 20);
    const soigne = depenserDeDeVie(blesse, srd, 6);
    expect(pv(soigne).pv).toBe(32 + 6 + fiche.caracteristiques.con.mod);
    expect(desDeVieRestants(soigne, fiche)).toBe(fiche.niveau - 1);
    // Le résultat est borné au dé ; sans dé restant, rien ne change.
    expect(pv(depenserDeDeVie(blesse, srd, 99)).pv).toBe(
      32 + fiche.deVie + fiche.caracteristiques.con.mod,
    );
    // Un dé qui ne rend aucun PV compte quand même, sans toucher au personnage d'origine.
    const fragile = {
      ...blesse,
      choix: {
        ...blesse.choix,
        base: { ...blesse.choix.base, con: 6 },
        methodeCaracs: 'manual' as const,
        tableauStandard: {},
      },
    };
    const avant = JSON.stringify(fragile);
    const rien = depenserDeDeVie(fragile, srd, 1);
    expect(JSON.stringify(fragile)).toBe(avant);
    expect(rien.compteurs[COMPTEURS_5E.desDeVieDepenses]).toBe(1);
    const epuise = avec(blesse, { [COMPTEURS_5E.desDeVieDepenses]: fiche.niveau });
    expect(depenserDeDeVie(epuise, srd, 5)).toBe(epuise);
  });

  it('repos court : rend ce qui se recharge au repos court, partiellement s’il le faut', () => {
    const fiche = calculerFiche(aldric, srd);
    const conduit = fiche.ressources.find((r) => r.recuperationCourte === 1);
    const gratuit = fiche.ressources.find((r) => r.cle.startsWith('lancementGratuit.'));
    expect(conduit, 'Conduit divin : 1 au repos court').toBeDefined();
    expect(gratuit, 'Châtiment divin gratuit').toBeDefined();
    const fatigue = avec(aldric, {
      [conduit!.cle]: 2,
      [gratuit!.cle]: 1,
      [COMPTEURS_5E.emplacements(1)]: 3,
    });
    const repose = reposCourt(fatigue, srd);
    expect(repose.compteurs[conduit!.cle]).toBe(1);
    expect(repose.compteurs[gratuit!.cle]).toBe(1);
    expect(repose.compteurs[COMPTEURS_5E.emplacements(1)]).toBe(3);
    expect(resumeRepos(fatigue, srd, 'court')).toContain(`${conduit!.nom} : 1 utilisation(s)`);
  });

  it('repos long : tout revient, et l’épuisement baisse de 1', () => {
    const fiche = calculerFiche(aldric, srd);
    const fatigue = avec(infligerDegats(fixerPvTemporaires(aldric, 4), srd, 30), {
      [COMPTEURS_5E.desDeVieDepenses]: 3,
      [COMPTEURS_5E.emplacements(1)]: 4,
      [COMPTEURS_5E.emplacements(2)]: 1,
      [fiche.ressources[0]!.cle]: 1,
      [COMPTEURS_5E.epuisement]: 2,
      [COMPTEURS_5E.echecsMort]: 1,
    });
    const repose = reposLong(fatigue, srd);
    expect(pv(repose)).toEqual({ pv: 52, max: 52, temporaires: 0 });
    expect(repose.compteurs).toEqual({ [COMPTEURS_5E.xp]: 0, [COMPTEURS_5E.epuisement]: 1 });
    expect(reposLong(repose, srd).compteurs[COMPTEURS_5E.epuisement]).toBeUndefined();
    expect(resumeRepos(fatigue, srd, 'long')).toEqual(
      expect.arrayContaining([
        'PV au maximum, PV temporaires retirés',
        'Tous les dés de vie récupérés',
        'Tous les emplacements de sorts',
        'Épuisement réduit de 1',
      ]),
    );
  });

  it('magie de pacte : le repos court rend les emplacements', () => {
    const occultiste = {
      ...aldric,
      choix: { ...aldric.choix, classe: 'warlock', sousClasse: null },
    };
    const e = calculerFiche(occultiste, srd).incantation!.emplacements;
    expect(e.type).toBe('pacte');
    const niveau = e.type === 'pacte' ? e.niveauSort : 0;
    const fatigue = avec(occultiste, { [COMPTEURS_5E.emplacements(niveau)]: 2 });
    expect(reposCourt(fatigue, srd).compteurs[COMPTEURS_5E.emplacements(niveau)]).toBeUndefined();
    expect(resumeRepos(fatigue, srd, 'court')).toContain('Les emplacements de pacte');
  });

  it('un compteur se borne, et disparaît à 0', () => {
    expect(fixerCompteur(aldric, 'x', 9, 3).compteurs.x).toBe(3);
    expect(fixerCompteur(avec(aldric, { x: 2 }), 'x', 0, 3).compteurs.x).toBeUndefined();
  });
});

describe('vue de la fiche de jeu et ses actions', () => {
  /** Tous les blocs d'une page, groupes compris. */
  const tous = (blocs: readonly BlocVue[]): BlocVue[] =>
    blocs.flatMap((b) => [b, ...(b.type === 'groupe' ? tous(b.blocs) : [])]);
  const trouver = (p: Personnage5e, type: BlocVue['type'], libelle: string) =>
    tous(vueJeu(p, srd).blocs).find(
      (b) => b.type === type && 'libelle' in b && b.libelle.startsWith(libelle),
    ) as BlocVue & Record<string, unknown>;

  it('décrit PV, chiffres, ressources, emplacements, dés de vie et repos', () => {
    const page = vueJeu(aldric, srd);
    expect(page.titre).toBe(aldric.nom);
    expect(trouver(aldric, 'jauge', 'Points de vie')).toMatchObject({
      valeur: 52,
      max: 52,
      detail: 'PV temporaires : 0',
    });
    const chiffres = tous(page.blocs).find((b) => b.type === 'chiffres');
    expect(chiffres).toMatchObject({
      elements: [
        { libelle: 'CA', valeur: '19' },
        { libelle: 'Initiative', valeur: '+3' },
        { libelle: 'Vitesse', valeur: '9 m' },
        { libelle: 'Maîtrise', valeur: '+3' },
      ],
    });
    expect(trouver(aldric, 'cases', 'Emplacements de niveau 1')).toMatchObject({
      valeur: 0,
      max: 4,
      detail: 'repos long',
    });
    expect(trouver(aldric, 'cases', 'Emplacements de niveau 2')).toMatchObject({ max: 2 });
    // Niveau 6 : 5 × 6 = 30 points.
    expect(trouver(aldric, 'nombre', 'Imposition des mains')).toMatchObject({
      valeur: 30,
      boutons: true,
    });
    expect(trouver(aldric, 'saisie', 'Résultat du d10')).toBeDefined();
    expect(trouver(aldric, 'bouton', 'Repos long')).toMatchObject({
      principal: true,
      confirmation: expect.stringMatching(/^Repos long : PV au maximum/),
    });
    // Jets : sauvegardes, compétences et initiative en d20, attaques et dégâts.
    const jets = tous(page.blocs).filter((b) => b.type === 'jet');
    const fiche = calculerFiche(aldric, srd);
    expect(jets).toContainEqual({
      type: 'jet',
      libelle: `Charisme ${fiche.sauvegardes.cha.bonus >= 0 ? '+' : '−'}${Math.abs(fiche.sauvegardes.cha.bonus)}`,
      formule: `1d20+${fiche.sauvegardes.cha.bonus}`,
      d20: true,
    });
    expect(jets.filter((j) => 'd20' in j && j.d20)).toHaveLength(
      6 + 1 + 18 + fiche.attaques.length,
    );
    const [attaque] = fiche.attaques;
    expect(jets).toContainEqual(
      expect.objectContaining({ formule: `1d20+${attaque!.toucher}`, d20: true }),
    );
    expect(jets).toContainEqual(
      expect.objectContaining({
        formule: attaque!.degats,
        libelle: `${attaque!.nom} (dégâts ${attaque!.degats})`,
      }),
    );
    // Pas de jets contre la mort tant qu'il reste des PV.
    expect(trouver(aldric, 'cases', 'Succès')).toBeUndefined();
  });

  it('les actions passent par l’éditeur, comme celles de l’assistant', () => {
    const editeur = creerEditeur5e(srd);
    const agir = (p: Personnage5e, cle: string, valeur: number | boolean) =>
      editeur.appliquer(p, { cle, valeur }) as Personnage5e;
    let p = agir(aldric, 'jeu.degats', 60);
    expect(pv(p).pv).toBe(0);
    expect(trouver(p, 'cases', 'Succès')).toMatchObject({ valeur: 0, max: 3 });
    p = agir(p, `jeu.compteur.${COMPTEURS_5E.echecsMort}`, 5);
    expect(p.compteurs[COMPTEURS_5E.echecsMort]).toBe(3);
    p = agir(p, 'jeu.soins', 10);
    expect(pv(p).pv).toBe(10);
    p = agir(p, 'jeu.pvTemporaires', 6);
    expect(pv(p).temporaires).toBe(6);
    p = agir(p, `jeu.compteur.${COMPTEURS_5E.emplacements(1)}`, 2);
    expect(trouver(p, 'cases', 'Emplacements de niveau 1')).toMatchObject({ valeur: 2 });
    const imposition = calculerFiche(p, srd).ressources.find((r) => r.reserve)!;
    p = agir(p, `jeu.reserve.${imposition.cle}`, 20);
    expect(p.compteurs[imposition.cle]).toBe(10);
    p = agir(p, 'jeu.deDeVie', 4);
    expect(pv(p).pv).toBeGreaterThan(10);
    p = agir(p, `jeu.compteur.${COMPTEURS_5E.epuisement}`, 2);
    p = agir(p, 'jeu.reposCourt', true);
    p = agir(p, 'jeu.reposLong', true);
    expect(pv(p)).toEqual({ pv: 52, max: 52, temporaires: 0 });
    expect(p.compteurs[COMPTEURS_5E.epuisement]).toBe(1);
    expect(agir(p, 'jeu.inconnu', 1)).toEqual(p);
    expect(actionJeu(p, srd, { cle: 'jeu.degats', valeur: 'pas un nombre' })).toEqual(p);
    // Un compteur inconnu a un maximum de 0 : rien ne s'y écrit.
    expect(agir(p, 'jeu.compteur.inconnu', 3).compteurs.inconnu).toBeUndefined();
    expect(editeur.jeu?.(p).titre).toBe(aldric.nom);
  });
});
