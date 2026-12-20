/**
 * Parcours du joueur, de l'accueil à « Mon personnage », avec un pack perso inventé :
 * le parcours que la v0.2 vérifiait à la main (voir docs/versions/v0.2.0.md, « Écarts »).
 */
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

/** Le modèle de pack perso livré avec l'appli : uniquement du contenu inventé. */
const MODELE = fileURLToPath(
  new URL('../packages/packs/5e-srd/src/pack-perso/modele-pack-perso.json', import.meta.url),
);

test('accueil, pack perso, assistant, « Mon personnage », puis hors ligne', async ({
  page,
  context,
}) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));

  // --- Accueil : l'univers, puis le rôle -------------------------------------------------
  await page.goto('./');
  await page
    .getByRole('button', { name: /5e édition/ })
    .first()
    .click();
  await page
    .getByRole('button', { name: /^Joueur/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: /personnages/i }).first()).toBeVisible();

  // --- Pack perso : aperçu, import, contenu -----------------------------------------------
  await page.getByRole('link', { name: 'Mes packs perso' }).click();
  await page.getByLabel('Importer un pack perso (fichier JSON)').setInputFiles(MODELE);
  const apercu = page.getByRole('region', { name: 'Aperçu de « Exemple inventé »' });
  await expect(apercu).toContainText('Nouveau pack : rien n’est encore enregistré.');
  await apercu.getByRole('button', { name: 'Importer', exact: true }).click();
  await expect(page.getByRole('status').first()).toContainText('« Exemple inventé » est importé.');

  await page.getByRole('link', { name: 'Voir le contenu : Exemple inventé' }).click();
  await page.getByRole('searchbox', { name: 'Rechercher' }).fill('lanterne');
  await expect(page.getByRole('region', { name: 'Sous-classes' })).toContainText(
    'Serment de la Lanterne',
  );
  await page.getByRole('link', { name: 'Revenir à mes packs perso' }).click();
  await page.getByRole('link', { name: 'Revenir à mes personnages' }).click();

  // --- Compendium : le contenu perso s'y trouve, avec son badge ----------------------------
  await page.getByRole('link', { name: 'Compendium' }).click();
  await page.getByRole('searchbox', { name: 'Rechercher dans le compendium' }).fill('veilleur');
  await expect(page.getByRole('button', { name: /Rayon du veilleur/ })).toContainText(
    'perso · Exemple inventé',
  );
  await page.getByRole('button', { name: /Rayon du veilleur/ }).click();
  await expect(page.getByRole('article', { name: /Rayon du veilleur/ })).toBeVisible();
  await page.getByRole('link', { name: 'Revenir à mes personnages' }).click();

  // --- Assistant : un paladin de niveau 3, serment du pack perso -------------------------
  await page.getByLabel('Nom du nouveau personnage').fill('Aube');
  await page.getByRole('button', { name: 'Créer' }).click();
  await expect(page).toHaveURL(/assistant/);
  await page
    .getByRole('button', { name: /^Paladin/ })
    .first()
    .click();
  for (let i = 0; i < 2; i++)
    await page.getByRole('button', { name: 'Niveau du personnage : plus un' }).click();
  const etapes = page.getByRole('navigation', { name: 'Étapes' });
  await etapes.getByRole('button', { name: /Sous-classe/ }).click();
  await page
    .getByRole('button', { name: /^Serment de la Lanterne/ })
    .first()
    .click();
  await etapes.getByRole('button', { name: /Options/ }).click();
  await page
    .getByRole('button', { name: /^Éclat protecteur/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();

  // --- « Mon personnage » : le contenu perso, avec son badge -----------------------------
  await expect(page.getByRole('heading', { name: 'Aube' }).first()).toBeVisible();
  await expect(page.getByText('Lueur du veilleur').first()).toBeVisible();
  await expect(page.getByText('Éclat protecteur').first()).toBeVisible();

  // --- Fiche de jeu : dégâts, puis repos long confirmé ----------------------------------
  await page.getByRole('link', { name: 'Jouer (fiche de jeu)' }).click();
  const pv = page.getByLabel(/^Points de vie : \d+ sur \d+$/);
  const max = Number((await pv.getAttribute('aria-label'))!.match(/sur (\d+)/)![1]);
  await page.getByRole('spinbutton', { name: 'Montant' }).fill('5');
  await page.getByRole('button', { name: 'Dégâts' }).click();
  await expect(page.getByLabel(`Points de vie : ${max - 5} sur ${max}`)).toBeVisible();
  await page.getByRole('button', { name: 'Repos long', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmer : repos long' }).click();
  await expect(page.getByLabel(`Points de vie : ${max} sur ${max}`)).toBeVisible();
  await page.getByRole('link', { name: 'Mon personnage' }).click();
  await expect(page.getByRole('heading', { name: 'Aube' }).first()).toBeVisible();

  // --- Hors ligne : une fois le service worker en place, l'appli se recharge sans réseau ---
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Aube' }).first()).toBeVisible();
  await context.setOffline(false);

  expect(erreurs).toEqual([]);
});
