import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sealMnemonicWithPin, openMnemonicWithPin } from "./pin-session.ts";

describe("PIN session", () => {
  const mnemonic = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
  const pin = "123456";

  it("seals and opens mnemonic with PIN", async () => {
    const blob = await sealMnemonicWithPin(pin, mnemonic);
    assert.equal(blob.v, 1);
    assert.equal(blob.alg, "AES-GCM");
    const recovered = await openMnemonicWithPin(pin, blob);
    assert.equal(recovered, mnemonic);
  });

  it("rejects a 4-digit PIN and a PIN shorter than 6", async () => {
    await assert.rejects(() => sealMnemonicWithPin("1234", mnemonic), /4 цифр/);
    await assert.rejects(() => sealMnemonicWithPin("12345", mnemonic), /минимум 6/);
  });

  it("fails to open with wrong PIN", async () => {
    const blob = await sealMnemonicWithPin(pin, mnemonic);
    await assert.rejects(() => openMnemonicWithPin("wrong-pin", blob));
  });
});
