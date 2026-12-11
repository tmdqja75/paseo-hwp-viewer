# v0.2.0: table rendering fix (addendum to the everyday reader spec)

## Problem

In v0.1.0, tables in multi-page HWP/HWPX files render broken: cell text is missing or cut off, and header fills show as thin bars. Reported against a 51-page HWPX (table 3-3 on page 21).

## Cause

v0.1.0 inlined every page's SVG into one HTML document. rhwp numbers clip paths per page (`cell-clip-13`, …), so IDs repeat across pages (95 duplicates in the reported file). `url(#cell-clip-13)` on page 20 resolves to the first match on page 13, which clips cells to another page's rectangle. rhwp's own output is correct, and no page has duplicate IDs within itself.

## Approaches

- **Per-page image (chosen):** the everyday-reader branch already shows each sanitized page as its own SVG image, which isolates IDs by construction. No extra code is needed for the fix.
- Prefix IDs per page in the inline HTML: this would only patch v0.1.0's frame, which the approved reader replaces.
- Separate frame per page: heavier, and it conflicts with the reader's single scroll view.

## Scope

- Regression test: two pages that share a clip ID each keep their own clip definition.
- Sanitizer fidelity: allow `textLength`, `lengthAdjust` (`spacing|spacingAndGlyphs`) and `font-style="oblique <angle>deg"`, which rhwp emits and the sanitizer currently drops.
- Check the reader in real Paseo with the reported document.
- Bump the version to 0.2.0, open a PR to `tmdqja75/paseo-hwp-viewer`, and let the developer merge it. After the merge, update the local install to main and reload it.

Non-goals: search, thumbnails, printing, and editing.
