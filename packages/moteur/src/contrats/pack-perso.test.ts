import { describe, expect, it } from 'vitest';
import {
  FORMAT_PACK_PERSO,
  identifiantPerso,
  lireEnveloppePackPerso,
  retirerCommentaires,
} from './pack-perso.ts';

const enveloppe = {
  format: FORMAT_PACK_PERSO,
  version: 1,
  systeme: '5e-srd',
  id: 'mes-livres',
  nom: 'Mes livres',
};

describe('enveloppe d’un pack perso', () => {
  it('accepte une enveloppe complète et garde le contenu propre au système', () => {
    const lu = lireEnveloppePackPerso({ ...enveloppe, sousClasses: [] });
    expect(lu.ok && lu.valeur).toMatchObject({ id: 'mes-livres', systeme: '5e-srd' });
    expect(lu.ok && 'sousClasses' in lu.valeur).toBe(true);
  });

  it('refuse un autre JSON en expliquant pourquoi', () => {
    const lu = lireEnveloppePackPerso({ schemaVersion: 2, nom: 'Aldric' });
    expect(lu.ok).toBe(false);
    expect(!lu.ok && lu.erreur).toContain('format : « compagnon-jdr/pack-perso » attendu');
  });

  it('refuse une version inconnue, un identifiant mal écrit, un nom vide', () => {
    const lu = lireEnveloppePackPerso({ ...enveloppe, version: 3, id: 'Mes Livres', nom: ' ' });
    expect(!lu.ok && lu.erreur).toContain('version : version 1 ou 2 attendue');
    expect(!lu.ok && lu.erreur).toContain('id : minuscules, chiffres et tirets');
    expect(!lu.ok && lu.erreur).toContain('nom : nom obligatoire');
  });

  it('lit les versions 1 et 2', () => {
    expect(lireEnveloppePackPerso({ ...enveloppe, version: 1 }).ok).toBe(true);
    expect(lireEnveloppePackPerso({ ...enveloppe, version: 2 }).ok).toBe(true);
  });

  it('refuse ce qui n’est pas un objet', () => {
    expect(lireEnveloppePackPerso('texte').ok).toBe(false);
    expect(lireEnveloppePackPerso(null).ok).toBe(false);
  });

  it('identifiants : minuscules, chiffres et tirets isolés', () => {
    expect(identifiantPerso.safeParse('serment-2').success).toBe(true);
    expect(identifiantPerso.safeParse('-serment').success).toBe(false);
    expect(identifiantPerso.safeParse('serment--2').success).toBe(false);
    expect(identifiantPerso.safeParse('é').success).toBe(false);
  });
});

describe('commentaires « _ »', () => {
  it('sont retirés à toutes les profondeurs, tableaux compris', () => {
    expect(
      retirerCommentaires({
        _aide: 'lisez-moi',
        a: [{ _note: 1, b: 2 }, 3],
        c: { _x: true, d: null },
      }),
    ).toEqual({ a: [{ b: 2 }, 3], c: { d: null } });
  });
});
