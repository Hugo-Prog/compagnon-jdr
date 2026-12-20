/**
 * Contenu de chaque étape de l'assistant de la 5e, décrit en blocs (`BlocVue`).
 *
 * Reprend `wClass`, `wSub`, `wBg`… du prototype. L'interface dessine les blocs ; chaque
 * contrôle renvoie une action que `actions.ts` sait appliquer.
 */
import type { BlocVue, ElementVue, OptionVue, VuePage } from '@compagnon/moteur';
import type { Donnees5e } from '../donnees/schemas.ts';
import {
  calculerFiche,
  CODES_CARACS,
  enMetres,
  type CodeCarac,
  type CodeCompetence,
  type Fiche5e,
} from '../fiche/calculer-fiche.ts';
import { estPerso, marquePerso, texteEnHtml } from '../pack-perso/pack-perso-5e.ts';
import { PERSO, type Personnage5e } from '../personnage/personnage-5e.ts';
import { signe } from '../regles/caracteristiques.ts';
import {
  ABREGE_CARAC,
  ALIGNEMENTS,
  familleOutilAuChoix,
  NOM_ARMURE,
  NOM_CARAC,
  NOM_COMPETENCE,
  NOM_ECOLE,
  NOM_OBJET_AU_CHOIX,
  NOM_TAILLE,
  OUTILS_AU_CHOIX,
  pluriel,
} from './libelles.ts';
import {
  choixDApports,
  choixDeClasse,
  classeDe,
  donsDOrigine,
  historiqueRetenu,
  niveauxAmelioration,
  nomDe,
  pointsDepenses,
  POINTS_A_DEPENSER,
  principales,
  SORTS_MINEURS_D_OPTION,
  sortsPreparesComptes,
  TABLEAU_STANDARD,
} from './regles-assistant.ts';

const COMPETENCES = Object.keys(NOM_COMPETENCE) as CodeCompetence[];
const NIVEAUX = Array.from({ length: 20 }, (_, i) => i + 1);

/** Un élément des données (aptitude, don, trait), prêt à lire. */
function element(d: Donnees5e, id: string, precision?: string): ElementVue {
  const e = d.aptitudes[id] ?? d.dons[id];
  return {
    nom: e?.name ?? id,
    ...(precision ? { precision } : {}),
    ...(e?.desc ? { html: e.desc } : {}),
    ...marquePerso(d, id),
    ...(e && !e.fr && !estPerso(id) ? { vo: true } : {}),
  };
}

/** Un sort à cocher : école en détail, étiquettes C (concentration), R (rituel), VO. */
function optionSort(d: Donnees5e, id: string, desactivee = false): OptionVue {
  const s = d.sorts[id]!;
  const etiquettes = [
    ...(s.conc ? ['concentration'] : []),
    ...(s.rit ? ['rituel'] : []),
    ...(!s.fr && !estPerso(id) ? ['VO'] : []),
  ];
  return {
    valeur: id,
    libelle: s.name,
    detail: NOM_ECOLE[s.school] ?? '',
    ...(etiquettes.length ? { etiquettes } : {}),
    ...marquePerso(d, id),
    ...(desactivee ? { desactivee } : {}),
  };
}

const parNom = (d: Donnees5e) => (a: string, b: string) =>
  nomDe(d, a).localeCompare(nomDe(d, b), 'fr');

const optionCompetence = (code: string, acquise?: string): OptionVue => ({
  valeur: code,
  libelle: NOM_COMPETENCE[code as CodeCompetence] ?? code,
  ...(acquise ? { detail: `déjà acquise (${acquise})`, desactivee: true } : {}),
});

const libellesCaracs = CODES_CARACS.map((k) => ({ valeur: k, libelle: NOM_CARAC[k] }));

