import { beforeAll, describe, expect, it } from 'vitest';
import { chargerDonnees5e } from '../donnees/chargement.ts';
import type { Donnees5e } from '../donnees/schemas.ts';
import { systeme5e } from '../index.ts';
import modele from './modele-pack-perso.json';
import {
  appliquerTextes5e,
  estPerso,
  fusionnerPacksPerso,
  idPerso,
  lirePackPerso5e,
  resumerPackPerso5e,
  texteEnHtml,
  type PackPerso5e,
} from './pack-perso-5e.ts';

/** Copie profonde (le pack n'a pas `structuredClone` : ni DOM ni Node dans ses types). */
const copier = <T>(valeur: T): T => JSON.parse(JSON.stringify(valeur)) as T;

let srd: Donnees5e;
beforeAll(async () => {
  srd = await chargerDonnees5e();
});

/** Le modèle, modifié par `changer` (copie profonde : le modèle reste intact). */
function variante(changer: (pack: typeof modele) => void): unknown {
  const copie = copier(modele);
  changer(copie);
  return copie;
}

function lireOk(brut: unknown): PackPerso5e {
  const lu = lirePackPerso5e(brut, srd);
  if (!lu.ok) throw new Error(lu.erreur);
  return lu.valeur;
}

function erreurDe(brut: unknown): string {
  const lu = lirePackPerso5e(brut, srd);
  if (lu.ok) throw new Error('le pack aurait dû être refusé');
  return lu.erreur;
}

const P = (id: string) => idPerso('exemple-invente', id);

describe('le modèle fourni', () => {
  it('est un pack perso valide', () => {
    const pack = lireOk(modele);
    expect(pack.id).toBe('exemple-invente');
    expect(resumerPackPerso5e(pack).contenu).toEqual([
      { famille: 'Sous-classes', nombre: 1 },
      { famille: 'Historiques', nombre: 1 },
      { famille: 'Dons', nombre: 1 },
      // les deux aptitudes écrites ; celle qui accorde les sorts du serment ne compte pas
      { famille: 'Aptitudes', nombre: 2 },
      { famille: 'Sorts', nombre: 1 },
    ]);
  });

  it('ne reprend aucun nom de sous-classe ou d’historique du SRD', () => {
    const noms = new Set([
      ...srd.classes.flatMap((c) => c.subclasses.map((s) => s.name)),
      ...srd.historiques.map((h) => h.name),
    ]);
    expect(modele.sousClasses.some((s) => noms.has(s.nom))).toBe(false);
    expect(modele.historiques.some((h) => noms.has(h.nom))).toBe(false);
  });

  it('est celui que le système propose au téléchargement', () => {
    expect(systeme5e.packsPerso?.modele).toBe(modele);
  });
});

describe('conversion dans la forme des données du SRD', () => {
  it('rattache la sous-classe à sa classe, sorts du serment compris', () => {
    const [{ classe, sousClasse }] = lireOk(modele).sousClasses as [PackPerso5e['sousClasses'][0]];
    expect(classe).toBe('paladin');
    expect(sousClasse.id).toBe(P('serment-de-la-lanterne'));
    expect(sousClasse.features).toEqual([
      { lvl: 3, id: P('serment-de-la-lanterne--sorts') },
      { lvl: 3, id: P('lueur-du-veilleur') },
      { lvl: 7, id: P('pas-assure') },
    ]);
  });

  it('résout les sorts par nom français, par identifiant du SRD', () => {
    const pack = lireOk(modele);
    expect(pack.aptitudes[P('serment-de-la-lanterne--sorts')]?.grants).toEqual([
      { lvl: 3, spells: ['phbsplShieldofFa', 'phbsplDetectMagi'], free: '', per: '' },
      { lvl: 5, spells: ['phbsplAid0000000', 'phbsplMagicWeapo'], free: '', per: '' },
    ]);
  });

  it('convertit ressources, compétences, caractéristiques, école et catégorie', () => {
    const pack = lireOk(modele);
    expect(pack.aptitudes[P('lueur-du-veilleur')]?.uses).toEqual({
      max: 'max(1, @abilities.cha.mod)',
      rec: [{ p: 'lr', t: 'recoverAll', f: null }],
    });
    expect(pack.historiques[0]).toMatchObject({
      id: P('gardien-de-phare'),
      abilities: ['con', 'wis', 'int'],
      skills: ['prc', 'sur'],
      feat: P('veilleur-attentif'),
      equip: [
        {
          items: [
            { id: 'phbagClothesTrav', n: 1 },
            { id: 'phbagBook0000000', n: 1 },
          ],
          gold: 12,
        },
      ],
      wealth: '50',
    });
    expect(pack.sorts[P('rayon-du-veilleur')]).toMatchObject({
      lvl: 1,
      school: 'evo',
      cls: ['paladin', 'cleric'],
    });
    expect(pack.dons[P('veilleur-attentif')]?.cat).toBe('origin');
  });

  it('accepte un don du SRD par son nom, des valeurs par défaut, sans commentaires', () => {
    const pack = lireOk({
      format: 'compagnon-jdr/pack-perso',
      version: 1,
      systeme: '5e-srd',
      id: 'mini',
      nom: 'Mini',
      historiques: [
        {
          id: 'h',
          nom: 'H',
          caracteristiques: ['for', 'dex', 'cha'],
          competences: ['Athlétisme', 'Représentation'],
          outil: 'au choix',
          don: 'vigilant',
        },
      ],
    });
    expect(pack.historiques[0]).toMatchObject({
      feat: 'phbftAlert000000',
      skills: ['ath', 'prf'],
      equip: [],
      wealth: '50',
      sum: 'H',
    });
    expect(pack.sousClasses).toEqual([]);
  });

  it('écrit les prérequis d’un don comme le SRD', () => {
    const pack = lireOk(
      variante((p) => {
        Object.assign(p.dons['veilleur-attentif'], { prerequis: 'Niveau 4+' });
      }),
    );
    expect(pack.dons[P('veilleur-attentif')]?.desc).toMatch(
      /^<p><em>Prérequis : Niveau 4\+<\/em><\/p><p>/,
    );
  });
});

