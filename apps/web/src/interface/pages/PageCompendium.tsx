import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { EntreeCompendium } from '@compagnon/moteur';
import { cleEntree, type CompendiumOuvert } from '../../application/cas-usage/compendium.ts';
import { Gabarit } from '../composants/Gabarit.tsx';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './PageCompendium.module.css';
import pages from './pages.module.css';

/** Nombre de résultats affichés à la fois : au-delà, on invite à affiner. */
const RESULTATS_MAX = 100;

/** Clé, parmi les filtres retenus, de la famille choisie. */
const CLE_FAMILLE = '_famille';

function Badges({ entree }: { entree: EntreeCompendium }) {
  return (
    <>
      {entree.perso && (
        <span
          className={styles.badge}
          title={entree.pack ? fr.blocs.persoDuPack(entree.pack) : undefined}
        >
          {fr.blocs.perso}
          {entree.pack && <span className={styles.horsEcran}> : {entree.pack}</span>}
        </span>
      )}
      {entree.vo && (
        <span className={`${styles.badge} ${styles.badgeVo}`} title={fr.blocs.voTitre}>
          {fr.blocs.vo}
        </span>
      )}
    </>
  );
}

/** La fiche d'une entrée : résumé, caractéristiques et texte de règles. */
function Fiche({ entree, fermer }: { entree: EntreeCompendium; fermer: () => void }) {
  return (
    <article className={styles.fiche} aria-labelledby="fiche-compendium">
      <button type="button" className={styles.retour} onClick={fermer}>
        {fr.compendium.retourResultats}
      </button>
      <h2 id="fiche-compendium" className={styles.nomFiche}>
        {entree.nom} <Badges entree={entree} />
      </h2>
      {entree.resume && <p className={styles.resumeFiche}>{entree.resume}</p>}
      {entree.details.length > 0 && (
        <dl className={styles.details}>
          {entree.details.map((d) => (
            <div key={d.terme} className={styles.detail}>
              <dt>{d.terme}</dt>
              <dd>{d.definition}</dd>
            </div>
          ))}
        </dl>
      )}
      {entree.html ? (
        // Texte fourni par le pack : ses données, ou du texte de l'utilisateur déjà échappé.
        <div className={styles.texte} dangerouslySetInnerHTML={{ __html: entree.html }} />
      ) : (
        <p className={styles.sansTexte}>{fr.compendium.sansTexte}</p>
      )}
      {entree.perso && entree.pack && (
        <p className={styles.source}>{fr.blocs.sourcePack(entree.pack)}</p>
      )}
    </article>
  );
}

