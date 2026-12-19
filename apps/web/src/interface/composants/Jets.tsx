import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import {
  analyserDes,
  formuleD20,
  lancer,
  lancerAvecValeurs,
  naturel,
  type Jet,
  type ModeJet,
} from '@compagnon/moteur';
import { fr } from '../i18n/fr.ts';
import styles from './Jets.module.css';

/** Un jet fait pendant la séance : gardé à l'écran seulement, jamais enregistré. */
interface JetFait {
  readonly id: number;
  readonly libelle: string;
  readonly total: number;
  readonly detail: string;
  readonly naturel: 20 | 1 | null;
}

interface Journal {
  readonly mode: ModeJet;
  readonly mesDes: boolean;
  lancer(libelle: string, formule: string, d20: boolean): void;
}

const ContexteJets = createContext<Journal | null>(null);

/** Le détail d'un jet, lisible : « d20 : 13 et 8 (garde 13) + 6 ». */
export function decrireJet(jet: Jet): string {
  return jet.termes
    .map((t, i) => {
      if (t.type === 'fixe')
        return `${t.valeur < 0 ? '−' : i ? '+' : ''} ${Math.abs(t.valeur)}`.trim();
      const faces = t.des[0]?.faces ?? 0;
      const valeurs = t.des.map((d) => d.valeur).join(t.des.length === 2 ? ' et ' : ', ');
      const garde = t.des.some((d) => !d.garde)
        ? ` (garde ${t.des
            .filter((d) => d.garde)
            .map((d) => d.valeur)
            .join(', ')})`
        : '';
      return `${i ? (t.signe < 0 ? '− ' : '+ ') : ''}d${faces} : ${valeurs}${garde}`;
    })
    .join(' ');
}

/**
 * Le journal des jets d'une page : mode de jet, dés physiques, dernier résultat et
 * historique de la séance. Les boutons de jet (`BoutonJet`) s'en servent.
 */
