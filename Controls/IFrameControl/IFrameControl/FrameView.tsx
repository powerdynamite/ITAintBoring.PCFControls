import * as React from "react";
import { Button, Caption1, FluentProvider, makeStyles, MessageBar, MessageBarBody, Spinner, Theme, tokens } from "@fluentui/react-components";

export interface FrameViewProps {
    url: string;
    message?: string; // shown instead of the page (nothing to show yet)
    error?: string;
    waiting: boolean; // reading the row's columns
    height: string;
    showToolbar: boolean;
    reloadKey: number;
    label: string;
    theme: Theme;
    getString: (key: string) => string;
    onReload: () => void;
}

const SLOW_MS = 10000;

const useStyles = makeStyles({
    root: { width: "100%", display: "flex", flexDirection: "column", rowGap: tokens.spacingVerticalXS, backgroundColor: "transparent" },
    bar: { display: "flex", alignItems: "center", columnGap: tokens.spacingHorizontalS, flexWrap: "wrap", minHeight: "32px" },
    grow: { flexGrow: 1 },
    hint: { color: tokens.colorNeutralForeground3 },
    frameBox: { position: "relative", width: "100%" },
    frame: {
        width: "100%",
        height: "100%",
        border: `1px solid ${tokens.colorNeutralStroke2}`,
        borderRadius: tokens.borderRadiusMedium,
        backgroundColor: tokens.colorNeutralBackground1,
        boxSizing: "border-box",
    },
    overlay: { position: "absolute", top: "12px", left: "12px" },
    empty: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: `1px dashed ${tokens.colorNeutralStroke2}`,
        borderRadius: tokens.borderRadiusMedium,
        color: tokens.colorNeutralForeground3,
        padding: tokens.spacingHorizontalL,
        textAlign: "center",
        boxSizing: "border-box",
    },
});

export const FrameView: React.FC<FrameViewProps> = (p) => {
    const styles = useStyles();
    const s = p.getString;
    const frameKey = `${p.url}#${p.reloadKey}`;
    const [loadedKey, setLoadedKey] = React.useState("");
    const [slow, setSlow] = React.useState(false);
    const loaded = loadedKey === frameKey;
    const showFrame = !!p.url && !p.message && !p.waiting;
    // Browsers report a page that refuses to be framed as loaded, so the control can't tell.
    // For pages on another site, say so next to Open in new tab once the page has loaded.
    const otherSite = React.useMemo(() => {
        try {
            return new URL(p.url, window.location.href).origin !== window.location.origin;
        } catch {
            return false;
        }
    }, [p.url]);

    React.useEffect(() => {
        setSlow(false);
        if (!showFrame) return;
        const t = window.setTimeout(() => setSlow(true), SLOW_MS);
        return () => window.clearTimeout(t);
    }, [frameKey, showFrame]);

    return (
        <FluentProvider theme={p.theme} className={styles.root}>
            {p.error && (
                <MessageBar intent="error">
                    <MessageBarBody>{p.error}</MessageBarBody>
                </MessageBar>
            )}
            {p.showToolbar && showFrame && (
                <div className={styles.bar}>
                    {!loaded && <Spinner size="extra-tiny" label={s("Loading")} labelPosition="after" />}
                    {!loaded && slow && <Caption1 className={styles.hint}>{s("Slow_Hint")}</Caption1>}
                    {loaded && otherSite && <Caption1 className={styles.hint}>{s("Blank_Hint")}</Caption1>}
                    <span className={styles.grow} />
                    <Button size="small" appearance="subtle" onClick={p.onReload}>
                        {s("Reload")}
                    </Button>
                    <Button
                        size="small"
                        appearance="subtle"
                        as="a"
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={s("Open_Hint")}
                    >
                        {s("Open_New_Tab")}
                    </Button>
                </div>
            )}
            <div className={styles.frameBox} style={{ height: p.height }}>
                {showFrame ? (
                    <>
                        <iframe
                            key={frameKey}
                            className={styles.frame}
                            src={p.url}
                            title={p.label}
                            referrerPolicy="strict-origin-when-cross-origin"
                            onLoad={() => setLoadedKey(frameKey)}
                        />
                        {!loaded && !p.showToolbar && <Spinner className={styles.overlay} size="tiny" />}
                    </>
                ) : (
                    <div className={styles.empty} style={{ height: "100%" }}>
                        {p.waiting ? <Spinner size="tiny" label={s("Loading")} labelPosition="after" /> : p.message}
                    </div>
                )}
            </div>
        </FluentProvider>
    );
};
