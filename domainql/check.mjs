import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  Lexer,
  Source,
  TokenKind,
  buildASTSchema,
  graphqlSync,
  parse,
  validateSchema,
  visit
} from "graphql";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const cases = JSON.parse(read("./cases.json"));
const [schema, query] = [
  ...read("../README.md").matchAll(/```text\n([\s\S]*?)```/g)
].map((m) => m[1]);
cases.push({ schema, source: query, keys: ["受注"], variables: { 番号: "1" } });

// Fixtures contain no comments or string literals. Map each extended name
// to a unique ASCII name so the upstream parser can check the structure.
const start =
  /[A-Za-z_\u3005\u3007\u3041-\u3096\u309d-\u309f\u30a1-\u30fa\u30fc-\u30ff\u31f0-\u31ff\uac00-\ud7a3\u1100-\u1112\u1161-\u1175\u11a8-\u11c2\u3400-\u4dbf\u4e00-\u9fff\u{20000}-\u{2a6df}\u{2a700}-\u{2b81d}\u{2b820}-\u{2cead}\u{2ceb0}-\u{2ebe0}\u{2ebf0}-\u{2ee5d}\u{30000}-\u{3134a}\u{31350}-\u{33479}]/u;
const token = new RegExp(
  start.source + "(?:" + start.source + "|[0-9０-９\\u3099\\u309a])*",
  "gu"
);
for (const test of cases) {
  const encoded = new Map(),
    original = new Map();
  function encode(name) {
    if (!/[^\x00-\x7f]/.test(name)) return name;
    if (!encoded.has(name)) {
      const key = (name.startsWith("__") ? "__" : "") + "DQL" + encoded.size;
      assert(![test.source, test.schema ?? ""].some((s) => s.includes(key)));
      encoded.set(name, key);
      original.set(key, name);
    }
    return encoded.get(name);
  }
  function convert(s) {
    assert(!/["#]/.test(s));
    const result = s.replace(token, encode);
    if (/[^\x00-\x7f]/.test(result)) return null;
    const lexer = new Lexer(new Source(result));
    try {
      while (lexer.advance().kind !== TokenKind.EOF) {}
    } catch (error) {
      if (error.name === "GraphQLError") return null;
      throw error;
    }
    return result;
  }
  const source = convert(test.source);
  if (test.error === "lexical") {
    assert.equal(source, null, test.source);
    continue;
  }
  assert(source, test.source);
  if (test.error === "syntax") {
    assert.throws(() => parse(source), /Syntax Error/);
    continue;
  }
  const doc = parse(source);
  if (test.names) {
    const names = [];
    visit(doc, {
      Name(node) {
        names.push(original.get(node.value) ?? node.value);
      }
    });
    assert.deepEqual(names, test.names);
  }
  if (source.startsWith("type") || source.startsWith("enum")) {
    function check() {
      const errors = validateSchema(buildASTSchema(doc)).filter(
        (e) => e.message !== "Query root type must be provided."
      );
      if (errors.length) throw errors[0];
    }
    if (test.error === "validation")
      assert.throws(check, new RegExp(test.reason));
    else check();
  }
  if (test.keys) {
    const result = graphqlSync({
      schema: buildASTSchema(parse(convert(test.schema))),
      source,
      variableValues: Object.fromEntries(
        Object.entries(test.variables ?? {}).map(([k, v]) => [encode(k), v])
      )
    });
    assert.deepEqual(result.errors, undefined);
    assert.deepEqual(
      Object.keys(result.data).map((k) => original.get(k) ?? k),
      test.keys
    );
  }
}
console.log(cases.length, "DomainQL checks passed");
