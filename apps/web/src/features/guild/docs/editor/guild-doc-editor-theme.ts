import { textLinkClassName } from "@lootlog/ui/components/text-link";
import { cn } from "cn";
import type { EditorThemeClasses } from "lexical";

export const guildDocEditorTheme: EditorThemeClasses = {
  code: "my-4 block overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-xs leading-6",
  codeHighlight: {
    attr: "text-cyan-400",
    boolean: "text-amber-400",
    builtin: "text-purple-400",
    comment: "text-muted-foreground",
    function: "text-blue-400",
    keyword: "text-pink-400",
    number: "text-amber-400",
    operator: "text-muted-foreground",
    property: "text-cyan-400",
    punctuation: "text-muted-foreground",
    string: "text-emerald-400",
    tag: "text-red-400",
    variable: "text-orange-400",
  },
  heading: {
    h1: "mt-8 mb-3 text-2xl first:mt-0 font-semibold leading-tight",
    h2: "mt-7 mb-2 text-xl first:mt-0 font-semibold leading-tight",
  },
  hr: "my-4 border-0 border-t border-border",
  link: cn(textLinkClassName, "text-sm"),
  list: {
    checklist: "my-2",
    listitem: "my-1 ml-6",
    listitemChecked:
      "relative my-1 ml-6 list-none text-muted-foreground line-through before:absolute before:-left-6 before:top-0.5 before:size-4 before:rounded before:border before:border-primary before:bg-primary before:content-[''] after:absolute after:-left-[1.18rem] after:top-[0.1rem] after:text-2xs after:font-bold after:text-primary-foreground after:content-['✓']",
    listitemUnchecked:
      "relative my-1 ml-6 list-none before:absolute before:-left-6 before:top-0.5 before:size-4 before:rounded before:border before:border-border before:bg-background before:content-['']",
    nested: {
      listitem: "list-none",
    },
    olDepth: ["list-decimal", "list-[lower-alpha]", "list-[lower-roman]"],
    ul: "my-2 list-disc",
  },
  paragraph: "min-h-6 leading-6 [&+p]:mt-2",
  quote:
    "my-4 leading-6 rounded-md border border-border bg-muted/30 px-4 py-3 text-muted-foreground",
  tableScrollableWrapper: "my-4 w-full overflow-x-auto overscroll-x-contain",
  table: "min-w-full border-collapse",
  tableCell:
    "min-w-18 border border-border px-1.5 py-2 @max-lg:text-[0.8125rem] [word-break:normal] text-left align-top @lg:min-w-28 @lg:px-3 [&_p]:min-h-5 [&_p]:leading-5",
  tableCellHeader: "bg-muted/70 font-semibold",
  text: {
    bold: "font-semibold",
    italic: "italic",
    strikethrough: "line-through",
    underline: "underline underline-offset-4",
  },
};