// --- 1. Classe ----------------------------------------------------------------------------
function etapeClasse(p: Personnage5e, d: Donnees5e): VuePage {
  const classe = classeDe(p.choix, d);
  const niveau = p.choix.niveau;
  const blocs: BlocVue[] = [
    {
      type: 'nombre',
      cle: 'niveau',
      libelle: 'Niveau du personnage',
      valeur: niveau,
      min: 1,
      max: 20,
      boutons: true,
    },
    {
      type: 'paragraphe',
      ton: 'note',
      texte:
        'Niveau 1 pour une première partie ; sinon, celui de ta campagne. Pour monter de niveau, change-le ici puis complète les étapes signalées.',
    },
    {
      type: 'choixUnique',
      cle: 'classe',
      titre: 'Classes',
      valeur: p.choix.classe,
      options: d.classes.map((k) => ({
        valeur: k.id,
        libelle: k.name,
        detail: k.role,
        etiquettes: [
          `d${k.hd}`,
          k.primary.map((a) => ABREGE_CARAC[a]).join(k.primaryAll ? ' + ' : ' ou '),
          ...(k.caster ? ['sorts'] : []),
        ],
      })),
    },
  ];
  if (classe) {
    const armes = classe.weapons.includes('mar')
      ? 'armes courantes et de guerre'
      : classe.weapons.some((w) => w.startsWith('mar:'))
        ? 'armes courantes et certaines armes de guerre'
        : 'armes courantes';
    blocs.push({
      type: 'groupe',
      titre: `${classe.name} : ce que ça implique`,
      blocs: [
        {
          type: 'definitions',
          lignes: [
            { terme: 'Dé de vie', definition: `d${classe.hd} par niveau` },
            { terme: 'Caractéristique principale', definition: principales(classe) },
            {
              terme: 'Jets de sauvegarde maîtrisés',
              definition: classe.saves.map((k) => NOM_CARAC[k]).join(', '),
            },
            {
              terme: 'Armures',
              definition: classe.armor.length
                ? classe.armor.map((a) => NOM_ARMURE[a]).join(', ')
                : 'aucune',
            },
            { terme: 'Armes', definition: armes },
            {
              terme: 'Compétences',
              definition: `${classe.skills.n} au choix${
                classe.skills.pool[0] === '*'
                  ? ' parmi toutes'
                  : ` parmi ${classe.skills.pool.map((s) => NOM_COMPETENCE[s as CodeCompetence]).join(', ')}`
              }`,
            },
            ...(classe.caster
              ? [{ terme: 'Magie', definition: `caractéristique : ${NOM_CARAC[classe.caster.ab]}` }]
              : []),
            { terme: 'Sous-classe', definition: `au niveau ${classe.subLvl}` },
          ],
        },
        {
          type: 'elements',
          titre: `Aptitudes jusqu’au niveau ${niveau}`,
          elements: classe.features
            .filter((f) => f.lvl <= niveau)
            .map((f) => element(d, f.id, `Niveau ${f.lvl}`)),
        },
      ],
    });
  }
  return {
    titre: 'Quelle classe ?',
    intro:
      'La classe est ton métier d’aventurier : elle décide de tes armes, de ta magie et de tes aptitudes. C’est le premier choix, car tout le reste en dépend.',
    blocs,
  };
}

// --- 2. Sous-classe -----------------------------------------------------------------------
function etapeSousClasse(p: Personnage5e, d: Donnees5e): VuePage {
  const classe = classeDe(p.choix, d)!;
  const niveau = p.choix.niveau;
  const mot = classe.id === 'paladin' ? 'serment' : 'sous-classe';
  const blocs: BlocVue[] = [
    {
      type: 'choixUnique',
      cle: 'sousClasse',
      titre: 'Sous-classes',
      valeur: p.choix.sousClasse,
      options: [
        ...classe.subclasses.map((s) => ({
          valeur: s.id,
          libelle: s.name,
          ...(estPerso(s.id)
            ? { detail: 'De ton pack perso.', ...marquePerso(d, s.id) }
            : { detail: 'Sous-classe du SRD (gratuite).' }),
        })),
        {
          valeur: PERSO,
          libelle: classe.id === 'paladin' ? 'Mon propre serment' : 'Ma propre sous-classe',
          detail:
            'Pour une sous-classe de ton livre (ex. Serment de vengeance) : tu saisis son nom, ses aptitudes et ses sorts.',
          perso: true,
        },
      ],
    },
  ];
  const sousClasse = classe.subclasses.find((s) => s.id === p.choix.sousClasse);
  if (sousClasse)
    blocs.push({
      type: 'groupe',
      titre: sousClasse.name,
      blocs: [
        {
          type: 'elements',
          titre: `Aptitudes jusqu’au niveau ${niveau}`,
          elements: sousClasse.features
            .filter((f) => f.lvl <= niveau)
            .map((f) => element(d, f.id, `Niveau ${f.lvl}`)),
        },
      ],
    });
  if (p.choix.sousClasse === PERSO) {
    const s = p.choix.sousClassePerso;
    const sortsPossibles = Object.keys(d.sorts)
      .filter((id) => {
        const sort = d.sorts[id]!;
        return sort.lvl >= 1 && sort.lvl <= 5 && !s.sorts.includes(id);
      })
      .sort((a, b) => d.sorts[a]!.lvl - d.sorts[b]!.lvl || parNom(d)(a, b));
    blocs.push({
      type: 'groupe',
      titre: `Ton ${mot}`,
      blocs: [
        {
          type: 'texte',
          cle: 'sousClassePerso.nom',
          libelle: 'Nom',
          valeur: s.nom,
          indication: classe.id === 'paladin' ? 'Serment de vengeance' : '',
        },
        { type: 'titre', texte: 'Aptitudes' },
        {
          type: 'paragraphe',
          ton: 'note',
          texte:
            'Recopie le nom, le niveau et le texte de chaque aptitude depuis ton livre. Ils restent sur ton appareil.',
        },
        ...s.aptitudes.map((a, i): BlocVue => ({
          type: 'groupe',
          blocs: [
            {
              type: 'liste',
              cle: `sousClassePerso.aptitude-${i}.niveau`,
              libelle: 'Niveau',
              valeur: String(a.niveau),
              options: NIVEAUX.map((n) => ({ valeur: String(n), libelle: `Niveau ${n}` })),
            },
            {
              type: 'texte',
              cle: `sousClassePerso.aptitude-${i}.nom`,
              libelle: 'Nom de l’aptitude',
              valeur: a.nom,
            },
            {
              type: 'texte',
              cle: `sousClassePerso.aptitude-${i}.texte`,
              libelle: 'Texte',
              valeur: a.texte,
              multiligne: true,
            },
            {
              type: 'bouton',
              cle: `sousClassePerso.aptitude-${i}.retirer`,
              libelle: 'Retirer',
              libelleAccessible: `Retirer l’aptitude ${a.nom || i + 1}`,
              danger: true,
            },
          ],
        })),
        { type: 'bouton', cle: 'sousClassePerso.ajouterAptitude', libelle: 'Ajouter une aptitude' },
        { type: 'titre', texte: 'Sorts toujours préparés' },
        ...(s.sorts.length
          ? [
              {
                type: 'tableau',
                entetes: ['Sort', 'Niveau', ''],
                lignes: s.sorts.map((id) => [
                  nomDe(d, id),
                  String(d.sorts[id]?.lvl ?? ''),
                  {
                    type: 'bouton',
                    cle: 'sousClassePerso.retirerSort',
                    valeur: id,
                    libelle: 'Retirer',
                    libelleAccessible: `Retirer ${nomDe(d, id)}`,
                  },
                ]),
              } satisfies BlocVue,
            ]
          : []),
        {
          type: 'liste',
          cle: 'sousClassePerso.ajouterSort',
          libelle: 'Ajouter un sort',
          valeur: '',
          options: sortsPossibles.map((id) => ({
            valeur: id,
            libelle: d.sorts[id]!.name,
            groupe: `Sorts de niveau ${d.sorts[id]!.lvl}`,
          })),
        },
        {
          type: 'paragraphe',
          ton: 'note',
          texte: 'Seuls les sorts du SRD (et de tes packs perso) peuvent être ajoutés ici.',
        },
      ],
    });
  }
  return {
    titre: classe.id === 'paladin' ? 'Quel serment ?' : 'Quelle sous-classe ?',
    intro: `Au niveau ${classe.subLvl}, ta classe se spécialise. Ce choix ajoute des aptitudes à certains niveaux${
      classe.caster ? ', et parfois des sorts toujours préparés' : ''
    }.`,
    blocs,
  };
}

