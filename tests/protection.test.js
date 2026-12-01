/* Protection: who keeps access after revocation under each storage scheme, and role-based access control with separation of duty. */
(function () {
  "use strict";
  const L = typeof require !== "undefined" ? require("../js/lib/protection.js") : window.OSLib;

  QUnit.module("protection");

  QUnit.test("Revoking only Bob: each scheme keeps the right people", (assert) => {
    const who = (s) => { const r = L.revocationScenario(s, "selective"); return L.REVOKE_PEOPLE.filter((p) => r.access[p]); };
    assert.deepEqual(who("acl"), ["Carol", "Dave"], "an access list removes exactly Bob's entry");
    assert.deepEqual(who("caps"), ["Bob", "Carol", "Dave"], "plain capabilities cannot be revoked: every copy still works");
    assert.deepEqual(who("backptr"), ["Dave"], "back-pointers find Bob's ticket and the copy he gave Carol");
    assert.deepEqual(who("indirect"), ["Dave"], "deleting Bob's slot also cuts off Carol, who shares it");
    assert.deepEqual(who("keys"), [], "one master key: revoking Bob revokes everyone");
  });

  QUnit.test("Revoking everyone works for every scheme except plain capabilities", (assert) => {
    Object.keys(L.REVOKE_SCHEMES).forEach((s) => {
      const r = L.revocationScenario(s, "general"), left = L.REVOKE_PEOPLE.filter((p) => r.access[p]);
      assert.deepEqual(left, s === "caps" ? L.REVOKE_PEOPLE : [], `${s}: ${left.join(", ") || "nobody"} keeps access`);
      assert.ok(r.steps.length >= 2 && r.work, `${s}: explained`);
    });
  });

  QUnit.test("Which schemes can revoke a single holder", (assert) => {
    const sel = Object.keys(L.REVOKE_SCHEMES).filter((s) => L.revocationScenario(s, "selective").selective);
    assert.deepEqual(sel, ["acl", "backptr", "indirect"]);
    assert.throws(() => L.revocationScenario("nope", "general"), /unknown/);
    assert.throws(() => L.revocationScenario("acl", "some"), /scope/);
  });

  QUnit.test("Role-based access control: permissions come only through roles, and separation of duty is enforced", (assert) => {
    const roles = { nurse: ["read-chart", "record-vitals"], doctor: ["read-chart", "prescribe"], pharmacist: ["read-chart", "dispense"], clerk: ["schedule"] };
    const users = { ana: ["nurse"], ben: ["doctor", "pharmacist"], cy: ["clerk"], dee: [] };
    assert.deepEqual(L.rbacEffective(users, roles, "ben"), ["dispense", "prescribe", "read-chart"], "the union of the roles' permissions, once each");
    assert.deepEqual(L.rbacEffective(users, roles, "dee"), [], "no role, no permission");
    assert.deepEqual(L.rbacCheck(users, roles, "ana", "read-chart"), { ok: true, via: ["nurse"] });
    assert.false(L.rbacCheck(users, roles, "cy", "read-chart").ok, "the clerk cannot read charts");
    assert.deepEqual(L.rbacCheck(users, roles, "ben", "read-chart").via, ["doctor", "pharmacist"]);
    assert.deepEqual(L.sodConflicts(users, [["doctor", "pharmacist"], ["nurse", "clerk"]]), [{ user: "ben", pair: ["doctor", "pharmacist"] }], "one person should not both prescribe and dispense");
    assert.false(L.rbacCheck(users, roles, "nobody", "schedule").ok);
  });
})();
