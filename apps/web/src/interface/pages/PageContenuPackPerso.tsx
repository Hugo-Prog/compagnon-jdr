import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { ElementPackPerso } from '@compagnon/moteur';
import type { PackPersoInstalle } from '../../application/cas-usage/packs-perso.ts';
import { Gabarit } from '../composants/Gabarit.tsx';
import blocs from '../composants/Blocs.module.css';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

/**
 * Le texte écrit par l'utilisateur : une ligne vide sépare deux paragraphes, un retour
 * simple passe à la ligne. Rendu comme du texte (jamais du HTML) : rien ne s'interprète.
 */
function TexteBrut({ texte }: { texte: string }) {
  const paragraphes = texte
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <>
      {paragraphes.map((paragraphe, i) => (
        <p key={i}>
          {paragraphe.split('\n').map((ligne, j) => (
            <Fragment key={j}>
              {j > 0 && <br />}
              {ligne}
            </Fragment>
          ))}
        </p>
      ))}
    </>
  );
}

/** Minuscules, sans accents : « Évocation » se trouve en tapant « evoc ». */
const normaliser = (texte: string) =>
  texte
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Regroupe les éléments par famille, dans l'ordre où le pack les donne. */
function parFamille(elements: readonly ElementPackPerso[]) {
  const familles = new Map<string, ElementPackPerso[]>();
  for (const e of elements) {
    const liste = familles.get(e.famille) ?? [];
    liste.push(e);
    familles.set(e.famille, liste);
  }
  return [...familles];
}

