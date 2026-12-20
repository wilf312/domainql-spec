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

function nameGrammar(path) {
  const text = read(path);
  const first = text.indexOf("NameStart ::");
  const last = text.indexOf("Letter ::", first);
  assert(first >= 0 && last > first);
  return text.slice(first, last);
}
const grammar = nameGrammar("../spec/Section 2 -- Language.md");
assert.equal(grammar, nameGrammar("../spec/Appendix C -- Grammar Summary.md"));

function ranges(rule) {
  const body = grammar.split(rule + " ::\n\n")[1].split("\n\n")[0];
  return body
    .split("\n")
    .flatMap((line) => {
      assert.match(line, /^- ".*"$/);
      return line
        .slice(3, -1)
        .split(", ")
        .map((item) => {
          assert.match(item, /^U\+[0-9A-F]{4,6}(?:–U\+[0-9A-F]{4,6})?$/);
          return item
            .split("–")
            .map((code) => String.fromCodePoint(parseInt(code.slice(2), 16)))
            .join("-");
        });
    })
    .join("");
}

// Fixtures contain no comments or string literals. Map each extended name
// to a unique ASCII name so the upstream parser can check the structure.
const start = "A-Za-z_" + ranges("CJKStart");
const later = start + "0-9" + ranges("CJKContinueOnly");
const token = new RegExp(`[${start}][${later}]*`, "gu");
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