// --- 3. Historique ------------------------------------------------------------------------
function etapeHistorique(p: Personnage5e, d: Donnees5e): VuePage {
  const blocs: BlocVue[] = [
    {
      type: 'choixUnique',
      cle: 'historique',
      titre: 'Historiques',
      valeur: p.choix.historique,
      options: [
        ...d.historiques.map((h) => ({
          valeur: h.id,
          libelle: h.name,
          // Un résumé qui ne fait que répéter le nom (pack perso sans texte) n’apporte rien.
          ...(h.sum !== h.name ? { detail: h.sum } : {}),
          etiquettes: [
            h.abilities.map((a) => ABREGE_CARAC[a]).join(' '),
            nomDe(d, h.feat),
            ...h.skills.map((s) => NOM_COMPETENCE[s]),
          ],
          ...marquePerso(d, h.id),
        })),
        {
          valeur: PERSO,
          libelle: 'Mon propre historique',
          detail: 'Pour un historique de ton livre (ex. Artisan) : saisis ce qu’il donne.',
          perso: true,
        },
      ],
    },
  ];
  const h = d.historiques.find((x) => x.id === p.choix.historique);
  if (h)
    blocs.push({
      type: 'groupe',
      titre: h.name,
      blocs: [
        {
          type: 'definitions',
          lignes: [
            {
              terme: 'Caractéristiques',
              definition: `${h.abilities.map((k) => NOM_CARAC[k]).join(', ')} (bonus à répartir à l’étape Caractéristiques)`,
            },
            { terme: 'Compétences', definition: h.skills.map((s) => NOM_COMPETENCE[s]).join(', ') },
            { terme: 'Outil', definition: nomOutil(h.tool) },
          ],
        },
        ...(familleOutilAuChoix(h.tool)
          ? [
              {
                type: 'choixUnique',
                cle: 'outilHistorique',
                titre: 'Ton outil',
                valeur: p.choix.outilHistorique || null,
                options: OUTILS_AU_CHOIX[familleOutilAuChoix(h.tool)!]!.map((o) => ({
                  valeur: o,
                  libelle: o,
                })),
              } satisfies BlocVue,
            ]
          : []),
        { type: 'elements', titre: 'Don d’origine', elements: [element(d, h.feat)] },
      ],
    });
  if (p.choix.historique === PERSO) {
    const hp = p.choix.historiquePerso;
    blocs.push({
      type: 'groupe',
      titre: 'Ton historique',
      blocs: [
        {
          type: 'texte',
          cle: 'historiquePerso.nom',
          libelle: 'Nom',
          valeur: hp.nom,
          indication: 'Artisan',
        },
        {
          type: 'choixMultiple',
          cle: 'historiquePerso.caracteristiques',
          titre: 'Les 3 caractéristiques indiquées par ton livre',
          options: libellesCaracs,
          valeurs: hp.caracteristiques,
          max: 3,
        },
        ...[0, 1].map((i): BlocVue => ({
          type: 'liste',
          cle: `historiquePerso.competence.${i}`,
          libelle: `Compétence ${i + 1}`,
          valeur: hp.competences[i] ?? '',
          options: COMPETENCES.map((s) => optionCompetence(s)),
        })),
        {
          type: 'liste',
          cle: 'historiquePerso.don',
          libelle: 'Don d’origine',
          valeur: hp.don,
          options: donsDOrigine(d).map((id) => ({
            valeur: id,
            libelle: nomDe(d, id),
            ...marquePerso(d, id),
          })),
        },
        { type: 'texte', cle: 'historiquePerso.outil', libelle: 'Outil', valeur: hp.outil },
        {
          type: 'paragraphe',
          ton: 'note',
          texte:
            'Si le don de ton livre n’est pas dans la liste, ajoute-le à ton pack perso : il y apparaîtra.',
        },
      ],
    });
  }
  return {
    titre: 'Quel historique ?',
    intro:
      'L’historique raconte ce que ton personnage faisait avant l’aventure. Il donne 2 compétences, un outil, un don d’origine, et indique quelles 3 caractéristiques tu pourras augmenter.',
    blocs,
  };
}

