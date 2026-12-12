import { test } from "node:test";
import assert from "node:assert/strict";
import { columnNames, cssHeight, fill, needsSavedRow, pickColumn, safeUrl, tokenNames } from "../ITAFileDownloadButton/tokens.ts";

test("finds {tokens} and #tokens#, once each, lower-cased", () => {
    assert.deepEqual(tokenNames("https://x/?q={Name}&id={id}&again={name}&old=#kai_code#"), ["name", "id", "kai_code"]);
    assert.deepEqual(tokenNames("https://x/#/home"), []);
    assert.deepEqual(tokenNames(null), []);
});

test("columns are the tokens that aren't built in", () => {
    assert.deepEqual(columnNames(["id", "name", "orgurl", "kai_code"]), ["name", "kai_code"]);
    assert.equal(needsSavedRow(["value", "lcid"]), false);
    assert.equal(needsSavedRow(["id"]), true);
    assert.equal(needsSavedRow(["name"]), true);
});

test("fill encodes values in a URL and leaves text as is", () => {
    const v = { name: "A & B / C", id: "123" };
    assert.equal(fill("https://x/?q={name}&id={ID}", v, true), "https://x/?q=A%20%26%20B%20%2F%20C&id=123");
    assert.equal(fill("Report for #name#.pdf", v, false), "Report for A & B / C.pdf");
    assert.equal(fill("{missing}-x", v, false), "-x");
});

test("only http(s) or same-site addresses are allowed", () => {
    assert.equal(safeUrl("https://contoso.com/a?b=1"), "https://contoso.com/a?b=1");
    assert.equal(safeUrl(" /WebResources/new_page.html "), "/WebResources/new_page.html");
    assert.equal(safeUrl("javascript:alert(1)"), null);
    assert.equal(safeUrl("data:text/html,hi"), null);
    assert.equal(safeUrl("//evil.com"), null);
    assert.equal(safeUrl(""), null);
});

test("height accepts numbers and common units", () => {
    assert.equal(cssHeight("400"), "400px");
    assert.equal(cssHeight("60vh"), "60vh");
    assert.equal(cssHeight("100%"), "400px");
    assert.equal(cssHeight(null), "400px");
});

test("columns are read from the row, lookups as _name_value", () => {
    const row = { name: "Contoso", _parentaccountid_value: "abc", revenue: 1200, description: null };
    assert.equal(pickColumn(row, "Name"), "Contoso");
    assert.equal(pickColumn(row, "parentaccountid"), "abc");
    assert.equal(pickColumn(row, "revenue"), "1200");
    assert.equal(pickColumn(row, "description"), "");
    assert.equal(pickColumn(row, "nosuchcolumn"), undefined);
});
