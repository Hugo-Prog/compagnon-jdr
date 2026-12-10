import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { ManifesteSysteme } from '@compagnon/moteur';
import type { Role } from '../../application/cas-usage/accueil.ts';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import styles from './Gabarit.module.css';

interface Props {
  /** Univers en cours, s'il y en a un : il s'affiche dans le bandeau et sa licence en pied de page. */
  readonly univers?: ManifesteSysteme | undefined;
  /** Rôle en cours, s'il y en a un. */
  readonly role?: Role | undefined;
  readonly children: ReactNode;
}

/** Cadre commun à tous les écrans : bandeau, contenu, mention de licence. */
export function Gabarit({ univers, role, children }: Props) {
  const installes = useServices().accueil.univers;
  const mentions = univers ? [univers] : installes;

  return (
    <div className={styles.page}>
      <header className={styles.bandeau}>
        <Link to="/" className={styles.nomAppli}>
          {fr.appli.nom}
        </Link>
        {univers && (
          <nav className={styles.fil} aria-label="Univers et rôle">
            <span>
              {fr.navigation.univers} : {univers.nom}
            </span>
            {role && (
              <span>
                {fr.navigation.role} : {fr.role[role].nom}
              </span>
            )}
            <Link to={role ? `/univers/${univers.id}` : '/'}>{fr.navigation.changer}</Link>
          </nav>
        )}
      </header>
      <main className={styles.contenu}>{children}</main>
      <footer className={styles.pied}>
        {mentions.map((u) => (
          <p key={u.id} lang="en">
            {u.licence.attribution}
          </p>
        ))}
      </footer>
    </div>
  );
}
