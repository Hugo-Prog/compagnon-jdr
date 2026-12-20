import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { ManifesteSysteme } from '@compagnon/moteur';
import type { Role } from '../../application/cas-usage/accueil.ts';
import type { ServicesPreferences } from '../../application/cas-usage/preferences.ts';
import { THEMES, type Theme } from '../../application/ports/preferences.ts';
import { appliquerTheme } from '../theme.ts';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import styles from './Gabarit.module.css';

interface Props {
  /** Univers en cours, s'il y en a un : il s'affiche dans le bandeau et sa licence en pied de page. */
  readonly univers?: ManifesteSysteme | undefined;
  /** Rôle en cours, s'il y en a un. */
  readonly role?: Role | undefined;
  readonly children: ReactNode;
  /** Page large (fiche papier) : plus de place pour les colonnes. */
  readonly large?: boolean;
}

/** Cadre commun à tous les écrans : bandeau, contenu, mention de licence. */
export function Gabarit({ univers, role, children, large = false }: Props) {
  const services = useServices();
  const installes = services.accueil.univers;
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
      <main className={`${styles.contenu} ${large ? styles.large : ''}`}>{children}</main>
      <footer className={styles.pied}>
        {services.preferences && <ChoixTheme preferences={services.preferences} />}
        {mentions.map((u) => (
          <p key={u.id} lang="en">
            {u.licence.attribution}
          </p>
        ))}
      </footer>
    </div>
  );
}

/** Réglage du thème, rare : en pied de page, enregistré sur l'appareil. */
function ChoixTheme({ preferences }: { preferences: ServicesPreferences }) {
  const [theme, setTheme] = useState<Theme>(() => preferences.theme());
  return (
    <label className={styles.theme}>
      {fr.theme.libelle}
      <select
        value={theme}
        onChange={(e) => {
          const choisi = e.target.value as Theme;
          preferences.choisirTheme(choisi);
          appliquerTheme(choisi);
          setTheme(choisi);
        }}
      >
        {THEMES.map((t) => (
          <option key={t} value={t}>
            {fr.theme[t]}
          </option>
        ))}
      </select>
    </label>
  );
}
