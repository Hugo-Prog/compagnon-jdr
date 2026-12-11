import { useEffect, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import type {
  ListePacksPerso,
  PackPersoInstalle,
} from '../../application/cas-usage/packs-perso.ts';
import { Gabarit } from '../composants/Gabarit.tsx';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Propose un texte au téléchargement, sans quitter la page ni passer par le réseau. */
function telecharger(nomFichier: string, texte: string) {
  const url = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nomFichier;
  lien.click();
  URL.revokeObjectURL(url);
}

/** Les packs perso d'un univers : import, modèle, liste et suppression. */
export function PagePacksPerso() {
  const univers = useUniversCourant();
  const { packsPerso: services } = useServices();
  const [liste, setListe] = useState<ListePacksPerso | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const universId = univers?.id;

  useEffect(() => {
    if (!universId) return;
    let actif = true;
    void services.lister(universId).then((lue) => {
      if (actif) setListe(lue);
    });
    return () => {
      actif = false;
    };
  }, [services, universId, version]);

  if (!univers) return <PageIntrouvable />;

  const retour = (
    <p>
      <Link className={styles.lien} to={`/univers/${univers.id}/joueur`}>
        {fr.packsPerso.retour}
      </Link>
    </p>
  );

  if (!services.accepte(univers.id))
    return (
      <Gabarit univers={univers} role="joueur">
        <h1 className={styles.titre}>{fr.packsPerso.titre}</h1>
        <p className={styles.intro}>{fr.packsPerso.nonAccepte}</p>
        {retour}
      </Gabarit>
    );

  const importer = async (evenement: ChangeEvent<HTMLInputElement>) => {
    const champ = evenement.currentTarget;
    const fichier = champ.files?.[0];
    if (!fichier) return;
    const resultat = await services.importer(univers.id, await fichier.text());
    // Vide le champ : le même fichier, corrigé, peut être choisi à nouveau.
    champ.value = '';
    if (!resultat.ok) {
      setMessage(null);
      setErreur(resultat.erreur);
      return;
    }
    const { pack, remplace } = resultat.valeur;
    setErreur(null);
    setMessage(remplace ? fr.packsPerso.remplace(pack.nom) : fr.packsPerso.importe(pack.nom));
    setVersion((v) => v + 1);
  };

  const supprimer = async (pack: PackPersoInstalle) => {
    await services.supprimer(pack.cle);
    setASupprimer(null);
    setMessage(null);
    setVersion((v) => v + 1);
  };

  const modele = services.modele(univers.id);

  return (
    <Gabarit univers={univers} role="joueur">
      <h1 className={styles.titre}>{fr.packsPerso.titre}</h1>
      <p className={styles.intro}>{fr.packsPerso.intro}</p>

      <div className={styles.formulaire}>
        <label className={styles.fichier}>
          {fr.packsPerso.importer}
          <input type="file" accept=".json,application/json" onChange={(e) => void importer(e)} />
        </label>
        {modele && (
          <button
            type="button"
            className={styles.bouton}
            onClick={() => telecharger(`pack-perso-${univers.id}-modele.json`, modele)}
          >
            {fr.packsPerso.modele}
          </button>
        )}
      </div>
      {modele && <p className={styles.intro}>{fr.packsPerso.aideModele}</p>}

      {erreur && (
        <pre role="alert" className={styles.erreurDetaillee}>
          {erreur}
        </pre>
      )}
      {message && <p role="status">{message}</p>}

      {liste === null ? (
        <p>{fr.packsPerso.chargement}</p>
      ) : (
        <>
          {liste.packs.length === 0 ? (
            <div className={styles.vide}>
              <p>{fr.packsPerso.vide}</p>
            </div>
          ) : (
            <ul className={styles.liste} aria-label={fr.packsPerso.titre}>
              {liste.packs.map((pack) => (
                <li key={pack.cle} className={styles.ligne}>
                  <span>
                    <strong>{pack.nom}</strong>{' '}
                    <span className={`${styles.badge} ${styles.badgeAccent}`}>
                      {fr.packsPerso.badge}
                    </span>
                    <br />
                    <small>{fr.packsPerso.contenu(pack.contenu)}</small>
                    <br />
                    <small>
                      {fr.packsPerso.importeLe(formatDate.format(new Date(pack.importeLe)))}
                    </small>
                  </span>
                  <span className={styles.actions}>
                    {aSupprimer === pack.cle ? (
                      <>
                        <button
                          type="button"
                          className={`${styles.bouton} ${styles.boutonDanger}`}
                          onClick={() => void supprimer(pack)}
                        >
                          {fr.packsPerso.confirmer(pack.nom)}
                        </button>
                        <button
                          type="button"
                          className={styles.bouton}
                          onClick={() => setASupprimer(null)}
                        >
                          {fr.packsPerso.annuler}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className={styles.bouton}
                        aria-label={`${fr.packsPerso.supprimer} ${pack.nom}`}
                        onClick={() => setASupprimer(pack.cle)}
                      >
                        {fr.packsPerso.supprimer}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {liste.illisibles > 0 && (
            <p role="status">{fr.packsPerso.illisibles(liste.illisibles)}</p>
          )}
        </>
      )}
      {retour}
    </Gabarit>
  );
}
