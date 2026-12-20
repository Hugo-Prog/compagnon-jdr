import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { Action, EditeurPersonnage, Personnage } from '@compagnon/moteur';
import { Blocs } from '../composants/Blocs.tsx';
import { Gabarit } from '../composants/Gabarit.tsx';
import { FournisseurJets } from '../composants/Jets.tsx';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

/**
 * La fiche de jeu, en pleine partie : le système la décrit (PV, ressources, repos…) et
 * chaque geste est enregistré aussitôt. Le reste se modifie depuis « Mon personnage » et
 * l'assistant.
 */
export function PageFicheDeJeu() {
  const univers = useUniversCourant();
  const { personnageId = '' } = useParams();
  const { personnages: services, compendium } = useServices();
  const [editeur, setEditeur] = useState<EditeurPersonnage | null>(null);
  const [personnage, setPersonnage] = useState<Personnage | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  // Les enregistrements partent dans l'ordre des gestes, l'un après l'autre.
  const file = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    let actif = true;
    void services.ouvrir(personnageId).then((resultat) => {
      if (!actif) return;
      if (!resultat.ok) {
        setErreur(resultat.erreur);
        return;
      }
      setEditeur(() => resultat.valeur.editeur);
      setPersonnage(resultat.valeur.personnage);
    });
    return () => {
      actif = false;
    };
  }, [services, personnageId]);

  if (!univers) return <PageIntrouvable />;
  const retour = (
    <p>
      <Link className={styles.lien} to={`/univers/${univers.id}/joueur`}>
        {fr.ficheDeJeu.retour}
      </Link>
    </p>
  );

  if (!editeur || !personnage)
    return (
      <Gabarit univers={univers} role="joueur">
        {erreur ? (
          <p role="alert" className={styles.erreur}>
            {erreur}
          </p>
        ) : (
          <p>{fr.ficheDeJeu.chargement}</p>
        )}
        {retour}
      </Gabarit>
    );

  if (!editeur.jeu)
    return (
      <Gabarit univers={univers} role="joueur">
        <p className={styles.intro}>{fr.ficheDeJeu.indisponible}</p>
        {retour}
      </Gabarit>
    );

  const surAction = (action: Action) => {
    const modifie = editeur.appliquer(personnage, action);
    setPersonnage(modifie);
    file.current = file.current.then(async () => {
      const resultat = await services.modifier(personnageId, () => modifie);
      setErreur(resultat.ok ? null : resultat.erreur);
    });
  };

  const page = editeur.jeu(personnage);
  const monPersonnage = `/univers/${univers.id}/joueur/${personnageId}`;

  return (
    <Gabarit univers={univers} role="joueur">
      <h1 className={styles.titre}>{page.titre}</h1>
      {page.intro && <p className={styles.intro}>{page.intro}</p>}
      <div className={styles.actions}>
        <Link className={`${styles.bouton} ${styles.boutonLien}`} to={monPersonnage}>
          {fr.ficheDeJeu.monPersonnage}
        </Link>
        <Link className={`${styles.bouton} ${styles.boutonLien}`} to={`${monPersonnage}/assistant`}>
          {fr.ficheDeJeu.modifier}
        </Link>
        {compendium?.propose(univers.id) && (
          <Link
            className={`${styles.bouton} ${styles.boutonLien}`}
            to={`/univers/${univers.id}/compendium`}
          >
            {fr.ficheDeJeu.compendium}
          </Link>
        )}
      </div>
      {erreur && (
        <p role="alert" className={styles.erreurDetaillee}>
          {erreur}
        </p>
      )}
      <FournisseurJets>
        <Blocs blocs={page.blocs} surAction={surAction} />
      </FournisseurJets>
      {retour}
    </Gabarit>
  );
}
