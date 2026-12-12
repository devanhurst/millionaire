import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

type Messages = { [key: string]: string | Messages };

const srcDir = new URL("..", import.meta.url).pathname;
const localesDir = join(srcDir, "i18n/locales/en");

function leafKeys(messages: Messages, prefix = ""): string[] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "string" ? [prefix + key] : leafKeys(value, `${prefix}${key}.`),
  );
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(vue|ts)$/.test(name) && !name.endsWith(".test.ts") ? [path] : [];
  });
}

const definedKeys = new Set(
  readdirSync(localesDir).flatMap((file) =>
    leafKeys(JSON.parse(readFileSync(join(localesDir, file), "utf8")) as Messages),
  ),
);

// `$t("key")`, `t("key")` and `translate("key")`, with a plain, quoted or
// template-literal key. A template key with `${…}` counts as a prefix.
const callPattern = /(?:\$t|\bt|\btranslate)\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
const quotedPattern = /(["'`])([a-z][A-Za-z0-9-]*(?:\.[A-Za-z0-9-]+)+)\1/g;

const usedKeys = new Set<string>();
const quotedKeys = new Set<string>();
const dynamicPrefixes = new Set<string>();

for (const file of sourceFiles(srcDir)) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(quotedPattern)) quotedKeys.add(match[2]!);
  for (const match of source.matchAll(callPattern)) {
    const key = match[2]!;
    const dynamic = key.indexOf("${");
    if (dynamic === -1) usedKeys.add(key);
    else dynamicPrefixes.add(key.slice(0, dynamic));
  }
}

const looksLikeKey = (key: string) => /^[a-z][A-Za-z0-9-]*(\.[A-Za-z0-9-]+)+$/.test(key);

describe("i18n dictionary", () => {
  it("defines every key the source references", () => {
    const missing = [...usedKeys].filter((key) => looksLikeKey(key) && !definedKeys.has(key));
    expect(missing).toEqual([]);
  });

  it("has no key the source never references", () => {
    const unused = [...definedKeys].filter(
      (key) =>
        !usedKeys.has(key) &&
        !quotedKeys.has(key) &&
        ![...dynamicPrefixes].some((prefix) => key.startsWith(prefix)),
    );
    expect(unused).toEqual([]);
  });
});