describe('éléments montrés à l’utilisateur', () => {
  it('décrivent chaque élément du modèle, références résolues, texte brut gardé', () => {
    const { elements } = resumerPackPerso5e(lireOk(modele));
    expect(elements.map((e) => [e.famille, e.id, e.nom])).toEqual([
      ['Sous-classes', P('serment-de-la-lanterne'), 'Serment de la Lanterne'],
      ['Historiques', P('gardien-de-phare'), 'Gardien de phare'],
      ['Dons', P('veilleur-attentif'), 'Veilleur attentif'],
      ['Aptitudes', P('lueur-du-veilleur'), 'Lueur du veilleur'],
      ['Aptitudes', P('pas-assure'), 'Pas assuré'],
      ['Sorts', P('rayon-du-veilleur'), 'Rayon du veilleur'],
    ]);
    const [serment, phare, veilleur, lueur, , rayon] = elements;
    expect(serment!.details).toEqual([
      'Classe : Paladin',
      'Niveau 3 : Lueur du veilleur',
      'Niveau 7 : Pas assuré',
      'Sorts toujours préparés (niveau 3) : Bouclier de la foi, Détection de la magie',
      'Sorts toujours préparés (niveau 5) : Aide, Arme magique',
    ]);
    expect(phare!.details).toEqual([
      'Caractéristiques : CON, SAG, INT',
      'Compétences : Perception, Survie',
      'Outil : Outils de navigateur',
      'Don d’origine : Veilleur attentif',
      'Équipement : Vêtements de voyageur, Livre, 12 po, ou 50 po',
    ]);
    expect(veilleur!.details).toEqual(['Don d’origine']);
    expect(lueur!.details).toEqual(['Utilisations : max(1, @abilities.cha.mod) par repos long']);
    expect(lueur!.texte).toContain('\n\nUne ligne vide commence un nouveau paragraphe.');
    expect(rayon!.details).toEqual([
      'Niveau 1 · Évocation',
      'Incantation : 1 action · Portée : 18 m',
      'Durée : Instantanée',
      'Composantes : V, S',
      'Classes : Paladin, Clerc',
    ]);
  });

  it('détaillent prérequis, rituel, concentration, matériel et niveaux supérieurs', () => {
    const pack = lireOk(
      variante((p) => {
        Object.assign(p.dons['veilleur-attentif'], {
          categorie: 'general',
          prerequis: 'Niveau 4+',
          utilisations: { max: 2, recuperation: 'repos-court' },
        });
        Object.assign(p.sorts['rayon-du-veilleur'], {
          niveau: 0,
          rituel: true,
          concentration: true,
          duree: '1 minute',
          composantes: { verbale: false, somatique: false, materielle: 'une perle' },
          niveauxSuperieurs: 'Un rayon de plus.',
        });
        delete (p.historiques[0] as { equipement?: unknown }).equipement;
      }),
    );
    const parNom = new Map(pack.elements.map((e) => [e.nom, e]));
    expect(parNom.get('Veilleur attentif')!.details).toEqual([
      'Don général',
      'Prérequis : Niveau 4+',
      'Utilisations : 2 par repos court',
    ]);
    expect(parNom.get('Rayon du veilleur')!.details.slice(0, 4)).toEqual([
      'Sort mineur · Évocation (rituel)',
      'Incantation : 1 action · Portée : 18 m',
      'Durée : concentration, 1 minute',
      'Composantes : M (une perle)',
    ]);
    expect(parNom.get('Rayon du veilleur')!.texte).toMatch(
      /\n\nAux niveaux supérieurs\. Un rayon de plus\.$/,
    );
    expect(parNom.get('Gardien de phare')!.details.at(-1)).toBe('Équipement : 50 po');
  });

  it('ont une signature qui change avec l’élément, et seulement avec lui', () => {
    const avant = lireOk(modele).elements;
    const apres = lireOk(
      variante((p) => {
        p.aptitudes['pas-assure'].texte = 'Autre texte.';
        p._aide = 'un commentaire ne compte pas';
      }),
    ).elements;
    const changes = avant.filter((e, i) => e.signature !== apres[i]!.signature).map((e) => e.nom);
    expect(changes).toEqual(['Pas assuré']);
  });
});

