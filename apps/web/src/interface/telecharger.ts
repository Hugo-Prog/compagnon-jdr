/** Propose un texte au téléchargement, sans quitter la page ni passer par le réseau. */
export function telechargerTexte(nomFichier: string, texte: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([texte], { type }));
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nomFichier;
  lien.click();
  URL.revokeObjectURL(url);
}
