/** Fichiers lus comme du texte dans les tests (`import xml from './x.xml?raw'`, géré par Vite). */
declare module '*.xml?raw' {
  const texte: string;
  export default texte;
}