describe('textes collés dans l’appli', () => {
  it('vont dans la description ou le texte de chaque famille, sans toucher au fichier', () => {
    const avant = copier(modele);
    const avecTextes = appliquerTextes5e(modele, {
      [P('serment-de-la-lanterne')]: 'Texte de la sous-classe.',
      [P('gardien-de-phare')]: 'Texte de l’historique.',
      [P('veilleur-attentif')]: 'Texte du don.',
      [P('pas-assure')]: 'Texte de l’aptitude.',
      [P('rayon-du-veilleur')]: 'Texte du sort.',
      [P('inconnu')]: 'ignoré',
      'perso:autre-pack:pas-assure': 'ignoré aussi',
    });
    expect(modele).toEqual(avant);
    const textes = new Map(lireOk(avecTextes).elements.map((e) => [e.nom, e.texte]));
    expect(Object.fromEntries(textes)).toEqual({
      'Serment de la Lanterne': 'Texte de la sous-classe.',
      'Gardien de phare': 'Texte de l’historique.',
      'Veilleur attentif': 'Texte du don.',
      'Lueur du veilleur': modele.aptitudes['lueur-du-veilleur'].texte,
      'Pas assuré': 'Texte de l’aptitude.',
      'Rayon du veilleur': 'Texte du sort.',
    });
  });

  it('rendent tel quel un fichier qui n’a pas la forme attendue', () => {
    expect(appliquerTextes5e(null, { a: 'b' })).toBeNull();
    expect(appliquerTextes5e([1], { a: 'b' })).toEqual([1]);
    expect(appliquerTextes5e({ nom: 'sans id' }, { a: 'b' })).toEqual({ nom: 'sans id' });
    const bizarre = { id: 'p', sousClasses: 'pas une liste', dons: { x: 'pas un objet' } };
    expect(appliquerTextes5e(bizarre, { 'perso:p:x': 'texte' })).toEqual(bizarre);
  });

  it('sont proposés par le système 5e', () => {
    expect(systeme5e.packsPerso?.appliquerTextes).toBe(appliquerTextes5e);
  });
});

