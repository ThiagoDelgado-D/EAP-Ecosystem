import type { DecryptedSecret, Keystore } from "../keystore.port.js";

export interface FakeKeystoreState {
  backend: string;
  available: boolean;
  protecting: boolean;
  generation: number;
  rotated: boolean;
  saving: boolean;
}

export class FakeKeystore implements Keystore {
  private readonly state: FakeKeystoreState;

  constructor(state: Partial<FakeKeystoreState> = {}) {
    this.state = {
      backend: "gnome_libsecret",
      available: true,
      protecting: true,
      generation: 1,
      rotated: false,
      saving: true,
      ...state,
    };
  }

  backend(): string {
    return this.state.backend;
  }

  isAvailable(): Promise<boolean> {
    return Promise.resolve(this.state.available);
  }

  encrypt(secret: string): Promise<Buffer> {
    const sealed = `${this.state.backend}|${this.state.generation}|${secret}`;
    return Promise.resolve(Buffer.from(sealed).reverse());
  }

  decrypt(encrypted: Uint8Array): Promise<DecryptedSecret> {
    const [backend, , secret] = Buffer.from(encrypted)
      .reverse()
      .toString()
      .split("|");
    if (backend !== this.state.backend) {
      return Promise.reject(new Error("sealed by another keystore"));
    }
    return Promise.resolve({ secret, shouldReEncrypt: this.state.rotated });
  }

  protects(): boolean {
    return this.state.protecting;
  }

  waitUntilSaved(): Promise<boolean> {
    return Promise.resolve(this.state.saving);
  }
}
