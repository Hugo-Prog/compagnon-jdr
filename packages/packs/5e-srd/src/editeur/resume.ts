/**
 * « Mon personnage » : le résumé calculé de la 5e, en lecture, avec les quelques champs qui
 * se mettent à jour directement (XP, inventaire, pièces, inspiration, dés de vie dépensés,
 * notes). C'est ce qui sera imprimé ; la fiche de jeu interactive arrive en v1.0.
 */
import type { BlocVue, ElementVue, VuePage } from '@compagnon/moteur';
import type { Donnees5e } from '../donnees/schemas.ts';
import {
  calculerFiche,
  CODES_CARACS,
  enMetres,
  type CodeCompetence,
} from '../fiche/calculer-fiche.ts';
import { marquePerso, texteEnHtml } from '../pack-perso/pack-perso-5e.ts';
import { COMPTEURS_5E, PERSO, type Personnage5e } from '../personnage/personnage-5e.ts';
import { niveauDepuisXp, signe, XP_PAR_NIVEAU } from '../regles/caracteristiques.ts';
import {
  familleOutilAuChoix,
  NOM_CARAC,
  NOM_COMPETENCE,
  NOM_DEGATS,
  NOM_TAILLE,
  PIECES,
} from './libelles.ts';
import { nomOutil as nomOutilLisible } from '../impression/libelles.ts';
import { classeDe, elementsIntrouvables, historiqueRetenu, nomDe } from './regles-assistant.ts';

const RECHARGE: Readonly<Record<string, string>> = { lr: 'repos long', sr: 'repos court' };

