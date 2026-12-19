import { useState, type DragEvent } from 'react';
import { fr } from '../i18n/fr.ts';
import styles from './ZoneFichier.module.css';

/**
 * Zone d'import d'un fichier : on y glisse le fichier depuis l'ordinateur, ou on le choisit
 * avec le bouton. Le champ fichier du navigateur reste dessous (clavier, lecteurs d'écran),
 * avec `libelle` pour nom.
 */
export function ZoneFichier({
  libelle,
  accept,
  onFichier,
}: {
  /** Nom accessible du champ, et titre de la zone. */
  libelle: string;
  /** Types acceptés par le sélecteur du navigateur (« .json,application/json »). */
  accept: string;
  onFichier: (fichier: File) => void;
}) {
  const [survol, setSurvol] = useState(false);

  const survoler = (evenement: DragEvent) => {
    // Sans preventDefault, le navigateur ouvrirait le fichier à la place de l'appli.
    evenement.preventDefault();
    setSurvol(true);
  };

  const deposer = (evenement: DragEvent) => {
    evenement.preventDefault();
    setSurvol(false);
    const fichier = evenement.dataTransfer.files[0];
    if (fichier) onFichier(fichier);
  };

  return (
    <div
      className={`${styles.zone} ${survol ? styles.survol : ''}`}
      data-testid="zone-fichier"
      onDragEnter={survoler}
      onDragOver={survoler}
      onDragLeave={() => setSurvol(false)}
      onDrop={deposer}
    >
      <span className={styles.icone} aria-hidden="true">
        📄
      </span>
      <p className={styles.titre}>{libelle}</p>
      <p className={styles.consigne}>{fr.zoneFichier.consigne}</p>
      <label className={styles.bouton}>
        {fr.zoneFichier.choisir}
        <input
          className={styles.champ}
          type="file"
          accept={accept}
          aria-label={libelle}
          onChange={(evenement) => {
            const champ = evenement.currentTarget;
            const fichier = champ.files?.[0];
            // Vide le champ : le même fichier, corrigé, peut être choisi à nouveau.
            champ.value = '';
            if (fichier) onFichier(fichier);
          }}
        />
      </label>
    </div>
  );
}
