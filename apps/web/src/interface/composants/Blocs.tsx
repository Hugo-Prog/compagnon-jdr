import { useId, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import type {
  Action,
  BlocVue,
  ElementVue,
  OptionVue,
  SortVue,
  ValeurAction,
} from '@compagnon/moteur';
import { fr } from '../i18n/fr.ts';
import { BoutonJet } from './Jets.tsx';
import styles from './Blocs.module.css';

interface Props {
  readonly blocs: readonly BlocVue[];
  /** Appelé quand l'utilisateur se sert d'un contrôle. */
  readonly surAction: (action: Action) => void;
}

/**
 * Dessine les blocs qu'un système décrit (`BlocVue`) : l'écran ne sait rien du système.
 * Chaque contrôle renvoie une action (sa clé et sa nouvelle valeur), que le système applique.
 */
export function Blocs({ blocs, surAction }: Props) {
  return (
    <>
      {blocs.map((bloc, i) => (
        <Bloc key={cleDe(bloc, i)} bloc={bloc} surAction={surAction} />
      ))}
    </>
  );
}

const cleDe = (bloc: BlocVue, i: number) => `${i}-${bloc.type}-${'cle' in bloc ? bloc.cle : ''}`;

function Badges({
  perso,
  pack,
  vo,
  etiquettes,
}: {
  perso?: boolean;
  /** Nom du pack perso, ajouté au badge « perso ». */
  pack?: string;
  vo?: boolean;
  etiquettes?: readonly string[];
}) {
  if (!perso && !vo && !etiquettes?.length) return null;
  return (
    <span className={styles.badges}>
      {etiquettes?.map((e) => (
        <span key={e} className={styles.badge}>
          {e}
        </span>
      ))}
      {perso && (
        <span
          className={`${styles.badge} ${styles.badgePerso}`}
          title={pack ? fr.blocs.persoDuPack(pack) : undefined}
        >
          {fr.blocs.perso}
          {pack && <span className={styles.horsEcran}> : {pack}</span>}
        </span>
      )}
      {vo && (
        <span className={styles.badge} title={fr.blocs.voTitre}>
          {fr.blocs.vo}
        </span>
      )}
    </span>
  );
}

function Element({ element }: { element: ElementVue }) {
  const entete = (
    <>
      <span className={styles.nomElement}>{element.nom}</span>
      {element.precision && <span className={styles.precision}>{element.precision}</span>}
      <Badges perso={element.perso} pack={element.pack} vo={element.vo} />
    </>
  );
  if (!element.html) return <li className={styles.element}>{entete}</li>;
  return (
    <li className={styles.element}>
      <details>
        <summary>{entete}</summary>
        {/* Texte fourni par le pack : ses données, ou du texte de l'utilisateur déjà échappé. */}
        <div className={styles.texteRegles} dangerouslySetInnerHTML={{ __html: element.html }} />
        {element.perso && element.pack && (
          <p className={styles.source}>{fr.blocs.sourcePack(element.pack)}</p>
        )}
      </details>
    </li>
  );
}

/** Une liste déroulante, ses options regroupées par `groupe`. */
function Options({ options }: { options: readonly OptionVue[] }) {
  const groupes = new Map<string, OptionVue[]>();
  for (const o of options) groupes.set(o.groupe ?? '', [...(groupes.get(o.groupe ?? '') ?? []), o]);
  const rendre = (o: OptionVue) => (
    <option key={o.valeur} value={o.valeur} disabled={o.desactivee}>
      {o.libelle}
      {o.detail ? ` (${o.detail})` : ''}
      {o.perso ? ` (${fr.blocs.perso})` : ''}
    </option>
  );
  return (
    <>
      {[...groupes].map(([groupe, liste]) =>
        groupe ? (
          <optgroup key={groupe} label={groupe}>
            {liste.map(rendre)}
          </optgroup>
        ) : (
          liste.map(rendre)
        ),
      )}
    </>
  );
}

/** Un nombre à saisir, puis un bouton par action (Dégâts, Soins…) ; le champ se vide ensuite. */
function Saisie({
  bloc,
  surAction,
}: {
  bloc: Extract<BlocVue, { type: 'saisie' }>;
  surAction: (a: Action) => void;
}) {
  const [saisie, setSaisie] = useState('');
  const n = Number.parseInt(saisie, 10);
  const valide = Number.isFinite(n) && n >= bloc.min && n <= bloc.max;
  const tons = {
    principal: styles.boutonPrincipal,
    danger: styles.boutonDanger,
    succes: styles.boutonSucces,
  };
  return (
    <div className={styles.saisie}>
      <label className={styles.champ}>
        <span className={styles.libelle}>{bloc.libelle}</span>
        <input
          type="number"
          inputMode="numeric"
          min={bloc.min}
          max={bloc.max}
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
        />
      </label>
      <div className={styles.boutonsSaisie}>
        {bloc.boutons.map((b) => (
          <button
            key={b.cle}
            type="button"
            className={`${styles.bouton} ${b.ton ? tons[b.ton] : ''}`}
            disabled={!valide}
            onClick={() => {
              surAction({ cle: b.cle, valeur: n });
              setSaisie('');
            }}
          >
            {b.libelle}
          </button>
        ))}
      </div>
      {bloc.indication && <p className={styles.note}>{bloc.indication}</p>}
    </div>
  );
}

/** Des cases en série : cocher la case n coche les n premières ; recliquer la dernière la décoche. */
function Cases({
  bloc,
  surAction,
}: {
  bloc: Extract<BlocVue, { type: 'cases' }>;
  surAction: (a: Action) => void;
}) {
  return (
    <div className={styles.ligneCases} role="group" aria-label={bloc.libelle}>
      <span className={styles.nomCases}>
        {bloc.libelle}
        {bloc.detail && <small>{bloc.detail}</small>}
      </span>
      <span className={styles.casesSerie}>
        {Array.from({ length: bloc.max }, (_, i) => {
          const cochee = i < bloc.valeur;
          return (
            <input
              key={i}
              type="checkbox"
              className={styles.caseSerie}
              checked={cochee}
              aria-label={fr.blocs.caseNumero(bloc.libelle, i + 1, bloc.max)}
              onChange={() =>
                surAction({ cle: bloc.cle, valeur: cochee && i + 1 === bloc.valeur ? i : i + 1 })
              }
            />
          );
        })}
      </span>
    </div>
  );
}

/** Un bouton qui demande confirmation : un premier clic montre ce qui va changer. */
function BoutonConfirme({
  bloc,
  surAction,
}: {
  bloc: Extract<BlocVue, { type: 'bouton' }>;
  surAction: (a: Action) => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  const classe = `${styles.bouton} ${bloc.principal ? styles.boutonPrincipal : ''} ${bloc.danger ? styles.boutonDanger : ''}`;
  if (!ouvert)
    return (
      <button
        type="button"
        className={classe}
        aria-label={bloc.libelleAccessible}
        onClick={() => setOuvert(true)}
      >
        {bloc.libelle}
      </button>
    );
  return (
    <div className={styles.confirmation} role="alertdialog" aria-label={bloc.libelle}>
      <p>{bloc.confirmation}</p>
      <div className={styles.enLigne}>
        <button
          type="button"
          className={`${styles.bouton} ${styles.boutonPrincipal}`}
          onClick={() => {
            surAction({ cle: bloc.cle, valeur: bloc.valeur ?? true });
            setOuvert(false);
          }}
        >
          {fr.blocs.confirmer(bloc.libelle)}
        </button>
        <button type="button" className={styles.bouton} onClick={() => setOuvert(false)}>
          {fr.blocs.annuler}
        </button>
      </div>
    </div>
  );
}

/** Un nombre saisi au clavier : la valeur n'est envoyée que lorsqu'elle est un entier valide. */
function ChampNombre({
  bloc,
  surAction,
  compact,
}: {
  bloc: Extract<BlocVue, { type: 'nombre' }>;
  surAction: (a: Action) => void;
  compact: boolean;
}) {
  const [saisie, setSaisie] = useState(String(bloc.valeur));
  const [precedente, setPrecedente] = useState(bloc.valeur);
  // La valeur a changé ailleurs (bouton, autre écran) : le champ la reprend.
  if (precedente !== bloc.valeur) {
    setPrecedente(bloc.valeur);
    setSaisie(String(bloc.valeur));
  }
  const envoyer = (valeur: number) =>
    surAction({ cle: bloc.cle, valeur: Math.min(bloc.max, Math.max(bloc.min, valeur)) });

  if (bloc.boutons)
    return (
      <span className={styles.compteur} role="group" aria-label={bloc.libelle}>
        {!compact && <span className={styles.libelle}>{bloc.libelle}</span>}
        <button
          type="button"
          className={styles.pas}
          aria-label={fr.blocs.moins(bloc.libelle)}
          disabled={bloc.valeur <= bloc.min}
          onClick={() => envoyer(bloc.valeur - 1)}
        >
          −
        </button>
        <span className={styles.valeur}>{bloc.valeur}</span>
        <button
          type="button"
          className={styles.pas}
          aria-label={fr.blocs.plus(bloc.libelle)}
          disabled={bloc.valeur >= bloc.max}
          onClick={() => envoyer(bloc.valeur + 1)}
        >
          +
        </button>
      </span>
    );
  const champ = (
    <input
      type="number"
      inputMode="numeric"
      min={bloc.min}
      max={bloc.max}
      value={saisie}
      {...(compact ? { 'aria-label': bloc.libelle } : {})}
      onChange={(e) => {
        setSaisie(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value.trim() !== '' && Number.isInteger(n)) envoyer(n);
      }}
    />
  );
  return compact ? (
    champ
  ) : (
    <label className={styles.champ}>
      <span className={styles.libelle}>{bloc.libelle}</span>
      {champ}
    </label>
  );
}

function ChampAjout({
  bloc,
  surAction,
}: {
  bloc: Extract<BlocVue, { type: 'ajout' }>;
  surAction: (a: Action) => void;
}) {
  const [saisie, setSaisie] = useState('');
  const envoyer = (e: FormEvent) => {
    e.preventDefault();
    if (!saisie.trim()) return;
    surAction({ cle: bloc.cle, valeur: saisie });
    setSaisie('');
  };
  return (
    <form className={styles.ajout} onSubmit={envoyer}>
      <label className={styles.champ}>
        <span className={styles.libelle}>{bloc.libelle}</span>
        <input
          value={saisie}
          placeholder={bloc.indication}
          autoComplete="off"
          onChange={(e) => setSaisie(e.target.value)}
        />
      </label>
      <button type="submit" className={styles.bouton}>
        {bloc.bouton}
      </button>
    </form>
  );
}

/** Une ligne du tableau des sorts, et son détail qui se déplie en dessous. */
function LigneSort({ sort, surAction }: { sort: SortVue; surAction: (a: Action) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const idDetail = useId();
  const { universId } = useParams();
  const etiquettes: { lettre: string; titre: string }[] = [
    ...(sort.concentration ? [{ lettre: 'C', titre: fr.blocs.concentration }] : []),
    ...(sort.rituel ? [{ lettre: 'R', titre: fr.blocs.rituel }] : []),
    ...(sort.materiel ? [{ lettre: 'M', titre: fr.blocs.materiel }] : []),
  ];
  return (
    <>
      <tr className={ouvert ? styles.sortOuvert : undefined}>
        <td className={styles.nombreCellule}>{sort.niveau}</td>
        <td>
          <button
            type="button"
            className={styles.nomSort}
            aria-expanded={ouvert}
            aria-controls={idDetail}
            onClick={() => setOuvert(!ouvert)}
          >
            <span className={styles.chevron} aria-hidden="true">
              {ouvert ? '▾' : '▸'}
            </span>
            {sort.nom}
          </button>
          <Badges perso={sort.perso} pack={sort.pack} vo={sort.vo} />
        </td>
        <td>{sort.temps}</td>
        <td>{sort.portee}</td>
        <td className={styles.lettres}>
          {etiquettes.map((e) => (
            <abbr key={e.lettre} className={styles.lettre} title={e.titre}>
              {e.lettre}
            </abbr>
          ))}
        </td>
        <td className={styles.douce}>{sort.notes}</td>
      </tr>
      <tr id={idDetail} className={styles.detailSort} hidden={!ouvert}>
        <td colSpan={6}>
          {sort.details && sort.details.length > 0 && (
            <dl className={styles.detailsSort}>
              {sort.details.map((l) => (
                <div key={l.terme}>
                  <dt>{l.terme}</dt>
                  <dd>{l.definition}</dd>
                </div>
              ))}
            </dl>
          )}
          {sort.html ? (
            <div className={styles.texteRegles} dangerouslySetInnerHTML={{ __html: sort.html }} />
          ) : (
            <p className={styles.note}>{fr.blocs.sansTexte}</p>
          )}
          {sort.perso && sort.pack && (
            <p className={styles.source}>{fr.blocs.sourcePack(sort.pack)}</p>
          )}
          {(sort.actions?.length || (sort.entreeCompendium && universId)) && (
            <div className={styles.actionsSort}>
              {sort.actions && <Blocs blocs={sort.actions} surAction={surAction} />}
              {sort.entreeCompendium && universId && (
                <Link
                  className={styles.lienDiscret}
                  to={`/univers/${universId}/compendium?entree=${encodeURIComponent(sort.entreeCompendium)}`}
                >
                  {fr.blocs.ouvrirCompendium}
                </Link>
              )}
            </div>
          )}
        </td>
      </tr>
    </>
  );
}

function Bloc({
  bloc,
  surAction,
  compact = false,
}: {
  bloc: BlocVue;
  surAction: (a: Action) => void;
  /** Dans une cellule de tableau : pas de libellé visible, il sert de nom accessible. */
  compact?: boolean;
}) {
  const id = useId();
  const envoyer = (cle: string, valeur: ValeurAction) => surAction({ cle, valeur });

  switch (bloc.type) {
    case 'titre':
      return (
        <h3 className={styles.titre}>
          {bloc.texte}
          {bloc.detail && <span className={styles.titreDetail}>{bloc.detail}</span>}
        </h3>
      );

    case 'identite':
      return (
        <dl className={styles.identite}>
          {bloc.champs.map((c) => (
            <div key={c.libelle} className={styles.champIdentite}>
              <dt>{c.libelle}</dt>
              <dd>{c.valeur || '—'}</dd>
            </div>
          ))}
        </dl>
      );

    case 'caracteristique':
      return (
        <section className={styles.carac} aria-labelledby={id}>
          <h3 id={id} className={styles.caracTete}>
            <span className={styles.caracMod}>{bloc.mod}</span>
            <span className={styles.caracNom}>{bloc.nom}</span>
            <span className={styles.caracScore}>
              <span className={styles.horsEcran}>{fr.blocs.valeurCarac} </span>
              {bloc.score}
            </span>
          </h3>
          <ul className={styles.caracLignes}>
            {bloc.lignes.map((l) => (
              <li
                key={l.libelle}
                className={`${styles.caracLigne} ${l.sauvegarde ? styles.caracSauvegarde : ''}`}
              >
                <span
                  className={`${styles.point} ${l.maitrise ? styles.pointPlein : ''} ${l.maitrise === 'expertise' ? styles.pointExpertise : ''}`}
                  role="img"
                  aria-label={
                    l.maitrise === 'expertise'
                      ? fr.blocs.expertise
                      : l.maitrise
                        ? fr.blocs.maitrisee
                        : fr.blocs.nonMaitrisee
                  }
                />
                <span className={styles.caracLibelle}>{l.libelle}</span>
                <span className={styles.caracBonus}>{l.bonus}</span>
              </li>
            ))}
          </ul>
        </section>
      );

    case 'encadres':
      return (
        <dl className={styles.encadres}>
          {bloc.elements.map((e) => (
            <div
              key={e.libelle}
              className={`${styles.encadre} ${e.large ? styles.encadreLarge : ''}`}
            >
              <dt>{e.libelle}</dt>
              <dd>
                <span
                  className={`${styles.encadreValeur} ${e.valeur.length > 4 ? styles.encadreValeurLongue : ''}`}
                >
                  {e.valeur}
                </span>
                {e.sur && <span className={styles.encadreSur}> / {e.sur}</span>}
                {e.detail && <span className={styles.encadreDetail}>{e.detail}</span>}
                {e.lignes?.map((l) => (
                  <span key={l} className={styles.encadreLigne}>
                    {l}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      );

    case 'colonnes':
      return (
        <div className={styles.colonnes}>
          {bloc.colonnes.map((colonne, i) => (
            <div key={i} className={styles.colonne}>
              <Blocs blocs={colonne} surAction={surAction} />
            </div>
          ))}
        </div>
      );

    case 'sorts':
      return (
        <section className={styles.section} aria-labelledby={bloc.titre ? id : undefined}>
          {bloc.titre && (
            <h3 id={id} className={styles.titre}>
              {bloc.titre}
              {bloc.detail && <span className={styles.titreDetail}>{bloc.detail}</span>}
            </h3>
          )}
          {bloc.sorts.length === 0 ? (
            <p className={styles.note}>{fr.blocs.aucunSort}</p>
          ) : (
            <div className={styles.defilement}>
              <table className={`${styles.tableau} ${styles.tableauSorts}`}>
                <thead>
                  <tr>
                    <th scope="col">{fr.blocs.colonnesSorts.niveau}</th>
                    <th scope="col">{fr.blocs.colonnesSorts.nom}</th>
                    <th scope="col">{fr.blocs.colonnesSorts.temps}</th>
                    <th scope="col">{fr.blocs.colonnesSorts.portee}</th>
                    <th scope="col" className={styles.lettres}>
                      <abbr title={fr.blocs.colonnesSorts.crmTitre}>C · R · M</abbr>
                    </th>
                    <th scope="col">{fr.blocs.colonnesSorts.notes}</th>
                  </tr>
                </thead>
                <tbody>
                  {bloc.sorts.map((sort, i) => (
                    <LigneSort key={`${i}-${sort.nom}`} sort={sort} surAction={surAction} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      );

    case 'paragraphe':
      return (
        <p
          className={
            bloc.ton === 'alerte'
              ? styles.alerte
              : bloc.ton === 'note'
                ? styles.note
                : styles.paragraphe
          }
        >
          {bloc.texte}
        </p>
      );

    case 'definitions':
      return (
        <section className={styles.section} aria-labelledby={bloc.titre ? id : undefined}>
          {bloc.titre && (
            <h3 id={id} className={styles.titre}>
              {bloc.titre}
            </h3>
          )}
          <dl className={styles.definitions}>
            {bloc.lignes.map((l) => (
              <div key={l.terme} className={styles.definition}>
                <dt>{l.terme}</dt>
                <dd>{l.definition}</dd>
              </div>
            ))}
          </dl>
        </section>
      );

    case 'elements':
      return (
        <section className={styles.section} aria-labelledby={bloc.titre ? id : undefined}>
          {bloc.titre && (
            <h3 id={id} className={styles.titre}>
              {bloc.titre}
            </h3>
          )}
          <ul className={`${styles.elements} ${bloc.compact ? styles.elementsCompacts : ''}`}>
            {bloc.elements.map((e, i) => (
              <Element key={`${i}-${e.nom}`} element={e} />
            ))}
          </ul>
        </section>
      );

    case 'choixUnique':
      return (
        <fieldset className={styles.choix}>
          <legend className={styles.legende}>{bloc.titre}</legend>
          <div className={styles.cartes}>
            {bloc.options.map((o) => {
              const retenue = bloc.valeur === o.valeur;
              return (
                <button
                  key={o.valeur}
                  type="button"
                  aria-pressed={retenue}
                  disabled={o.desactivee}
                  className={`${styles.carte} ${retenue ? styles.carteRetenue : ''}`}
                  onClick={() => envoyer(bloc.cle, o.valeur)}
                >
                  <span className={styles.nomCarte}>{o.libelle}</span>
                  {o.detail && <span className={styles.detail}>{o.detail}</span>}
                  <Badges perso={o.perso} pack={o.pack} etiquettes={o.etiquettes} />
                </button>
              );
            })}
          </div>
        </fieldset>
      );

    case 'choixMultiple': {
      const plein = bloc.valeurs.length >= bloc.max;
      return (
        <fieldset className={styles.choix}>
          <legend className={styles.legende}>{bloc.titre}</legend>
          <p className={styles.note}>{fr.blocs.compte(bloc.valeurs.length, bloc.max)}</p>
          <div className={styles.cases}>
            {bloc.options.map((o) => {
              const cochee = bloc.valeurs.includes(o.valeur);
              return (
                <label key={o.valeur} className={styles.caseOption}>
                  <input
                    type="checkbox"
                    checked={cochee}
                    disabled={!cochee && (o.desactivee || plein)}
                    onChange={() =>
                      envoyer(
                        bloc.cle,
                        cochee
                          ? bloc.valeurs.filter((v) => v !== o.valeur)
                          : [...bloc.valeurs, o.valeur],
                      )
                    }
                  />
                  <span>
                    {o.libelle}
                    {o.detail && <small className={styles.detail}> {o.detail}</small>}
                    <Badges perso={o.perso} pack={o.pack} etiquettes={o.etiquettes} />
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      );
    }

    case 'liste': {
      const select = (
        <select
          value={bloc.valeur}
          {...(compact ? { 'aria-label': bloc.libelle } : {})}
          onChange={(e) => envoyer(bloc.cle, e.target.value)}
        >
          <option value="">{fr.blocs.aucun}</option>
          <Options options={bloc.options} />
        </select>
      );
      return compact ? (
        select
      ) : (
        <label className={styles.champ}>
          <span className={styles.libelle}>{bloc.libelle}</span>
          {select}
        </label>
      );
    }

    case 'nombre':
      return <ChampNombre bloc={bloc} surAction={surAction} compact={compact} />;

    case 'case':
      return (
        <label className={styles.caseSeule}>
          <input
            type="checkbox"
            checked={bloc.valeur}
            {...(compact ? { 'aria-label': bloc.libelle } : {})}
            onChange={(e) => envoyer(bloc.cle, e.target.checked)}
          />
          {!compact && <span>{bloc.libelle}</span>}
        </label>
      );

    case 'texte':
      return (
        <label className={styles.champ}>
          <span className={styles.libelle}>{bloc.libelle}</span>
          {bloc.multiligne ? (
            <textarea
              value={bloc.valeur}
              placeholder={bloc.indication}
              rows={4}
              onChange={(e) => envoyer(bloc.cle, e.target.value)}
            />
          ) : (
            <input
              value={bloc.valeur}
              placeholder={bloc.indication}
              autoComplete="off"
              onChange={(e) => envoyer(bloc.cle, e.target.value)}
            />
          )}
        </label>
      );

    case 'ajout':
      return <ChampAjout bloc={bloc} surAction={surAction} />;

    case 'bouton':
      if (bloc.confirmation) return <BoutonConfirme bloc={bloc} surAction={surAction} />;
      return (
        <button
          type="button"
          className={`${styles.bouton} ${bloc.principal ? styles.boutonPrincipal : ''} ${bloc.danger ? styles.boutonDanger : ''}`}
          aria-label={bloc.libelleAccessible}
          onClick={() => envoyer(bloc.cle, bloc.valeur ?? true)}
        >
          {bloc.libelle}
        </button>
      );

    case 'jauge': {
      const part = bloc.max > 0 ? Math.round((100 * bloc.valeur) / bloc.max) : 0;
      return (
        <div className={styles.jauge}>
          <div className={styles.jaugeChiffres}>
            <span
              className={styles.jaugeValeur}
              aria-label={`${bloc.libelle} : ${bloc.valeur} sur ${bloc.max}`}
            >
              {bloc.valeur}
            </span>
            <span className={styles.jaugeMax} aria-hidden="true">
              / {bloc.max}
            </span>
            {bloc.detail && <span className={styles.jaugeDetail}>{bloc.detail}</span>}
          </div>
          <div className={styles.jaugeBarre} aria-hidden="true">
            <span
              className={part <= 25 ? styles.jaugeBasse : undefined}
              style={{ width: `${part}%` }}
            />
          </div>
        </div>
      );
    }

    case 'saisie':
      return <Saisie bloc={bloc} surAction={surAction} />;

    case 'chiffres':
      return (
        <dl className={styles.chiffres}>
          {bloc.elements.map((e) => (
            <div key={e.libelle} className={styles.chiffre}>
              <dd>{e.valeur}</dd>
              <dt>{e.libelle}</dt>
            </div>
          ))}
        </dl>
      );

    case 'cases':
      return <Cases bloc={bloc} surAction={surAction} />;

    case 'jet':
      return <BoutonJet libelle={bloc.libelle} formule={bloc.formule} d20={bloc.d20 ?? false} />;

    case 'groupe':
      return (
        <section
          className={bloc.titre ? styles.groupe : styles.sousGroupe}
          aria-labelledby={bloc.titre ? id : undefined}
        >
          {bloc.titre && (
            <h3 id={id} className={styles.titre}>
              {bloc.titre}
            </h3>
          )}
          <div className={bloc.enLigne ? styles.enLigne : styles.empile}>
            <Blocs blocs={bloc.blocs} surAction={surAction} />
          </div>
        </section>
      );

    case 'tableau':
      return (
        <section className={styles.section} aria-labelledby={bloc.titre ? id : undefined}>
          {bloc.titre && (
            <h3 id={id} className={styles.titre}>
              {bloc.titre}
            </h3>
          )}
          <div className={styles.defilement}>
            <table className={styles.tableau}>
              <thead>
                <tr>
                  {bloc.entetes.map((e, i) => (
                    <th key={`${i}-${e}`} scope="col">
                      {e}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bloc.lignes.map((ligne, i) => (
                  <tr key={i}>
                    {ligne.map((cellule, j) => (
                      <td key={j}>
                        {typeof cellule === 'string' ? (
                          cellule
                        ) : (
                          <Bloc bloc={cellule} surAction={surAction} compact />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      );
  }
}
