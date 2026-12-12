import { test } from "node:test";
import assert from "node:assert/strict";
import { canSwitch, headerState, isOn, matches, parseMapping, toValue } from "../CheckBoxList/options.ts";

test("default mapping is True/False booleans", () => {
    assert.deepEqual(parseMapping("True:True;False:False"), { yes: true, no: false });
    assert.deepEqual(parseMapping(""), { yes: true, no: false });
    assert.deepEqual(parseMapping(null), { yes: true, no: false });
});

test("choice values become numbers and the trailing ; is optional", () => {
    assert.deepEqual(parseMapping("True:100000000;False:100000001"), { yes: 100000000, no: 100000001 });
    assert.deepEqual(parseMapping(" false : 2 ; true: 1 "), { yes: 1, no: 2 });
});

test("text values stay text", () => {
    assert.equal(toValue("Approved"), "Approved");
    assert.equal(toValue("TRUE"), true);
});

test("isOn reads the shapes a data set returns", () => {
    for (const v of [true, 1, "1", "true", "True"]) assert.equal(isOn(v, true), true, String(v));
    for (const v of [false, 0, "0", null, undefined, ""]) assert.equal(isOn(v, true), false, String(v));
    assert.equal(isOn(100000000, 100000000), true);
    assert.equal(isOn("100000000", 100000000), true);
    assert.equal(isOn(100000001, 100000000), false);
    assert.equal(isOn({ Value: 5 }, 5), true);
    // Mapping where "on" is stored as false (inverted Yes/No column)
    assert.equal(isOn(false, false), true);
    assert.equal(isOn(true, false), false);
});

test("search ignores case, accents and word order", () => {
    assert.equal(matches("Zürich Office", "zur"), true);
    assert.equal(matches("Zürich Office", "office zu"), true);
    assert.equal(matches("Berlin", "mun"), false);
    assert.equal(matches("anything", "  "), true);
});

test("header box state", () => {
    assert.equal(headerState([]), false);
    assert.equal(headerState([false, false]), false);
    assert.equal(headerState([true, true]), true);
    assert.equal(headerState([true, false]), "mixed");
});

test("linked-table columns can't be switched", () => {
    assert.equal(canSwitch("new_active"), true);
    assert.equal(canSwitch("a_1.new_active"), false);
});
