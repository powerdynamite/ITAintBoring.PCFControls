// Pure helpers for naming and handling the downloaded file. No React or PCF imports, so they can be unit-tested.

/** The file name from a Content-Disposition header (filename*=UTF-8''... wins over filename="..."). */
export function nameFromDisposition(header: string | null | undefined): string {
    if (!header) return "";
    const star = /filename\*\s*=\s*(?:UTF-8|utf-8)?''([^;]+)/.exec(header);
    if (star) {
        try {
            return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
        } catch {
            // fall through to filename=
        }
    }
    const plain = /filename\s*=\s*("([^"]*)"|[^;]+)/i.exec(header);
    return plain ? (plain[2] ?? plain[1]).trim() : "";
}

/** Removes characters Windows and macOS don't allow in file names. */
export function cleanFileName(name: string): string {
    return name
        // eslint-disable-next-line no-control-regex -- control characters are exactly what must go
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^\.+/, "");
}

/** The name to save as: the template if it gives one, else the server's name, else "download". */
export function chooseFileName(fromTemplate: string, disposition: string | null | undefined): string {
    return cleanFileName(fromTemplate) || cleanFileName(nameFromDisposition(disposition)) || "download";
}

/** "TRUE", "true", "yes" and "1" mean yes (the setting is free text, as in 0.0.x). */
export function isYes(text: string | null | undefined): boolean {
    return /^(true|yes|1)$/i.test((text ?? "").trim());
}

/** GET, POST and the like; anything odd falls back to GET. */
export function httpMethod(text: string | null | undefined): string {
    const m = (text ?? "").trim().toUpperCase();
    return /^(GET|POST|PUT|PATCH)$/.test(m) ? m : "GET";
}

/** A short, readable reason for a failed response. */
export function failureText(status: number, statusText: string, body: string): string {
    const text = body
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    let detail = text;
    try {
        const j = JSON.parse(body) as { error?: { message?: string } | string; message?: string };
        detail = (typeof j.error === "string" ? j.error : j.error?.message) ?? j.message ?? text;
    } catch {
        // not JSON
    }
    const head = `${status}${statusText ? " " + statusText : ""}`;
    return detail ? `${head}: ${detail.length > 200 ? detail.slice(0, 200) + "..." : detail}` : head;
}
