import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { ElementPackPerso } from '@compagnon/moteur';
import type {
  ApercuImportPackPerso,
  ListePacksPerso,
  PackPersoInstalle,
  UtilisationPackPerso,
} from '../../application/cas-usage/packs-perso.ts';
import { Gabarit } from '../composants/Gabarit.tsx';
import { ZoneFichier } from '../composants/ZoneFichier.tsx';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import { telechargerTexte as telecharger } from '../telecharger.ts';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Un fichier choisi, validé, en attente de confirmation. */
interface ImportEnAttente {
  readonly texte: string;
  readonly apercu: ApercuImportPackPerso;
}

/** Une liste d'éléments sous un titre (« Ajoutés (2) »), rien si elle est vide. */
function ListeElements({
  titre,
  elements,
}: {
  titre: string;
  elements: readonly ElementPackPerso[];
}) {
  if (elements.length === 0) return null;
  return (
    <>
      <h3 className={styles.sousTitre}>{titre}</h3>
      <ul>
        {elements.map((e) => (
          <li key={e.id}>{fr.packsPerso.element(e.famille, e.nom)}</li>
        ))}
      </ul>
    </>
  );
}

/** Les personnages qui utilisent des éléments, un par ligne. */
function ListeUtilisations({ utilisations }: { utilisations: readonly UtilisationPackPerso[] }) {
  return (
    <ul>
      {utilisations.map((u) => (
        <li key={u.personnageId}>{fr.packsPerso.utilisation(u.nom, u.elements)}</li>
      ))}
    </ul>
  );
}