export function FournisseurJets({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ModeJet>('normal');
  const [mesDes, setMesDes] = useState(false);
  const [historique, setHistorique] = useState<JetFait[]>([]);
  /** Un jet à faire avec ses propres dés : les faces de chaque dé à saisir. */
  const [attente, setAttente] = useState<{
    libelle: string;
    formule: string;
    faces: number[];
  } | null>(null);
  const [valeurs, setValeurs] = useState<string[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  /** La carte du dernier résultat, en bas de l'écran ; fermée d'un appui. */
  const [carte, setCarte] = useState(false);
  const idMode = useId();

  const noter = (libelle: string, jet: Jet) => {
    setCarte(true);
    setHistorique((h) => [
      {
        id: (h[0]?.id ?? 0) + 1,
        libelle,
        total: jet.total,
        detail: decrireJet(jet),
        naturel: naturel(jet),
      },
      ...h.slice(0, 5),
    ]);
  };

  const journal: Journal = {
    mode,
    mesDes,
    lancer(libelle, formule, d20) {
      const complete = d20 ? formuleD20(formule, mode) : formule;
      const expression = analyserDes(complete);
      if (!expression.ok) {
        setErreur(expression.erreur);
        return;
      }
      setErreur(null);
      const etiquette = d20 && mode !== 'normal' ? `${libelle} · ${fr.jets.modes[mode]}` : libelle;
      if (!mesDes) {
        noter(etiquette, lancer(expression.valeur));
        return;
      }
      const faces = expression.valeur.termes.flatMap((t) =>
        t.type === 'des' ? Array.from({ length: t.nombre }, () => t.faces) : [],
      );
      setAttente({ libelle: etiquette, formule: complete, faces });
      setValeurs(faces.map(() => ''));
    },
  };

  const valider = () => {
    if (!attente) return;
    const expression = analyserDes(attente.formule);
    if (!expression.ok) return;
    const jet = lancerAvecValeurs(
      expression.valeur,
      valeurs.map((v) => Number.parseInt(v, 10)),
    );
    if (!jet.ok) {
      setErreur(jet.erreur);
      return;
    }
    setErreur(null);
    noter(attente.libelle, jet.valeur);
    setAttente(null);
  };

  const [dernier, ...precedents] = historique;
  return (
    <ContexteJets.Provider value={journal}>
      <section className={styles.panneau} aria-label={fr.jets.titre}>
        <div className={styles.reglages}>
          <div role="group" aria-labelledby={idMode} className={styles.modes}>
            <span id={idMode} className={styles.etiquette}>
              {fr.jets.mode}
            </span>
            {(['normal', 'avantage', 'desavantage'] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={styles.mode}
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
              >
                {fr.jets.modes[m]}
              </button>
            ))}
          </div>
          <label className={styles.mesDes}>
            <input type="checkbox" checked={mesDes} onChange={(e) => setMesDes(e.target.checked)} />
            {fr.jets.mesDes}
          </label>
        </div>
        {attente && (
          <div
            className={styles.saisie}
            role="group"
            aria-label={fr.jets.saisieTitre(attente.libelle)}
          >
            <p>{fr.jets.saisieTitre(attente.libelle)}</p>
            <div className={styles.valeurs}>
              {attente.faces.map((f, i) => (
                <label key={i}>
                  {`d${f}`}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={f}
                    value={valeurs[i] ?? ''}
                    aria-label={fr.jets.valeurDe(f, i + 1)}
                    onChange={(e) =>
                      setValeurs((v) => v.map((x, j) => (j === i ? e.target.value : x)))
                    }
                  />
                </label>
              ))}
              <button type="button" className={styles.valider} onClick={valider}>
                {fr.jets.valider}
              </button>
              <button type="button" className={styles.mode} onClick={() => setAttente(null)}>
                {fr.jets.annuler}
              </button>
            </div>
          </div>
        )}
        {erreur && (
          <p role="alert" className={styles.erreur}>
            {erreur}
          </p>
        )}
        {!dernier && <p className={styles.vide}>{fr.jets.aucun}</p>}
        <div role="status" aria-live="polite" className={styles.flottant}>
          {dernier && carte && (
            <div className={styles.resultat}>
              <button
                type="button"
                className={styles.fermer}
                aria-label={fr.jets.fermer}
                onClick={() => setCarte(false)}
              >
                ×
              </button>
              <span className={styles.libelle}>{dernier.libelle}</span>
              <span className={styles.total}>{dernier.total}</span>
              <span className={styles.detail}>{dernier.detail}</span>
              {dernier.naturel && (
                <span className={dernier.naturel === 20 ? styles.vingt : styles.un}>
                  {fr.jets.naturel(dernier.naturel)}
                </span>
              )}
            </div>
          )}
        </div>
        {(carte ? precedents : historique).length > 0 && (
          <ol className={styles.historique} aria-label={fr.jets.historique}>
            {(carte ? precedents : historique).map((j) => (
              <li key={j.id}>
                {j.libelle} : <strong>{j.total}</strong>
              </li>
            ))}
          </ol>
        )}
      </section>
      {children}
    </ContexteJets.Provider>
  );
}

/** Un bouton de jet ; sans journal autour, il lance quand même et montre son résultat. */
export function BoutonJet({
  libelle,
  formule,
  d20,
}: {
  libelle: string;
  formule: string;
  d20: boolean;
}) {
  const journal = useContext(ContexteJets);
  const [seul, setSeul] = useState<number | null>(null);
  return (
    <button
      type="button"
      className={styles.jet}
      onClick={() => {
        if (journal) journal.lancer(libelle, formule, d20);
        else {
          const e = analyserDes(formule);
          if (e.ok) setSeul(lancer(e.valeur).total);
        }
      }}
    >
      {libelle}
      {seul !== null && <output className={styles.seul}> = {seul}</output>}
    </button>
  );
}