function nomOutil(outil: string): string {
  if (outil.startsWith('choice:'))
    return outil.includes('game')
      ? 'un jeu au choix'
      : outil.includes('music')
        ? 'un instrument au choix'
        : outil.includes(':art:')
          ? 'un outil d’artisan au choix'
          : 'un outil au choix';
  return (
    {
      'art:calligrapher': 'matériel de calligraphe',
      thief: 'outils de voleur',
      herb: 'matériel d’herboriste',
    }[outil] ?? outil
  );
}

// --- 4. Espèce ----------------------------------------------------------------------------
function etapeEspece(p: Personnage5e, d: Donnees5e, fiche: Fiche5e): VuePage {
  const blocs: BlocVue[] = [
    {
      type: 'choixUnique',
      cle: 'espece',
      titre: 'Espèces',
      valeur: p.choix.espece,
      options: d.especes.map((e) => ({
        valeur: e.id,
        libelle: e.name,
        ...(e.sum !== e.name ? { detail: e.sum } : {}),
        etiquettes: [
          `vitesse ${enMetres(e.speed)}`,
          ...(e.dark ? [`vision dans le noir ${enMetres(e.dark)}`] : []),
          e.size.map((t) => NOM_TAILLE[t]).join(' ou '),
        ],
      })),
    },
  ];
  const espece = d.especes.find((e) => e.id === p.choix.espece);
  if (espece) {
    const details: BlocVue[] = [
      { type: 'elements', titre: 'Traits', elements: espece.traits.map((id) => element(d, id)) },
    ];
    if (espece.size.length > 1)
      details.push({
        type: 'liste',
        cle: 'taille',
        libelle: 'Taille',
        valeur: p.choix.taille,
        options: espece.size.map((t) => ({ valeur: t, libelle: NOM_TAILLE[t] ?? t })),
      });
    for (const c of espece.choices) {
      const pris = p.choix.choixEspece[c.from] ?? [];
      if (c.type === 'skill') {
        const pool = c.pool[0] === '*' ? COMPETENCES : c.pool;
        details.push({
          type: 'choixUnique',
          cle: `choixEspece.${c.from}`,
          titre: `${nomDe(d, c.from)} : choisis ${pluriel(c.n, 'compétence')}`,
          valeur: pris[0] ?? null,
          options: pool.map((s) => {
            const source = fiche.competences[s as CodeCompetence]?.maitrise;
            return optionCompetence(s, source && !pris.includes(s) ? source : undefined);
          }),
        });
        continue;
      }
      const origine = c.sub === 'origin';
      details.push({
        type: 'choixUnique',
        cle: `choixEspece.${c.from}`,
        titre: `${nomDe(d, c.from)} : ton choix`,
        valeur: pris[0] ?? null,
        options: [
          ...(origine ? donsDOrigine(d) : c.pool).map((id) => ({
            valeur: id,
            libelle: nomDe(d, id),
            ...marquePerso(d, id),
          })),
          ...(origine
            ? [
                {
                  valeur: PERSO,
                  libelle: 'Un don de mon livre',
                  detail: 'Ajoute-le à ton pack perso pour qu’il apparaisse dans cette liste.',
                  perso: true,
                },
              ]
            : []),
        ],
      });
      const choisi = pris[0];
      if (choisi && choisi !== PERSO)
        details.push({ type: 'elements', elements: [element(d, choisi)] });
    }
    blocs.push({ type: 'groupe', titre: espece.name, blocs: details });
  }
  return {
    titre: 'Quelle espèce ?',
    intro:
      'L’espèce donne des traits physiques et parfois magiques : vision dans le noir, résistances, petits sorts. En 2024, elle ne change pas tes caractéristiques : ce rôle revient à l’historique.',
    blocs,
  };
}

