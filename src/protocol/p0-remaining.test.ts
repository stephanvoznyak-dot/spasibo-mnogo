import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMnemonic } from "../crypto/bip39.ts";
import { bytesToHex, randomBytes } from "../crypto/bytes.ts";
import { deriveKeypair } from "../crypto/keys.ts";
import { sign } from "../crypto/signature.ts";
import { exportHistoryJson, importHistoryJson } from "../storage/history-db.ts";
import { createSignedM1, signM2 } from "./act.ts";
import { deriveState } from "./derive.ts";
import { acceptEvent, appendAct, appendClearing, appendM2, findCycles, stateOf } from "./history.ts";
import { hashActBody } from "./serialization.ts";
import { ProtocolError, type Act, type History, type HistoryEvent } from "./types.ts";

function agent() {
  const keys = deriveKeypair(createMnemonic(12));
  return keys;
}

function finalAct(
  from: { secretKey: Uint8Array; publicKey: Uint8Array },
  to: { secretKey: Uint8Array; publicKey: Uint8Array },
  amount: number,
): Act {
  return signM2(
    createSignedM1({
      fromSecret: from.secretKey,
      fromPublic: from.publicKey,
      to: to.publicKey,
      amount,
    }),
    to.secretKey,
    to.publicKey,
  );
}

function triangle() {
  const a = agent();
  const b = agent();
  const c = agent();
  let history: History = [];
  const ab = finalAct(a, b, 18);
  const bc = finalAct(b, c, 12);
  const ca = finalAct(c, a, 8);
  history = appendAct(history, ab).history;
  history = appendAct(history, bc).history;
  history = appendAct(history, ca).history;
  return { a, b, c, history, ab, bc, ca };
}

describe("remaining is only derived from history", () => {
  it("does not revive a cleared debt by replaying the act or inventing a remainder", () => {
    const { history, ab } = triangle();
    const cycle = findCycles(history)[0]!;
    const cleared = appendClearing(history, cycle, { nonce: randomBytes(16), appliedAt: 1 });
    const id = bytesToHex(ab.hash);
    const left = cleared.state.remaining.get(id) ?? 0;
    assert.ok(left < 18);

    const actEvent = cleared.history.find((event) => event.kind === "act" && bytesToHex(event.wire.hash) === id)!;
    const replay = acceptEvent(cleared.history, actEvent);
    assert.equal(replay.added, false);
    assert.equal(stateOf(replay.history).remaining.get(id), left);

    const forged: HistoryEvent = {
      kind: "write_down",
      assertion: { actHash: ab.hash, delta: -1, appliedAt: 2 },
    };
    assert.throws(() => acceptEvent(cleared.history, forged), (err: unknown) => err instanceof ProtocolError);

    const tooBig: HistoryEvent = {
      kind: "write_down",
      assertion: { actHash: ab.hash, delta: left + 1, appliedAt: 3 },
    };
    assert.throws(
      () => acceptEvent(cleared.history, tooBig),
      (err: unknown) => err instanceof ProtocolError && err.code === "WRITE_DOWN",
    );
    assert.equal(stateOf(cleared.history).remaining.get(id), left);
  });

  it("refuses a second clearing of an edge that the first clearing already spent", () => {
    const { history } = triangle();
    const cycle = findCycles(history)[0]!;
    const once = appendClearing(history, cycle, { nonce: randomBytes(16), appliedAt: 1 });
    assert.throws(
      () => appendClearing(once.history, cycle, { nonce: randomBytes(16), appliedAt: 2 }),
      (err: unknown) => err instanceof ProtocolError && err.code === "F04",
    );
    assert.equal(stateOf(once.history).clearings.length, 1);
  });

  it("rejects a conflicting M2 before the remainder changes", () => {
    const a = agent();
    const b = agent();
    const act = createSignedM1({
      fromSecret: a.secretKey,
      fromPublic: a.publicKey,
      to: b.publicKey,
      amount: 7,
    });
    const signed = signM2(act, b.secretKey, b.publicKey);
    const once = appendM2(appendAct([], act).history, signed.hash, signed.sigM2!);
    const other = sign(hashActBody(act), a.secretKey);
    assert.throws(
      () => deriveState([...once.history, { kind: "m2", assertion: { actHash: act.hash, sigM2: other, appliedAt: 9 } }]),
      (err: unknown) => err instanceof ProtocolError && (err.code === "M2" || err.code === "SIG_M2"),
    );
    assert.equal(stateOf(once.history).remaining.get(bytesToHex(act.hash)), 7);
  });

  it("stops an import that would smuggle a write-down, a bad signature, or an overdraft", () => {
    const { a, history, ab } = triangle();
    const cycle = findCycles(history)[0]!;
    const sign = { authorPublic: a.publicKey, authorSecret: a.secretKey };
    const cleared = appendClearing(history, cycle, { nonce: randomBytes(16), appliedAt: 1, ...sign });
    const json = JSON.parse(exportHistoryJson(cleared.history)) as { events: Array<Record<string, unknown>> };

    json.events.push({ kind: "write_down", actHashHex: bytesToHex(ab.hash), delta: 1, appliedAt: 4 });
    assert.throws(
      () => importHistoryJson(JSON.stringify(json)),
      (err: unknown) => err instanceof ProtocolError && err.code === "WRITE_DOWN_FORBIDDEN",
    );

    const unsigned = JSON.parse(exportHistoryJson(history)) as { events: Array<Record<string, unknown>> };
    unsigned.events.push({
      kind: "clearing",
      version: 1,
      cycle: cycle.nodes,
      residual: cycle.residual,
      appliedAt: 5,
      nonceHex: bytesToHex(randomBytes(16)),
      authorHex: null,
      sigHex: null,
    });
    assert.throws(
      () => importHistoryJson(JSON.stringify(unsigned)),
      (err: unknown) => err instanceof ProtocolError && err.code === "CLEARING_SIG",
    );

    const other = appendClearing(history, cycle, { nonce: randomBytes(16), appliedAt: 6, ...sign });
    const doubled = [
      ...cleared.history,
      other.history[other.history.length - 1]!,
    ];
    assert.throws(
      () => importHistoryJson(exportHistoryJson(doubled)),
      (err: unknown) => err instanceof ProtocolError && err.code === "F04",
    );

    const honest = importHistoryJson(exportHistoryJson(cleared.history));
    assert.equal(stateOf(honest).remaining.get(bytesToHex(ab.hash)), cleared.state.remaining.get(bytesToHex(ab.hash)));
  });

  it("treats a file without the clearing as a different journal, not as a mutated remainder", () => {
    const { history, ab } = triangle();
    const cycle = findCycles(history)[0]!;
    const cleared = appendClearing(history, cycle, { nonce: randomBytes(16), appliedAt: 1 });
    const parsed = JSON.parse(exportHistoryJson(cleared.history)) as { events: Array<{ kind: string }> };
    parsed.events = parsed.events.filter((event) => event.kind !== "clearing");
    const restored = importHistoryJson(JSON.stringify(parsed));
    assert.equal(stateOf(restored).remaining.get(bytesToHex(ab.hash)), 18);
    assert.equal(stateOf(cleared.history).remaining.get(bytesToHex(ab.hash))! < 18, true);
  });
});
