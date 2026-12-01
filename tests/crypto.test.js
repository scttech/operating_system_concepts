/* Cryptography and network defences: number theory against independent BigInt and brute-force answers, RSA round trips and
 * signatures over every message for small keys, certificate-chain checks for each kind of failure, and firewall and scan results. */
(function () {
  "use strict";
  const L = typeof require !== "undefined" ? require("../js/lib/crypto.js") : window.OSLib;
  const bigPow = (b, e, m) => { let r = 1n, x = BigInt(b) % BigInt(m), k = BigInt(e); const M = BigInt(m); while (k > 0n) { if (k & 1n) r = r * x % M; x = x * x % M; k >>= 1n; } return Number(r); };
  const rng = (seed) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  QUnit.module("cryptography and network defences");

  QUnit.test("modPow matches BigInt arithmetic, including the shown steps", (assert) => {
    const r = rng(7);
    for (let i = 0; i < 300; i++) {
      const m = 2 + Math.floor(r() * 999998), b = Math.floor(r() * 2000000), e = Math.floor(r() * 100000);
      assert.equal(L.modPow(b, e, m), bigPow(b, e, m), `${b}^${e} mod ${m}`);
    }
    assert.equal(L.modPow(5, 0, 7), 1, "anything to the 0 is 1");
    assert.equal(L.modPow(5, 3, 1), 0, "everything is 0 modulo 1");
    const s = L.modPow(7, 13, 33, true);
    assert.equal(s.value, bigPow(7, 13, 33));
    assert.equal(s.steps.filter((x) => x.op === "multiply").length, 3, "13 = 1101 in binary: three multiplications");
    assert.throws(() => L.modPow(-1, 2, 5), /whole number/);
  });

  QUnit.test("gcd, inverses and primes agree with brute force", (assert) => {
    for (let a = 0; a < 60; a++) for (let b = 1; b < 60; b++) {
      let g = 1; for (let k = 1; k <= Math.max(a, b); k++) if (a % k === 0 && b % k === 0) g = k;
      const e = L.egcd(a, b);
      assert.ok(e.g === g && a * e.x + b * e.y === g, `egcd(${a}, ${b})`);
      const inv = L.modInverse(a, b);
      let brute = null; for (let x = 0; x < b; x++) if ((a * x) % b === 1 % b) { brute = x; break; }
      if (b === 1) brute = 0;
      assert.equal(inv, g === 1 ? brute : null, `inverse of ${a} mod ${b}`);
    }
    const primes = []; for (let n = 0; n < 200; n++) if (L.isPrime(n)) primes.push(n);
    assert.deepEqual(primes.slice(0, 12), [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]);
    assert.equal(primes.length, 46, "46 primes below 200");
  });

  QUnit.test("RSA keys: the classic p = 61, q = 53, e = 17 example, and plain-language errors", (assert) => {
    const k = L.rsaKeys(61, 53, 17);
    assert.deepEqual([k.n, k.phi, k.e, k.d], [3233, 3120, 17, 2753]);
    assert.equal((k.e * k.d) % k.phi, 1, "e × d = 1 modulo φ(n)");
    assert.equal(L.rsaEncrypt(65, k.publicKey), 2790);
    assert.equal(L.rsaDecrypt(2790, k.privateKey), 65);
    assert.equal(L.rsaKeys(61, 53).e, 17, "65537 is too big for φ = 3120, so the default falls back to 17");
    assert.throws(() => L.rsaKeys(60, 53), /prime/);
    assert.throws(() => L.rsaKeys(53, 53), /different/);
    assert.throws(() => L.rsaKeys(61, 53, 15), /shares a factor/);
    assert.throws(() => L.rsaKeys(61, 53, 5000), /between/);
    assert.throws(() => L.rsaKeys(1009, 1013), /smaller primes/);
    assert.throws(() => L.rsaEncrypt(3233, k.publicKey), /0 to n − 1/);
  });

  QUnit.test("RSA round trip: decrypting undoes encrypting for every message, for many random key pairs", (assert) => {
    const small = []; for (let n = 11; n < 120; n++) if (L.isPrime(n)) small.push(n);
    const r = rng(42); let pairs = 0;
    for (let t = 0; t < 25; t++) {
      const p = small[Math.floor(r() * small.length)], q = small[Math.floor(r() * small.length)];
      if (p === q) continue;
      const k = L.rsaKeys(p, q); pairs++;
      let bad = 0;
      for (let m = 0; m < k.n; m++) if (L.rsaDecrypt(L.rsaEncrypt(m, k.publicKey), k.privateKey) !== m) bad++;
      assert.equal(bad, 0, `p = ${p}, q = ${q}: every m from 0 to ${k.n - 1} comes back`);
    }
    assert.ok(pairs > 15, "enough distinct key pairs were tried");
  });

  QUnit.test("Signatures: valid for the signed text, invalid for a changed text or a forged signature", (assert) => {
    const k = L.rsaKeys(61, 53, 17), text = "Pay Bob 10 dollars";
    const sig = L.rsaSign(text, k.privateKey);
    assert.ok(L.rsaVerify(text, sig, k.publicKey).valid, "the real signature verifies");
    assert.equal(L.rsaVerify(text, sig, k.publicKey).recovered, L.toyDigest(text, k.n));
    assert.notOk(L.rsaVerify("Pay Bob 99 dollars", sig, k.publicKey).valid, "a changed message no longer matches");
    assert.notOk(L.rsaVerify(text, (sig + 1) % k.n, k.publicKey).valid, "a changed signature fails");
    const other = L.rsaKeys(47, 59, 17);
    assert.notOk(L.rsaVerify(text, L.rsaSign(text, other.privateKey), k.publicKey).valid, "a signature made with someone else's key fails");
    assert.ok(L.toyDigest("abc", 3233) < 3233 && L.toyDigest("abc", 3233) === L.toyDigest("abc", 3233), "the digest is below n and repeatable");
  });

  QUnit.test("Factoring: a toy modulus falls in a few dozen divisions", (assert) => {
    const f = L.factorTrial(3233);
    assert.deepEqual([f.p, f.q], [53, 61]);
    assert.equal(f.tries, 52, "divisors 2 to 53");
    assert.deepEqual([L.factorTrial(97).p, L.factorTrial(97).q], [null, null], "a prime has no factors to find");
  });

  // ---------- certificates ----------
  const ROOT = "Example Root CA", MID = "Example Issuing CA";
  const mk = (over) => [
    Object.assign({ subject: "shop.example", names: ["shop.example", "www.shop.example"], issuer: MID, signedBy: MID, notBefore: 100, notAfter: 500 }, over && over.leaf),
    Object.assign({ subject: MID, issuer: ROOT, signedBy: ROOT, ca: true, notBefore: 0, notAfter: 2000 }, over && over.mid)
  ];
  const opts = (o) => Object.assign({ host: "shop.example", today: 300, trusted: [ROOT] }, o);

  QUnit.test("Certificate chain: a good chain is trusted, with one step per check", (assert) => {
    const r = L.checkChain(mk(), opts());
    assert.ok(r.ok); assert.equal(r.problem, null);
    assert.equal(r.steps.length, 3, "name, then each link in the chain");
    assert.ok(r.steps.every((s) => s.ok));
    assert.ok(L.checkChain(mk(), opts({ host: "www.shop.example" })).ok, "a second name on the certificate also matches");
    assert.ok(L.checkChain(mk({ leaf: { names: ["*.shop.example"] } }), opts({ host: "api.shop.example" })).ok, "a wildcard covers one level");
    assert.notOk(L.checkChain(mk({ leaf: { names: ["*.shop.example"] } }), opts({ host: "a.b.shop.example" })).ok, "but not two levels");
  });

  QUnit.test("Certificate chain: each failure is caught and named", (assert) => {
    const why = (chain, o) => L.checkChain(chain, opts(o)).problem;
    assert.equal(why(mk(), { host: "bank.example" }), "name", "wrong site");
    assert.equal(why(mk(), { today: 600 }), "date", "expired");
    assert.equal(why(mk(), { today: 50 }), "date", "not valid yet");
    assert.equal(why(mk({ leaf: { signedBy: "Mallory" } })), "signature", "forged leaf");
    assert.equal(why(mk({ mid: { ca: false } })), "notca", "an ordinary certificate cannot sign others");
    assert.equal(why(mk(), { trusted: ["Some Other Root"] }), "untrusted", "unknown root");
    assert.equal(why([mk()[0], Object.assign({}, mk()[1], { subject: "Unrelated CA" })]), "broken", "the issuer is not the next certificate");
    const selfSigned = [{ subject: "shop.example", names: ["shop.example"], issuer: "shop.example", signedBy: "shop.example", notBefore: 0, notAfter: 999 }];
    assert.equal(why(selfSigned), "untrusted", "a self-signed certificate (as a machine in the middle would present) is not trusted");
    assert.throws(() => L.checkChain([], opts()), /at least one/);
  });

  // ---------- firewall ----------
  QUnit.test("Firewall: the first matching rule wins, then the default policy", (assert) => {
    const rules = [{ action: "allow", proto: "tcp", port: 443 }, { action: "allow", proto: "tcp", port: 22, from: "office" }, { action: "reject", proto: "tcp", port: 23 }, { action: "drop", proto: "any" }];
    const d = (proto, port, from) => L.firewallDecide(rules, { proto, port, from }, "allow");
    assert.deepEqual(d("tcp", 443, "internet"), { action: "allow", rule: 0 });
    assert.deepEqual(d("tcp", 22, "office"), { action: "allow", rule: 1 });
    assert.deepEqual(d("tcp", 22, "internet"), { action: "drop", rule: 3 }, "SSH from outside falls through to the catch-all");
    assert.deepEqual(d("tcp", 23, "internet"), { action: "reject", rule: 2 });
    assert.deepEqual(L.firewallDecide([], { proto: "udp", port: 53, from: "internet" }, "drop"), { action: "drop", rule: null }, "no rules: the policy decides");
    const order = [{ action: "drop", proto: "tcp", port: 443 }, { action: "allow", proto: "tcp", port: 443 }];
    assert.equal(L.firewallDecide(order, { proto: "tcp", port: 443, from: "internet" }).action, "drop", "order matters: a later allow never runs");
  });

  QUnit.test("Port scan: open, closed and filtered follow from the rules and the listening programs", (assert) => {
    const listening = [22, 80, 443];
    const none = [], strict = [{ action: "allow", proto: "tcp", port: 443 }, { action: "reject", proto: "tcp", port: 80 }];
    assert.equal(L.scanPort(22, listening, none, "allow").state, "open", "no firewall: a listening port is open");
    assert.equal(L.scanPort(25, listening, none, "allow").state, "closed", "no firewall: a quiet port answers with a reset");
    assert.equal(L.scanPort(443, listening, strict, "drop").state, "open");
    assert.equal(L.scanPort(80, listening, strict, "drop").state, "closed", "rejected: the scanner learns the port is blocked");
    assert.equal(L.scanPort(22, listening, strict, "drop").state, "filtered", "dropped: the scanner cannot tell that SSH is running");
    assert.equal(L.scanPort(25, listening, strict, "drop").state, "filtered");
  });
})();
