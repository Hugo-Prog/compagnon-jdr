/**
 * La fiche de jeu de la 5e (v1.0), décrite avec les blocs génériques : ce qui bouge pendant
 * une partie (PV, jets contre la mort, ressources, emplacements, dés de vie, repos). Les
 * actions portent la racine `jeu` et passent par `actionJeu`.
 */
import type { Action, BlocVue, VuePage } from '@compagnon/moteur';
import type { Donnees5e } from '../donnees/schemas.ts';
import {
  calculerFiche,
  CODES_CARACS,
  enMetres,
  type CodeCompetence,
} from '../fiche/calculer-fiche.ts';
import { NOM_CARAC, NOM_COMPETENCE } from '../editeur/libelles.ts';
import { COMPTEURS_5E, type Personnage5e } from '../personnage/personnage-5e.ts';
import { signe } from '../regles/caracteristiques.ts';
import { classeDe } from '../editeur/regles-assistant.ts';
import {
  depenserDeDeVie,
  desDeVieRestants,
  EPUISEMENT_MAX,
  etatPv,
  fixerCompteur,
  fixerPvTemporaires,
  infligerDegats,
  JETS_CONTRE_LA_MORT,
  reposCourt,
  reposLong,
  resumeRepos,
  soigner,
} from './jeu-5e.ts';

const RECHARGE: Readonly<Record<string, string>> = { lr: 'repos long', sr: 'repos court' };

/** Le texte de la confirmation d'un repos : ce qui sera rendu. */
function confirmation(p: Personnage5e, d: Donnees5e, genre: 'court' | 'long') {
  const lignes = resumeRepos(p, d, genre);
  const titre = genre === 'long' ? 'Repos long' : 'Repos court';
  return lignes.length
    ? `${titre} : ${lignes.join(' ; ')}.`
    : `${titre} : rien à récupérer pour l’instant.`;
}

