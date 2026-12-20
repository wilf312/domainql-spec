# Identifier fixtures

Run `npm ci` and `npm run test:domainql`. To test another implementation, read
[cases.json](./cases.json) as UTF-8. Use each source unchanged. The section
points to the relevant specification heading.

- Parse positive examples and compare all AST name nodes in source order with
  names, including repeated references. Validate type definitions independently
  of whether a query root exists.
- For keys, execute against the supplied schema with null field values. Compare
  the ordered top-level response keys by scalar sequence.
- For error cases, require failure at the indicated stage. The reason is a hint
  for validation, not mandatory diagnostic wording.
- Keep cases marked future separate when testing wider Unicode profiles.

The local check tests the draft repertoire and maps extended names to ASCII for
GraphQL parsing, validation and execution. It also checks the first two README
examples together. This adapter only handles these fixtures (no strings or
comments). It cannot certify native parser support.
