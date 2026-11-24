import { useMemo } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";
import { EditorView } from "@codemirror/view";
import { cn } from "cn";
import { useAppTheme } from "@/hooks/use-app-theme";
import "./editor-styles.css";

export interface MarkdownSourceEditorProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

function createEditorTheme(isDark: boolean) {
  return EditorView.theme(
    {
      "&": {
        height: "100%",
        backgroundColor: "var(--card)",
        color: "var(--foreground)",
        fontSize: "0.875rem",
      },
      "&.cm-focused": {
        outline: "none",
      },
      ".cm-scroller": {
        fontFamily:
          "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        lineHeight: "1.625",
        overflow: "auto",
      },
      ".cm-content": {
        padding: "0.75rem 0",
        caretColor: "var(--foreground)",
      },
      ".cm-cursor": {
        borderLeftColor: "var(--foreground)",
      },
      ".cm-gutters": {
        backgroundColor: "var(--card)",
        color: "var(--muted-foreground)",
        border: "none",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "transparent",
      },
      ".cm-activeLine": {
        backgroundColor:
          "color-mix(in oklab, var(--foreground) 4%, transparent)",
      },
      ".cm-selectionBackground": {
        backgroundColor:
          "color-mix(in oklab, var(--brand-500) 28%, transparent) !important",
      },
      "&.cm-focused .cm-selectionBackground": {
        backgroundColor:
          "color-mix(in oklab, var(--brand-500) 35%, transparent) !important",
      },
    },
    { dark: isDark },
  );
}

export function MarkdownSourceEditor({
  id,
  value,
  onChange,
  className,
}: MarkdownSourceEditorProps) {
  const [theme] = useAppTheme();

  const extensions = useMemo(
    () => [
      markdown(),
      EditorView.lineWrapping,
      createEditorTheme(theme === "dark"),
      EditorView.contentAttributes.of({
        "aria-label": "Markdown source",
      }),
    ],
    [theme],
  );

  return (
    <CodeMirror
      id={id}
      value={value}
      onChange={onChange}
      extensions={extensions}
      basicSetup={{ foldGutter: false }}
      height="100%"
      className={cn("taraxaco-markdown-editor", "min-h-48 flex-1", className)}
      theme="none"
    />
  );
}
