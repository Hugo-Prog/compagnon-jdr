import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import styles from './Onglets.module.css';

interface Props {
  /** Nom de la liste d'onglets, pour les lecteurs d'écran. */
  readonly libelle: string;
  readonly onglets: readonly {
    readonly id: string;
    readonly titre: string;
    readonly titreCourt?: string;
  }[];
  readonly actif: string;
  readonly surChoix: (id: string) => void;
  /** Le contenu de l'onglet actif. */
  readonly children: ReactNode;
}

/**
 * Des onglets accessibles (motif « tablist ») : en haut sur un grand écran, en barre fixe en
 * bas sur un téléphone, à portée de pouce. Flèches gauche et droite, Début et Fin pour passer
 * d'un onglet à l'autre.
 */
export function Onglets({ libelle, onglets, actif, surChoix, children }: Props) {
  const base = useId();
  const boutons = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(
    0,
    onglets.findIndex((o) => o.id === actif),
  );

  const clavier = (e: KeyboardEvent) => {
    const cible =
      e.key === 'ArrowRight'
        ? (index + 1) % onglets.length
        : e.key === 'ArrowLeft'
          ? (index - 1 + onglets.length) % onglets.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? onglets.length - 1
              : null;
    if (cible === null) return;
    e.preventDefault();
    surChoix(onglets[cible]!.id);
    boutons.current[cible]?.focus();
  };

  return (
    <>
      <div role="tablist" aria-label={libelle} className={styles.liste} onKeyDown={clavier}>
        {onglets.map((o, i) => (
          <button
            key={o.id}
            ref={(b) => {
              boutons.current[i] = b;
            }}
            type="button"
            role="tab"
            id={`${base}-onglet-${o.id}`}
            aria-selected={i === index}
            aria-controls={`${base}-page`}
            tabIndex={i === index ? 0 : -1}
            className={styles.onglet}
            onClick={() => surChoix(o.id)}
          >
            {o.titreCourt ? (
              <>
                {/* Sur téléphone, le titre court s'affiche ; le titre complet reste lu. */}
                <span className={styles.titreLong}>{o.titre}</span>
                <span className={styles.titreCourt} aria-hidden="true">
                  {o.titreCourt}
                </span>
              </>
            ) : (
              o.titre
            )}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${base}-page`}
        aria-labelledby={`${base}-onglet-${onglets[index]?.id ?? ''}`}
        className={styles.page}
      >
        {children}
      </div>
    </>
  );
}
