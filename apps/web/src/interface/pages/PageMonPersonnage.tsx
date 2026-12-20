import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import type { Action, EditeurPersonnage, Personnage } from '@compagnon/moteur';
import { Blocs } from '../composants/Blocs.tsx';
import { AvisExport, useExport } from '../composants/Export.tsx';
import { Gabarit } from '../composants/Gabarit.tsx';
import { Onglets } from '../composants/Onglets.tsx';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

/**
 * « Mon personnage » : le résumé calculé que le système décrit, en lecture, avec quelques
 * champs modifiables (XP, inventaire, pièces…) enregistrés à chaque changement.
 */
export function PageMonPersonnage() {
  const univers = useUniversCourant();
  const { personnageId = '' } = useParams();
  const { personnages: services, impression } = useServices();
  const [editeur, setEditeur] = useState<EditeurPersonnage | null>(null);
  const [personnage, setPersonnage] = useState<Personnage | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  // Les enregistrements partent dans l'ordre des changements, l'un après l'autre.
  const file = useRef<Promise<unknown>>(Promise.resolve());
  const exportJson = useExport();
  // L'onglet ouvert est dans l'adresse : il survit au rechargement et au retour arrière.
  const [parametres, setParametres] = useSearchParams();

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
        {fr.monPersonnage.retour}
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
          <p>{fr.monPersonnage.chargement}</p>
        )}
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

  const page = editeur.resume(personnage);
  const onglets = page.onglets ?? [];
  const ongletActif = onglets.find((o) => o.id === parametres.get('page')) ?? onglets[0];
  const choisirOnglet = (id: string) =>
    setParametres(
      (p) => {
        const suivants = new URLSearchParams(p);
        if (id === onglets[0]?.id) suivants.delete('page');
        else suivants.set('page', id);
        return suivants;
      },
      { replace: true },
    );
  const aCompleter = editeur.etapes(personnage).filter((e) => e.manque);
  const assistant = `/univers/${univers.id}/joueur/${personnageId}/assistant`;

  return (
    <Gabarit univers={univers} role="joueur" large={onglets.length > 0}>
      <h1 className={styles.titre}>{page.titre}</h1>
      {page.intro && <p className={styles.intro}>{page.intro}</p>}
      <div className={styles.actions}>
        {editeur.jeu && (
          <Link
            className={`${styles.bouton} ${styles.boutonPrincipal} ${styles.boutonLien}`}
            to={`/univers/${univers.id}/joueur/${personnageId}/jouer`}
          >
            {fr.monPersonnage.jouer}
          </Link>
        )}
        <Link className={`${styles.bouton} ${styles.boutonLien}`} to={assistant}>
          {fr.monPersonnage.modifier}
        </Link>
        {impression.proposee(univers.id) && (
          <Link
            className={styles.bouton}
            to={`/univers/${univers.id}/joueur/${personnageId}/imprimer`}
          >
            {fr.monPersonnage.imprimer}
          </Link>
        )}
        <button
          type="button"
          className={styles.bouton}
          // Attend les enregistrements en cours : le fichier contient le dernier changement.
          onClick={() => void file.current.then(() => exportJson.exporter(personnageId))}
        >
          {fr.monPersonnage.exporter}
        </button>
      </div>
      <AvisExport avis={exportJson.avis} />
      {erreur && (
        <p role="alert" className={styles.erreurDetaillee}>
          {erreur}
        </p>
      )}
      {aCompleter.length > 0 && (
        <section className={styles.rapport} aria-labelledby="a-completer">
          <h2 id="a-completer" className={styles.sousTitre}>
            {fr.monPersonnage.aCompleter}
          </h2>
          <p>{fr.monPersonnage.aCompleterIntro}</p>
          <ul>
            {aCompleter.map((e) => (
              <li key={e.id}>
                <Link to={`${assistant}?etape=${e.id}`}>{e.titre}</Link> : {e.manque}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Blocs blocs={page.blocs} surAction={surAction} />
      {ongletActif && (
        <Onglets
          libelle={fr.monPersonnage.pagesFiche}
          onglets={onglets}
          actif={ongletActif.id}
          surChoix={choisirOnglet}
        >
          <Blocs key={ongletActif.id} blocs={ongletActif.blocs} surAction={surAction} />
        </Onglets>
      )}
      {retour}
    </Gabarit>
  );
}
