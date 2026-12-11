# Reader prototype image boundary

Each RPC page is untrusted XML. The client tokenizes it with saxes 6.0.0, a JavaScript XML parser with namespace handling. Parsing requires no browser document, resource loader or network resolver. The client constructs a fresh SVG string from selected tokens, escapes decoded text and attribute values, and percent-encodes the result as a data URI for an image. It never mounts the supplied SVG or opens that URI as a document. The URI is a string with component lifetime and needs no blob URL revocation.

The reconstructed vocabulary covers static shapes, groups, text spans and simple clip paths. Shapes accept only selected geometry and presentation attributes with restricted value grammars. The only permitted reference is a local clip-path fragment on a group. Clip definitions contain shapes and cannot include reference-bearing groups. Root dimensions must be finite and between 1 and 16,384 CSS pixels. Each page is limited to 8 Mi UTF-16 code units, 50,000 elements and 64 levels. XML errors, document type declarations, processing instructions and pages exceeding these limits fail closed.

Unsupported subtrees are omitted. Embedded raster images, links (including their descendants), stylesheets, gradients, patterns, filters, animation and unlisted formatting can disappear. The prototype can therefore produce an incomplete or blank page. Text selection and document-level assistive text are lost in image presentation.

Browsers apply additional restrictions when displaying SVG as an image. Implementations and embedding hosts vary. The restricted reconstruction is the primary control. [MDN SVG as an image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image)

The automated tests exercise XML construction, unsupported resources, reference containment, malformed inputs, limits and synthetic HWP/HWPX round trips through rhwp. They do not establish general parser or browser security. Limits apply after daemon rendering and per page. Large documents, complex paths, font work, decoder defects and cumulative memory/CPU costs remain outside these guarantees.
