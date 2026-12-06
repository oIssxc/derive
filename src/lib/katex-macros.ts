/**
 * KaTeX macros available everywhere (lessons, practice YAML, summary cards).
 * Keep this list short: authors should be able to write plain LaTeX.
 */
export const KATEX_MACROS: Readonly<Record<string, string>> = {
  '\\R': '\\mathbb{R}',
  '\\C': '\\mathbb{C}',
  '\\N': '\\mathbb{N}',
  '\\Z': '\\mathbb{Z}',
  '\\abs': '\\left|#1\\right|',
  '\\sech': '\\operatorname{sech}',
  '\\csch': '\\operatorname{csch}',
  '\\arcsec': '\\operatorname{arcsec}',
  '\\arccsc': '\\operatorname{arccsc}',
  '\\arccot': '\\operatorname{arccot}',
  '\\Lap': '\\mathcal{L}',
};
