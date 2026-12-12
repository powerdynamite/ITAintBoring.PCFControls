import { test } from "node:test";
import assert from "node:assert/strict";
import { branchIds, buildTree, descendants, filterTree, findNode, refPaths, toggle } from "../TreeRelationships/tree.ts";

const rows = [
    { id: "eu", name: "Europe", parentId: "" },
    { id: "de", name: "Germany", parentId: "eu" },
    { id: "ber", name: "Berlin", parentId: "de" },
    { id: "fr", name: "France", parentId: "eu" },
    { id: "as", name: "Asia", parentId: "" },
    { id: "pk", name: "Pakistan", parentId: "as" },
    { id: "lhr", name: "Lahore", parentId: "pk" },
];

test("buildTree nests rows under their parent and sorts by name", () => {
    const t = buildTree(rows);
    assert.deepEqual(t.map((n) => n.id), ["as", "eu"]);
    assert.deepEqual(findNode(t, "eu")!.children.map((n) => n.id), ["fr", "de"]);
});

test("rows with a missing parent become top-level instead of disappearing", () => {
    const t = buildTree([{ id: "x", name: "Orphan", parentId: "gone" }, ...rows]);
    assert.ok(t.some((n) => n.id === "x"));
});

test("a parent loop doesn't hang and keeps every row", () => {
    const t = buildTree([
        { id: "a", name: "A", parentId: "b" },
        { id: "b", name: "B", parentId: "a" },
        { id: "c", name: "C", parentId: "c" },
    ]);
    assert.deepEqual(t.map((n) => n.id).sort(), ["a", "b", "c"]);
});

test("descendants and branchIds", () => {
    const t = buildTree(rows);
    assert.deepEqual(descendants(findNode(t, "eu")!).sort(), ["ber", "de", "fr"]);
    assert.deepEqual(branchIds(t).sort(), ["as", "de", "eu", "pk"]);
});

test("filterTree keeps matches with their ancestors and opens the path", () => {
    const f = filterTree(buildTree(rows), "lahore");
    assert.equal(f.matches, 1);
    assert.deepEqual(f.roots.map((n) => n.id), ["as"]);
    assert.deepEqual(f.open.sort(), ["as", "pk"]);
    assert.equal(filterTree(buildTree(rows), "").roots.length, 2);
});

test("filterTree keeps the children of a matching branch", () => {
    const f = filterTree(buildTree(rows), "germ");
    assert.deepEqual(findNode(f.roots, "de")!.children.map((n) => n.id), ["ber"]);
});

test("toggle cascades to the nodes below and skips rows already in that state", () => {
    const t = buildTree(rows);
    assert.deepEqual(toggle(t, "eu", true, new Set(["fr"]), true).sort(), ["ber", "de", "eu"]);
    assert.deepEqual(toggle(t, "eu", false, new Set(["fr", "eu"]), true).sort(), ["eu", "fr"]);
    assert.deepEqual(toggle(t, "eu", true, new Set(), false), ["eu"]);
});

test("refPaths matches the original associate call", () => {
    const p = refPaths("kai_tags", "{ABC}", "rel", "kai_tests", "DEF", "https://x/api/data/v9.2");
    assert.equal(p.associate, "https://x/api/data/v9.2/kai_tags(abc)/rel/$ref");
    assert.equal(JSON.parse(p.body)["@odata.id"], "https://x/api/data/v9.2/kai_tests(def)");
});
