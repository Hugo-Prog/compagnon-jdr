/** Adaptateur : empreinte SHA-256 avec Web Crypto, disponible hors ligne dans le navigateur. */
import type { CalculEmpreinte } from '../application/ports/impression.ts';

export const empreinteWebCrypto: CalculEmpreinte = {
  async sha256(octets) {
    const hash = await globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(octets));
    return [...new Uint8Array(hash)].map((o) => o.toString(16).padStart(2, '0')).join('');
  },
};