/** Le compendium d'un univers : chercher, filtrer, lire. Tout marche hors ligne. */
export function PageCompendium() {
  const univers = useUniversCourant();
  const { compendium: services } = useServices();
  const [params, setParams] = useSearchParams();
  const [ouvert, setOuvert] = useState<CompendiumOuvert | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [texte, setTexte] = useState('');
  const universId = univers?.id;
  const [choix, setChoix] = useState<Readonly<Record<string, string>>>(() =>
    universId && services ? services.filtresRetenus(universId) : {},
  );

  useEffect(() => {
    if (!universId || !services) return;
    let actif = true;
    void services.ouvrir(universId).then((resultat) => {
      if (!actif) return;
      if (resultat.ok) setOuvert(resultat.valeur);
      else setErreur(resultat.erreur);
    });
    return () => {
      actif = false;
    };
  }, [services, universId]);

  const famille = choix[CLE_FAMILLE] || null;
  const resultats = useMemo(
    () => ouvert?.chercher({ texte, famille, filtres: choix }) ?? [],
    [ouvert, texte, famille, choix],
  );

  if (!univers) return <PageIntrouvable />;
  const retour = (
    <p>
      <Link className={pages.lien} to={`/univers/${univers.id}/joueur`}>
        {fr.compendium.retour}
      </Link>
    </p>
  );
  if (!services?.propose(univers.id))
    return (
      <Gabarit univers={univers} role="joueur">
        <h1 className={pages.titre}>{fr.compendium.titre}</h1>
        <p className={pages.intro}>{fr.compendium.indisponible}</p>
        {retour}
      </Gabarit>
    );

  const changerChoix = (cle: string, valeur: string) => {
    const nouveau = { ...choix, [cle]: valeur };
    setChoix(nouveau);
    services.retenirFiltres(univers.id, nouveau);
  };
  const choisie = params.get('entree') ? ouvert?.entree(params.get('entree')!) : undefined;
  const ouvrir = (id: string | null) =>
    setParams(
      (p) => {
        const suivants = new URLSearchParams(p);
        if (id) suivants.set('entree', id);
        else suivants.delete('entree');
        return suivants;
      },
      { replace: true },
    );
  const filtres = ouvert?.compendium.filtres.filter((f) => f.famille === famille) ?? [];

  return (
    <Gabarit univers={univers} role="joueur">
      <h1 className={pages.titre}>{fr.compendium.titre}</h1>
      <p className={pages.intro}>{fr.compendium.intro}</p>
      {erreur && (
        <p role="alert" className={pages.erreur}>
          {erreur}
        </p>
      )}
      {!ouvert && !erreur && <p>{fr.compendium.chargement}</p>}
      {ouvert && (
        <div className={`${styles.colonnes} ${choisie ? styles.avecFiche : ''}`}>
          <div className={styles.recherche}>
            <label className={styles.champ}>
              <span className={styles.horsVue}>{fr.compendium.rechercher}</span>
              <input
                type="search"
                value={texte}
                placeholder={fr.compendium.rechercheAide}
                aria-label={fr.compendium.rechercher}
                onChange={(e) => setTexte(e.target.value)}
              />
            </label>
            <div className={styles.familles} role="group" aria-label={fr.compendium.familles}>
              {[{ id: '', libelle: fr.compendium.tout }, ...ouvert.compendium.familles].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={styles.famille}
                  aria-pressed={(famille ?? '') === f.id}
                  onClick={() => changerChoix(CLE_FAMILLE, f.id)}
                >
                  {f.libelle}
                </button>
              ))}
            </div>
            {filtres.length > 0 && (
              <div className={styles.filtres}>
                {filtres.map((f) => (
                  <label key={f.cle} className={styles.filtre}>
                    <span>{f.libelle}</span>
                    <select
                      value={choix[f.cle] ?? ''}
                      onChange={(e) => changerChoix(f.cle, e.target.value)}
                    >
                      <option value="">{fr.compendium.tous}</option>
                      {f.options.map((o) => (
                        <option key={o.valeur} value={o.valeur}>
                          {o.libelle}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            )}
            <p role="status" className={styles.compte}>
              {fr.compendium.resultats(resultats.length)}
            </p>
            {resultats.length === 0 ? (
              <p className={styles.sansTexte}>{fr.compendium.aucun}</p>
            ) : (
              <ul className={styles.liste} aria-label={fr.compendium.titreResultats}>
                {resultats.slice(0, RESULTATS_MAX).map((e) => (
                  <li key={cleEntree(e)}>
                    <button
                      type="button"
                      className={styles.ligne}
                      aria-current={
                        choisie && cleEntree(choisie) === cleEntree(e) ? 'true' : undefined
                      }
                      onClick={() => ouvrir(cleEntree(e))}
                    >
                      <span className={styles.nom}>{e.nom}</span>
                      <span className={styles.resume}>{e.resume}</span>
                      <span className={styles.badges}>
                        <Badges entree={e} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {resultats.length > RESULTATS_MAX && (
              <p className={styles.sansTexte}>{fr.compendium.affiner(RESULTATS_MAX)}</p>
            )}
          </div>
          {choisie ? (
            <Fiche entree={choisie} fermer={() => ouvrir(null)} />
          ) : (
            <p className={styles.invite}>{fr.compendium.choisir}</p>
          )}
        </div>
      )}
      {retour}
    </Gabarit>
  );
}
