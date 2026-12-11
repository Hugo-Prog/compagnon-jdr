import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import type { Action, Personnage } from '@compagnon/moteur';
import type { PersonnageOuvert } from '../../application/cas-usage/personnages.ts';
import { Blocs } from '../composants/Blocs.tsx';
import { Gabarit } from '../composants/Gabarit.tsx';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

/** Remonte en haut de page au changement d'étape. */
const enHaut = () => window.scrollTo(0, 0);

/**
 * L'assistant, en mode modification : les étapes et leur contenu viennent du système du
 * personnage. Il s'ouvre sur l'étape demandée (`?etape=`), sinon sur la première étape
 * incomplète. Rien n'est enregistré avant « Enregistrer ».
 */
export function PageAssistant() {
  const univers = useUniversCourant();
  const { personnageId = '' } = useParams();
  const [recherche] = useSearchParams();
  const navigate = useNavigate();
  const { personnages: services } = useServices();
  const [ouvert, setOuvert] = useState<PersonnageOuvert | null>(null);
  const [brouillon, setBrouillon] = useState<Personnage | null>(null);
  const [etapeId, setEtapeId] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const etapeDemandee = recherche.get('etape');

  useEffect(() => {
    let actif = true;
    void services.ouvrir(personnageId).then((resultat) => {
      if (!actif) return;
      if (!resultat.ok) {
        setErreur(resultat.erreur);
        return;
      }
      const { personnage, editeur } = resultat.valeur;
      const etapes = editeur.etapes(personnage);
      setOuvert(resultat.valeur);
      setBrouillon(personnage);
      setEtapeId(
        etapes.find((e) => e.id === etapeDemandee)?.id ??
          etapes.find((e) => e.manque)?.id ??
          etapes[0]?.id ??
          '',
      );
    });
    return () => {
      actif = false;
    };
  }, [services, personnageId, etapeDemandee]);

  if (!univers) return <PageIntrouvable />;
  const adresseResume = `/univers/${univers.id}/joueur/${personnageId}`;

  if (!ouvert || !brouillon)
    return (
      <Gabarit univers={univers} role="joueur">
        {erreur ? (
          <>
            <p role="alert" className={styles.erreur}>
              {erreur}
            </p>
            <Link className={styles.lien} to={`/univers/${univers.id}/joueur`}>
              {fr.monPersonnage.retour}
            </Link>
          </>
        ) : (
          <p>{fr.assistant.chargement}</p>
        )}
      </Gabarit>
    );

  const { editeur } = ouvert;
  const etapes = editeur.etapes(brouillon);
  const index = Math.max(
    0,
    etapes.findIndex((e) => e.id === etapeId),
  );
  const etape = etapes[index]!;
  const page = editeur.etape(brouillon, etape.id);
  const aFaire = etapes.filter((e) => e.manque);
  const derniere = index === etapes.length - 1;

  const aller = (i: number) => {
    setEtapeId(etapes[i]?.id ?? etape.id);
    enHaut();
  };
  const surAction = (action: Action) => setBrouillon((p) => p && editeur.appliquer(p, action));
  const enregistrer = async () => {
    setEnCours(true);
    const fini = editeur.terminer(brouillon);
    const resultat = await services.modifier(personnageId, () => fini);
    setEnCours(false);
    if (!resultat.ok) {
      setErreur(resultat.erreur);
      return;
    }
    void navigate(adresseResume);
  };

  return (
    <Gabarit univers={univers} role="joueur">
      <h1 className={styles.titre}>
        {fr.assistant.titre(brouillon.nom || fr.personnages.sansNom)}
      </h1>
      <nav aria-label={fr.assistant.etapes}>
        <ol className={styles.etapes}>
          {etapes.map((e, i) => (
            <li key={e.id}>
              <button
                type="button"
                className={`${styles.etape} ${i === index ? styles.etapeCourante : ''} ${
                  e.manque ? '' : styles.etapeFaite
                }`}
                aria-current={i === index ? 'step' : undefined}
                onClick={() => aller(i)}
              >
                <span aria-hidden="true">{e.manque ? i + 1 : '✓'}</span> {e.titre}
                {e.manque && <span className={styles.horsVue}> ({fr.assistant.etapeAFaire})</span>}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section className={styles.pageAssistant} aria-labelledby="titre-etape">
        <h2 id="titre-etape" className={styles.titreEtape}>
          {page.titre}
        </h2>
        {page.intro && <p className={styles.intro}>{page.intro}</p>}
        <Blocs blocs={page.blocs} surAction={surAction} />
      </section>

      <div className={styles.piedAssistant}>
        <p role="status" className={etape.manque ? styles.erreur : styles.ok}>
          {etape.manque ||
            (aFaire.length
              ? `${fr.assistant.etapeComplete} ${fr.assistant.restent(aFaire.map((e) => e.titre).join(', '))}`
              : fr.assistant.toutEstPret)}
        </p>
        {erreur && (
          <p role="alert" className={styles.erreurDetaillee}>
            {erreur}
          </p>
        )}
        <div className={styles.actions}>
          {index > 0 ? (
            <button type="button" className={styles.bouton} onClick={() => aller(index - 1)}>
              {fr.assistant.precedent}
            </button>
          ) : (
            <Link className={`${styles.bouton} ${styles.boutonLien}`} to={adresseResume}>
              {fr.assistant.annuler}
            </Link>
          )}
          {!derniere && (
            <button type="button" className={styles.bouton} onClick={() => aller(index + 1)}>
              {fr.assistant.suivant}
            </button>
          )}
          <button
            type="button"
            className={`${styles.bouton} ${styles.boutonPrincipal}`}
            disabled={enCours}
            onClick={() => void enregistrer()}
          >
            {enCours ? fr.assistant.enregistrement : fr.assistant.enregistrer}
          </button>
        </div>
      </div>
    </Gabarit>
  );
}
