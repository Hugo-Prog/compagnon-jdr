import { Link } from 'react-router';
import { Gabarit } from '../composants/Gabarit.tsx';
import { fr } from '../i18n/fr.ts';
import styles from './pages.module.css';

/** Adresse inconnue, ou univers qui n'est plus installé. */
export function PageIntrouvable() {
  return (
    <Gabarit>
      <h1 className={styles.titre}>{fr.introuvable.titre}</h1>
      <p className={styles.intro}>{fr.introuvable.texte}</p>
      <Link to="/" className={styles.lien}>
        {fr.introuvable.retour}
      </Link>
    </Gabarit>
  );
}
