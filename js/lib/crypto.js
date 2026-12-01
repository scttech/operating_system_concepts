/* Cryptography and network defences: pure models behind the Module 4 simulations.
 *   modPow / egcd / modInverse / isPrime : the number theory RSA needs, on small whole numbers;
 *   rsaKeys / rsaEncrypt / rsaDecrypt     : textbook RSA with tiny primes, to see how it works (never secure at this size);
 *   rsaSign / rsaVerify / toyDigest       : signing a message digest, and catching a changed message;
 *   factorTrial                           : why tiny keys are useless: an attacker factors n instantly;
 *   checkChain                            : how a client decides whether to trust a server's certificate chain;
 *   firewallDecide / scanPort             : first-match firewall rules, and what a port scanner sees through them. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OSLib = Object.assign(root.OSLib || {}, api);
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const LIMIT = 1e6;   // the toy keys stay small enough that every product fits exactly in a JavaScript number

  function whole(x, name) { if (!Number.isSafeInteger(x) || x < 0) throw new Error(`${name} must be a whole number`); }

  /** base^exp mod m by repeated squaring. With `steps`, also returns each squaring and multiplication, for showing the work. */
  function modPow(base, exp, m, steps) {
    whole(base, "base"); whole(exp, "exponent"); whole(m, "modulus");
    if (m < 1 || m > LIMIT * LIMIT) throw new Error("modulus out of range");
    if (m === 1) return steps ? { value: 0, steps: [] } : 0;
    let result = 1, b = base % m, e = exp;
    const log = [];
    while (e > 0) {
      if (e & 1) { const r = Number((BigInt(result) * BigInt(b)) % BigInt(m)); if (steps) log.push({ op: "multiply", by: b, result: r }); result = r; }
      e = Math.floor(e / 2);
      if (e > 0) { const nb = Number((BigInt(b) * BigInt(b)) % BigInt(m)); if (steps) log.push({ op: "square", from: b, result: nb }); b = nb; }
    }
    return steps ? { value: result, steps: log } : result;
  }

  /** Extended Euclid: {g, x, y} with a*x + b*y = g = gcd(a, b). */
  function egcd(a, b) {
    whole(a, "a"); whole(b, "b");
    let [r0, r1, s0, s1, t0, t1] = [a, b, 1, 0, 0, 1];
    while (r1 !== 0) { const q = Math.floor(r0 / r1); [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; [t0, t1] = [t1, t0 - q * t1]; }
    return { g: r0, x: s0, y: t0 };
  }
  const gcd = (a, b) => egcd(a, b).g;

  /** The inverse of a modulo m, or null when gcd(a, m) is not 1. */
  function modInverse(a, m) {
    const { g, x } = egcd(a, m);
    if (g !== 1) return null;
    return ((x % m) + m) % m;
  }

  function isPrime(n) {
    if (!Number.isSafeInteger(n) || n < 2) return false;
    if (n % 2 === 0) return n === 2;
    for (let d = 3; d * d <= n; d += 2) if (n % d === 0) return false;
    return true;
  }

  /** The smallest odd e > 1 with gcd(e, phi) = 1, trying the usual choices first. */
  function defaultExponent(phi) {
    for (const e of [65537, 17, 7, 5, 3]) if (e < phi && gcd(e, phi) === 1) return e;
    for (let e = 3; e < phi; e += 2) if (gcd(e, phi) === 1) return e;
    return null;
  }

  /** RSA key pair from two primes. Throws a plain-language error for bad choices. */
  function rsaKeys(p, q, e) {
    if (!isPrime(p) || !isPrime(q)) throw new Error("p and q must both be prime");
    if (p === q) throw new Error("p and q must be different primes");
    if (p * q > LIMIT) throw new Error("choose smaller primes for this demonstration (p × q at most 1,000,000)");
    const n = p * q, phi = (p - 1) * (q - 1);
    if (n < 15) throw new Error("choose larger primes: n must be at least 15");
    const exp = e === undefined ? defaultExponent(phi) : e;
    if (!Number.isSafeInteger(exp) || exp <= 1 || exp >= phi) throw new Error(`e must be between 2 and φ(n) − 1 = ${phi - 1}`);
    if (gcd(exp, phi) !== 1) throw new Error(`e = ${exp} shares a factor with φ(n) = ${phi}, so it has no inverse; choose another e`);
    const d = modInverse(exp, phi);
    return { p, q, n, phi, e: exp, d, publicKey: { e: exp, n }, privateKey: { d, n } };
  }

  function inRange(m, n) { if (!Number.isSafeInteger(m) || m < 0 || m >= n) throw new Error(`the message must be a whole number from 0 to n − 1 = ${n - 1}`); }
  /** c = m^e mod n (anyone can do this with the public key). */
  function rsaEncrypt(m, pub) { inRange(m, pub.n); return modPow(m, pub.e, pub.n); }
  /** m = c^d mod n (only the holder of d can). */
  function rsaDecrypt(c, priv) { inRange(c, priv.n); return modPow(c, priv.d, priv.n); }

  /** A toy digest of a text, reduced below n: a stand-in for a real hash such as SHA-256 so the numbers stay small. */
  function toyDigest(text, n) {
    let h = 7;
    for (const ch of String(text)) h = (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0;
    return h % n;
  }
  /** Signature = digest^d mod n: only the private key can make it. */
  function rsaSign(text, priv) { return modPow(toyDigest(text, priv.n), priv.d, priv.n); }
  /** Anyone with the public key checks that signature^e mod n equals the digest of the text they received. */
  function rsaVerify(text, signature, pub) {
    inRange(signature, pub.n);
    const digest = toyDigest(text, pub.n), recovered = modPow(signature, pub.e, pub.n);
    return { digest, recovered, valid: digest === recovered };
  }

  /** Factor n by trial division, counting the divisions: instant for toy keys, hopeless for 2048-bit ones. */
  function factorTrial(n) {
    whole(n, "n");
    let tries = 0;
    for (let d = 2; d * d <= n; d++) { tries++; if (n % d === 0) return { p: d, q: n / d, tries }; }
    return { p: null, q: null, tries };
  }

  // ---------- certificates ----------
  /**
   * Decide whether a client should trust a server, given the chain the server sent (leaf first).
   * Each certificate: { subject, issuer, names?: [host names, leaf only], ca?: bool, notBefore, notAfter (day numbers), signedBy: subject of the key that really signed it }.
   * opts: { host, today, trusted: [subjects of the root certificates the client already trusts] }.
   * Returns { ok, steps: [{ ok, text }], problem } where steps are the checks in the order a client makes them.
   */
  function checkChain(chain, opts) {
    const o = Object.assign({ host: "", today: 0, trusted: [] }, opts || {});
    if (!Array.isArray(chain) || chain.length === 0) throw new Error("the chain needs at least one certificate");
    const steps = [];
    const fail = (text, problem) => { steps.push({ ok: false, text }); return { ok: false, steps, problem }; };
    const leaf = chain[0];
    const names = leaf.names || [leaf.subject];
    const match = names.some((nm) => nm === o.host || (nm.startsWith("*.") && o.host.endsWith(nm.slice(1)) && o.host.split(".").length === nm.split(".").length));
    if (!match) return fail(`The certificate is for ${names.join(", ")}, not for ${o.host}.`, "name");
    steps.push({ ok: true, text: `The certificate names ${o.host}.` });
    for (let i = 0; i < chain.length; i++) {
      const c = chain[i];
      if (o.today < c.notBefore || o.today > c.notAfter) return fail(`“${c.subject}” is ${o.today > c.notAfter ? "expired" : "not valid yet"} (valid from day ${c.notBefore} to day ${c.notAfter}; today is day ${o.today}).`, "date");
      if (i > 0 && !c.ca) return fail(`“${c.subject}” is not a certificate authority, so it may not sign other certificates.`, "notca");
      const issuer = chain[i + 1];
      if (c.signedBy !== c.issuer) return fail(`“${c.subject}” claims to be signed by “${c.issuer}”, but that signature does not check out with ${c.issuer}'s public key: the certificate was forged or altered.`, "signature");
      if (issuer) {
        if (issuer.subject !== c.issuer) return fail(`“${c.subject}” was issued by “${c.issuer}”, but the next certificate in the chain is “${issuer.subject}”. The chain is broken.`, "broken");
        steps.push({ ok: true, text: `“${c.subject}” is signed by “${c.issuer}”, whose certificate is next in the chain; the signature checks out.` });
        continue;
      }
      // the last certificate: its issuer must be a root the client already trusts
      if (o.trusted.includes(c.issuer)) {
        steps.push({ ok: true, text: `“${c.subject}” is signed by “${c.issuer}”, a root the client already trusts (it shipped with the operating system or browser).` });
        return { ok: true, steps, problem: null };
      }
      return fail(`“${c.subject}” is signed by “${c.issuer}”, which is not in the client's list of trusted roots. Anyone can make a certificate that signs itself.`, "untrusted");
    }
    return fail("The chain ended without reaching a trusted root.", "untrusted");
  }

  // ---------- firewall and port scanning ----------
  const PROTOCOLS = ["tcp", "udp"];
  /** First matching rule wins; if none matches, the default policy applies. Rule: { action: "allow"|"drop"|"reject", proto?, port?, from? } ("any" or missing matches all). */
  function firewallDecide(rules, packet, policy) {
    const def = policy || "drop";
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      const hit = (r.proto === undefined || r.proto === "any" || r.proto === packet.proto) &&
        (r.port === undefined || r.port === "any" || Number(r.port) === packet.port) &&
        (r.from === undefined || r.from === "any" || r.from === packet.from);
      if (hit) return { action: r.action, rule: i };
    }
    return { action: def, rule: null };
  }
  /**
   * What a TCP scanner (such as nmap) concludes about one port: it sends a connection request and looks at the reply.
   *   listening: ports where a program is waiting for connections.
   *   open     : the firewall lets the request through and a program answers.
   *   closed   : the request gets through but nothing listens, so the kernel answers with a reset (or the firewall rejects it).
   *   filtered : no answer at all, because the firewall silently dropped it; the scanner cannot tell what is behind it.
   */
  function scanPort(port, listening, rules, policy, from) {
    const d = firewallDecide(rules, { proto: "tcp", port, from: from || "internet" }, policy);
    if (d.action === "drop") return { state: "filtered", rule: d.rule, why: "No reply: the firewall dropped the request silently." };
    if (d.action === "reject") return { state: "closed", rule: d.rule, why: "The firewall answered with a refusal." };
    return listening.includes(port) ? { state: "open", rule: d.rule, why: "A program is listening and accepted the connection." }
      : { state: "closed", rule: d.rule, why: "Allowed through, but nothing is listening, so the kernel replied with a reset." };
  }

  // ---------- a TLS handshake, with numbers small enough to follow ----------
  const TLS_ATTACKS = {
    none: "Nobody interferes",
    fakecert: "A machine in the middle presents its own certificate",
    swapshare: "A machine in the middle passes on the real certificate but swaps in its own key share",
    theft: "An eavesdropper records everything, and steals the server's private key a year later"
  };
  /**
   * One handshake between a browser and shop.example. exchange: "dhe" (a fresh Diffie-Hellman key share for every connection, as TLS 1.3
   * always does) or "rsa" (the browser encrypts a secret to the server's long-term RSA key, an older TLS 1.2 option). attack: a TLS_ATTACKS key.
   * Returns { steps: [{ from, to, label, detail, ok }], outcome: "secure" | "aborted" | "exposed", clientSecret, serverSecret, summary }.
   * Numbers: Diffie-Hellman in the group p = 2087, g = 5; the server's RSA key uses p = 61, q = 53.
   */
  function tlsHandshake(exchange, attack) {
    if (exchange !== "dhe" && exchange !== "rsa") throw new Error("exchange must be dhe or rsa");
    if (!TLS_ATTACKS[attack]) throw new Error("unknown attack");
    if (exchange === "rsa" && attack === "swapshare") throw new Error("RSA key exchange sends no key share to swap");
    const P = 2087, G = 5, a = 615, b = 1092, m = 1497;   // the client's and server's secret exponents, and the attacker's
    const server = rsaKeys(61, 53, 17), steps = [];
    const step = (from, to, label, detail, ok) => { steps.push({ from, to, label, detail, ok: ok !== false }); };
    const mitm = attack === "fakecert" || attack === "swapshare";
    const leg = (who) => (mitm ? (who === "client" ? ["Client", "Attacker"] : ["Attacker", "Server"]) : ["Client", "Server"]);
    const A = modPow(G, a, P), B = modPow(G, b, P), M = modPow(G, m, P);
    step(...leg("client"), "ClientHello", exchange === "dhe" ? `A random number, the ciphers it supports, and its key share g^a mod p = ${G}^${a} mod ${P} = ${A}. The exponent a = ${a} never leaves the browser.` : "A random number and the ciphers it supports, including the old RSA key exchange.");
    if (mitm) step("Attacker", "Server", "ClientHello (relayed)", attack === "swapshare" && exchange === "dhe" ? `The attacker replaces the browser's key share with its own, g^m = ${M}.` : "The attacker passes the greeting on to the real server.");
    const certLine = "The certificate chain for shop.example, up to a root the browser trusts.";
    if (attack === "fakecert") {
      step("Attacker", "Client", "ServerHello + Certificate", `The attacker answers in the server's place, with${exchange === "dhe" ? ` its own key share g^m = ${M} and` : ""} a certificate for shop.example that it signed itself.`);
      const chk = checkChain([{ subject: "shop.example", names: ["shop.example"], issuer: "shop.example", signedBy: "shop.example", notBefore: 0, notAfter: 9999 }], { host: "shop.example", today: 400, trusted: ["Trusted Root CA"] });
      step("Client", "Client", "Check the certificate", chk.steps[chk.steps.length - 1].text + " The browser stops the handshake and shows a warning.", false);
      return { steps, outcome: "aborted", clientSecret: null, serverSecret: null, summary: "Stopped: the attacker cannot get a trusted authority to vouch for a key it controls under the name shop.example." };
    }
    let clientSecret, serverSecret;
    if (exchange === "dhe") {
      const sharesSeen = attack === "swapshare" ? M : A;
      serverSecret = modPow(sharesSeen, b, P);
      const transcript = `hello|${sharesSeen}|${B}`, sig = rsaSign(transcript, server.privateKey);
      step("Server", mitm ? "Attacker" : "Client", "ServerHello + Certificate + CertificateVerify",
        `Its key share g^b mod p = ${G}^${b} mod ${P} = ${B}, ${certLine.toLowerCase()} And a signature, made with the server's private key, over everything said so far (including the key shares): ${sig}.`);
      if (attack === "swapshare") {
        step("Attacker", "Client", "Server's reply (relayed)", "The attacker must pass on the real certificate and signature: it cannot sign anything with the server's key.");
        const v = rsaVerify(`hello|${A}|${B}`, sig, server.publicKey);
        step("Client", "Client", "Check the signature", `The browser checks the signature against what it sent itself (its own share ${A}, not the attacker's ${M}): signature^e mod n = ${v.recovered}, but the digest of its transcript is ${v.digest}. They differ, so someone changed the messages. The handshake is aborted.`, false);
        return { steps, outcome: "aborted", clientSecret: null, serverSecret, summary: "Stopped: the signature covers the key shares, so swapping one is detected. Without that signature the attacker could have sat in the middle of an encrypted connection." };
      }
      const v = rsaVerify(transcript, sig, server.publicKey);
      step("Client", "Client", "Check certificate and signature", `The chain leads to a trusted root and names shop.example; the signature checks out (${v.recovered} = ${v.digest}), so the server really holds the private key in the certificate.`);
      clientSecret = modPow(B, a, P);
      step("Client", "Server", "Compute the shared secret", `Browser: B^a mod p = ${B}^${a} mod ${P} = ${clientSecret}. Server: A^b mod p = ${A}^${b} mod ${P} = ${serverSecret}. The same number, although it never crossed the network.`, clientSecret === serverSecret);
    } else {
      const pre = 1234 % server.n;
      const sent = rsaEncrypt(pre, server.publicKey);
      step("Server", "Client", "ServerHello + Certificate", certLine);
      step("Client", "Client", "Check the certificate", "The chain leads to a trusted root and names shop.example.");
      step("Client", "Server", "ClientKeyExchange", `The browser picks a secret, ${pre}, and encrypts it with the server's public key: ${pre}^${server.e} mod ${server.n} = ${sent}.`);
      serverSecret = rsaDecrypt(sent, server.privateKey); clientSecret = pre;
      step("Server", "Server", "Decrypt the secret", `The server decrypts it with its private key: ${sent}^${server.d} mod ${server.n} = ${serverSecret}.`, serverSecret === clientSecret);
    }
    const key = toyDigest(`key|${clientSecret}`, 65536);
    step("Client", "Server", "Finished, both ways", `Both derive the same session keys from the secret (here ${key}) and exchange a MAC over the whole handshake to confirm nothing was altered.`);
    step("Client", "Server", "Application data", "Requests and pages now travel encrypted with a fast symmetric cipher (AES) under the session keys.");
    if (attack === "theft") {
      if (exchange === "dhe") {
        step("Eavesdropper", "Eavesdropper", "A year later: steal the server's private key", `The recording holds only g^a = ${A} and g^b = ${B}. The secret exponents were thrown away when the connection ended, and the private key was only ever used to sign. The old traffic stays secret.`);
        return { steps, outcome: "secure", clientSecret, serverSecret, summary: "Forward secrecy: a fresh key share per connection means stealing the long-term key later does not unlock recorded traffic." };
      }
      step("Eavesdropper", "Eavesdropper", "A year later: steal the server's private key", `The recording holds the encrypted secret. With the stolen private key: decrypt it, recompute the session keys and read every recorded connection.`, false);
      return { steps, outcome: "exposed", clientSecret, serverSecret, summary: "No forward secrecy: one stolen key exposes every conversation ever recorded. This is why TLS 1.3 removed RSA key exchange." };
    }
    return { steps, outcome: "secure", clientSecret, serverSecret, summary: "A secure connection: the server proved who it is, and only the two ends know the session keys." };
  }

  return { modPow, egcd, gcd, modInverse, isPrime, defaultExponent, rsaKeys, rsaEncrypt, rsaDecrypt, toyDigest, rsaSign, rsaVerify, factorTrial, checkChain, PROTOCOLS, firewallDecide, scanPort, TLS_ATTACKS, tlsHandshake };
});
