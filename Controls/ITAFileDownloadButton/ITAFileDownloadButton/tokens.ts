// Fills {tokens} in a URL or text from the current row. Pure functions, so they can be unit-tested.
// Both {name} and #name# work: #name# is the syntax of the original File Download Button.

/** Tokens the control fills itself; any other token is read as a column of the row. */
export const BUILT_IN = ["id", "entity", "value", "orgurl", "lcid", "userid"];

const TOKEN = /\{([A-Za-z_][\w.]*)\}|#([A-Za-z_]\w*)#/g;

/** The distinct token names in a template, lower-cased, in order of first use. */
export function tokenNames(template: string | null | undefined): string[] {
    const out: string[] = [];
    for (const m of (template ?? "").matchAll(TOKEN)) {
        const n = (m[1] ?? m[2]).toLowerCase();
        if (!out.includes(n)) out.push(n);
    }
    return out;
}

/** Names that are columns of the row (not built in). */
export function columnNames(names: string[]): string[] {
    return names.filter((n) => !BUILT_IN.includes(n));
}

/** Whether the template needs a saved row: it uses {id} or a column. */
export function needsSavedRow(names: string[]): boolean {
    return names.some((n) => n === "id" || !BUILT_IN.includes(n));
}

/** Replaces every token. In a URL (encode = true) values are URL-encoded; unknown tokens become "". */
export function fill(template: string, values: Record<string, string | undefined>, encode: boolean): string {
    return template.replace(TOKEN, (_, a: string | undefined, b: string | undefined) => {
        const v = values[(a ?? b ?? "").toLowerCase()] ?? "";
        return encode ? encodeURIComponent(v) : v;
    });
}

/** Only web addresses (https://, http://) or addresses on this site ("/...") are allowed; never javascript: or data:. */
export function safeUrl(url: string): string | null {
    const u = url.trim();
    if (/^https?:\/\/[^\s]+$/i.test(u)) return u;
    if (/^\/(?!\/)\S*$/.test(u)) return u;
    return null;
}

/** "400" becomes "400px"; "400px", "60vh", "30em" and "20rem" are kept; anything else gives the fallback. */
export function cssHeight(text: string | null | undefined, fallback = "400px"): string {
    const t = (text ?? "").trim().toLowerCase();
    if (/^\d+(\.\d+)?$/.test(t)) return `${t}px`;
    if (/^\d+(\.\d+)?(px|vh|em|rem)$/.test(t)) return t;
    return fallback;
}

/** A row's id without braces, lower case. */
export function normaliseId(id: string | null | undefined): string {
    return (id ?? "").replace(/[{}]/g, "").toLowerCase();
}

/** Turns a value read from the Web API into text for a token. */
export function asText(v: unknown): string {
    if (v === null || v === undefined) return "";
    if (typeof v === "string") return v;
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    return JSON.stringify(v);
}

/**
 * Reads a column from a row fetched with the Web API (fetched without $select, so every column is there,
 * null or not). Lookups come back as _name_value. Returns undefined when the row has no such column.
 */
export function pickColumn(row: Record<string, unknown>, name: string): string | undefined {
    const n = name.toLowerCase();
    for (const k of [n, `_${n}_value`]) if (k in row) return asText(row[k]);
    return undefined;
}

/** Readable text for a Web API error. */
export function errorText(e: unknown): string {
    if (!e) return "";
    if (typeof e === "string") return e;
    const o = e as { message?: string; error?: { message?: string } };
    return o.error?.message ?? o.message ?? String(e);
}