/** Ce que l'import changerait, avec les boutons pour confirmer ou annuler. */
function Apercu({
  apercu,
  confirmer,
  annuler,
}: {
  apercu: ApercuImportPackPerso;
  confirmer: () => void;
  annuler: () => void;
}) {
  const { pack, remplace, ajoutes, modifies, retires, personnagesTouches } = apercu;
  const aucunChangement = ajoutes.length + modifies.length + retires.length === 0;
  return (
    <section className={styles.rapport} aria-label={fr.packsPerso.apercuTitre(pack.nom)}>
      <h2 className={styles.sousTitre}>{fr.packsPerso.apercuTitre(pack.nom)}</h2>
      <p>{remplace ? fr.packsPerso.apercuRemplace : fr.packsPerso.apercuNouveau}</p>
      <p>
        <small>{fr.packsPerso.contenu(pack.contenu)}</small>
      </p>
      {remplace && (
        <>
          {aucunChangement && <p>{fr.packsPerso.aucunChangement}</p>}
          <ListeElements titre={fr.packsPerso.ajoutes(ajoutes.length)} elements={ajoutes} />
          <ListeElements titre={fr.packsPerso.modifies(modifies.length)} elements={modifies} />
          <ListeElements titre={fr.packsPerso.retires(retires.length)} elements={retires} />
        </>
      )}
      {personnagesTouches.length > 0 && (
        <div role="alert">
          <p className={styles.erreur}>{fr.packsPerso.personnagesTouches}</p>
          <ListeUtilisations utilisations={personnagesTouches} />
        </div>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={`${styles.bouton} ${styles.boutonPrincipal}`}
          onClick={confirmer}
        >
          {fr.packsPerso.confirmerImport}
        </button>
        <button type="button" className={styles.bouton} onClick={annuler}>
          {fr.packsPerso.annulerImport}
        </button>
      </div>
    </section>
  );
}

/** Les packs perso d'un univers : import avec aperçu, modèle, liste, contenu et suppression. */
export function PagePacksPerso() {
  const univers = useUniversCourant();
  const { packsPerso: services } = useServices();
  const [liste, setListe] = useState<ListePacksPerso | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [enAttente, setEnAttente] = useState<ImportEnAttente | null>(null);
  const [aSupprimer, setASupprimer] = useState<{
    cle: string;
    utilisations: readonly UtilisationPackPerso[];
  } | null>(null);
  const [protege, setProtege] = useState<boolean | undefined>(undefined);
  const [version, setVersion] = useState(0);
  const universId = univers?.id;

  useEffect(() => {
    if (!universId) return;
    let actif = true;
    void Promise.all([services.lister(universId), services.stockageProtege()]).then(
      ([lue, etat]) => {
        if (!actif) return;
        setListe(lue);
        setProtege(etat);
      },
    );
    return () => {
      actif = false;
    };
  }, [services, universId, version]);

  if (!univers) return <PageIntrouvable />;

  const retour = (
    <p>
      <Link className={styles.lien} to={`/univers/${univers.id}/joueur`}>
        {fr.packsPerso.retour}
      </Link>
    </p>
  );

  if (!services.accepte(univers.id))
    return (
      <Gabarit univers={univers} role="joueur">
        <h1 className={styles.titre}>{fr.packsPerso.titre}</h1>
        <p className={styles.intro}>{fr.packsPerso.nonAccepte}</p>
        {retour}
      </Gabarit>
    );

  /** Le fichier choisi est validé et comparé ; rien n'est enregistré avant confirmation. */
  const choisir = async (fichier: File) => {
    const texte = await fichier.text();
    const resultat = await services.previsualiser(univers.id, texte);
    setMessage(null);
    if (!resultat.ok) {
      setEnAttente(null);
      setErreur(resultat.erreur);
      return;
    }
    setErreur(null);
    setEnAttente({ texte, apercu: resultat.valeur });
  };

  const importer = async (texte: string) => {
    const resultat = await services.importer(univers.id, texte);
    setEnAttente(null);
    if (!resultat.ok) {
      setErreur(resultat.erreur);
      return;
    }
    const { pack, remplace, stockageProtege } = resultat.valeur;
    setErreur(null);
    setMessage(
      [
        remplace ? fr.packsPerso.remplace(pack.nom) : fr.packsPerso.importe(pack.nom),
        stockageProtege ? fr.packsPerso.stockageProtege : fr.packsPerso.stockageNonProtege,
      ].join(' '),
    );
    setVersion((v) => v + 1);
  };

  const annulerImport = () => {
    setEnAttente(null);
    setMessage(fr.packsPerso.importAnnule);
  };

  const telechargerFichier = async (pack: PackPersoInstalle) => {
    const texte = await services.fichier(pack.cle);
    if (texte !== undefined) telecharger(`pack-perso-${pack.id}.json`, texte);
  };

  /** Avant de confirmer, on dit quels personnages perdraient des éléments. */
  const demanderSuppression = async (pack: PackPersoInstalle) => {
    setASupprimer({ cle: pack.cle, utilisations: await services.utilisations(pack.cle) });
  };

  const supprimer = async (pack: PackPersoInstalle) => {
    await services.supprimer(pack.cle);
    setASupprimer(null);
    setMessage(null);
    setVersion((v) => v + 1);
  };

  const modele = services.modele(univers.id);
  const schema = services.schemaJson(univers.id);

  return (
    <Gabarit univers={univers} role="joueur">
      <h1 className={styles.titre}>{fr.packsPerso.titre}</h1>
      <p className={styles.intro}>{fr.packsPerso.intro}</p>

      <ZoneFichier
        libelle={fr.packsPerso.importer}
        accept=".json,application/json"
        onFichier={(fichier) => void choisir(fichier)}
      />
      <div className={styles.formulaire}>
        {modele && (
          <button
            type="button"
            className={styles.bouton}
            onClick={() => telecharger(`pack-perso-${univers.id}-modele.json`, modele)}
          >
            {fr.packsPerso.modele}
          </button>
        )}
        {schema && (
          <button
            type="button"
            className={styles.bouton}
            onClick={() => telecharger(`schema-pack-perso-${univers.id}.json`, schema)}
          >
            {fr.packsPerso.schema}
          </button>
        )}
      </div>
      {modele && <p className={styles.intro}>{fr.packsPerso.aideModele}</p>}

      {erreur && (
        <pre role="alert" className={styles.erreurDetaillee}>
          {erreur}
        </pre>
      )}
      {enAttente && (
        <Apercu
          apercu={enAttente.apercu}
          confirmer={() => void importer(enAttente.texte)}
          annuler={annulerImport}
        />
      )}
      {message && <p role="status">{message}</p>}

      {liste === null ? (
        <p>{fr.packsPerso.chargement}</p>
      ) : (
        <>
          {liste.packs.length === 0 ? (
            <div className={styles.vide}>
              <p>{fr.packsPerso.vide}</p>
            </div>
          ) : (
            <>
              <p className={protege ? styles.ok : styles.intro}>
                {protege ? fr.packsPerso.stockageProtege : fr.packsPerso.stockageNonProtege}
              </p>
              <ul className={styles.liste} aria-label={fr.packsPerso.titre}>
                {liste.packs.map((pack) => (
                  <li key={pack.cle} className={styles.ligne}>
                    <span>
                      <Link
                        className={styles.nomLien}
                        to={`/univers/${univers.id}/packs-perso/${pack.id}`}
                      >
                        {pack.nom}
                      </Link>{' '}
                      <span className={`${styles.badge} ${styles.badgeAccent}`}>
                        {fr.packsPerso.badge}
                      </span>
                      <br />
                      <small>{fr.packsPerso.contenu(pack.contenu)}</small>
                      <br />
                      <small>
                        {fr.packsPerso.importeLe(formatDate.format(new Date(pack.importeLe)))}
                      </small>
                      {aSupprimer?.cle === pack.cle && aSupprimer.utilisations.length > 0 && (
                        <span role="alert">
                          <br />
                          <strong>{fr.packsPerso.utiliseParAvant}</strong>
                          <ListeUtilisations utilisations={aSupprimer.utilisations} />
                        </span>
                      )}
                    </span>
                    <span className={styles.actions}>
                      <Link
                        className={`${styles.bouton} ${styles.boutonLien}`}
                        to={`/univers/${univers.id}/packs-perso/${pack.id}`}
                        aria-label={`${fr.packsPerso.voirContenu} : ${pack.nom}`}
                      >
                        {fr.packsPerso.voirContenu}
                      </Link>
                      <button
                        type="button"
                        className={styles.bouton}
                        aria-label={`${fr.packsPerso.telechargerFichier} : ${pack.nom}`}
                        onClick={() => void telechargerFichier(pack)}
                      >
                        {fr.packsPerso.telechargerFichier}
                      </button>
                      {aSupprimer?.cle === pack.cle ? (
                        <>
                          <button
                            type="button"
                            className={`${styles.bouton} ${styles.boutonDanger}`}
                            onClick={() => void supprimer(pack)}
                          >
                            {fr.packsPerso.confirmer(pack.nom)}
                          </button>
                          <button
                            type="button"
                            className={styles.bouton}
                            onClick={() => setASupprimer(null)}
                          >
                            {fr.packsPerso.annuler}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={styles.bouton}
                          aria-label={`${fr.packsPerso.supprimer} ${pack.nom}`}
                          onClick={() => void demanderSuppression(pack)}
                        >
                          {fr.packsPerso.supprimer}
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {liste.illisibles > 0 && (
            <p role="status">{fr.packsPerso.illisibles(liste.illisibles)}</p>
          )}
        </>
      )}
      {retour}
    </Gabarit>
  );
}