/** Un élément dépliable, avec la saisie de son texte quand le système l'accepte. */
function Element({
  element,
  colle,
  accepteTextes,
  enregistrer,
}: {
  element: ElementPackPerso;
  colle: boolean;
  accepteTextes: boolean;
  /** Enregistre le texte collé (vide : revient au texte du fichier). */
  enregistrer: (texte: string) => Promise<boolean>;
}) {
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const sansTexte = !element.texte.trim();
  const idChamp = `texte-${element.id}`;

  const valider = async (texte: string) => {
    if (await enregistrer(texte)) setBrouillon(null);
  };

  return (
    <li className={blocs.element}>
      <details>
        <summary>
          <span className={blocs.nomElement}>{element.nom}</span>
          {colle && (
            <>
              {' '}
              <span className={styles.badge}>{fr.packsPerso.badgeTexteColle}</span>
            </>
          )}
          {sansTexte && (
            <>
              {' '}
              <span className={`${styles.badge} ${styles.badgeAccent}`}>
                {fr.packsPerso.badgeSansTexte}
              </span>
            </>
          )}
        </summary>
        <div className={blocs.texteRegles}>
          {element.details.length > 0 && (
            <ul>
              {element.details.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
          {brouillon === null ? (
            <>
              <TexteBrut texte={element.texte} />
              {accepteTextes && (
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={styles.bouton}
                    onClick={() => setBrouillon(element.texte)}
                  >
                    {sansTexte ? fr.packsPerso.collerTexte : fr.packsPerso.modifierTexte}
                  </button>
                  {colle && (
                    <button
                      type="button"
                      className={styles.bouton}
                      onClick={() => void valider('')}
                    >
                      {fr.packsPerso.revenirTexteFichier}
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className={styles.saisieTexte}>
              <label htmlFor={idChamp}>{fr.packsPerso.champTexte(element.nom)}</label>
              <small>{fr.packsPerso.aideTexte}</small>
              <textarea
                id={idChamp}
                rows={10}
                value={brouillon}
                onChange={(e) => setBrouillon(e.currentTarget.value)}
              />
              <div className={styles.actions}>
                <button
                  type="button"
                  className={`${styles.bouton} ${styles.boutonPrincipal}`}
                  onClick={() => void valider(brouillon)}
                >
                  {fr.packsPerso.enregistrerTexte}
                </button>
                <button type="button" className={styles.bouton} onClick={() => setBrouillon(null)}>
                  {fr.packsPerso.annulerTexte}
                </button>
              </div>
            </div>
          )}
        </div>
      </details>
    </li>
  );
}

/** Le contenu d'un pack perso, pour le relire, le chercher et y coller ses textes. */
export function PageContenuPackPerso() {
  const univers = useUniversCourant();
  const { packId } = useParams();
  const { packsPerso: services } = useServices();
  // undefined : chargement ; null : pack absent de l'appareil.
  const [pack, setPack] = useState<PackPersoInstalle | null | undefined>(undefined);
  const [recherche, setRecherche] = useState('');
  const [famille, setFamille] = useState('');
  const [sansTexte, setSansTexte] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const universId = univers?.id;

  useEffect(() => {
    if (!universId) return;
    let actif = true;
    void services.lister(universId).then((liste) => {
      if (actif) setPack(liste.packs.find((p) => p.id === packId) ?? null);
    });
    return () => {
      actif = false;
    };
  }, [services, universId, packId, version]);

  const visibles = useMemo(() => {
    const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
    return (pack?.elements ?? []).filter((e) => {
      if (famille && e.famille !== famille) return false;
      if (sansTexte && e.texte.trim()) return false;
      const texte = normaliser([e.nom, ...e.details, e.texte].join(' '));
      return mots.every((mot) => texte.includes(mot));
    });
  }, [pack, recherche, famille, sansTexte]);

  if (!univers) return <PageIntrouvable />;

  const retour = (
    <p>
      <Link className={styles.lien} to={`/univers/${univers.id}/packs-perso`}>
        {fr.packsPerso.retourPacks}
      </Link>
    </p>
  );

  if (pack === undefined)
    return (
      <Gabarit univers={univers} role="joueur">
        <p>{fr.packsPerso.chargement}</p>
      </Gabarit>
    );

  if (pack === null)
    return (
      <Gabarit univers={univers} role="joueur">
        <h1 className={styles.titre}>{fr.packsPerso.titre}</h1>
        <p className={styles.intro}>{fr.packsPerso.introuvable}</p>
        {retour}
      </Gabarit>
    );

  const accepteTextes = services.accepteTextes(univers.id);
  const colles = new Set(pack.textesColles);
  const familles = parFamille(pack.elements).map(([nom]) => nom);

  const enregistrer = async (element: ElementPackPerso, texte: string) => {
    const resultat = await services.enregistrerTexte(pack.cle, element.id, texte);
    if (!resultat.ok) {
      setMessage(null);
      setErreur(resultat.erreur);
      return false;
    }
    setErreur(null);
    setMessage(
      texte.trim()
        ? fr.packsPerso.texteEnregistre(element.nom)
        : fr.packsPerso.texteOublie(element.nom),
    );
    setVersion((v) => v + 1);
    return true;
  };

  return (
    <Gabarit univers={univers} role="joueur">
      <h1 className={styles.titre}>
        {fr.packsPerso.contenuTitre(pack.nom)}{' '}
        <span className={`${styles.badge} ${styles.badgeAccent}`}>{fr.packsPerso.badge}</span>
      </h1>
      {pack.description && <p className={styles.intro}>{pack.description}</p>}
      <p className={styles.intro}>{fr.packsPerso.contenuIntro}</p>

      {pack.elements.length === 0 ? (
        <div className={styles.vide}>
          <p>{fr.packsPerso.contenu([])}</p>
        </div>
      ) : (
        <>
          <div className={styles.formulaire} role="search">
            <label className={styles.champ}>
              {fr.packsPerso.rechercher}
              <input
                type="search"
                value={recherche}
                placeholder={fr.packsPerso.rechercheAide}
                onChange={(e) => setRecherche(e.currentTarget.value)}
              />
            </label>
            {familles.length > 1 && (
              <label className={styles.champ}>
                {fr.packsPerso.famille}
                <select value={famille} onChange={(e) => setFamille(e.currentTarget.value)}>
                  <option value="">{fr.packsPerso.toutesFamilles}</option>
                  {familles.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className={styles.caseACocher}>
              <input
                type="checkbox"
                checked={sansTexte}
                onChange={(e) => setSansTexte(e.currentTarget.checked)}
              />
              {fr.packsPerso.sansTexte}
            </label>
          </div>
          <p role="status" aria-live="polite">
            {fr.packsPerso.resultats(visibles.length, pack.elements.length)}
          </p>
        </>
      )}

      {erreur && (
        <p role="alert" className={styles.erreur}>
          {erreur}
        </p>
      )}
      {message && <p className={styles.ok}>{message}</p>}

      {pack.elements.length > 0 && visibles.length === 0 && (
        <div className={styles.vide}>
          <p>{fr.packsPerso.aucunResultat}</p>
        </div>
      )}
      {parFamille(visibles).map(([nomFamille, elements]) => (
        <section key={nomFamille} aria-label={nomFamille}>
          <h2 className={styles.sousTitre}>
            {nomFamille} ({elements.length})
          </h2>
          <ul className={blocs.elements}>
            {elements.map((e) => (
              <Element
                key={e.id}
                element={e}
                colle={colles.has(e.id)}
                accepteTextes={accepteTextes}
                enregistrer={(texte) => enregistrer(e, texte)}
              />
            ))}
          </ul>
        </section>
      ))}
      {retour}
    </Gabarit>
  );
}
