import { describe, expect, it } from 'vitest';
import { empreinteWebCrypto } from './empreinte-webcrypto.ts';

describe('empreinte SHA-256', () => {
  it('donne l’empreinte connue de « abc »', async () => {
    expect(await empreinteWebCrypto.sha256(new TextEncoder().encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
