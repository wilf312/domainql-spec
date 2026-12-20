# DomainQL identifier decisions

The first draft prioritizes Japanese, Chinese and Korean. It freezes a subset of
Unicode 17.0 by scalar value so implementations can use the same tables even on
older runtimes. The
[Unicode expansion](https://github.com/wilf312/domainql-spec/issues/5) can
extend the repertoire independently of equality. All ranges are inclusive
hexadecimal code points.

| Characters                                                                 | First | Later |
| -------------------------------------------------------------------------- | ----- | ----- |
| ASCII A–Z, a–z, underscore                                                 | yes   | yes   |
| Han (ranges below), 々 3005, 〇 3007                                       | yes   | yes   |
| Hiragana 3041–3096, 309D–309F                                              | yes   | yes   |
| Katakana 30A1–30FA, 30FC–30FF (including ー), 31F0–31FF                    | yes   | yes   |
| Hangul syllables AC00–D7A3 and modern Jamo 1100–1112, 1161–1175, 11A8–11C2 | yes   | yes   |
| ASCII digits 0030–0039 and fullwidth digits FF10–FF19                      | no    | yes   |
| Combining voiced and semi-voiced marks 3099–309A                           | no    | yes   |
| Everything else                                                            | no    | no    |

Han covers 3400–4DBF, 4E00–9FFF, 20000–2A6DF, 2A700–2B81D, 2B820–2CEAD,
2CEB0–2EBE0, 2EBF0–2EE5D, 30000–3134A and 31350–33479. For example, 𠮷 (U+20BB7)
counts as one scalar in either position. This initial set excludes compatibility
ideographs and halfwidth kana. Allowing ー in both positions keeps tokenization
independent of language and context.

## Equality and display

Compare scalar sequences exactly, preserving case, width and underscores.
Normalization could silently change an API key. Both が (304C) and が
(304B 3099) are valid and distinct. Two identical field definitions on one type
are a duplicate. Return the alias, or the field name if unaliased, verbatim as
the response key. Keep the existing double underscore restriction for type
system names.

Zero-width spaces, variation selectors and directional controls cannot be part
of a name. Existing ignored tokens such as the byte order mark still separate
tokens. Editors should flag visually similar names (e.g. カ and 力) and show
code points without rewriting source or merging keys.