export function vueJeu(p: Personnage5e, d: Donnees5e): VuePage {
  const fiche = calculerFiche(p, d);
  const classe = classeDe(p.choix, d);
  const { pv, max, temporaires } = etatPv(p, fiche);
  const compteur = (cle: string) => Math.trunc(p.compteurs[cle] ?? 0);
  const blocs: BlocVue[] = [
    {
      type: 'paragraphe',
      texte: classe ? `${classe.name} niveau ${fiche.niveau}` : `Niveau ${fiche.niveau}`,
    },
  ];

  // --- Points de vie ---------------------------------------------------------------------
  const pvBlocs: BlocVue[] = [
    {
      type: 'jauge',
      libelle: 'Points de vie',
      valeur: pv,
      max,
      detail: `PV temporaires : ${temporaires}`,
    },
    {
      type: 'saisie',
      libelle: 'Montant',
      min: 0,
      max: 999,
      boutons: [
        { cle: 'jeu.degats', libelle: 'Dégâts', ton: 'danger' },
        { cle: 'jeu.soins', libelle: 'Soins', ton: 'succes' },
        { cle: 'jeu.pvTemporaires', libelle: 'PV temporaires' },
      ],
      indication: 'Les dégâts entament d’abord les PV temporaires.',
    },
  ];
  if (pv === 0)
    pvBlocs.push(
      { type: 'paragraphe', ton: 'alerte', texte: 'À 0 PV : fais tes jets contre la mort.' },
      {
        type: 'cases',
        cle: `jeu.compteur.${COMPTEURS_5E.succesMort}`,
        libelle: 'Succès',
        valeur: compteur(COMPTEURS_5E.succesMort),
        max: JETS_CONTRE_LA_MORT,
      },
      {
        type: 'cases',
        cle: `jeu.compteur.${COMPTEURS_5E.echecsMort}`,
        libelle: 'Échecs',
        valeur: compteur(COMPTEURS_5E.echecsMort),
        max: JETS_CONTRE_LA_MORT,
      },
    );
  blocs.push({ type: 'groupe', titre: 'Points de vie', blocs: pvBlocs });

  // --- Chiffres du combat --------------------------------------------------------------
  blocs.push({
    type: 'chiffres',
    elements: [
      { libelle: 'CA', valeur: String(fiche.ca) },
      { libelle: 'Initiative', valeur: signe(fiche.initiative) },
      { libelle: 'Vitesse', valeur: enMetres(fiche.vitesse) },
      { libelle: 'Maîtrise', valeur: signe(fiche.maitrise) },
    ],
  });

  // --- Jets : sauvegardes, compétences, initiative, attaques -------------------------
  const d20 = (libelle: string, bonus: number): BlocVue => ({
    type: 'jet',
    libelle: `${libelle} ${signe(bonus)}`,
    formule: bonus === 0 ? '1d20' : `1d20${bonus > 0 ? '+' : ''}${bonus}`,
    d20: true,
  });
  const competences = (Object.keys(NOM_COMPETENCE) as CodeCompetence[]).sort((a, b) =>
    NOM_COMPETENCE[a].localeCompare(NOM_COMPETENCE[b], 'fr'),
  );
  blocs.push({
    type: 'groupe',
    titre: 'Jets',
    blocs: [
      {
        type: 'paragraphe',
        ton: 'note',
        texte:
          'Touche un jet pour le lancer ; choisis l’avantage, le désavantage ou tes propres dés au-dessus.',
      },
      {
        type: 'groupe',
        titre: 'Sauvegardes',
        enLigne: true,
        blocs: CODES_CARACS.map((k) => d20(NOM_CARAC[k], fiche.sauvegardes[k].bonus)),
      },
      {
        type: 'groupe',
        titre: 'Compétences',
        enLigne: true,
        blocs: [
          d20('Initiative', fiche.initiative),
          ...competences.map((c) => d20(NOM_COMPETENCE[c], fiche.competences[c].bonus)),
        ],
      },
      ...(fiche.attaques.length
        ? [
            {
              type: 'groupe',
              titre: 'Attaques',
              enLigne: true,
              blocs: fiche.attaques.flatMap((a): BlocVue[] => [
                d20(`${a.nom} (attaque)`, a.toucher),
                {
                  type: 'jet',
                  libelle: `${a.nom} (dégâts ${[a.degats, ...a.degatsEnPlus.map((x) => x.split(' ')[0])].join(' + ')})`,
                  formule: [a.degats, ...a.degatsEnPlus.map((x) => x.split(' ')[0])].join('+'),
                },
              ]),
            } satisfies BlocVue,
          ]
        : []),
    ],
  });

  // --- Ressources, emplacements, lancements gratuits ----------------------------------
  const ressources: BlocVue[] = fiche.ressources.map((r) => {
    const detail = r.recharges.map((x) => RECHARGE[x] ?? x).join(' ou ');
    const depense = Math.min(r.max, compteur(r.cle));
    return r.reserve
      ? {
          type: 'nombre',
          cle: `jeu.reserve.${r.cle}`,
          libelle: `${r.nom} (restant, ${detail})`,
          valeur: r.max - depense,
          min: 0,
          max: r.max,
          boutons: true,
        }
      : {
          type: 'cases',
          cle: `jeu.compteur.${r.cle}`,
          libelle: r.nom,
          detail,
          valeur: depense,
          max: r.max,
        };
  });
  const e = fiche.incantation?.emplacements;
  const emplacements =
    e?.type === 'pacte'
      ? [{ niveau: e.niveauSort, nombre: e.nombre, detail: 'pacte, repos court' }]
      : (e?.parNiveau ?? []).map((nombre, i) => ({ niveau: i + 1, nombre, detail: 'repos long' }));
  for (const { niveau, nombre, detail } of emplacements)
    if (nombre > 0)
      ressources.push({
        type: 'cases',
        cle: `jeu.compteur.${COMPTEURS_5E.emplacements(niveau)}`,
        libelle: `Emplacements de niveau ${niveau}`,
        detail,
        valeur: Math.min(nombre, compteur(COMPTEURS_5E.emplacements(niveau))),
        max: nombre,
      });
  if (ressources.length)
    blocs.push({
      type: 'groupe',
      titre: 'Ressources',
      blocs: [
        { type: 'paragraphe', ton: 'note', texte: 'Une case cochée est une utilisation dépensée.' },
        ...ressources,
      ],
    });

  // --- Dés de vie, épuisement, inspiration -----------------------------------------------
  const restants = desDeVieRestants(p, fiche);
  blocs.push({
    type: 'groupe',
    titre: 'Dés de vie et état',
    blocs: [
      {
        type: 'definitions',
        lignes: [
          {
            terme: 'Dés de vie',
            definition: `${restants} / ${fiche.niveau} (d${fiche.deVie}, ${signe(fiche.caracteristiques.con.mod)} de Constitution)`,
          },
        ],
      },
      ...(restants > 0
        ? [
            {
              type: 'saisie',
              libelle: `Résultat du d${fiche.deVie}`,
              min: 1,
              max: fiche.deVie,
              boutons: [{ cle: 'jeu.deDeVie', libelle: 'Dépenser un dé de vie' }],
              indication:
                'Pendant un repos court : lance ton dé (ou l’appli plus tard) et saisis le résultat.',
            } satisfies BlocVue,
          ]
        : []),
      {
        type: 'groupe',
        enLigne: true,
        blocs: [
          {
            type: 'nombre',
            cle: `jeu.compteur.${COMPTEURS_5E.epuisement}`,
            libelle: 'Épuisement',
            valeur: compteur(COMPTEURS_5E.epuisement),
            min: 0,
            max: EPUISEMENT_MAX,
            boutons: true,
          },
          {
            type: 'case',
            cle: 'inspiration',
            libelle: 'Inspiration héroïque',
            valeur: compteur(COMPTEURS_5E.inspiration) > 0,
          },
        ],
      },
    ],
  });

  // --- Repos ---------------------------------------------------------------------------
  blocs.push({
    type: 'groupe',
    titre: 'Repos',
    enLigne: true,
    blocs: [
      {
        type: 'bouton',
        cle: 'jeu.reposCourt',
        libelle: 'Repos court',
        confirmation: confirmation(p, d, 'court'),
      },
      {
        type: 'bouton',
        cle: 'jeu.reposLong',
        libelle: 'Repos long',
        principal: true,
        confirmation: confirmation(p, d, 'long'),
      },
    ],
  });

  return {
    titre: p.nom || 'Personnage sans nom',
    intro: 'La fiche de jeu : PV, ressources et repos se modifient en pleine partie.',
    blocs,
  };
}

