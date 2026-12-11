/** Port : l'heure et les identifiants, remplacés par des valeurs fixes dans les tests. */
export interface Horloge {
  maintenant(): Date;
}

export interface GenerateurIdentifiants {
  nouveau(): string;
}
