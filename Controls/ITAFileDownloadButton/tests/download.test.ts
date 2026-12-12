import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseFileName, cleanFileName, failureText, httpMethod, isYes, nameFromDisposition } from "../ITAFileDownloadButton/download.ts";

test("reads the file name the server sends", () => {
    assert.equal(nameFromDisposition('attachment; filename="report.pdf"'), "report.pdf");
    assert.equal(nameFromDisposition("attachment; filename=report.pdf"), "report.pdf");
    assert.equal(nameFromDisposition("attachment; filename=\"a.pdf\"; filename*=UTF-8''Z%C3%BCrich%20report.pdf"), "Zürich report.pdf");
    assert.equal(nameFromDisposition(null), "");
});

test("file names lose characters that aren't allowed", () => {
    assert.equal(cleanFileName('Invoice 12/2026: "Contoso".pdf'), "Invoice 12 2026 Contoso .pdf");
    assert.equal(cleanFileName("..hidden"), "hidden");
});

test("template name first, then the server's, then 'download'", () => {
    assert.equal(chooseFileName("Quote.pdf", 'attachment; filename="x.pdf"'), "Quote.pdf");
    assert.equal(chooseFileName("", 'attachment; filename="x.pdf"'), "x.pdf");
    assert.equal(chooseFileName("  ", null), "download");
});

test("free-text settings", () => {
    assert.equal(isYes("TRUE"), true);
    assert.equal(isYes("yes"), true);
    assert.equal(isYes("FALSE"), false);
    assert.equal(isYes(null), false);
    assert.equal(httpMethod("post"), "POST");
    assert.equal(httpMethod(""), "GET");
    assert.equal(httpMethod("DELETE"), "GET");
});

test("failure text is short and readable", () => {
    assert.equal(failureText(404, "Not Found", ""), "404 Not Found");
    assert.equal(failureText(500, "", '{"error":{"message":"Template missing"}}'), "500: Template missing");
    assert.equal(failureText(403, "Forbidden", "<html><body><h1>Access denied</h1></body></html>"), "403 Forbidden: Access denied");
    assert.ok(failureText(500, "", "x".repeat(500)).endsWith("..."));
});
