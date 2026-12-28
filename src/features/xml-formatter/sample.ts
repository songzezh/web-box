/**
 * @file Representative XML 1.0 sample for T-27 (user-triggered only; never auto-loaded).
 * Demonstrates XML declaration, comments, attributes, self-closing tags,
 * mixed content whitespace preservation, xml:space="preserve", and CDATA.
 */
export const XML_TOOL_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Sample catalog showcasing nested elements, mixed content & CDATA -->
<catalog xmlns:meta="https://example.invalid/meta" version="1.0"><item id="101" active="true"><title>XML 1.0 &amp; Security</title><summary>Hello <b>world</b> ! Mixed content <em>spacing</em> stays intact.</summary><snippet xml:space="preserve">  line 1
    indented line 2  </snippet><emptyTag/><raw><![CDATA[<not-parsed> & <!ENTITY literal>]]></raw></item></catalog>`;
