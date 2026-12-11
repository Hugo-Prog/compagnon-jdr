import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { Link, useParams } from 'react-router';
import type { Personnage } from '@compagnon/moteur';
import type {
  EtatImpression,
  ModeImpression,
  PdfImprime,
} from '../../application/cas-usage/impression.ts';
import { Gabarit } from '../composants/Gabarit.tsx';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });

/** Un PDF prêt, avec son adresse locale pour le lien de téléchargement. */
interface Telechargement extends PdfImprime {
  readonly url: string | null;
}

/** Adresse locale d'un PDF (absente là où le navigateur ne sait pas en créer). */
function adresseLocale(octets: Uint8Array): string | null {
  if (typeof URL.createObjectURL !== 'function') return null;
  return URL.createObjectURL(new Blob([new Uint8Array(octets)], { type: 'application/pdf' }));
}

/** Imprimer la fiche d'un personnage : la fiche officielle fournie, ou la fiche maison. */
export function PageImpression() {
  const univers = useUniversCourant();
  const { personnageId } = useParams();
  const { personnages, impression } = useServices();
  const [personnage, setPersonnage] = useState<Personnage | null | undefined>(undefined);
  const [etat, setEtat] = useState<EtatImpression | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [pdf, setPdf] = useState<Telechargement | null>(null);
  const [decalage, setDecalage] = useState({ x: '0', y: '0' });
  const universId = univers?.id;

  /** Relit la fiche vierge et le décalage (après un changement de l'utilisateur). */
  const relireEtat = useCallback(async () => {
    if (!universId) return;
    setEtat(await impression.etat(universId));
  }, [impression, universId]);

  useEffect(() => {
    if (!personnageId || !universId) return;
    let actif = true;
    void Promise.all([personnages.lire(personnageId), impression.etat(universId)]).then(
      ([lu, etatLu]) => {
        if (!actif) return;
        setPersonnage(lu.ok ? lu.valeur : null);
        setEtat(etatLu);
        setDecalage({ x: String(etatLu.decalage.x), y: String(etatLu.decalage.y) });
      },
    );
    return () => {
      actif = false;
    };
  }, [personnages, impression, personnageId, universId]);

  // Libère l'adresse locale du PDF précédent.
  useEffect(() => () => void (pdf?.url && URL.revokeObjectURL(pdf.url)), [pdf]);

  if (!univers || personnage === null) return <PageIntrouvable />;

  const retour = (
    <p>
      <Link className={styles.lien} to={`/univers/${univers.id}/joueur`}>
        {fr.impression.retour}
      </Link>
    </p>
  );

  if (!impression.proposee(univers.id))
    return (
      <Gabarit univers={univers} role="joueur">
        <p className={styles.intro}>{fr.impression.nonProposee}</p>
        {retour}
      </Gabarit>
    );

  if (!personnage || !etat)
    return (
      <Gabarit univers={univers} role="joueur">
        <p>{fr.impression.chargement}</p>
      </Gabarit>
    );

  const nom = personnage.nom || fr.personnages.sansNom;

  const fournir = async (evenement: ChangeEvent<HTMLInputElement>) => {
    const champ = evenement.currentTarget;
    const fichier = champ.files?.[0];
    if (!fichier) return;
    const octets = new Uint8Array(await fichier.arrayBuffer());
    const resultat = await impression.fournirFicheVierge(univers.id, fichier.name, octets);
    champ.value = '';
    setErreur(resultat.ok ? null : resultat.erreur);
    await relireEtat();
  };

  const oublier = async () => {
    await impression.oublierFicheVierge(univers.id);
    await relireEtat();
  };

  const regler = (axe: 'x' | 'y', valeur: string) => {
    const suivant = { ...decalage, [axe]: valeur };
    setDecalage(suivant);
    const enNombre = (v: string) => Number(v.replace(',', '.'));
    const regle = impression.reglerDecalage(univers.id, {
      x: enNombre(suivant.x),
      y: enNombre(suivant.y),
    });
    setErreur(regle.ok ? null : regle.erreur);
  };

  const imprimer = async (mode: ModeImpression) => {
    setEnCours(true);
    setPdf(null);
    const resultat = await impression.imprimer(personnage.id, mode);
    setEnCours(false);
    if (!resultat.ok) {
      setErreur(resultat.erreur);
      return;
    }
    setErreur(null);
    const url = adresseLocale(resultat.valeur.octets);
    setPdf({ ...resultat.valeur, url });
    // Lance le téléchargement tout de suite ; le lien reste là pour recommencer.
    if (url) {
      const lien = document.createElement('a');
      lien.href = url;
      lien.download = resultat.valeur.nomFichier;
      // Certains navigateurs ne suivent l'attribut `download` que sur un lien du document.
      document.body.append(lien);
      lien.click();
      lien.remove();
    }
  };

  const fiche = etat.ficheVierge;

  return (
    <Gabarit univers={univers} role="joueur">
      <h1 className={styles.titre}>{fr.impression.titre(nom)}</h1>
      <p className={styles.intro}>{fr.impression.intro}</p>

      {erreur && (
        <p role="alert" className={styles.erreur}>
          {erreur}
        </p>
      )}
      {enCours && <p role="status">{fr.impression.enCours}</p>}
      {pdf && (
        <p role="status" className={styles.rapport}>
          {fr.impression.pret(pdf.nomFichier)}{' '}
          {pdf.url && (
            <a className={styles.lien} href={pdf.url} download={pdf.nomFichier}>
              {fr.impression.telecharger}
            </a>
          )}
        </p>
      )}

      {etat.ficheOfficielle && (
        <section aria-labelledby="titre-officielle">
          <h2 id="titre-officielle" className={styles.sousTitre}>
            {fr.impression.officielle}
          </h2>
          <p className={styles.intro}>{fr.impression.officielleIntro}</p>
          {etat.calibrage && <p>{fr.impression.calibrage(etat.calibrage)}</p>}
          {fiche ? (
            <>
              <p>
                {fr.impression.ficheEnregistree(
                  fiche.nom,
                  formatDate.format(new Date(fiche.ajouteeLe)),
                )}
              </p>
              {fiche.reconnue ? (
                <p>{fr.impression.reconnue(fiche.reconnue)}</p>
              ) : (
                <>
                  <p role="note" className={styles.erreur}>
                    {fr.impression.inconnue}
                  </p>
                  <p>
                    <small>{fr.impression.empreinte(fiche.empreinte)}</small>
                  </p>
                </>
              )}
            </>
          ) : (
            <p>{fr.impression.aucuneFiche}</p>
          )}
          <div className={styles.formulaire}>
            <label className={styles.fichier}>
              {fiche ? fr.impression.remplacer : fr.impression.choisir}
              <input type="file" accept="application/pdf,.pdf" onChange={(e) => void fournir(e)} />
            </label>
            {fiche && (
              <button type="button" className={styles.bouton} onClick={() => void oublier()}>
                {fr.impression.oublier}
              </button>
            )}
          </div>
          <details>
            <summary>{fr.impression.placement}</summary>
            <div className={styles.formulaire}>
              <label className={styles.champ}>
                {fr.impression.droite}
                <input
                  type="number"
                  step="0.5"
                  value={decalage.x}
                  onChange={(e) => regler('x', e.target.value)}
                />
              </label>
              <label className={styles.champ}>
                {fr.impression.bas}
                <input
                  type="number"
                  step="0.5"
                  value={decalage.y}
                  onChange={(e) => regler('y', e.target.value)}
                />
              </label>
            </div>
            <p className={styles.intro}>{fr.impression.placementAide}</p>
          </details>
          <p>
            <button
              type="button"
              className={`${styles.bouton} ${styles.boutonPrincipal}`}
              disabled={!fiche || enCours}
              onClick={() => void imprimer('officielle')}
            >
              {fr.impression.imprimerOfficielle}
            </button>
          </p>
        </section>
      )}

      <section aria-labelledby="titre-maison">
        <h2 id="titre-maison" className={styles.sousTitre}>
          {fr.impression.maison}
        </h2>
        <p className={styles.intro}>{fr.impression.maisonIntro}</p>
        <p>
          <button
            type="button"
            className={
              etat.ficheOfficielle && fiche
                ? styles.bouton
                : `${styles.bouton} ${styles.boutonPrincipal}`
            }
            disabled={enCours}
            onClick={() => void imprimer('maison')}
          >
            {fr.impression.imprimerMaison}
          </button>
        </p>
      </section>
      {retour}
    </Gabarit>
  );
}
