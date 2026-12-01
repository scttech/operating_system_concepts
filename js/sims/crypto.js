/* Module 4: cryptography and network security. Toy RSA (keys, encryption, signatures, factoring), a certificate-chain check, and a firewall seen through a port scan. */
(function () {
  "use strict";
  const { h, panel, select, slider, number, button } = OSUI;
  const L = OSLib;
  const PRIMES = []; for (let n = 11; n < 200; n++) if (L.isPrime(n)) PRIMES.push(n);

  // ---------- RSA ----------
  OSUI.register("rsa", (el) => {
    const p = panel(el, "RSA with tiny numbers: keys, encryption and signatures",
      "Pick two primes. The <b>public key</b> (e, n) can be given to anyone; the <b>private key</b> d is kept secret. Real keys use primes hundreds of digits long; these are small enough to follow by hand, and therefore useless for security.");
    const o = { p: 61, q: 53, e: 17, m: 65, text: "Pay Bob 10 dollars", tamper: false };
    const pSel = select({ label: "Prime p", options: PRIMES.map((v) => ({ value: String(v), label: String(v) })), value: String(o.p), onChange: (v) => { o.p = +v; fixE(); draw(); } });
    const qSel = select({ label: "Prime q", options: PRIMES.map((v) => ({ value: String(v), label: String(v) })), value: String(o.q), onChange: (v) => { o.q = +v; fixE(); draw(); } });
    const eIn = number({ label: "Public exponent e", min: 3, max: 39999, value: o.e, onInput: (v) => { o.e = v; draw(); } });
    const mSl = slider({ label: "Message m (a number below n)", min: 0, max: 3232, value: o.m, onInput: (v) => { o.m = v; draw(); } });
    p.controls.append(pSel.el, qSel.el, eIn.el, mSl.el);
    const keys = h("div", { "aria-live": "polite" }), enc = h("div", {}), sig = h("div", {}), atk = h("div", {});
    const textIn = h("input", { type: "text", value: o.text, size: 28, maxlength: 60, "aria-label": "Message to sign", oninput: () => { o.text = textIn.value; draw(); } });
    const tamper = h("input", { type: "checkbox", onchange: () => { o.tamper = tamper.checked; draw(); } });
    p.body.append(keys, h("h4", { text: "Encrypt and decrypt" }), enc,
      h("h4", { text: "Sign and verify" }), h("div", { class: "row" }, h("label", {}, h("span", { text: "Message to sign " }), textIn), h("label", {}, tamper, " Someone changes one character on the way")), sig,
      h("h4", { text: "The attacker's view" }), atk);

    function fixE() {   // keep e valid when the primes change, so the panel never shows only an error
      const phi = (o.p - 1) * (o.q - 1);
      if (o.e >= phi || L.gcd(o.e, phi) !== 1) { o.e = L.defaultExponent(phi) || 3; eIn.set(o.e); }
    }
    function draw() {
      let k;
      try { k = L.rsaKeys(o.p, o.q, o.e); }
      catch (err) { keys.replaceChildren(h("p", { class: "status-bad", text: err.message })); enc.replaceChildren(); sig.replaceChildren(); atk.replaceChildren(); return; }
      const mInput = mSl.el.querySelector("input");
      mInput.max = k.n - 1; if (o.m > k.n - 1) { o.m = k.n - 1; } mSl.set(o.m);
      keys.replaceChildren(h("table", { class: "compact" }, h("tbody", {},
        h("tr", {}, h("th", { text: "n = p × q" }), h("td", { text: `${o.p} × ${o.q} = ${k.n}` })),
        h("tr", {}, h("th", { text: "φ(n) = (p − 1)(q − 1)" }), h("td", { text: `${o.p - 1} × ${o.q - 1} = ${k.phi}` })),
        h("tr", {}, h("th", { text: "Public key (e, n)" }), h("td", { text: `(${k.e}, ${k.n})` })),
        h("tr", {}, h("th", { text: "Private key d" }), h("td", { text: `${k.d}, because ${k.e} × ${k.d} = ${k.e * k.d} = ${Math.floor(k.e * k.d / k.phi)} × ${k.phi} + 1` })))));
      const c = L.rsaEncrypt(o.m, k.publicKey), work = L.modPow(o.m, k.e, k.n, true), back = L.rsaDecrypt(c, k.privateKey);
      enc.replaceChildren(h("p", {}, "Encrypt with the public key: c = m", h("sup", { text: "e" }), ` mod n = ${o.m}`, h("sup", { text: String(k.e) }), ` mod ${k.n} = `, h("b", { text: String(c) })),
        h("details", {}, h("summary", { text: `How the computer does it: ${work.steps.length} steps of square-and-multiply, not ${k.e} multiplications` }),
          h("ol", { class: "small" }, work.steps.map((s) => h("li", { text: s.op === "square" ? `square: ${s.from}² mod ${k.n} = ${s.result}` : `multiply the result by ${s.by}: result = ${s.result}` })))),
        h("p", {}, "Decrypt with the private key: m = c", h("sup", { text: "d" }), ` mod n = ${c}`, h("sup", { text: String(k.d) }), ` mod ${k.n} = `, h("b", { class: back === o.m ? "status-ok" : "status-bad", text: String(back) }),
          back === o.m ? " (the original message)" : ""));
      const sent = o.text, received = o.tamper ? (sent.length ? sent.slice(0, -1) + (sent.slice(-1) === "0" ? "9" : "0") : "x") : sent;
      const s = L.rsaSign(sent, k.privateKey), v = L.rsaVerify(received, s, k.publicKey);
      sig.replaceChildren(h("ol", {},
        h("li", { text: `The sender computes a digest of “${sent}”: ${L.toyDigest(sent, k.n)} (a real system uses a hash such as SHA-256).` }),
        h("li", { text: `The sender signs it with the private key: signature = digest^d mod n = ${s}.` }),
        h("li", { text: `The receiver gets “${received}” and the signature, computes signature^e mod n = ${v.recovered}, and the digest of what arrived: ${v.digest}.` })),
        h("p", { class: v.valid ? "status-ok" : "status-bad", style: "font-weight:700", text: v.valid ? "They match: the message came from the key's owner and was not changed." : "They do not match: the message was changed, or was not signed with this key. Reject it." }));
      const f = L.factorTrial(k.n), stolen = L.modInverse(k.e, (f.p - 1) * (f.q - 1));
      atk.replaceChildren(h("p", { text: `An attacker sees only (e, n) = (${k.e}, ${k.n}). Trying divisors finds ${k.n} = ${f.p} × ${f.q} after ${f.tries} divisions, then computes d = ${stolen}, the private key. With a 2048-bit n (about 617 digits), no known method on ordinary computers finishes in any useful time: the whole security rests on that.` }));
    }
    draw();

    if (L.share) {
      const S = L.share;
      OSUI.shareControls(p, "rsa", {
        p: { ctl: pSel, apply: (v) => { o.p = +v; } }, q: { ctl: qSel, apply: (v) => { o.q = +v; } },
        e: { spec: S.int(3, 39999), get: () => o.e, set: (v) => { o.e = v; eIn.set(v); } },
        m: { spec: S.int(0, 39999), get: () => o.m, set: (v) => { o.m = v; } }
      }, draw);
    }
  });

  // ---------- certificates ----------
  const ROOT = "Trusted Root CA", MID = "Issuing CA", TODAY = 400;
  const goodChain = () => [
    { subject: "shop.example", names: ["shop.example", "www.shop.example"], issuer: MID, signedBy: MID, notBefore: 300, notAfter: 700 },
    { subject: MID, issuer: ROOT, signedBy: ROOT, ca: true, notBefore: 0, notAfter: 3000 }];
  const SCENARIOS = {
    good: { label: "The real shop.example", host: "shop.example", chain: goodChain },
    mitm: { label: "A machine in the middle presents its own certificate", host: "shop.example", chain: () => [{ subject: "shop.example", names: ["shop.example"], issuer: "shop.example", signedBy: "shop.example", notBefore: 0, notAfter: 9999 }] },
    wrongsite: { label: "A valid certificate, but for a different site", host: "shop.example", chain: () => { const c = goodChain(); c[0] = Object.assign({}, c[0], { subject: "sh0p.example", names: ["sh0p.example"] }); return c; } },
    expired: { label: "The site forgot to renew its certificate", host: "shop.example", chain: () => { const c = goodChain(); c[0].notAfter = 380; return c; } },
    forged: { label: "Someone edited the certificate after it was signed", host: "shop.example", chain: () => { const c = goodChain(); c[0].signedBy = "nobody"; return c; } },
    unknownroot: { label: "Signed by a root the device does not trust", host: "shop.example", chain: () => { const c = goodChain(); c[1] = Object.assign({}, c[1], { issuer: "Unknown Root", signedBy: "Unknown Root" }); return c; } },
    notca: { label: "An ordinary site certificate used to sign another", host: "shop.example", chain: () => { const c = goodChain(); c[1] = { subject: MID, names: [MID], issuer: ROOT, signedBy: ROOT, ca: false, notBefore: 0, notAfter: 3000 }; return c; } }
  };
  OSUI.register("certchain", (el) => {
    const p = panel(el, "Should the browser trust this server?",
      `When you connect to <b>https://shop.example</b>, the server sends a <b>certificate chain</b>: its own certificate, signed by an authority, whose certificate is signed in turn, up to a <b>root</b> that came with your operating system or browser. Choose a situation and see each check the client makes. Today is day ${TODAY}.`);
    let sc = "good";
    const sel = select({ label: "Situation", options: Object.entries(SCENARIOS).map(([value, s]) => ({ value, label: s.label })), value: sc, onChange: (v) => { sc = v; draw(); } });
    p.controls.append(sel.el);
    const chainEl = h("div", {}), steps = h("ol", { "aria-live": "polite" }), verdict = h("p", { style: "font-weight:700" });
    p.body.append(h("h4", { text: "What the server sent (its own certificate first)" }), chainEl, h("h4", { text: "What the client checks" }), steps, verdict);
    const WHAT = { name: "The certificate is for another site.", date: "A certificate is outside its validity dates.", signature: "A signature does not check out: the certificate was altered or forged.",
      notca: "A certificate that is not an authority signed another one.", untrusted: "The chain does not end at a root the device trusts.", broken: "The chain is broken." };
    function draw() {
      const s = SCENARIOS[sc], chain = s.chain(), r = L.checkChain(chain, { host: s.host, today: TODAY, trusted: [ROOT] });
      chainEl.replaceChildren(h("table", { class: "compact" },
        h("thead", {}, h("tr", {}, ["Certificate", "Names it covers", "Issued (signed) by", "Valid days", "May sign others?"].map((t) => h("th", { text: t })))),
        h("tbody", {}, chain.map((c) => h("tr", {}, h("td", {}, h("b", { text: c.subject })), h("td", { text: c.ca ? "(an authority, not a site)" : (c.names || [c.subject]).join(", ") }),
          h("td", { text: c.issuer }), h("td", { text: `${c.notBefore} to ${c.notAfter}` }), h("td", { text: c.ca ? "yes" : "no" }))))),
        h("p", { class: "small", text: `Trusted roots on this device: ${ROOT}. They were installed with the operating system or browser; the server cannot send them.` }));
      steps.replaceChildren(...r.steps.map((x) => h("li", { class: x.ok ? "status-ok" : "status-bad", text: `${x.ok ? "✓" : "✗"} ${x.text}` })));
      verdict.className = r.ok ? "status-ok" : "status-bad";
      verdict.textContent = r.ok ? "Trusted: the connection goes ahead, encrypted with keys agreed during the handshake." : `Not trusted: ${WHAT[r.problem]} The browser shows a full-page warning instead of the site.`;
    }
    draw();
  });

  // ---------- firewall and port scan ----------
  const SERVICES = { 22: "SSH (remote login)", 25: "SMTP (mail)", 80: "HTTP (web)", 443: "HTTPS (secure web)", 3306: "MySQL (database)", 8080: "test web server" };
  const LISTENING = [22, 80, 443, 3306, 8080];
  const RULESETS = {
    none: { label: "No firewall", policy: "allow", rules: [] },
    webdrop: { label: "Allow the web; silently drop everything else", policy: "drop", rules: [{ action: "allow", proto: "tcp", port: 80 }, { action: "allow", proto: "tcp", port: 443 }] },
    webreject: { label: "Allow the web; refuse everything else", policy: "reject", rules: [{ action: "allow", proto: "tcp", port: 80 }, { action: "allow", proto: "tcp", port: 443 }] },
    office: { label: "Web for everyone; SSH only from the office", policy: "drop", rules: [{ action: "allow", proto: "tcp", port: 443 }, { action: "allow", proto: "tcp", port: 80 }, { action: "allow", proto: "tcp", port: 22, from: "office" }] },
    mistake: { label: "A mistake: “drop SSH” placed after “allow everything”", policy: "drop", rules: [{ action: "allow", proto: "any" }, { action: "drop", proto: "tcp", port: 22 }] }
  };
  const ruleText = (r) => `${r.action.toUpperCase()} ${r.proto && r.proto !== "any" ? r.proto : "any protocol"}${r.port !== undefined && r.port !== "any" ? ` port ${r.port}` : ", any port"}${r.from && r.from !== "any" ? ` from ${r.from}` : ""}`;
  OSUI.register("firewall", (el) => {
    const p = panel(el, "A firewall, seen through a port scan",
      "A server runs SSH, a web server, a database and a forgotten test server. An attacker <b>scans</b> its ports: sends a connection request to each and reads the reply. Choose the firewall rules and where the scan comes from. Rules are checked top to bottom, and the <b>first match wins</b>; if none matches, the default policy applies.");
    let rs = "none", from = "internet";
    const rsSel = select({ label: "Firewall rules", options: Object.entries(RULESETS).map(([value, r]) => ({ value, label: r.label })), value: rs, onChange: (v) => { rs = v; draw(); } });
    const fromSel = select({ label: "Scan comes from", options: [{ value: "internet", label: "the internet" }, { value: "office", label: "the office network" }], value: from, onChange: (v) => { from = v; draw(); } });
    p.controls.append(rsSel.el, fromSel.el);
    const rulesEl = h("div", {}), table = h("div", { "aria-live": "polite" }), note = h("p", {});
    p.body.append(rulesEl, table, note);
    function draw() {
      const set = RULESETS[rs], ports = Object.keys(SERVICES).map(Number);
      rulesEl.replaceChildren(h("ol", { class: "small" }, set.rules.map((r) => h("li", { text: ruleText(r) })), h("li", { style: "list-style:none", text: `Default policy: ${set.policy.toUpperCase()} anything not matched above.` })));
      const rows = ports.map((port) => ({ port, ...L.scanPort(port, LISTENING, set.rules, set.policy, from) }));
      table.replaceChildren(h("table", { class: "compact" }, h("thead", {}, h("tr", {}, ["Port", "What runs there", "Scanner sees", "Why", "Decided by"].map((t) => h("th", { text: t })))),
        h("tbody", {}, rows.map((r) => h("tr", {}, h("td", { text: String(r.port) }), h("td", { text: LISTENING.includes(r.port) ? SERVICES[r.port] : "nothing listening" }),
          h("td", { class: r.state === "open" ? "status-bad" : r.state === "filtered" ? "status-ok" : "", text: r.state }), h("td", { class: "small", text: r.why }),
          h("td", { class: "small", text: r.rule === null ? "default policy" : `rule ${r.rule + 1}` }))))));
      const open = rows.filter((r) => r.state === "open").map((r) => r.port);
      note.textContent = `Reachable from ${from === "office" ? "the office" : "the internet"}: ${open.length ? open.join(", ") : "nothing"}. ${open.includes(3306) || open.includes(8080) ? "The database or the forgotten test server is exposed: a firewall's first job is to hide services that were never meant to be public. " : ""}“Filtered” tells an attacker the least: a dropped request gets no reply, so the scanner cannot even tell whether a program is there.`;
    }
    draw();
  });
  // ---------- the TLS handshake, step by step ----------
  OSUI.register("tls", (el) => {
    const p = panel(el, "A TLS handshake, step by step",
      "A browser connects to <b>shop.example</b>. Follow each message, with real (if tiny) numbers: a Diffie–Hellman key exchange in which both sides compute the same secret without sending it, a certificate check, and a signature over the handshake. Then let an attacker interfere.");
    let exchange = "dhe", attack = "none", shown = 1;
    const exSel = select({ label: "Key exchange", options: [{ value: "dhe", label: "Fresh key shares each time (Diffie–Hellman, as in TLS 1.3)" }, { value: "rsa", label: "Secret sent under the server's RSA key (old TLS 1.2 option)" }], value: exchange,
      onChange: (v) => { exchange = v; if (exchange === "rsa" && attack === "swapshare") { attack = "none"; atSel.set("none"); } fillAttacks(); shown = 1; draw(); } });
    const atSel = select({ label: "Attacker", options: Object.entries(L.TLS_ATTACKS).map(([value, label]) => ({ value, label })), value: attack, onChange: (v) => { attack = v; shown = 1; draw(); } });
    function fillAttacks() { [...atSel.el.querySelectorAll("option")].forEach((o) => { o.disabled = exchange === "rsa" && o.value === "swapshare"; }); }
    const next = button("Next step", () => { shown++; draw(); }), all = button("Show all", () => { shown = 99; draw(); }, true);
    p.controls.append(exSel.el, atSel.el, next, all);
    const list = h("ol", { class: "tls-steps", "aria-live": "polite" }), verdict = h("p", { style: "font-weight:700" });
    p.body.append(list, verdict);
    function draw() {
      const r = L.tlsHandshake(exchange, attack), k = Math.min(shown, r.steps.length);
      next.disabled = k >= r.steps.length;
      list.replaceChildren(...r.steps.slice(0, k).map((s) => h("li", { class: s.ok ? "" : "status-bad" },
        h("span", { class: "tag", text: s.from === s.to ? s.from : `${s.from} → ${s.to}` }), " ", h("b", { text: s.label }), h("div", { class: "small", text: s.detail }))));
      verdict.className = k < r.steps.length ? "" : r.outcome === "secure" ? "status-ok" : "status-bad";
      verdict.textContent = k < r.steps.length ? `Step ${k} of ${r.steps.length}.` : r.summary;
    }
    fillAttacks(); draw();
  });
})();
