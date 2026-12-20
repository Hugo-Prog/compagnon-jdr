/**
 * « Mon personnage » : la fiche papier virtuelle de la 5e, en trois pages comme la feuille
 * 2024 (Feuille, Sorts, Équipement et notes). Les valeurs sont calculées ; quelques champs
 * se mettent à jour directement (XP, inventaire, pièces, inspiration, dés de vie dépensés,
 * emplacements, notes).
 */
import type {
  BlocVue,
  ElementVue,
  LigneCaracteristiqueVue,
  OngletVue,
  SortVue,
  VuePage,
} from '@compagnon/moteur';
import { duree, portee } from '../compendium/compendium-5e.ts';
import type { Sort } from '../donnees/schemas.ts';
import { donneesFiche } from '../impression/donnees-fiche.ts';
import type { Donnees5e } from '../donnees/schemas.ts';
import {
  calculerFiche,
  CARAC_DE_COMPETENCE,
  CODES_CARACS,
  enMetres,
  type CodeCompetence,
  type Fiche5e,
} from '../fiche/calculer-fiche.ts';
import { marquePerso, texteEnHtml } from '../pack-perso/pack-perso-5e.ts';
import { COMPTEURS_5E, PERSO, type Personnage5e } from '../personnage/personnage-5e.ts';
import { niveauDepuisXp, signe, XP_PAR_NIVEAU } from '../regles/caracteristiques.ts';
import {
  familleOutilAuChoix,
  NOM_CARAC,
  NOM_COMPETENCE,
  NOM_DEGATS,
  NOM_ECOLE,
  NOM_TAILLE,
  PIECES,
} from './libelles.ts';
import { nomOutil as nomOutilLisible } from '../impression/libelles.ts';
import { classeDe, elementsIntrouvables, historiqueRetenu } from './regles-assistant.ts';
import { desDeVieRestants } from '../jeu/jeu-5e.ts';

const RECHARGE: Readonly<Record<string, string>> = { lr: 'repos long', sr: 'repos court' };

const NOM_ARMURE: Readonly<Record<string, string>> = {
  lgt: 'légères',
  med: 'intermédiaires',
  hvy: 'lourdes',
  shl: 'boucliers',
};

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** Un élément de règles (aptitude, trait, don) dépliable, avec son texte s'il en a un. */
function elementAptitude(d: Donnees5e, a: Fiche5e['aptitudes'][number]): ElementVue {
  const donnee = a.id ? (d.aptitudes[a.id] ?? d.dons[a.id]) : undefined;
  const html = donnee?.desc ?? (a.texte?.trim() ? texteEnHtml(a.texte) : undefined);
  return {
    nom: a.nom,
    precision: a.niveau ? `${a.source} · niveau ${a.niveau}` : a.source,
    ...(html ? { html } : {}),
    ...(a.perso ? { perso: true, ...(a.id ? marquePerso(d, a.id) : {}) } : {}),
    ...(donnee && !donnee.fr && !a.perso ? { vo: true } : {}),
  };
}

/**
 * Temps d'incantation pour le tableau : « Action », « Action bonus », « 10 minutes ». Le
 * déclencheur d'une réaction est dans le détail du sort.
 */
function temps(s: Sort): string {
  const [unite, valeur, texte] = s.time;
  const n = valeur ?? 1;
  return (
    {
      action: 'Action',
      bonus: 'Action bonus',
      reaction: 'Réaction',
      minute: pluriel(n, 'minute'),
      hour: pluriel(n, 'heure'),
    }[unite] ??
    (texte || 'Spécial')
  );
}

/** Composantes en clair : « V, S, M (une plume) ». */
function composantes(s: Sort): string {
  return [s.v && 'V', s.s && 'S', s.m && `M (${s.m})`].filter(Boolean).join(', ') || '—';
}