describe('erreurs expliquées avec leur chemin', () => {
  it('forme : type, valeur inconnue, clé en trop', () => {
    const erreur = erreurDe(
      variante((p) => {
        Object.assign(p.sousClasses[0]!.aptitudes[1]!, { niveau: 'sept' });
        p.historiques[0]!.competences = ['perception', 'cuisine'];
        Object.assign(p.sorts['rayon-du-veilleur'], { ecole: 'pyromancie', degats: '1d6' });
      }),
    );
    expect(erreur).toContain('sousClasses.0.aptitudes.1.niveau : Entrée invalide : nombre attendu');
    expect(erreur).toContain('historiques.0.competences.1 : compétence inconnue « cuisine »');
    expect(erreur).toContain('sorts.rayon-du-veilleur.ecole : école inconnue « pyromancie »');
    expect(erreur).toContain('sorts.rayon-du-veilleur : Clé non reconnue : "degats"');
  });

  it('une formule de ressource invalide', () => {
    const erreur = erreurDe(
      variante((p) => {
        p.aptitudes['lueur-du-veilleur'].utilisations.max = 'max(1, ';
      }),
    );
    expect(erreur).toContain('aptitudes.lueur-du-veilleur.utilisations.max : formule invalide');
  });

  it('références introuvables ou ambiguës', () => {
    const erreur = erreurDe(
      variante((p) => {
        p.sousClasses[0]!.classe = 'nécromancien';
        p.sousClasses[0]!.aptitudes[0]!.aptitude = 'aptitude-absente';
        p.historiques[0]!.don = 'Don imaginaire';
        p.historiques[0]!.equipement.objets[0]!.objet = 'Lanterne magique';
      }),
    );
    expect(erreur).toContain('sousClasses.0.classe : classe du SRD introuvable « nécromancien »');
    expect(erreur).toContain(
      'sousClasses.0.aptitudes.0.aptitude : aptitude introuvable « aptitude-absente »',
    );
    expect(erreur).toContain('historiques.0.don : don introuvable « Don imaginaire »');
    expect(erreur).toContain(
      'historiques.0.equipement.objets.0.objet : objet du SRD introuvable « Lanterne magique »',
    );
  });

  it('un nom porté par plusieurs aptitudes du SRD demande l’identifiant', () => {
    const noms = new Map<string, number>();
    for (const a of Object.values(srd.aptitudes)) noms.set(a.name, (noms.get(a.name) ?? 0) + 1);
    const ambigu = [...noms].find(([, n]) => n > 1)?.[0];
    expect(ambigu).toBeDefined();
    const erreur = erreurDe(
      variante((p) => {
        p.sousClasses[0]!.aptitudes[0]!.aptitude = ambigu!;
      }),
    );
    expect(erreur).toContain(`plusieurs aptitudes s'appellent « ${ambigu} »`);
  });

  it('deux sous-classes avec le même identifiant', () => {
    const erreur = erreurDe(
      variante((p) => {
        p.sousClasses.push(copier(p.sousClasses[0]!));
      }),
    );
    expect(erreur).toContain('sousClasses.1.id : « serment-de-la-lanterne » est déjà utilisé');
  });

  it('un autre système, une enveloppe absente', () => {
    expect(erreurDe(variante((p) => (p.systeme = 'fate')))).toContain(
      'prévu pour le système « fate »',
    );
    expect(erreurDe({ nom: 'Aldric' })).toContain('Pack perso invalide');
  });

  it('au-delà de 15 erreurs, compte les suivantes', () => {
    const erreur = erreurDe(
      variante((p) => {
        p.sorts = Object.fromEntries(
          Array.from({ length: 20 }, (_, i) => [`s${i}`, { nom: '' }]),
        ) as unknown as typeof p.sorts;
      }),
    );
    expect(erreur.split('\n')).toHaveLength(17);
    expect(erreur).toMatch(/… et \d+ autre\(s\) erreur\(s\)\.$/);
  });
});

describe('textes', () => {
  it('sont échappés : un pack ne peut pas injecter de HTML', () => {
    expect(texteEnHtml('<img src=x onerror="alert(1)"> & co')).toBe(
      '<p>&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; co</p>',
    );
  });

  it('une ligne vide fait un paragraphe, un retour simple un saut de ligne', () => {
    expect(texteEnHtml('a\nb\n\n  c  \n\n')).toBe('<p>a<br>b</p><p>c</p>');
    expect(texteEnHtml('')).toBe('');
  });
});

describe('fusion avec le SRD', () => {
  it('ajoute sans rien modifier, et l’élément perso se reconnaît', () => {
    const pack = lireOk(modele);
    const avant = JSON.stringify(srd);
    const tout = fusionnerPacksPerso(srd, [pack]);
    expect(JSON.stringify(srd)).toBe(avant);

    const paladin = tout.classes.find((c) => c.id === 'paladin')!;
    expect(paladin.subclasses.map((s) => s.id)).toEqual([
      'phbpdnOathOfDevo',
      P('serment-de-la-lanterne'),
    ]);
    expect(tout.classes.find((c) => c.id === 'fighter')).toBe(
      srd.classes.find((c) => c.id === 'fighter'),
    );
    expect(tout.historiques).toHaveLength(srd.historiques.length + 1);
    expect(tout.sorts[P('rayon-du-veilleur')]?.name).toBe('Rayon du veilleur');
    expect(tout.dons.phbftAlert000000).toBe(srd.dons.phbftAlert000000);
    expect(Object.keys(tout.aptitudes)).toHaveLength(Object.keys(srd.aptitudes).length + 3);

    expect(estPerso(P('rayon-du-veilleur'))).toBe(true);
    expect(estPerso('phbsplAid0000000')).toBe(false);
  });

  it('sans pack perso, rend des données équivalentes au SRD', () => {
    expect(fusionnerPacksPerso(srd, [])).toEqual(srd);
  });
});

describe('le système 5e', () => {
  it('lit un pack perso et rend son résumé', async () => {
    const lu = await systeme5e.packsPerso!.lire(modele);
    expect(lu.ok && lu.valeur).toMatchObject({
      id: 'exemple-invente',
      systeme: '5e-srd',
      nom: 'Exemple inventé',
    });
  });

  it('rend l’erreur d’un pack invalide', async () => {
    const lu = await systeme5e.packsPerso!.lire({});
    expect(lu.ok).toBe(false);
  });
});
