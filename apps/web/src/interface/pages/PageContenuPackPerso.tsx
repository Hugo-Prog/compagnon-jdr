import { Fragment, useEffect, useState } from 'react';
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

/** Le contenu d'un pack perso, pour le relire : chaque élément se déplie. */
export function PageContenuPackPerso() {
  const univers = useUniversCourant();
  const { packId } = useParams();
  const { packsPerso: services } = useServices();
  // undefined : chargement ; null : pack absent de l'appareil.
  const [pack, setPack] = useState<PackPersoInstalle | null | undefined>(undefined);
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
  }, [services, universId, packId]);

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

  return (
    <Gabarit univers={univers} role="joueur">
      <h1 className={styles.titre}>
        {fr.packsPerso.contenuTitre(pack.nom)}{' '}
        <span className={`${styles.badge} ${styles.badgeAccent}`}>{fr.packsPerso.badge}</span>
      </h1>
      {pack.description && <p className={styles.intro}>{pack.description}</p>}
      <p className={styles.intro}>{fr.packsPerso.contenuIntro}</p>
      {pack.elements.length === 0 && (
        <div className={styles.vide}>
          <p>{fr.packsPerso.contenu([])}</p>
        </div>
      )}
      {parFamille(pack.elements).map(([famille, elements]) => (
        <section key={famille} aria-label={famille}>
          <h2 className={styles.sousTitre}>
            {famille} ({elements.length})
          </h2>
          <ul className={blocs.elements}>
            {elements.map((e) => (
              <li key={e.id} className={blocs.element}>
                <details>
                  <summary>
                    <span className={blocs.nomElement}>{e.nom}</span>
                  </summary>
                  <div className={blocs.texteRegles}>
                    {e.details.length > 0 && (
                      <ul>
                        {e.details.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    )}
                    <TexteBrut texte={e.texte} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {retour}
    </Gabarit>
  );
}