export function vueResume(p: Personnage5e, d: Donnees5e): VuePage {
  const fiche = calculerFiche(p, d);
  const imprime = donneesFiche(p, d);
  const c = p.choix;
  const compteur = (cle: string) => p.compteurs[cle] ?? 0;
  const classe = classeDe(c, d);
  const sousClasse =
    c.sousClasse === PERSO
      ? c.sousClassePerso.nom || 'Sous-classe perso'
      : classe?.subclasses.find((s) => s.id === c.sousClasse)?.name;
  const espece = d.especes.find((e) => e.id === c.espece);
  const historique = historiqueRetenu(c, d);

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
    ...(classe?.tools ?? []).map(nomOutilLisible),
    ...fiche.maitrisesPerso.outils,
  ];

  // --- Alertes, au-dessus des pages ------------------------------------------------------
  const alertes: BlocVue[] = [];
  const introuvables = elementsIntrouvables(c, d);
  if (introuvables.length) {
    const packs = [...new Set(introuvables.map((id) => id.split(':')[1]))];
    alertes.push({
      type: 'paragraphe',
      ton: 'alerte',
      texte: `${introuvables.length === 1 ? 'Un élément' : `${introuvables.length} éléments`} de pack perso introuvable${introuvables.length === 1 ? '' : 's'} sur cet appareil : réimporte ${packs.length === 1 ? 'le pack' : 'les packs'} ${packs.map((x) => `« ${x} »`).join(', ')} (Mes packs perso). Les valeurs ci-dessous n’en tiennent pas compte.`,
    });
  }
  if (niveauAtteint > fiche.niveau)
    alertes.push({
      type: 'paragraphe',
      ton: 'alerte',
      texte: `Niveau ${niveauAtteint} disponible : passe par « Modifier avec l’assistant » pour monter de niveau.`,
    });

  // === Page 1 : la feuille ================================================================
  const identite: BlocVue = {
    type: 'identite',
    champs: [
      { libelle: 'Classe', valeur: classe?.name ?? '' },
      { libelle: 'Sous-classe', valeur: sousClasse ?? '' },
      { libelle: 'Espèce', valeur: espece?.name ?? '' },
      { libelle: 'Historique', valeur: historique?.nom ?? '' },
      { libelle: 'Niveau', valeur: String(fiche.niveau) },
      { libelle: 'Alignement', valeur: c.alignement },
    ],
  };

  // Chaque caractéristique, avec sa sauvegarde et ses compétences, comme sur la feuille.
  const competences = Object.keys(NOM_COMPETENCE) as CodeCompetence[];
  const caracteristiques: BlocVue[] = CODES_CARACS.map((k) => ({
    type: 'caracteristique',
    nom: NOM_CARAC[k],
    mod: signe(fiche.caracteristiques[k].mod),
    score: String(fiche.caracteristiques[k].score),
    lignes: [
      {
        libelle: 'Sauvegarde',
        bonus: signe(fiche.sauvegardes[k].bonus),
        sauvegarde: true,
        ...(fiche.sauvegardes[k].maitrise ? { maitrise: 'maitrise' as const } : {}),
      },
      ...competences
        .filter((s) => CARAC_DE_COMPETENCE[s] === k)
        .sort((a, b) => NOM_COMPETENCE[a].localeCompare(NOM_COMPETENCE[b], 'fr'))
        .map((s): LigneCaracteristiqueVue => {
          const comp = fiche.competences[s];
          return {
            libelle: NOM_COMPETENCE[s],
            bonus: signe(comp.bonus),
            ...(comp.expertise
              ? { maitrise: 'expertise' as const }
              : comp.maitrise
                ? { maitrise: 'maitrise' as const }
                : {}),
          };
        }),
    ],
  }));

  const pvActuels = p.compteurs[COMPTEURS_5E.pv] ?? fiche.pvMax;
  const pvTemporaires = compteur(COMPTEURS_5E.pvTemporaires);
  const succes = compteur(COMPTEURS_5E.succesMort);
  const echecs = compteur(COMPTEURS_5E.echecsMort);
  const combat: BlocVue = {
    type: 'encadres',
    elements: [
      {
        libelle: 'Classe d’armure',
        valeur: String(fiche.ca),
        ...(fiche.bouclier ? { detail: 'bouclier compris' } : {}),
      },
      { libelle: 'Initiative', valeur: signe(fiche.initiative) },
      { libelle: 'Vitesse', valeur: enMetres(fiche.vitesse) },
      {
        libelle: 'Points de vie',
        valeur: String(pvActuels),
        sur: String(fiche.pvMax),
        detail: `PV temporaires : ${pvTemporaires}`,
        lignes: [
          `Dés de vie : ${desDeVieRestants(p, fiche)} sur ${fiche.niveau} (d${fiche.deVie})`,
          `Jets contre la mort : ${
            succes || echecs
              ? `${pluriel(succes, 'réussite')}, ${pluriel(echecs, 'échec')}`
              : 'aucun'
          }`,
        ],
        large: true,
      },
      { libelle: 'Maîtrise', valeur: signe(fiche.maitrise) },
      { libelle: 'Perception passive', valeur: String(fiche.perceptionPassive) },
      ...(fiche.taille
        ? [{ libelle: 'Taille', valeur: NOM_TAILLE[fiche.taille] ?? fiche.taille }]
        : []),
    ],
  };

  const armes: BlocVue[] = imprime.attacks.length
    ? [
        {
          type: 'tableau',
          titre: 'Armes et sorts mineurs',
          entetes: ['Nom', 'Attaque / DD', 'Dégâts et type', 'Notes'],
          lignes: imprime.attacks,
        },
      ]
    : [];

  const ressources: BlocVue[] = fiche.ressources.length
    ? [
        {
          type: 'definitions',
          titre: 'Ressources',
          lignes: fiche.ressources.map((r) => ({
            terme: r.nom,
            definition: `${r.max}${r.reserve ? ' points' : ''}, ${r.recharges.map((x) => RECHARGE[x] ?? x).join(' ou ')}`,
          })),
        },
      ]
    : [];

  // Aptitudes de classe (et sous-classe, options) d'un côté ; traits d'espèce et dons de l'autre.
  const deClasse = (source: string) =>
    source === 'Classe' || source === sousClasse || source.startsWith('Option de ');
  const aptitudesClasse = fiche.aptitudes.filter((a) => deClasse(a.source));
  const traitsEtDons = fiche.aptitudes.filter((a) => !deClasse(a.source));
  const aptitudes: BlocVue[] = [
    ...(aptitudesClasse.length
      ? [
          {
            type: 'titre',
            texte: 'Aptitudes de classe',
            ...(classe ? { detail: `${classe.name} ${fiche.niveau}` } : {}),
          } satisfies BlocVue,
          {
            type: 'elements',
            compact: true,
            elements: aptitudesClasse.map((a) => elementAptitude(d, a)),
          } satisfies BlocVue,
        ]
      : []),
    ...(traitsEtDons.length
      ? [
          { type: 'titre', texte: 'Traits d’espèce et dons' } satisfies BlocVue,
          {
            type: 'elements',
            compact: true,
            elements: traitsEtDons.map((a) => elementAptitude(d, a)),
          } satisfies BlocVue,
        ]
      : []),
  ];

  const armures = Object.keys(imprime.armor).map((k) => NOM_ARMURE[k] ?? k);
  const formations: BlocVue = {
    type: 'definitions',
    titre: 'Formations et sens',
    lignes: [
      { terme: 'Armures', definition: armures.join(', ') || 'aucune' },
      { terme: 'Armes', definition: imprime.weapons || 'aucune' },
      ...(outils.length ? [{ terme: 'Outils', definition: outils.join(', ') }] : []),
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
    ],
  };

  const feuille: OngletVue = {
    id: 'feuille',
    titre: 'Feuille',
    blocs: [
      identite,
      // Les encadrés de combat en bandeau, comme en haut de la feuille 2024.
      combat,
      {
        type: 'colonnes',
        colonnes: [caracteristiques, [...armes, ...ressources, ...aptitudes, formations]],
      },
    ],
  };

  // === Page 2 : les sorts =================================================================
  const onglets: OngletVue[] = [feuille];
  const inc = fiche.incantation;
  if (inc) {
    const e = inc.emplacements;
    const emplacements =
      e.type === 'pacte'
        ? [{ niveau: e.niveauSort, nombre: e.nombre, detail: 'pacte, repos court' }]
        : e.parNiveau.map((nombre, i) => ({ niveau: i + 1, nombre, detail: 'repos long' }));
    const disponibles = emplacements.filter((x) => x.nombre > 0);
    const depenses = (niveau: number, nombre: number) =>
      Math.min(nombre, compteur(COMPTEURS_5E.emplacements(niveau)));

    const toujours = new Map(fiche.sortsToujoursPrepares.map((s) => [s.id, s.source]));
    const prepares = c.sortsPrepares.filter((id) => !toujours.has(id) && d.sorts[id]);
    const ids = [...new Set([...c.sortsMineurs, ...toujours.keys(), ...prepares])]
      .filter((id) => d.sorts[id])
      .sort((a, b) => {
        const sa = d.sorts[a]!;
        const sb = d.sorts[b]!;
        return sa.lvl - sb.lvl || sa.name.localeCompare(sb.name, 'fr');
      });

    const sortVue = (id: string): SortVue => {
      const s = d.sorts[id]!;
      const gratuit = fiche.ressources.find((r) => r.cle === COMPTEURS_5E.lancementGratuit(id));
      const source = toujours.get(id);
      // Le plus petit emplacement encore libre qui suffit pour ce sort.
      const libre = disponibles.find(
        (x) => x.niveau >= s.lvl && depenses(x.niveau, x.nombre) < x.nombre,
      );
      const actions: BlocVue[] =
        s.lvl === 0
          ? []
          : libre
            ? [
                {
                  type: 'bouton',
                  cle: `jeu.compteur.${COMPTEURS_5E.emplacements(libre.niveau)}`,
                  libelle: `Lancer (emplacement de niveau ${libre.niveau})`,
                  libelleAccessible: `Lancer ${s.name} avec un emplacement de niveau ${libre.niveau}`,
                  valeur: depenses(libre.niveau, libre.nombre) + 1,
                },
              ]
            : [
                {
                  type: 'paragraphe',
                  ton: 'note',
                  texte: `Plus d’emplacement de niveau ${s.lvl} ou plus : un repos les rend.`,
                },
              ];
      return {
        nom: s.name,
        niveau: String(s.lvl),
        temps: temps(s),
        portee: portee(s),
        ...(s.conc ? { concentration: true } : {}),
        ...(s.rit ? { rituel: true } : {}),
        ...(s.m ? { materiel: true } : {}),
        notes: [
          s.lvl === 0 ? 'sort mineur' : '',
          source !== undefined ? `toujours préparé (${source})` : '',
          gratuit ? `gratuit ${gratuit.max} fois par repos long` : '',
        ]
          .filter(Boolean)
          .join(', '),
        details: [
          { terme: 'École', definition: NOM_ECOLE[s.school] ?? s.school },
          { terme: 'Durée', definition: duree(s) },
          { terme: 'Composantes', definition: composantes(s) },
          ...(s.tc ? [{ terme: 'Déclencheur', definition: s.tc }] : []),
        ],
        html: s.higher
          ? `${s.desc}<p><strong>Aux niveaux supérieurs.</strong></p>${s.higher}`
          : s.desc,
        ...marquePerso(d, id),
        ...(!s.fr && !marquePerso(d, id).perso ? { vo: true } : {}),
        entreeCompendium: id,
        ...(actions.length ? { actions } : {}),
      };
    };

    onglets.push({
      id: 'sorts',
      titre: 'Sorts',
      blocs: [
        {
          type: 'encadres',
          elements: [
            { libelle: 'Caractéristique', valeur: NOM_CARAC[inc.carac] },
            { libelle: 'Modificateur', valeur: signe(fiche.caracteristiques[inc.carac].mod) },
            { libelle: 'DD des sorts', valeur: String(inc.dd) },
            { libelle: 'Attaque de sort', valeur: signe(inc.attaque) },
          ],
        },
        ...(disponibles.length
          ? [
              {
                type: 'groupe',
                titre: 'Emplacements',
                blocs: [
                  {
                    type: 'paragraphe',
                    ton: 'note',
                    texte: 'Une case cochée est un emplacement dépensé ; « Lancer » en coche une.',
                  },
                  ...disponibles.map(({ niveau, nombre, detail }): BlocVue => ({
                    type: 'cases',
                    cle: `jeu.compteur.${COMPTEURS_5E.emplacements(niveau)}`,
                    libelle: `Niveau ${niveau}`,
                    detail: `${nombre - depenses(niveau, nombre)} restant${nombre - depenses(niveau, nombre) > 1 ? 's' : ''} sur ${nombre}, ${detail}`,
                    valeur: depenses(niveau, nombre),
                    max: nombre,
                  })),
                ],
              } satisfies BlocVue,
            ]
          : []),
        {
          type: 'sorts',
          titre: 'Sorts connus et préparés',
          detail: [
            c.sortsMineurs.length ? pluriel(c.sortsMineurs.length, 'sort mineur') : '',
            inc.sortsPrepares ? `${prepares.length} préparés sur ${inc.sortsPrepares}` : '',
            toujours.size
              ? `plus ${toujours.size} toujours préparé${toujours.size > 1 ? 's' : ''}`
              : '',
          ]
            .filter(Boolean)
            .join(', '),
          sorts: ids.map(sortVue),
        },
      ],
    });
  }

  // === Page 3 : équipement et notes =======================================================
  const equipement: BlocVue[] = [];
  // --- Suivi : ce qui se met à jour directement ----------------------------------------
  equipement.push({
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
  equipement.push({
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

  if (c.apparence.trim() || c.histoire.trim())
    equipement.push({
      type: 'definitions',
      titre: 'Apparence et histoire',
      lignes: [
        ...(c.apparence.trim() ? [{ terme: 'Apparence', definition: c.apparence }] : []),
        ...(c.histoire.trim() ? [{ terme: 'Histoire', definition: c.histoire }] : []),
      ],
    });
  equipement.push({
    type: 'texte',
    cle: 'notes',
    libelle: 'Notes',
    valeur: p.notes,
    multiligne: true,
  });
  onglets.push({
    id: 'equipement',
    titre: 'Équipement et notes',
    titreCourt: 'Sac et notes',
    blocs: equipement,
  });

  return { titre: p.nom || 'Personnage sans nom', blocs: alertes, onglets };
}
