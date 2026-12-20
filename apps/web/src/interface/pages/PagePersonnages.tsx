import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import type { Personnage } from '@compagnon/moteur';
import type {
  ImportJson,
  ListePersonnages,
  PersonnageImporte,
} from '../../application/cas-usage/personnages.ts';
import { AvisExport, useExport } from '../composants/Export.tsx';
import { Gabarit } from '../composants/Gabarit.tsx';
import { telechargerTexte } from '../telecharger.ts';
import { fr } from '../i18n/fr.ts';
import { useServices } from '../services.tsx';
import { useUniversCourant } from '../univers-courant.ts';
import { PageIntrouvable } from './PageIntrouvable.tsx';
import styles from './pages.module.css';

const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** Espace du joueur : ses personnages, enregistrés sur l'appareil. */
/** Un nom de fichier sans accents ni caractères spéciaux. */
const nomFichier = (nom: string) =>
  nom
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\w -]/g, '')
    .trim() || 'sans nom';

export function PagePersonnages() {
  const univers = useUniversCourant();
  const { personnages: services, packsPerso, impression, compendium } = useServices();
  const [liste, setListe] = useState<ListePersonnages | null>(null);
  const [nom, setNom] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  const [importe, setImporte] = useState<PersonnageImporte | null>(null);
  const [importeJson, setImporteJson] = useState<ImportJson | null>(null);
  const exportJson = useExport();
  const universId = univers?.id;
  const navigate = useNavigate();

  // Incrémenté après chaque création ou suppression, pour relire la liste.
  const [version, setVersion] = useState(0);
  const recharger = () => setVersion((v) => v + 1);

  useEffect(() => {
    if (!universId) return;
    let actif = true;
    void services.lister(universId).then((lue) => {
      if (actif) setListe(lue);
    });
    return () => {
      actif = false;
    };
  }, [services, universId, version]);

  if (!univers) return <PageIntrouvable />;

  const creer = async (evenement: FormEvent) => {
    evenement.preventDefault();
    const resultat = await services.creer(univers.id, nom);
    if (!resultat.ok) {
      setErreur(resultat.erreur);
      return;
    }
    setErreur(null);
    setNom('');
    // Un nouveau personnage se construit avec l'assistant, si le système en propose un.
    if (assistant) void navigate(`/univers/${univers.id}/joueur/${resultat.valeur.id}/assistant`);
    else recharger();
  };

  const importer = async (formatId: string, evenement: ChangeEvent<HTMLInputElement>) => {
    const champ = evenement.currentTarget;
    const fichier = champ.files?.[0];
    if (!fichier) return;
    const resultat = await services.importer(univers.id, formatId, await fichier.text());
    // Vide le champ : le même fichier, corrigé, peut être choisi à nouveau.
    champ.value = '';
    if (!resultat.ok) {
      setImporte(null);
      setErreur(resultat.erreur);
      return;
    }
    setErreur(null);
    setImporte(resultat.valeur);
    recharger();
  };

  const importerJson = async (evenement: ChangeEvent<HTMLInputElement>) => {
    const champ = evenement.currentTarget;
    const fichier = champ.files?.[0];
    if (!fichier) return;
    const resultat = await services.importerJson(univers.id, await fichier.text());
    champ.value = '';
    setImporte(null);
    exportJson.fermer();
    if (!resultat.ok) {
      setImporteJson(null);
      setErreur(resultat.erreur);
      return;
    }
    setErreur(null);
    setImporteJson(resultat.valeur);
    recharger();
  };

  const formats = services.formatsImport(univers.id);
  const assistant = services.proposeAssistant(univers.id);
  const json = services.proposeJson(univers.id);

  /** Garde les données d'un personnage illisible, telles quelles, avant toute suppression. */
  const telechargerBrut = async (id: string, nomPerso: string) => {
    const texte = await services.donneesBrutes(id);
    if (texte !== undefined)
      telechargerTexte(`Personnage illisible ${nomFichier(nomPerso)}.json`, texte);
  };

  const supprimerIllisible = async (id: string) => {
    await services.supprimer(id);
    setASupprimer(null);
    recharger();
  };

  const supprimer = async (personnage: Personnage) => {
    await services.supprimer(personnage.id);
    setASupprimer(null);
    recharger();
  };

  const nomAffiche = (p: Personnage) => p.nom || fr.personnages.sansNom;

  return (
    <Gabarit univers={univers} role="joueur">
      <h1 className={styles.titre}>{fr.personnages.titre}</h1>
      <p className={styles.intro}>{fr.personnages.intro}</p>

      <form className={styles.formulaire} onSubmit={(e) => void creer(e)}>
        <label className={styles.champ}>
          {fr.personnages.nom}
          <input value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="off" />
        </label>
        <button type="submit" className={`${styles.bouton} ${styles.boutonPrincipal}`}>
          {fr.personnages.creer}
        </button>
      </form>
      {json && (
        <fieldset className={styles.formulaire}>
          <legend>{fr.personnages.importer}</legend>
          <label className={styles.fichier}>
            {fr.personnages.importerJson}
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => void importerJson(e)}
            />
          </label>
          {formats.map((format) => (
            <label key={format.id} className={styles.fichier}>
              {format.libelle}
              <input
                type="file"
                accept={format.accepte}
                onChange={(e) => void importer(format.id, e)}
              />
            </label>
          ))}
        </fieldset>
      )}

      {erreur && (
        <p role="alert" className={styles.erreurDetaillee}>
          {erreur}
        </p>
      )}

      <AvisExport avis={exportJson.avis} />

      {importeJson && (
        <section
          className={styles.rapport}
          aria-label={fr.personnages.importesJson(importeJson.personnages.map(nomAffiche))}
        >
          <p role="status">
            <strong>{fr.personnages.importesJson(importeJson.personnages.map(nomAffiche))}</strong>
          </p>
          {importeJson.remarques.length > 0 && (
            <ul>
              {importeJson.remarques.map((remarque) => (
                <li key={remarque}>{remarque}</li>
              ))}
            </ul>
          )}
          <div className={styles.actions}>
            <button type="button" className={styles.bouton} onClick={() => setImporteJson(null)}>
              {fr.personnages.fermerRapport}
            </button>
          </div>
        </section>
      )}

      {importe && (
        <section
          className={styles.rapport}
          aria-label={fr.personnages.importe(nomAffiche(importe.personnage))}
        >
          <p role="status">
            <strong>{fr.personnages.importe(nomAffiche(importe.personnage))}</strong>
          </p>
          {(
            [
              ['repris', fr.personnages.repris],
              ['perso', fr.personnages.perso],
              ['aVerifier', fr.personnages.aVerifier],
            ] as const
          ).map(
            ([cle, titre]) =>
              importe.rapport[cle].length > 0 && (
                <div key={cle}>
                  <h2 className={styles.sousTitre}>{titre}</h2>
                  <ul>
                    {importe.rapport[cle].map((ligne) => (
                      <li key={ligne}>{ligne}</li>
                    ))}
                  </ul>
                </div>
              ),
          )}
          <div className={styles.actions}>
            {assistant && (
              <Link
                className={`${styles.bouton} ${styles.boutonPrincipal} ${styles.boutonLien}`}
                to={`/univers/${univers.id}/joueur/${importe.personnage.id}/assistant`}
              >
                {fr.personnages.completer}
              </Link>
            )}
            <button type="button" className={styles.bouton} onClick={() => setImporte(null)}>
              {fr.personnages.fermerRapport}
            </button>
          </div>
        </section>
      )}

      {liste === null ? (
        <p>{fr.personnages.chargement}</p>
      ) : (
        <>
          {liste.personnages.length === 0 ? (
            <div className={styles.vide}>
              <p>{fr.personnages.vide}</p>
            </div>
          ) : (
            <ul className={styles.liste} aria-label={fr.personnages.titre}>
              {liste.personnages.map((p) => (
                <li key={p.id} className={styles.ligne}>
                  <span>
                    {assistant ? (
                      <Link
                        className={styles.nomLien}
                        to={`/univers/${univers.id}/joueur/${p.id}`}
                        aria-label={fr.personnages.ouvrir(nomAffiche(p))}
                      >
                        {nomAffiche(p)}
                      </Link>
                    ) : (
                      <strong>{nomAffiche(p)}</strong>
                    )}
                    <br />
                    <small>{fr.personnages.modifieLe(formatDate.format(new Date(p.majLe)))}</small>
                  </span>
                  <span className={styles.actions}>
                    {assistant && (
                      <Link
                        className={`${styles.bouton} ${styles.boutonPrincipal} ${styles.boutonLien}`}
                        to={`/univers/${univers.id}/joueur/${p.id}/jouer`}
                        aria-label={`${fr.personnages.jouer} ${nomAffiche(p)}`}
                      >
                        {fr.personnages.jouer}
                      </Link>
                    )}
                    {impression.proposee(univers.id) && (
                      <Link
                        className={styles.bouton}
                        to={`/univers/${univers.id}/joueur/${p.id}/imprimer`}
                        aria-label={`${fr.personnages.imprimer} ${nomAffiche(p)}`}
                      >
                        {fr.personnages.imprimer}
                      </Link>
                    )}
                    {json && (
                      <button
                        type="button"
                        className={styles.bouton}
                        aria-label={`${fr.personnages.exporter} ${nomAffiche(p)}`}
                        onClick={() => void exportJson.exporter(p.id)}
                      >
                        {fr.personnages.exporter}
                      </button>
                    )}
                    {aSupprimer === p.id ? (
                      <>
                        <button
                          type="button"
                          className={`${styles.bouton} ${styles.boutonDanger}`}
                          onClick={() => void supprimer(p)}
                        >
                          {fr.personnages.confirmer(nomAffiche(p))}
                        </button>
                        <button
                          type="button"
                          className={styles.bouton}
                          onClick={() => setASupprimer(null)}
                        >
                          {fr.personnages.annuler}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className={styles.bouton}
                        aria-label={`${fr.personnages.supprimer} ${nomAffiche(p)}`}
                        onClick={() => setASupprimer(p.id)}
                      >
                        {fr.personnages.supprimer}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {liste.illisibles > 0 && (
            <div className={styles.rapport}>
              <p role="status">{fr.personnages.illisibles(liste.illisibles)}</p>
              <details>
                <summary>{fr.personnages.illisiblesDetail}</summary>
                <ul>
                  {liste.detailsIllisibles.map((p, i) => (
                    <li key={p.id ?? i}>
                      <strong>{p.nom}</strong>
                      <pre className={styles.erreurDetaillee}>{p.erreur}</pre>
                      {p.id && (
                        <span className={styles.actions}>
                          <button
                            type="button"
                            className={styles.bouton}
                            onClick={() => void telechargerBrut(p.id!, p.nom)}
                          >
                            {fr.personnages.telechargerBrut}
                          </button>
                          {aSupprimer === p.id ? (
                            <>
                              <button
                                type="button"
                                className={`${styles.bouton} ${styles.boutonDanger}`}
                                onClick={() => void supprimerIllisible(p.id!)}
                              >
                                {fr.personnages.confirmer(p.nom)}
                              </button>
                              <button
                                type="button"
                                className={styles.bouton}
                                onClick={() => setASupprimer(null)}
                              >
                                {fr.personnages.annuler}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className={styles.bouton}
                              aria-label={`${fr.personnages.supprimer} ${p.nom}`}
                              onClick={() => setASupprimer(p.id)}
                            >
                              {fr.personnages.supprimer}
                            </button>
                          )}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className={styles.intro}>{fr.personnages.illisiblesAide}</p>
              </details>
            </div>
          )}
        </>
      )}
      {compendium?.propose(univers.id) && (
        <p>
          <Link className={styles.lien} to={`/univers/${univers.id}/compendium`}>
            {fr.compendium.lien}
          </Link>
        </p>
      )}
      {packsPerso.accepte(univers.id) && (
        <p>
          <Link className={styles.lien} to={`/univers/${univers.id}/packs-perso`}>
            {fr.packsPerso.lien}
          </Link>
        </p>
      )}
    </Gabarit>
  );
}
