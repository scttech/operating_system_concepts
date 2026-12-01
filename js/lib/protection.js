/* Protection: pure models behind the revocation and role-based access control simulations in the Security & Access Control module.
 *   revocationScenario / REVOKE_SCHEMES : who keeps access to a file after its owner revokes Bob's right, under ACLs and four capability schemes;
 *   rbacEffective / rbacCheck / sodConflicts : users get permissions only through roles, and separation of duty forbids some role pairs. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OSLib = Object.assign(root.OSLib || {}, api);
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  // ---------- revocation ----------
  /*
   * The story is the same for every scheme. Alice owns report.txt. She gives read access to Bob and, separately, to Dave.
   * Bob passes his access on to Carol. Then Alice revokes Bob's access ("selective") or everyone's ("general").
   * How the passing-on and the revoking work depends on how access is stored.
   */
  const REVOKE_SCHEMES = {
    acl: { label: "Access list on the file", holds: "the file keeps a list of who may read it" },
    caps: { label: "Plain capabilities", holds: "each process keeps unforgeable tickets; a ticket can be copied" },
    backptr: { label: "Capabilities with back-pointers", holds: "the file also remembers every ticket it issued and every copy made" },
    indirect: { label: "Capabilities through an indirection table", holds: "a ticket names a slot in a system table, and the slot points to the file" },
    keys: { label: "Capabilities with keys", holds: "each ticket carries a key that must match the file's master key" }
  };
  const PEOPLE = ["Bob", "Carol", "Dave"];

  /**
   * scheme: one of REVOKE_SCHEMES; scope: "selective" (revoke Bob only) or "general" (revoke everyone but Alice).
   * Returns { access: { Bob, Carol, Dave }: true if they can still read, work: what the system had to do, steps: [text], selective: whether
   * the scheme can revoke one holder alone }.
   */
  function revocationScenario(scheme, scope) {
    if (!REVOKE_SCHEMES[scheme]) throw new Error("unknown scheme");
    if (scope !== "selective" && scope !== "general") throw new Error("scope must be selective or general");
    const all = scope === "general", steps = [], access = {};
    let work, selective;
    if (scheme === "acl") {
      steps.push("Alice adds Bob and Dave to the file's access list. Bob cannot hand out access himself: only the owner edits the list, so Carol is added by Alice at Bob's request.");
      steps.push(all ? "To revoke everyone, Alice clears the list except for herself." : "To revoke Bob, Alice deletes Bob's entry from the list.");
      PEOPLE.forEach((p) => { access[p] = all ? false : p !== "Bob"; });
      work = all ? "clear one list" : "delete one entry"; selective = true;
    } else if (scheme === "caps") {
      steps.push("Alice gives Bob and Dave a capability each. Bob copies his to Carol. The file keeps no record of who holds a ticket.");
      steps.push("To revoke, the system would have to find every copy of the ticket in every process's capability list, but nothing records where they went.");
      PEOPLE.forEach((p) => { access[p] = true; });
      work = "search every process (and still risk missing copies)"; selective = false;
      steps.push("In practice the tickets keep working until they expire or the processes end: revocation fails.");
    } else if (scheme === "backptr") {
      steps.push("Alice gives Bob and Dave a capability each; Bob copies his to Carol. Every issue and every copy is recorded in a list kept with the file.");
      steps.push(all ? "To revoke everyone, the system follows every back-pointer and deletes every ticket." : "To revoke Bob, the system follows the pointers from Bob's ticket, including the copy he made for Carol, and deletes both.");
      PEOPLE.forEach((p) => { access[p] = all ? false : p === "Dave"; });
      work = all ? "follow 3 pointers" : "follow 2 pointers (Bob and the copy he made)"; selective = true;
      steps.push("It works, but the pointer lists cost space and time on every copy. MULTICS used this approach.");
    } else if (scheme === "indirect") {
      steps.push("Alice's grant to Bob creates slot 1 in a system table, and her grant to Dave creates slot 2. A ticket names a slot, not the file. Bob's copy for Carol names slot 1 too.");
      steps.push(all ? "To revoke everyone, the system deletes slots 1 and 2." : "To revoke Bob, the system deletes slot 1. Bob's and Carol's tickets now lead nowhere.");
      PEOPLE.forEach((p) => { access[p] = all ? false : p === "Dave"; });
      work = all ? "delete 2 table slots" : "delete 1 table slot"; selective = true;
      steps.push("Revocation is quick, but whoever shares a slot is revoked together: Carol loses access with Bob. The CAP system worked this way.");
    } else {
      steps.push("The file has a master key. Every ticket Alice issues carries a copy of it, and so does Bob's copy for Carol.");
      steps.push(all ? "To revoke everyone, Alice changes the master key. No existing ticket matches." : "Alice wants to revoke only Bob, but all tickets carry the same key: changing it revokes everyone.");
      PEOPLE.forEach((p) => { access[p] = false; });
      work = "change one key"; selective = false;
      steps.push(all ? "Fast and simple. New tickets must be issued to anyone who should keep access." : "Revoking one holder is impossible unless the file keeps a list of keys, one per holder (Hydra's approach is similar).");
    }
    return { access, work, steps, selective };
  }

  // ---------- role-based access control ----------
  /** Permissions a user has through their roles: { user -> [roles] }, { role -> [permissions] } -> sorted list of permissions. */
  function rbacEffective(userRoles, rolePerms, user) {
    const set = new Set();
    (userRoles[user] || []).forEach((r) => (rolePerms[r] || []).forEach((p) => set.add(p)));
    return [...set].sort();
  }
  /** May this user do this? Returns { ok, via: [roles that grant it] }. */
  function rbacCheck(userRoles, rolePerms, user, perm) {
    const via = (userRoles[user] || []).filter((r) => (rolePerms[r] || []).includes(perm));
    return { ok: via.length > 0, via };
  }
  /** Users who hold both roles of a forbidden pair (separation of duty). pairs: [[roleA, roleB]]. Returns [{ user, pair }]. */
  function sodConflicts(userRoles, pairs) {
    const out = [];
    Object.entries(userRoles).forEach(([user, roles]) => pairs.forEach((pair) => { if (roles.includes(pair[0]) && roles.includes(pair[1])) out.push({ user, pair }); }));
    return out;
  }

  return { REVOKE_SCHEMES, REVOKE_PEOPLE: PEOPLE, revocationScenario, rbacEffective, rbacCheck, sodConflicts };
});
