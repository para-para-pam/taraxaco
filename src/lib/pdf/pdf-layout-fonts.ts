// Inline assets are loaded only for documents needing the footnote layout pass.
// They use the same files/family names as the export font loader, without HTTP.
import roboto from "@/assets/fonts/Roboto-Regular.ttf?inline";
import robotoBold from "@/assets/fonts/Roboto-Medium.ttf?inline";
import robotoItalic from "@/assets/fonts/Roboto-Italic.ttf?inline";
import robotoBoth from "@/assets/fonts/Roboto-MediumItalic.ttf?inline";
import serif from "@/assets/fonts/LiberationSerif-Regular.ttf?inline";
import serifBold from "@/assets/fonts/LiberationSerif-Bold.ttf?inline";
import serifItalic from "@/assets/fonts/LiberationSerif-Italic.ttf?inline";
import serifBoth from "@/assets/fonts/LiberationSerif-BoldItalic.ttf?inline";
import mono from "@/assets/fonts/LiberationMono-Regular.ttf?inline";
import monoBold from "@/assets/fonts/LiberationMono-Bold.ttf?inline";
import monoItalic from "@/assets/fonts/LiberationMono-Italic.ttf?inline";
import monoBoth from "@/assets/fonts/LiberationMono-BoldItalic.ttf?inline";
import pdfMake from "pdfmake/build/pdfmake";

let loaded = false;
export function loadLayoutFonts() {
  if (loaded) return;
  const families = {
    Roboto: [
      ["Regular", roboto],
      ["Medium", robotoBold],
      ["Italic", robotoItalic],
      ["MediumItalic", robotoBoth],
    ],
    LiberationSerif: [
      ["Regular", serif],
      ["Bold", serifBold],
      ["Italic", serifItalic],
      ["BoldItalic", serifBoth],
    ],
    LiberationMono: [
      ["Regular", mono],
      ["Bold", monoBold],
      ["Italic", monoItalic],
      ["BoldItalic", monoBoth],
    ],
  } as const;
  for (const [name, faces] of Object.entries(families)) {
    const files = faces.map(([face]) => `${name}-${face}.ttf`);
    pdfMake.addVirtualFileSystem(
      Object.fromEntries(
        faces.map(([, data], index) => [files[index]!, data.slice(data.indexOf(",") + 1)]),
      ),
    );
    pdfMake.addFonts({
      [name]: { normal: files[0]!, bold: files[1]!, italics: files[2]!, bolditalics: files[3]! },
    });
  }
  loaded = true;
}