// --- 5. Caractéristiques -----------------------------------------------------------------
function etapeCaracteristiques(p: Personnage5e, d: Donnees5e, fiche: Fiche5e): VuePage {
  const c = p.choix;
  const classe = classeDe(c, d);
  const historique = historiqueRetenu(c, d);
  const paliers = niveauxAmelioration(c, d);
  const bonusHistorique = (k: string) =>
    c.modeBonus === '111'
      ? historique?.caracs.includes(k as never)
        ? 1
        : 0
      : (c.bonusHistorique[k as never] ?? 0);
  const utilisees = Object.values(c.tableauStandard);

  const lignes = CODES_CARACS.map((k) => {
    const principale = classe?.primary.includes(k);
    let controle: BlocVue;
    if (c.methodeCaracs === 'standard')
      controle = {
        type: 'liste',
        cle: `tableauStandard.${k}`,
        libelle: `Valeur de ${NOM_CARAC[k]}`,
        valeur: String(c.tableauStandard[k] ?? ''),
        options: TABLEAU_STANDARD.map((v) => ({
          valeur: String(v),
          libelle: String(v),
          ...(utilisees.includes(v) && c.tableauStandard[k] !== v
            ? { detail: 'déjà attribuée' }
            : {}),
        })),
      };
    else
      controle = {
        type: 'nombre',
        cle: `base.${k}`,
        libelle: `Valeur de ${NOM_CARAC[k]}`,
        valeur: c.base[k] ?? 8,
        min: c.methodeCaracs === 'point' ? 8 : 3,
        max: c.methodeCaracs === 'point' ? 15 : 20,
        boutons: c.methodeCaracs === 'point',
      };
    const bonus =
      bonusHistorique(k) + paliers.reduce((t, l) => t + (c.ameliorations[String(l)]?.[k] ?? 0), 0);
    return [
      `${NOM_CARAC[k]}${principale ? ' (principale)' : ''}`,
      controle,
      bonus ? signe(bonus) : '',
      String(fiche.caracteristiques[k].score),
      signe(fiche.caracteristiques[k].mod),
    ];
  });

  const blocs: BlocVue[] = [
    {
      type: 'choixUnique',
      cle: 'methodeCaracs',
      titre: 'Méthode',
      valeur: c.methodeCaracs,
      options: [
        { valeur: 'standard', libelle: 'Tableau standard', detail: '15, 14, 13, 12, 10 et 8.' },
        { valeur: 'point', libelle: 'Achat de points', detail: '27 points, valeurs de 8 à 15.' },
        { valeur: 'manual', libelle: 'Dés lancés à la table', detail: 'Tu saisis tes valeurs.' },
      ],
    },
  ];
  if (c.methodeCaracs === 'standard')
    blocs.push({ type: 'bouton', cle: 'suggestion', libelle: 'Répartition conseillée' });
  if (c.methodeCaracs === 'point')
    blocs.push({
      type: 'paragraphe',
      ton: pointsDepenses(c) > POINTS_A_DEPENSER ? 'alerte' : 'note',
      texte: `Points dépensés : ${pointsDepenses(c)} / ${POINTS_A_DEPENSER}.`,
    });
  blocs.push({
    type: 'tableau',
    entetes: ['Caractéristique', 'Valeur', 'Bonus', 'Total', 'Mod.'],
    lignes,
  });

  const bonus: BlocVue[] = [
    {
      type: 'choixUnique',
      cle: 'modeBonus',
      titre: 'Répartition',
      valeur: c.modeBonus,
      options: [
        { valeur: '21', libelle: '+2 et +1' },
        { valeur: '111', libelle: '+1, +1 et +1' },
      ],
    },
  ];
  if (historique && c.modeBonus === '21') {
    const deux = CODES_CARACS.find((k) => c.bonusHistorique[k] === 2) ?? '';
    const un = CODES_CARACS.find((k) => c.bonusHistorique[k] === 1) ?? '';
    const options = historique.caracs.map((k) => ({ valeur: k, libelle: NOM_CARAC[k] }));
    bonus.push({
      type: 'groupe',
      enLigne: true,
      blocs: [
        { type: 'liste', cle: 'bonusHistorique.2', libelle: '+2 à', valeur: deux, options },
        { type: 'liste', cle: 'bonusHistorique.1', libelle: '+1 à', valeur: un, options },
      ],
    });
  }
  blocs.push({
    type: 'groupe',
    titre: historique
      ? `Bonus de l’historique (${historique.nom} : ${historique.caracs.map((k) => NOM_CARAC[k]).join(', ')})`
      : 'Bonus de l’historique',
    blocs: historique
      ? bonus
      : [{ type: 'paragraphe', ton: 'alerte', texte: 'Choisis d’abord un historique.' }],
  });

  for (const palier of paliers) {
    const actuel = c.ameliorations[String(palier)] ?? {};
    const cles = CODES_CARACS.filter((k) => actuel[k]);
    const deuxAUn = cles.length === 1 && actuel[cles[0]!] === 2;
    blocs.push({
      type: 'groupe',
      titre: `Niveau ${palier} : amélioration de caractéristique`,
      blocs: [
        {
          type: 'paragraphe',
          ton: 'note',
          texte:
            '+2 à une caractéristique, ou +1 à deux, sans dépasser 20. Les autres dons généraux arriveront dans une prochaine version.',
        },
        {
          type: 'groupe',
          enLigne: true,
          blocs: [
            {
              type: 'liste',
              cle: `amelioration.${palier}.0`,
              libelle: 'Caractéristique',
              valeur: cles[0] ?? '',
              options: libellesCaracs,
            },
            {
              type: 'liste',
              cle: `amelioration.${palier}.1`,
              libelle: '+1 à (facultatif)',
              valeur: deuxAUn ? '' : (cles[1] ?? ''),
              options: libellesCaracs,
            },
          ],
        },
      ],
    });
  }
  return {
    titre: 'Tes caractéristiques',
    intro: `Six valeurs décrivent ton personnage. Plus une valeur est haute, plus son modificateur (ajouté aux dés) est grand.${
      classe ? ` Mets ta meilleure valeur en ${principales(classe)}.` : ''
    }`,
    blocs,
  };
}

