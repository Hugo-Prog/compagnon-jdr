/**
 * Scénario chiffré de `docs/prototype.md` : Sire Aldric, paladin niveau 6 (Serment de dévotion),
 * humain, historique Soldat. Les valeurs attendues viennent du prototype validé par Hugo.
 *
 * Ici, le personnage est construit à la main, règle par règle. Le même scénario, calculé à
 * partir du personnage migré et des données du SRD (emplacements, Imposition des mains,
 * Conduit divin compris), est dans `fiche/calculer-fiche.test.ts`. Les lignes sur les effets
 * (Bouclier de la foi, Bénédiction…) attendent la v1.0.
 */
import { describe, expect, it } from 'vitest';
import { analyserDes, lancerAvecValeurs } from '@compagnon/moteur';
import { attaqueArme, ddSorts, notationDegats } from '../regles/attaques.ts';
import {
  bonusMaitrise,
  modificateur,
  niveauDepuisXp,
  type Carac,
} from '../regles/caracteristiques.ts';
import { classeArmure } from '../regles/classe-armure.ts';
import { appliquerDegats, pvMax } from '../regles/points-de-vie.ts';
import { bonusTest, initiative } from '../regles/tests-d20.ts';

// Tableau standard, puis bonus d'historique (+2 For, +1 Con) et amélioration du niveau 4 (+1 For, +1 Cha).
const base: Record<Carac, number> = { for: 15, dex: 10, con: 13, int: 8, sag: 12, cha: 14 };
const bonus: Partial<Record<Carac, number>> = { for: 3, con: 1, cha: 1 };
const score = (c: Carac) => base[c] + (bonus[c] ?? 0);
const mod = (c: Carac) => modificateur(score(c));

const xp = 15_200;
const niveau = niveauDepuisXp(xp);
const maitrise = bonusMaitrise(niveau);

describe('Sire Aldric à l’ouverture de la fiche', () => {
  it('est niveau 6, avec +3 de maîtrise', () => {
    expect(niveau).toBe(6);
    expect(maitrise).toBe(3);
  });

  it('a les bons scores : For 18, Dex 10, Con 14, Int 8, Sag 12, Cha 15', () => {
    expect((['for', 'dex', 'con', 'int', 'sag', 'cha'] as const).map(score)).toEqual([
      18, 10, 14, 8, 12, 15,
    ]);
  });

  it('a 19 de CA : cotte de mailles 16, bouclier +2, style Défense +1', () => {
    expect(
      classeArmure({
        modDex: mod('dex'),
        armure: { categorie: 'lourde', base: 16 },
        bouclier: 2,
        bonus: [1],
      }),
    ).toBe(19);
  });

  it('a +3 d’initiative grâce au don Vigilant (bonus de maîtrise)', () => {
    expect(initiative(mod('dex'), [maitrise])).toBe(3);
  });

  it('a 52 PV au maximum (moyenne fixe), puis 41/52 après 11 dégâts', () => {
    const maximum = pvMax({ de: 10, niveau, modCon: mod('con') });
    expect(maximum).toBe(52);
    expect(appliquerDegats({ actuels: maximum, temporaires: 0 }, 11).actuels).toBe(41);
  });

  it('attaque à l’épée longue à +7, pour 1d8+4 dégâts', () => {
    const { toucher, modDegats } = attaqueArme({
      modFor: mod('for'),
      modDex: mod('dex'),
      maitrisee: true,
      bonusMaitrise: maitrise,
    });
    expect(toucher).toBe(7);
    expect(notationDegats('1d8', modDegats)).toBe('1d8+4');
  });

  it('impose un DD de sorts de 13 (Charisme)', () => {
    expect(ddSorts(mod('cha'), maitrise)).toBe(13);
  });

  it('réussit ses sauvegardes de Sagesse (+4) et de Charisme (+5), maîtrisées par le paladin', () => {
    expect(bonusTest({ modCarac: mod('sag'), maitrise: 'maitrise', bonusMaitrise: maitrise })).toBe(
      4,
    );
    expect(bonusTest({ modCarac: mod('cha'), maitrise: 'maitrise', bonusMaitrise: maitrise })).toBe(
      5,
    );
  });

  it('lance ses dégâts avec ses dés physiques : 6 au d8 donne 10', () => {
    const expression = analyserDes('1d8+4');
    if (!expression.ok) throw new Error(expression.erreur);
    const jet = lancerAvecValeurs(expression.valeur, [6]);
    expect(jet.ok && jet.valeur.total).toBe(10);
  });
});
