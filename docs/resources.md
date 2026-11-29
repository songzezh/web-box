# External resource directory

This historical verification list is retained. The current module is the [Resource Library](resource/README.md); the registry entries below are preserved and migrated into General Resources. See the linked guide for current UI, persistence, import/export and maintenance behavior.

Selected under user authorization and checked on 2026-11-18. The official HTTPS landing pages were opened to verify their identity and purpose. These checks do not guarantee future availability, audit external application security, or extend Web Box privacy promises to other sites.

| Resource | Purpose | Verified official address |
| --- | --- | --- |
| MDN Web Docs | Web platform documentation | [MDN](https://developer.mozilla.org/en-US/) |
| Can I use | Browser compatibility tables | [Can I use](https://caniuse.com/) |
| regex101 | Regular expression testing | [regex101](https://regex101.com/) |
| JSONLint | JSON validation and formatting | [JSONLint](https://jsonlint.com/) |
| CyberChef | Encoding and data transformations | [CyberChef](https://gchq.github.io/CyberChef/) |
| Squoosh | Image compression | [Squoosh](https://squoosh.app/) |
| SVGOMG | SVG optimization | [SVGOMG](https://jakearchibald.github.io/svgomg/) |
| Photopea | Image editing | [Photopea](https://www.photopea.com/) |
| Uiverse | Community-built UI elements and code | [Uiverse](https://uiverse.io/) |
| Excalidraw | Diagram sketching | [Excalidraw](https://excalidraw.com/) |

Uiverse was added under user authorization and its official landing page was checked on 2026-11-21.

Excalidraw's purpose and official destination were also verified against its [official repository](https://github.com/excalidraw/excalidraw); CyberChef's against its [official repository](https://github.com/gchq/CyberChef).

Legacy definitions live in `src/registry/index.ts` and initialize the versioned library. Runtime URL validation permits only absolute HTTP/HTTPS addresses without embedded credentials. All external links open with `noopener noreferrer`. No live link checks or third-party requests run when the Web Box library loads.


Category metadata in `externalResourceCategories` supplies the eight stable compatibility IDs. All former `/resources/ext-*` URLs still select their corresponding General Resources category; `/resources` now lists the unified library. Empty categories remain accessible.

HashRouter is retained, with canonical library paths under `#/resource` and compatibility paths under `#/resources`. Direct entry and refresh work on static hosts without server rewrites. Main navigation and theme controls remain in use; the library adds its own desktop sidebar and mobile drawer.