// --- 6. Compétences -----------------------------------------------------------------------
function etapeCompetences(p: Personnage5e, d: Donnees5e, fiche: Fiche5e): VuePage {
  const classe = classeDe(p.choix, d)!;
  const pool = classe.skills.pool[0] === '*' ? COMPETENCES : classe.skills.pool;
  return {
    titre: 'Tes compétences',
    intro: `Une compétence maîtrisée ajoute ton bonus de maîtrise (${signe(fiche.maitrise)}) aux dés quand tu l’utilises. Ta classe t’en laisse choisir ${classe.skills.n} dans sa liste ; celles que ton historique ou ton espèce donnent déjà sont grisées.`,
    blocs: [
      {
        type: 'choixMultiple',
        cle: 'competences',
        titre: `Compétences de ${classe.name.toLowerCase()}`,
        valeurs: p.choix.competences,
        max: classe.skills.n,
        options: pool.map((s) => {
          const source = fiche.competences[s as CodeCompetence]?.maitrise;
          return optionCompetence(s, source && source !== 'classe' ? source : undefined);
        }),
      },
    ],
  };
}

// --- 7. Options (classe, sous-classe, contenu perso) -----------------------------------------------------------------
function etapeOptions(p: Personnage5e, d: Donnees5e): VuePage {
  const blocs = choixDeClasse(p.choix, d).map((c): BlocVue => {
    const pris = p.choix.choixAptitudes[c.cle] ?? [];
    const options = c.options.map((id) => ({
      valeur: id,
      libelle: nomDe(d, id),
      ...marquePerso(d, id),
    }));
    const titre = `${nomDe(d, c.aptitude)} (niveau ${c.niveau})`;
    const sousBlocs: BlocVue[] = [
      c.n === 1
        ? {
            type: 'choixUnique',
            cle: `choixAptitudes.${c.cle}`,
            titre: 'Ton choix',
            options,
            valeur: pris[0] ?? null,
          }
        : {
            type: 'choixMultiple',
            cle: `choixAptitudes.${c.cle}`,
            titre: `${c.n} choix`,
            options,
            valeurs: pris,
            max: c.n,
          },
      ...(pris.length
        ? [{ type: 'elements', elements: pris.map((id) => element(d, id)) } satisfies BlocVue]
        : []),
    ];
    for (const option of pris) {
      const listeSorts = SORTS_MINEURS_D_OPTION[option];
      if (!listeSorts) continue;
      sousBlocs.push({
        type: 'choixMultiple',
        cle: `sortsAuChoix.${option}`,
        titre: `${nomDe(d, option)} : 2 sorts mineurs`,
        valeurs: p.choix.sortsAuChoix[option] ?? [],
        max: 2,
        options: Object.keys(d.sorts)
          .filter((id) => d.sorts[id]!.lvl === 0 && d.sorts[id]!.cls.includes(listeSorts))
          .sort(parNom(d))
          .map((id) => optionSort(d, id)),
      });
    }
    return { type: 'groupe', titre, blocs: sousBlocs };
  });
  for (const c of choixDApports(p, d)) {
    const pris = p.choix.choixAptitudes[c.cle] ?? [];
    const options = c.options.map((v) => ({ valeur: v, libelle: libelleApport(c.genre, v) }));
    const quoi =
      c.genre === 'caracteristique'
        ? '+1 à une caractéristique'
        : c.genre === 'expertise'
          ? pluriel(c.n, 'expertise')
          : pluriel(c.n, 'maîtrise');
    blocs.push({
      type: 'groupe',
      titre: `${nomDe(d, c.source)} : choisis ${quoi}`,
      blocs: [
        c.n === 1
          ? {
              type: 'choixUnique',
              cle: `choixAptitudes.${c.cle}`,
              titre: 'Ton choix',
              options,
              valeur: pris[0] ?? null,
            }
          : {
              type: 'choixMultiple',
              cle: `choixAptitudes.${c.cle}`,
              titre: `${c.n} choix`,
              options,
              valeurs: pris,
              max: c.n,
            },
      ],
    });
  }
  return {
    titre: 'Options',
    intro:
      'Certaines aptitudes de ta classe, de ta sous-classe ou de ton contenu perso te demandent un choix. Seules les options permises à ton niveau sont proposées.',
    blocs,
  };
}

