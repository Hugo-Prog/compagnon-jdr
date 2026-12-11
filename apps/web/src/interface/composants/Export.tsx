import { useState } from 'react';
import type { PersonnageExporte } from '../../application/cas-usage/personnages.ts';
import { fr } from '../i18n/fr.ts';
import styles from '../pages/pages.module.css';
import { useServices } from '../services.tsx';
import { telechargerTexte } from '../telecharger.ts';

/** Ce que l'écran montre après un export : le fichier, ou l'erreur. */
type AvisExport =
  | { readonly ok: true; readonly exporte: PersonnageExporte }
  | { readonly ok: false; readonly erreur: string };

/**
 * Export JSON d'un personnage : télécharge le fichier, puis garde l'avis à afficher (avec le
 * contenu perso parti dans le fichier, s'il y en a).
 */
export function useExport() {
  const { personnages } = useServices();
  const [avis, setAvis] = useState<AvisExport | null>(null);
  const exporter = async (id: string) => {
    const resultat = await personnages.exporter(id);
    if (!resultat.ok) {
      setAvis({ ok: false, erreur: resultat.erreur });
      return;
    }
    telechargerTexte(resultat.valeur.nomFichier, resultat.valeur.texte);
    setAvis({ ok: true, exporte: resultat.valeur });
  };
  return { avis, exporter, fermer: () => setAvis(null) };
}

/** L'avis qui suit un export. */
export function AvisExport({ avis }: { readonly avis: AvisExport | null }) {
  if (!avis) return null;
  if (!avis.ok) {
    return (
      <p role="alert" className={styles.erreur}>
        {avis.erreur}
      </p>
    );
  }
  const { nomFichier, contenuPerso } = avis.exporte;
  return (
    <div role="status" className={styles.rapport}>
      <p>{fr.personnages.exporte(nomFichier)}</p>
      {contenuPerso.length > 0 && (
        <>
          <p>{fr.personnages.exportePerso}</p>
          <ul>
            {contenuPerso.map((nom) => (
              <li key={nom}>{nom}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