/** Le maximum d'un compteur de la partie, pour le borner. */
function maximumDe(p: Personnage5e, d: Donnees5e, cle: string): number {
  const fiche = calculerFiche(p, d);
  if (cle === COMPTEURS_5E.succesMort || cle === COMPTEURS_5E.echecsMort)
    return JETS_CONTRE_LA_MORT;
  if (cle === COMPTEURS_5E.epuisement) return EPUISEMENT_MAX;
  const ressource = fiche.ressources.find((r) => r.cle === cle);
  if (ressource) return ressource.max;
  const niveau = /^emplacements\.(\d)$/.exec(cle)?.[1];
  const e = fiche.incantation?.emplacements;
  if (niveau && e)
    return e.type === 'pacte'
      ? Number(niveau) === e.niveauSort
        ? e.nombre
        : 0
      : (e.parNiveau[Number(niveau) - 1] ?? 0);
  return 0;
}

/**
 * Applique une action de la fiche de jeu (clé `jeu.…`). Une clé inconnue ne change rien.
 * La valeur est un nombre (montant, résultat d'un dé, cases cochées, réserve restante).
 */
export function actionJeu(p: Personnage5e, d: Donnees5e, action: Action): Personnage5e {
  const cle = action.cle.slice('jeu.'.length);
  const n = typeof action.valeur === 'number' ? action.valeur : Number(action.valeur);
  const nombre = Number.isFinite(n) ? n : 0;
  if (cle === 'degats') return infligerDegats(p, d, nombre);
  if (cle === 'soins') return soigner(p, d, nombre);
  if (cle === 'pvTemporaires') return fixerPvTemporaires(p, nombre);
  if (cle === 'deDeVie') return depenserDeDeVie(p, d, nombre);
  if (cle === 'reposCourt') return reposCourt(p, d);
  if (cle === 'reposLong') return reposLong(p, d);
  if (cle.startsWith('compteur.')) {
    const compteur = cle.slice('compteur.'.length);
    return fixerCompteur(p, compteur, nombre, maximumDe(p, d, compteur));
  }
  if (cle.startsWith('reserve.')) {
    // La réserve s'affiche en points restants ; le compteur garde les points dépensés.
    const compteur = cle.slice('reserve.'.length);
    const max = maximumDe(p, d, compteur);
    return fixerCompteur(p, compteur, max - nombre, max);
  }
  return p;
}