/** Une option d'apport au choix, en clair (« Sagesse », « Athlétisme », « Armes de guerre »). */
function libelleApport(genre: string, valeur: string): string {
  if (genre === 'caracteristique') return NOM_CARAC[valeur as CodeCarac] ?? valeur;
  if (genre === 'competence' || genre === 'expertise')
    return NOM_COMPETENCE[valeur as CodeCompetence] ?? valeur;
  if (genre === 'sauvegarde') return `Sauvegardes de ${NOM_CARAC[valeur as CodeCarac] ?? valeur}`;
  if (genre === 'arme') return valeur === 'mar' ? 'Armes de guerre' : 'Armes courantes';
  if (genre === 'armure')
    return (
      {
        lgt: 'Armures légères',
        med: 'Armures intermédiaires',
        hvy: 'Armures lourdes',
        shl: 'Boucliers',
      }[valeur] ?? valeur
    );
  return valeur;
}

// --- 8. Équipement ------------------------------------------------------------------------
function descriptionOption(d: Donnees5e, option: Donnees5e['classes'][number]['equip'][number]) {
  const objets = option.items.map((x) => {
    const nom =
      'id' in x ? nomDe(d, x.id) : (NOM_OBJET_AU_CHOIX['focus' in x ? x.focus : x.key] ?? '');
    return x.n > 1 ? `${x.n} × ${nom}` : nom;
  });
  return [...objets, ...(option.gold ? [`${option.gold} po`] : [])].join(', ');
}

function etapeEquipement(p: Personnage5e, d: Donnees5e): VuePage {
  const classe = classeDe(p.choix, d)!;
  const historique = historiqueRetenu(p.choix, d);
  const lettre = (i: number) => `Option ${'ABC'[i]}`;
  const valeurDe = (v: number | 'or' | 'import' | null) => (v === null ? null : String(v));
  const blocs: BlocVue[] = [
    {
      type: 'choixUnique',
      cle: 'equipementClasse',
      titre: classe.name,
      valeur: valeurDe(p.choix.equipementClasse),
      options: [
        ...classe.equip.map((o, i) => ({
          valeur: String(i),
          libelle: lettre(i),
          detail: descriptionOption(d, o),
        })),
        {
          valeur: 'or',
          libelle: lettre(classe.equip.length),
          detail: `${classe.wealth} po pour acheter toi-même ton matériel.`,
        },
      ],
    },
  ];
  if (historique)
    blocs.push({
      type: 'choixUnique',
      cle: 'equipementHistorique',
      titre: historique.nom,
      valeur: valeurDe(p.choix.equipementHistorique),
      options: [
        ...(historique.donnees?.equip ?? []).map((o, i) => ({
          valeur: String(i),
          libelle: lettre(i),
          detail: descriptionOption(d, o),
        })),
        {
          valeur: 'or',
          libelle: historique.donnees ? lettre(historique.donnees.equip.length) : '50 po',
          detail: historique.donnees
            ? `${historique.donnees.wealth} po.`
            : 'Ajoute ensuite le matériel de ton livre dans « Mon personnage ».',
        },
      ],
    });
  else blocs.push({ type: 'paragraphe', ton: 'alerte', texte: 'Choisis d’abord un historique.' });
  return {
    titre: 'Ton équipement de départ',
    intro:
      'Ta classe et ton historique proposent chacun un lot de matériel, ou de l’or à la place. L’armure et les armes servent à calculer ta CA et tes attaques. Changer d’option remplace le lot dans ton inventaire.',
    blocs,
  };
}

