import { useNavigate } from 'react-router';
import { ROLES, type Role } from '../../application/cas-usage/accueil.ts';
import { Gabarit } from '../composants/Gabarit.tsx';
import { fr } from '../i18n/fr.ts';
import { useEtatAccueil } from '../services.tsx';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

/** Second écran : le choix du rôle, retenu pour chaque univers (US-22). */
export function PageRole() {
  const univers = useUniversCourant();
  const roles = useEtatAccueil((etat) => etat.choix.roles);
  const choisirRole = useEtatAccueil((etat) => etat.choisirRole);
  const naviguer = useNavigate();

  if (!univers) return <PageIntrouvable />;
  const retenu = roles[univers.id];

  const ouvrir = (role: Role) => {
    choisirRole(univers.id, role);
    void naviguer(`/univers/${univers.id}/${role}`);
  };

  return (
    <Gabarit univers={univers}>
      <h1 className={styles.titre}>{fr.role.titre}</h1>
      <p className={styles.intro}>{fr.role.intro}</p>
      <ul className={styles.cartes}>
        {ROLES.map((role) => (
          <li key={role}>
            <button
              type="button"
              className={`${styles.carte} ${role === retenu ? styles.carteRetenue : ''}`}
              onClick={() => ouvrir(role)}
            >
              <span className={styles.nomCarte}>{fr.role[role].nom}</span>
              <span>{fr.role[role].description}</span>
              {role === retenu && (
                <span className={styles.badges}>
                  <span className={`${styles.badge} ${styles.badgeAccent}`}>
                    {fr.role.dernierChoix}
                  </span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </Gabarit>
  );
}
