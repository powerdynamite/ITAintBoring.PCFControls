import { test } from "node:test";
import assert from "node:assert/strict";
import { errorText, filterRows, isSavedId, missing, readPending, refPaths, serialisePending } from "../NToNMultiSelect/nton.ts";

const settings = { len: "contact", ida: "contactid", na: "fullname", re: "new_account_contact", rn: "new_account_contact" };
const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

test("pending choices keep the original NTONDATA shape the support plugin reads", () => {
    const v = serialisePending(settings, [A]);
    assert.ok(v.startsWith("NTONDATA:"));
    const data = JSON.parse(v.slice(9));
    assert.equal(data.len, "contact");
    assert.equal(data.rn, "new_account_contact");
    assert.deepEqual(data.actions, [{ guid: A, associate: true }]);
});

test("readPending round-trips and ignores other values", () => {
    assert.deepEqual(readPending(serialisePending(settings, [A, B])), [A, B]);
    assert.deepEqual(readPending(null), []);
    assert.deepEqual(readPending("plain text"), []);
    assert.deepEqual(readPending("NTONDATA:{broken"), []);
});

test("readPending normalises braces and case, and drops duplicates", () => {
    const v = 'NTONDATA:{"actions":[{"guid":"{' + A.toUpperCase() + '}","associate":true},{"guid":"' + A + '","associate":true}]}';
    assert.deepEqual(readPending(v), [A]);
});

test("missing lists only ids not linked yet", () => {
    assert.deepEqual(missing([A, B], [A.toUpperCase()]), [B]);
    assert.deepEqual(missing([], [A]), []);
});

test("isSavedId rejects empty and the empty guid", () => {
    assert.equal(isSavedId(""), false);
    assert.equal(isSavedId("00000000-0000-0000-0000-000000000000"), false);
    assert.equal(isSavedId("{" + A + "}"), true);
});

test("filterRows matches every word, ignores accents and puts prefix matches first", () => {
    const rows = [
        { id: "1", name: "Anna Müller" },
        { id: "2", name: "Mueller Hans" },
        { id: "3", name: "Müller Anna" },
        { id: "4", name: "Bob" },
    ];
    assert.deepEqual(filterRows(rows, "muller").map((r) => r.id), ["3", "1"]);
    assert.deepEqual(filterRows(rows, "anna mul").map((r) => r.id), ["1", "3"]);
    assert.equal(filterRows(rows, "").length, 4);
    assert.equal(filterRows(rows, "", 2).length, 2);
});

test("refPaths builds the same associate and disassociate calls as the original", () => {
    const p = refPaths("contacts", A, "new_account_contact", "accounts", "{" + B.toUpperCase() + "}", "https://x/api/data/v9.2");
    assert.equal(p.associate, `https://x/api/data/v9.2/contacts(${A})/new_account_contact/$ref`);
    assert.equal(JSON.parse(p.body)["@odata.id"], `https://x/api/data/v9.2/accounts(${B})`);
    assert.ok(p.disassociate.startsWith(p.associate + "?$id="));
    assert.ok(decodeURIComponent(p.disassociate).endsWith(`accounts(${B})`));
});

test("errorText reads Web API errors", () => {
    assert.equal(errorText({ error: { message: "No privilege" } }), "No privilege");
    assert.equal(errorText(new Error("Network")), "Network");
    assert.equal(errorText("x"), "x");
});