// --- 9. Sorts -----------------------------------------------------------------------------
function etapeSorts(p: Personnage5e, d: Donnees5e, fiche: Fiche5e): VuePage {
  const classe = classeDe(p.choix, d)!;
  const incantation = fiche.incantation!;
  const toujours = new Set(fiche.sortsToujoursPrepares.map((s) => s.id));
  const liste = Object.keys(d.sorts)
    .filter((id) => d.sorts[id]!.cls.includes(classe.id))
    .sort(parNom(d));
  const comptes = sortsPreparesComptes(p, d, fiche);
  const blocs: BlocVue[] = [];
  if (fiche.sortsToujoursPrepares.length)
    blocs.push({
      type: 'elements',
      titre: 'Toujours préparés (ne comptent pas)',
      elements: fiche.sortsToujoursPrepares.map((s) => ({
        nom: nomDe(d, s.id),
        precision: s.source,
        ...(d.sorts[s.id]?.desc ? { html: d.sorts[s.id]!.desc } : {}),
        ...marquePerso(d, s.id),
      })),
    });
  if (incantation.sortsMineurs)
    blocs.push({
      type: 'choixMultiple',
      cle: 'sortsMineurs',
      titre: `Sorts mineurs (${p.choix.sortsMineurs.length} / ${incantation.sortsMineurs})`,
      valeurs: p.choix.sortsMineurs,
      max: incantation.sortsMineurs,
      options: liste.filter((id) => d.sorts[id]!.lvl === 0).map((id) => optionSort(d, id)),
    });
  blocs.push({
    type: 'paragraphe',
    texte: `Sorts préparés : ${comptes.length} / ${incantation.sortsPrepares}.`,
    ton: comptes.length > incantation.sortsPrepares ? 'alerte' : 'note',
  });
  for (let niveau = 1; niveau <= incantation.niveauMax; niveau++) {
    const duNiveau = liste.filter((id) => d.sorts[id]!.lvl === niveau && !toujours.has(id));
    const pris = comptes.filter((id) => d.sorts[id]!.lvl === niveau);
    blocs.push({
      type: 'choixMultiple',
      cle: `sortsPrepares.${niveau}`,
      titre: `Niveau ${niveau}`,
      valeurs: pris,
      // On peut encore cocher autant de sorts qu'il reste de place, tous niveaux confondus.
      max: Math.max(pris.length, pris.length + incantation.sortsPrepares - comptes.length),
      options: duNiveau.map((id) => optionSort(d, id)),
    });
  }
  return {
    titre: 'Tes sorts',
    intro: `Au niveau ${fiche.niveau}, tu as des emplacements jusqu’aux sorts de niveau ${incantation.niveauMax}. Tu prépares ${pluriel(incantation.sortsPrepares, 'sort')} de la liste de ta classe ; ceux que tes aptitudes rendent toujours préparés ne comptent pas.`,
    blocs,
  };
}

// --- 10. Finaliser ------------------------------------------------------------------------
function etapeFinaliser(p: Personnage5e, d: Donnees5e, fiche: Fiche5e): VuePage {
  const c = p.choix;
  const classe = classeDe(c, d);
  const sousClasse =
    c.sousClasse === PERSO
      ? c.sousClassePerso.nom || 'Sous-classe perso'
      : classe?.subclasses.find((s) => s.id === c.sousClasse)?.name;
  const espece = d.especes.find((e) => e.id === c.espece);
  const historique = historiqueRetenu(c, d);
  const competences = COMPETENCES.filter((s) => fiche.competences[s].maitrise).map(
    (s) => NOM_COMPETENCE[s],
  );
  return {
    titre: 'Dernière touche',
    intro: 'Donne un nom à ton personnage, puis vérifie le résumé. Tout reste modifiable ensuite.',
    blocs: [
      { type: 'texte', cle: 'nom', libelle: 'Nom du personnage', valeur: p.nom },
      {
        type: 'liste',
        cle: 'alignement',
        libelle: 'Alignement',
        valeur: c.alignement,
        options: ALIGNEMENTS.map((a) => ({ valeur: a, libelle: a })),
      },
      {
        type: 'texte',
        cle: 'apparence',
        libelle: 'Apparence et personnalité',
        valeur: c.apparence,
        multiligne: true,
      },
      { type: 'texte', cle: 'histoire', libelle: 'Histoire', valeur: c.histoire, multiligne: true },
      {
        type: 'definitions',
        titre: 'Résumé',
        lignes: [
          {
            terme: 'Classe',
            definition: classe
              ? `${classe.name} niveau ${fiche.niveau}${sousClasse ? ` · ${sousClasse}` : ''}`
              : '—',
          },
          {
            terme: 'Origine',
            definition: [espece?.name, historique?.nom].filter(Boolean).join(' · ') || '—',
          },
          {
            terme: 'Caractéristiques',
            definition: CODES_CARACS.map(
              (k) => `${ABREGE_CARAC[k]} ${fiche.caracteristiques[k].score}`,
            ).join(' · '),
          },
          { terme: 'Points de vie', definition: String(fiche.pvMax) },
          { terme: 'Classe d’armure', definition: String(fiche.ca) },
          { terme: 'Compétences', definition: competences.join(', ') || '—' },
          {
            terme: 'Aptitudes',
            definition: fiche.aptitudes.map((a) => a.nom).join(', ') || '—',
          },
        ],
      },
    ],
  };
}

/** Contenu d'une étape de l'assistant. */
export function vueEtape(p: Personnage5e, d: Donnees5e, etapeId: string): VuePage {
  const fiche = calculerFiche(p, d);
  switch (etapeId) {
    case 'sous-classe':
      return etapeSousClasse(p, d);
    case 'historique':
      return etapeHistorique(p, d);
    case 'espece':
      return etapeEspece(p, d, fiche);
    case 'caracteristiques':
      return etapeCaracteristiques(p, d, fiche);
    case 'competences':
      return etapeCompetences(p, d, fiche);
    case 'options':
      return etapeOptions(p, d);
    case 'equipement':
      return etapeEquipement(p, d);
    case 'sorts':
      return etapeSorts(p, d, fiche);
    case 'finaliser':
      return etapeFinaliser(p, d, fiche);
    default:
      return etapeClasse(p, d);
  }
}

/** Le texte d'une aptitude saisie, en HTML échappé. */
export const htmlPerso = (texte: string) => (texte.trim() ? texteEnHtml(texte) : undefined);