export function vueResume(p: Personnage5e, d: Donnees5e): VuePage {
  const fiche = calculerFiche(p, d);
  const c = p.choix;
  const compteur = (cle: string) => p.compteurs[cle] ?? 0;
  const classe = classeDe(c, d);
  const sousClasse =
    c.sousClasse === PERSO
      ? c.sousClassePerso.nom || 'Sous-classe perso'
      : classe?.subclasses.find((s) => s.id === c.sousClasse)?.name;
  const espece = d.especes.find((e) => e.id === c.espece);
  const historique = historiqueRetenu(c, d);

  const identite = [
    classe ? `${classe.name} niveau ${fiche.niveau}` : `Niveau ${fiche.niveau}, sans classe`,
    sousClasse,
    espece?.name,
    historique?.nom,
    c.alignement,
  ]
    .filter(Boolean)
    .join(' · ');

  const xp = compteur(COMPTEURS_5E.xp);
  const niveauAtteint = niveauDepuisXp(xp);
  const prochainSeuil = XP_PAR_NIVEAU[fiche.niveau];

  // Outils maîtrisés : celui de l'historique (retenu s'il était au choix), puis ceux des packs.
  const outilDonnees = d.historiques.find((h) => h.id === c.historique)?.tool;
  const outils = [
    ...(c.historique === PERSO && c.historiquePerso.outil.trim()
      ? [c.historiquePerso.outil.trim()]
      : familleOutilAuChoix(outilDonnees)
        ? c.outilHistorique
          ? [c.outilHistorique]
          : []
        : outilDonnees
          ? [nomOutilLisible(outilDonnees)]
          : []),
    ...fiche.maitrisesPerso.outils,
  ];

  const blocs: BlocVue[] = [{ type: 'paragraphe', texte: identite }];
  const introuvables = elementsIntrouvables(c, d);
  if (introuvables.length) {
    const packs = [...new Set(introuvables.map((id) => id.split(':')[1]))];
    blocs.push({
      type: 'paragraphe',
      ton: 'alerte',
      texte: `${introuvables.length === 1 ? 'Un élément' : `${introuvables.length} éléments`} de pack perso introuvable${introuvables.length === 1 ? '' : 's'} sur cet appareil : réimporte ${packs.length === 1 ? 'le pack' : 'les packs'} ${packs.map((x) => `« ${x} »`).join(', ')} (Mes packs perso). Les valeurs ci-dessous n’en tiennent pas compte.`,
    });
  }
  if (niveauAtteint > fiche.niveau)
    blocs.push({
      type: 'paragraphe',
      ton: 'alerte',
      texte: `Niveau ${niveauAtteint} disponible : passe par « Modifier avec l’assistant » pour monter de niveau.`,
    });

  // --- Combat ---------------------------------------------------------------------------
  const pvActuels = p.compteurs[COMPTEURS_5E.pv] ?? fiche.pvMax;
  blocs.push({
    type: 'definitions',
    titre: 'Combat',
    lignes: [
      { terme: 'Classe d’armure', definition: String(fiche.ca) },
      { terme: 'Points de vie', definition: `${pvActuels} / ${fiche.pvMax}` },
      { terme: 'Initiative', definition: signe(fiche.initiative) },
      { terme: 'Vitesse', definition: enMetres(fiche.vitesse) },
      { terme: 'Bonus de maîtrise', definition: signe(fiche.maitrise) },
      { terme: 'Perception passive', definition: String(fiche.perceptionPassive) },
      { terme: 'Dé de vie', definition: `d${fiche.deVie} × ${fiche.niveau}` },
      ...(fiche.taille
        ? [{ terme: 'Taille', definition: NOM_TAILLE[fiche.taille] ?? fiche.taille }]
        : []),
      ...(fiche.visionDansLeNoir
        ? [{ terme: 'Vision dans le noir', definition: enMetres(fiche.visionDansLeNoir) }]
        : []),
      ...(fiche.resistances.length
        ? [
            {
              terme: 'Résistances',
              definition: fiche.resistances.map((t) => NOM_DEGATS[t] ?? t).join(', '),
            },
          ]
        : []),
      ...(outils.length ? [{ terme: 'Outils', definition: outils.join(', ') }] : []),
    ],
  });

  // --- Caractéristiques et compétences -------------------------------------------------
  blocs.push({
    type: 'tableau',
    titre: 'Caractéristiques',
    entetes: ['Caractéristique', 'Valeur', 'Mod.', 'Sauvegarde'],
    lignes: CODES_CARACS.map((k) => [
      NOM_CARAC[k],
      String(fiche.caracteristiques[k].score),
      signe(fiche.caracteristiques[k].mod),
      `${signe(fiche.sauvegardes[k].bonus)}${fiche.sauvegardes[k].maitrise ? ' (maîtrisée)' : ''}`,
    ]),
  });
  blocs.push({
    type: 'tableau',
    titre: 'Compétences',
    entetes: ['Compétence', 'Bonus', 'Maîtrise'],
    lignes: (Object.keys(NOM_COMPETENCE) as CodeCompetence[])
      .sort((a, b) => NOM_COMPETENCE[a].localeCompare(NOM_COMPETENCE[b], 'fr'))
      .map((s) => [
        NOM_COMPETENCE[s],
        signe(fiche.competences[s].bonus),
        fiche.competences[s].expertise
          ? 'expertise'
          : fiche.competences[s].maitrise === 'aptitude'
            ? 'aptitude (perso)'
            : (fiche.competences[s].maitrise ?? ''),
      ]),
  });

  // --- Attaques et sorts ----------------------------------------------------------------
  if (fiche.attaques.length)
    blocs.push({
      type: 'tableau',
      titre: 'Attaques',
      entetes: ['Arme', 'Attaque', 'Dégâts'],
      lignes: fiche.attaques.map((a) => [
        a.nom,
        signe(a.toucher),
        `${a.degats} ${NOM_DEGATS[a.type] ?? a.type}`.trim(),
      ]),
    });
  const incantation = fiche.incantation;
  if (incantation) {
    const e = incantation.emplacements;
    const emplacements =
      e.type === 'pacte'
        ? `${e.nombre} de niveau ${e.niveauSort} (pacte, repos court)`
        : e.parNiveau.map((n, i) => `niv. ${i + 1} : ${n}`).join(', ');
    blocs.push({
      type: 'definitions',
      titre: 'Magie',
      lignes: [
        { terme: 'Caractéristique', definition: NOM_CARAC[incantation.carac] },
        { terme: 'DD des sorts', definition: String(incantation.dd) },
        { terme: 'Attaque de sort', definition: signe(incantation.attaque) },
        { terme: 'Emplacements', definition: emplacements || '—' },
      ],
    });
    const sorts = (ids: readonly string[], precision?: (id: string) => string): ElementVue[] =>
      ids
        .filter((id) => d.sorts[id])
        .map((id) => ({
          nom: nomDe(d, id),
          precision: precision?.(id) ?? `Niveau ${d.sorts[id]!.lvl}`,
          html: d.sorts[id]!.desc,
          ...marquePerso(d, id),
        }));
    const toujours = new Map(fiche.sortsToujoursPrepares.map((s) => [s.id, s.source]));
    blocs.push({
      type: 'elements',
      titre: 'Sorts',
      elements: [
        ...sorts(c.sortsMineurs, () => 'Sort mineur'),
        ...sorts(
          [...toujours.keys()],
          (id) => `Niveau ${d.sorts[id]!.lvl} · toujours préparé (${toujours.get(id)})`,
        ),
        ...sorts(c.sortsPrepares.filter((id) => !toujours.has(id))),
      ],
    });
  }

  // --- Aptitudes et ressources ----------------------------------------------------------
  if (fiche.ressources.length)
    blocs.push({
      type: 'definitions',
      titre: 'Ressources',
      lignes: fiche.ressources.map((r) => ({
        terme: r.nom,
        definition: `${r.max}${r.reserve ? ' points' : ''}, ${r.recharges.map((x) => RECHARGE[x] ?? x).join(' ou ')}`,
      })),
    });
  blocs.push({
    type: 'elements',
    titre: 'Aptitudes',
    elements: fiche.aptitudes.map((a) => {
      const donnee = a.id ? (d.aptitudes[a.id] ?? d.dons[a.id]) : undefined;
      const html = donnee?.desc ?? (a.texte?.trim() ? texteEnHtml(a.texte) : undefined);
      return {
        nom: a.nom,
        precision: a.niveau ? `${a.source} · niveau ${a.niveau}` : a.source,
        ...(html ? { html } : {}),
        ...(a.perso ? { perso: true, ...(a.id ? marquePerso(d, a.id) : {}) } : {}),
        ...(donnee && !donnee.fr && !a.perso ? { vo: true } : {}),
      };
    }),
  });

  // --- Suivi : ce qui se met à jour directement ----------------------------------------
  blocs.push({
    type: 'groupe',
    titre: 'Suivi',
    blocs: [
      {
        type: 'groupe',
        enLigne: true,
        blocs: [
          {
            type: 'nombre',
            cle: 'xp',
            libelle: 'Points d’expérience',
            valeur: xp,
            min: 0,
            max: 9_999_999,
          },
          {
            type: 'nombre',
            cle: 'desDeVieDepenses',
            libelle: `Dés de vie dépensés (sur ${fiche.niveau})`,
            valeur: compteur(COMPTEURS_5E.desDeVieDepenses),
            min: 0,
            max: fiche.niveau,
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
      ...(prochainSeuil !== undefined
        ? [
            {
              type: 'paragraphe',
              ton: 'note',
              texte: `Niveau ${fiche.niveau + 1} à ${prochainSeuil.toLocaleString('fr-FR')} XP.`,
            } satisfies BlocVue,
          ]
        : []),
      {
        type: 'groupe',
        titre: 'Pièces',
        enLigne: true,
        blocs: PIECES.map(([cle, libelle]) => ({
          type: 'nombre',
          cle: `pieces.${cle}`,
          libelle,
          valeur: compteur(COMPTEURS_5E.pieces(cle)),
          min: 0,
          max: 9_999_999,
        })),
      },
    ],
  });

  // --- Inventaire -----------------------------------------------------------------------
  const objets = Object.entries(d.objets).sort(([, a], [, b]) =>
    a.name.localeCompare(b.name, 'fr'),
  );
  const SORTES: Readonly<Record<string, string>> = {
    weapon: 'Armes',
    armor: 'Armures et boucliers',
    tool: 'Outils',
  };
  blocs.push({
    type: 'groupe',
    titre: 'Inventaire',
    blocs: [
      ...(p.inventaire.length
        ? [
            {
              type: 'tableau',
              entetes: ['Objet', 'Quantité', 'Équipé', ''],
              lignes: p.inventaire.map((o, i) => {
                const sorte = o.elementId ? d.objets[o.elementId]?.k : undefined;
                return [
                  o.nom,
                  {
                    type: 'nombre',
                    cle: `inventaire.${i}.qte`,
                    libelle: `Quantité de ${o.nom}`,
                    valeur: o.qte,
                    min: 0,
                    max: 9999,
                    boutons: true,
                  },
                  sorte === 'weapon' || sorte === 'armor'
                    ? {
                        type: 'case',
                        cle: `inventaire.${i}.equipe`,
                        libelle: `${o.nom} équipé`,
                        valeur: !!o.equipe,
                      }
                    : '',
                  {
                    type: 'bouton',
                    cle: `inventaire.${i}.retirer`,
                    libelle: 'Retirer',
                    libelleAccessible: `Retirer ${o.nom}`,
                    danger: true,
                  },
                ];
              }),
            } satisfies BlocVue,
          ]
        : [{ type: 'paragraphe', ton: 'note', texte: 'Inventaire vide.' } satisfies BlocVue]),
      {
        type: 'liste',
        cle: 'inventaire.ajouterObjet',
        libelle: 'Ajouter un objet (SRD ou pack perso)',
        valeur: '',
        options: objets.map(([id, o]) => ({
          valeur: id,
          libelle: o.name,
          groupe: SORTES[o.k] ?? 'Équipement',
        })),
      },
      {
        type: 'ajout',
        cle: 'inventaire.ajouterLibre',
        libelle: 'Objet libre',
        bouton: 'Ajouter',
        indication: 'Corde en chanvre (15 m)',
      },
      {
        type: 'paragraphe',
        ton: 'note',
        texte: 'Équipe ou retire armure, bouclier et armes : la CA et les attaques se recalculent.',
      },
    ],
  });

  blocs.push({ type: 'texte', cle: 'notes', libelle: 'Notes', valeur: p.notes, multiligne: true });

  return { titre: p.nom || 'Personnage sans nom', blocs };
}
