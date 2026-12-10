import { Gabarit } from '../composants/Gabarit.tsx';
import { fr } from '../i18n/fr.ts';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

/** Espace du maître du jeu : ses campagnes (outils prévus en v2). */
export function PageCampagnes() {
  const univers = useUniversCourant();
  if (!univers) return <PageIntrouvable />;

  return (
    <Gabarit univers={univers} role="mj">
      <h1 className={styles.titre}>{fr.campagnes.titre}</h1>
      <div className={styles.vide}>
        <p>{fr.campagnes.bientot}</p>
      </div>
    </Gabarit>
  );
}
