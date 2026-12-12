import * as React from "react";
import { Button, Caption1, FluentProvider, makeStyles, MessageBar, MessageBarBody, Spinner, Theme, tokens } from "@fluentui/react-components";

export interface DownloadViewProps {
    title: string;
    busy: boolean;
    disabled: boolean;
    hint?: string;
    error?: string;
    done?: string;
    primary: boolean;
    theme: Theme;
    getString: (key: string) => string;
    onClick: () => void;
    onCancel: () => void;
}

const useStyles = makeStyles({
    root: { width: "100%", display: "flex", flexDirection: "column", rowGap: tokens.spacingVerticalXS, backgroundColor: "transparent" },
    row: { display: "flex", alignItems: "center", columnGap: tokens.spacingHorizontalS, flexWrap: "wrap" },
    hint: { color: tokens.colorNeutralForeground3 },
    done: { color: tokens.colorPaletteGreenForeground1 },
});

export const DownloadView: React.FC<DownloadViewProps> = (p) => {
    const styles = useStyles();
    const s = p.getString;
    return (
        <FluentProvider theme={p.theme} className={styles.root}>
            <div className={styles.row} aria-live="polite">
                <Button
                    appearance={p.primary ? "primary" : "secondary"}
                    disabled={p.disabled || p.busy}
                    disabledFocusable={p.busy}
                    icon={p.busy ? <Spinner size="extra-tiny" /> : undefined}
                    onClick={p.onClick}
                >
                    {p.busy ? s("Downloading") : p.title}
                </Button>
                {p.busy && (
                    <Button appearance="subtle" size="small" onClick={p.onCancel}>
                        {s("Cancel")}
                    </Button>
                )}
                {!p.busy && p.hint && <Caption1 className={styles.hint}>{p.hint}</Caption1>}
                {!p.busy && !p.error && p.done && <Caption1 className={styles.done}>{p.done}</Caption1>}
            </div>
            {p.error && (
                <MessageBar intent="error">
                    <MessageBarBody>{p.error}</MessageBarBody>
                </MessageBar>
            )}
        </FluentProvider>
    );
};
