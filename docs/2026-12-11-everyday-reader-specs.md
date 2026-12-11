# HWP viewer: everyday reader

## Goal and scope

Improve the existing read-only Paseo viewer for HWP and HWPX on desktop and web. Keep its continuous page view and existing rendering path. Editing, search, thumbnails, and printing are out of scope.

## Reading experience

- Provide zoom in and out, a percentage indicator, fit-width, and 100% controls.
- Open documents at fit-width. Recalculate fit-width when the panel resizes; manual zoom stays active until fit-width is selected again.
- Show the current page and total page count, update the current page as the user scrolls, and offer previous/next and direct page-number navigation.
- Handle invalid page input and zoom limits without interrupting reading.
- Preserve existing loading and error states and the desktop/web-only limitation.

## Architecture and constraints

Continue reading file bytes and rendering pages as SVG through the existing `hwp.render` server RPC. Viewing controls should operate on already-rendered pages without repeating the server render. The installed `DocumentFrame` API exposes a URL and test ID but no direct scrolling controls. The proposed approach places controls in the document frame; verify that its isolation permits the required interaction before committing to it. If not, discuss an alternative rather than silently changing the approved experience.

## Verification

Test HWP and HWPX, multi-page navigation including scroll synchronization and direct jumps, resize behavior, manual and fit-width zoom, zoom boundaries, invalid page values, and opening another document. Retain loading and error behavior. Verify the updated plugin in Paseo before deploying a new version. Report any limitations and distinguish local verification from publication or rollout.
