/**
 * Optional PIN layer on top of encryptWithPassword.
 * When locked, wipe mnemonic from in-memory Identity (see store.lockWithPin).
 */
import { utf8Decode, utf8Encode } from "./bytes";
import { decryptWithPassword, encryptWithPassword, type EncryptedBlob } from "./secret";

export const PIN_META_KEY = "pinBlob";

/** 4-digit PINs are rejected: 10^4 guesses against 210k PBKDF2 iterations is minutes. */
export function assertPinStrength(pin: string): void {
  if (/^\d{4}$/.test(pin)) throw new Error("PIN из 4 цифр запрещён");
  if (pin.length < 6) throw new Error("PIN: минимум 6 символов");
}

export async function sealMnemonicWithPin(pin: string, mnemonic: string): Promise<EncryptedBlob> {
  assertPinStrength(pin);
  return encryptWithPassword(pin, utf8Encode(mnemonic));
}

export async function openMnemonicWithPin(pin: string, blob: EncryptedBlob): Promise<string> {
  const pt = await decryptWithPassword(pin, blob);
  return utf8Decode(pt);
}
