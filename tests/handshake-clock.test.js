/* The TLS handshake model (every scenario's outcome, and the Diffie-Hellman arithmetic against BigInt) and the reference/modify-bit
 * clock algorithms (plain clock against the existing simulator, enhanced second chance against an independent implementation). */
(function () {
  "use strict";
  const L = typeof require !== "undefined" ? Object.assign({}, require("../js/lib/crypto.js"), require("../js/lib/paging.js")) : window.OSLib;
  const rng = (seed) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const bigPow = (b, e, m) => { let r = 1n, x = BigInt(b) % BigInt(m), k = BigInt(e); const M = BigInt(m); while (k > 0n) { if (k & 1n) r = r * x % M; x = x * x % M; k >>= 1n; } return Number(r); };

  QUnit.module("TLS handshake and enhanced second chance");

  QUnit.test("TLS: each scenario ends the way the lesson says", (assert) => {
    const out = (ex, at) => L.tlsHandshake(ex, at).outcome;
    assert.deepEqual(["none", "fakecert", "swapshare", "theft"].map((a) => out("dhe", a)), ["secure", "aborted", "aborted", "secure"], "with fresh key shares, only interference in the handshake stops it, and later theft reveals nothing");
    assert.deepEqual(["none", "fakecert", "theft"].map((a) => out("rsa", a)), ["secure", "aborted", "exposed"], "with RSA key exchange, a stolen key exposes recorded traffic");
    assert.throws(() => L.tlsHandshake("rsa", "swapshare"), /no key share/);
    assert.throws(() => L.tlsHandshake("dhe", "nope"), /unknown/);
    assert.throws(() => L.tlsHandshake("psk", "none"), /dhe or rsa/);
  });

  QUnit.test("TLS: both ends compute the same secret, and the numbers are real Diffie-Hellman", (assert) => {
    const r = L.tlsHandshake("dhe", "none");
    assert.equal(r.clientSecret, r.serverSecret);
    assert.equal(r.clientSecret, bigPow(bigPow(5, 1092, 2087), 615, 2087), "(g^b)^a mod p");
    assert.equal(r.clientSecret, bigPow(5, 615 * 1092, 2087), "= g^(ab) mod p");
    assert.ok(L.isPrime(2087));
    assert.ok(r.steps.every((s) => s.ok) && r.steps.length >= 5);
    const swap = L.tlsHandshake("dhe", "swapshare");
    assert.equal(swap.steps.filter((s) => !s.ok).length, 1, "exactly one failed check");
    assert.ok(/signature/i.test(swap.steps.find((s) => !s.ok).label), "and it is the signature check");
    assert.ok(/certificate/i.test(L.tlsHandshake("dhe", "fakecert").steps.find((s) => !s.ok).label));
  });

  QUnit.test("Reference strings with writes are read correctly", (assert) => {
    assert.deepEqual(L.parseRW("1 2w, 3W 4r"), [{ page: 1, write: false }, { page: 2, write: true }, { page: 3, write: true }, { page: 4, write: false }]);
    assert.throws(() => L.parseRW("1 x"), /not a page number/);
  });

  // a separate, plain implementation of the textbook enhanced second-chance algorithm
  function plainEnhanced(refs, n) {
    const mem = []; let hand = 0, faults = 0, writes = 0;   // mem[i] = { page, r, m }
    for (const { page, write } of refs) {
      const hit = mem.find((x) => x.page === page);
      if (hit) { hit.r = 1; hit.m = hit.m || (write ? 1 : 0); continue; }
      faults++;
      if (mem.length < n) { mem.push({ page, r: 1, m: write ? 1 : 0 }); hand = mem.length % n; continue; }
      let victim = -1;
      while (victim < 0) {
        for (let k = 0; k < n && victim < 0; k++) { const i = (hand + k) % n; if (mem[i].r === 0 && mem[i].m === 0) victim = i; }
        for (let k = 0; k < n && victim < 0; k++) { const i = (hand + k) % n; if (mem[i].r === 0 && mem[i].m === 1) victim = i; else mem[i].r = 0; }
      }
      if (mem[victim].m) writes++;
      mem[victim] = { page, r: 1, m: write ? 1 : 0 };
      hand = (victim + 1) % n;
    }
    return { faults, writes };
  }

  QUnit.test("Clock with R and M bits: plain clock matches the existing simulator; enhanced matches an independent version and writes less", (assert) => {
    const r0 = rng(21);
    let clockWrites = 0, enhancedWrites = 0;
    for (let t = 0; t < 300; t++) {
      const refs = Array.from({ length: 10 + Math.floor(r0() * 30) }, () => ({ page: Math.floor(r0() * 7), write: r0() < 0.35 })), f = 2 + Math.floor(r0() * 4);
      const c = L.clockRW(refs, f, "CLOCK"), e = L.clockRW(refs, f, "ENHANCED"), p = plainEnhanced(refs, f);
      const sameAsOld = c.faults === L.replacePages(refs.map((x) => x.page), f, "CLOCK").faults;
      if (!(sameAsOld && e.faults === p.faults && e.writes === p.writes)) assert.ok(false, `case ${t}`);
      clockWrites += c.writes; enhancedWrites += e.writes;
    }
    assert.ok(enhancedWrites < clockWrites, `over 300 random strings: ${enhancedWrites} disk writes against ${clockWrites} for plain clock`);
    const allReads = L.parseRW("7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1");
    assert.equal(L.clockRW(allReads, 3, "ENHANCED").writes, 0, "no writes, nothing to write back");
  });
})();
