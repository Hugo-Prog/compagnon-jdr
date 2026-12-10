import { useNavigate } from 'react-router';
import { reprise } from '../../application/cas-usage/accueil.ts';
import { Gabarit } from '../composants/Gabarit.tsx';
import { fr } from '../i18n/fr.ts';
import { useEtatAccueil, useServices } from '../services.tsx';
import styles from './pages.module.css';

/** Premier écran : le choix de l'univers (US-21). */
export function PageUnivers() {
  const { univers } = useServices().accueil;
  const choix = useEtatAccueil((etat) => etat.choix);
  const choisirUnivers = useEtatAccueil((etat) => etat.choisirUnivers);
  const naviguer = useNavigate();
  const aReprendre = reprise(choix, univers);

  // Le dernier univers utilisé passe en tête de liste.
  const tries = [...univers].sort(
    (a, b) => Number(b.id === choix.dernierUnivers) - Number(a.id === choix.dernierUnivers),
  );

  const ouvrir = (universId: string) => {
    choisirUnivers(universId);
    void naviguer(`/univers/${universId}`);
  };

  return (
    <Gabarit>
      <h1 className={styles.titre}>{fr.univers.titre}</h1>
      <p className={styles.intro}>{fr.univers.intro}</p>
      {aReprendre && (
        <button
          type="button"
          className={styles.reprendre}
          onClick={() => void naviguer(`/univers/${aReprendre.univers.id}/${aReprendre.role}`)}
        >
          {fr.univers.reprendre(aReprendre.univers.nom, fr.role[aReprendre.role].nom)}
        </button>
      )}
      <ul className={styles.cartes}>
        {tries.map((u) => {
          const dernier = u.id === choix.dernierUnivers;
          return (
            <li key={u.id}>
              <button
                type="button"
                className={`${styles.carte} ${dernier ? styles.carteRetenue : ''}`}
                onClick={() => ouvrir(u.id)}
              >
                <span className={styles.nomCarte}>{u.nom}</span>
                <span>{u.description}</span>
                <span className={styles.badges}>
                  <span className={styles.badge}>
                    {fr.univers.licence} : {u.licence.nom}
                  </span>
                  {dernier && (
                    <span className={`${styles.badge} ${styles.badgeAccent}`}>
                      {fr.univers.dernierUtilise}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Gabarit>
  );
}
