import { Gabarit } from '../composants/Gabarit.tsx';
import { fr } from '../i18n/fr.ts';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

/** Espace du joueur : ses personnages (vide en v0.1 ; import aide-dd en v0.2). */
export function PagePersonnages() {
  const univers = useUniversCourant();
  if (!univers) return <PageIntrouvable />;

  return (
    <Gabarit univers={univers} role="joueur">
      <h1 className={styles.titre}>{fr.personnages.titre}</h1>
      <div className={styles.vide}>
        <p>{fr.personnages.vide}</p>
        <p>{fr.personnages.bientot}</p>
      </div>
    </Gabarit>
  );
}
