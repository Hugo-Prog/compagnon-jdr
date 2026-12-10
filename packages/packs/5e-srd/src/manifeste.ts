import type { ManifesteSysteme } from '@compagnon/moteur';

/** Manifeste du pack 5e : nom générique, licence et mention d'attribution du SRD 5.2.1. */
export const manifeste5e: ManifesteSysteme = {
  id: '5e-srd',
  version: '0.1.0',
  nom: '5e édition, règles 2024',
  description: 'Compatible avec la 5e édition (règles 2024), contenu du SRD 5.2.1.',
  licence: {
    nom: 'CC-BY-4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/legalcode',
    attribution:
      'This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.',
  },
  origine: 'livre-avec-appli',
};
