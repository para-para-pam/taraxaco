import symbols from "@/assets/fonts/TaraxacoSymbols-Regular.ttf?inline";

export const SYMBOL_FONT = "TaraxacoSymbols";
let loading: Promise<void> | undefined;

export function loadSymbolFont(): Promise<void> {
  loading ??= import("pdfmake/build/pdfmake")
    .then(({ default: pdfMake }) => {
      const file = "TaraxacoSymbols-Regular.ttf";
      pdfMake.addVirtualFileSystem({ [file]: symbols.slice(symbols.indexOf(",") + 1) });
      pdfMake.addFonts({
        [SYMBOL_FONT]: { normal: file, bold: file, italics: file, bolditalics: file },
      });
    })
    .catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
  return loading;
}
