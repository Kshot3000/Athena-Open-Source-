/** pdf-lib, loaded when a PDF is first written. It stands by itself, because what is read at the start of Athena (printing an answer) asks for it and for nothing else of the PDF page. */
let library;
export const pdfLibrary = () => library ??= import("./vendor/pdf-lib/pdf-lib.min.mjs").catch(error => { library = undefined; throw error; });
