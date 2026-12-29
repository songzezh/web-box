/**
 * @file Pure local lexical ECMAScript RegExp syntax explainer (zero external deps).
 *
 * Breaks a regex pattern into structured, bilingual tokens covering:
 * - Anchors (^, $, \b, \B)
 * - Character classes ([...], [^...])
 * - Shorthand classes (\d, \D, \w, \W, \s, \S, .)
 * - Unicode property escapes (\p{...}, \P{...})
 * - Quantifiers (*, +, ?, {m}, {m,}, {m,n}) & lazy modifiers (?)
 * - Groups: capturing (...), non-capturing (?:...), named (?<name>...)
 * - Lookarounds: (?=...), (?!...), (?<=...), (?<!...)
 * - Backreferences (\1..99, \k<name>)
 * - Alternation (|) & escapes / literals
 */
import type {
  ExplainTokenKind,
  LocalizedText,
  RegexExplainToken,
} from "./types.ts";

const SHORTHAND_MAP: Record<string, { title: LocalizedText; desc: LocalizedText }> = {
  "\\d": {
    title: { en: "Digit", "zh-CN": "数字字符" },
    desc: { en: "Matches any ASCII digit (0-9)", "zh-CN": "匹配任意数字（0-9）" },
  },
  "\\D": {
    title: { en: "Non-digit", "zh-CN": "非数字字符" },
    desc: { en: "Matches any character that is not a digit", "zh-CN": "匹配除数字以外的任意字符" },
  },
  "\\w": {
    title: { en: "Word character", "zh-CN": "单词字符" },
    desc: {
      en: "Matches letters, digits, or underscore ([A-Za-z0-9_])",
      "zh-CN": "匹配字母、数字或下划线（[A-Za-z0-9_]）",
    },
  },
  "\\W": {
    title: { en: "Non-word character", "zh-CN": "非单词字符" },
    desc: { en: "Matches any character other than [A-Za-z0-9_]", "zh-CN": "匹配非字母、数字、下划线的字符" },
  },
  "\\s": {
    title: { en: "Whitespace", "zh-CN": "空白字符" },
    desc: {
      en: "Matches spaces, tabs, line breaks, and Unicode whitespace",
      "zh-CN": "匹配空格、制表符、换行符等空白字符",
    },
  },
  "\\S": {
    title: { en: "Non-whitespace", "zh-CN": "非空白字符" },
    desc: { en: "Matches any non-whitespace character", "zh-CN": "匹配任意非空白字符" },
  },
};

const CONTROL_ESCAPE_MAP: Record<string, LocalizedText> = {
  n: { en: "Line feed (LF, U+000A)", "zh-CN": "换行符（LF）" },
  r: { en: "Carriage return (CR, U+000D)", "zh-CN": "回车符（CR）" },
  t: { en: "Horizontal tab (U+0009)", "zh-CN": "制表符（Tab）" },
  f: { en: "Form feed (U+000C)", "zh-CN": "换页符" },
  v: { en: "Vertical tab (U+000B)", "zh-CN": "垂直制表符" },
  "0": { en: "NUL character (U+0000)", "zh-CN": "空字符（NUL）" },
};

export function explainRegexPattern(pattern: string): RegexExplainToken[] {
  if (!pattern) return [];

  const tokens: RegexExplainToken[] = [];
  let nextId = 1;
  let depth = 0;
  let groupCounter = 0;

  let literalBuf = "";
  let literalStart = -1;

  const flushLiteral = (endOffset: number) => {
    if (literalBuf.length === 0) return;
    tokens.push({
      id: nextId++,
      raw: literalBuf,
      kind: "literal",
      start: literalStart,
      end: endOffset,
      depth,
      title: { en: "Literal text", "zh-CN": "字面文本" },
      description: {
        en: `Matches the exact text "${literalBuf}"`,
        "zh-CN": `按字面精确匹配 "${literalBuf}"`,
      },
    });
    literalBuf = "";
    literalStart = -1;
  };

  const pushToken = (
    raw: string,
    kind: ExplainTokenKind,
    start: number,
    end: number,
    tokenDepth: number,
    title: LocalizedText,
    description: LocalizedText,
  ) => {
    flushLiteral(start);
    tokens.push({
      id: nextId++,
      raw,
      kind,
      start,
      end,
      depth: tokenDepth,
      title,
      description,
    });
  };

  for (let i = 0; i < pattern.length; ) {
    const ch = pattern[i];

    // Escapes, shorthands, anchors (\b/\B), backreferences, Unicode properties
    if (ch === "\\" && i + 1 < pattern.length) {
      const next = pattern[i + 1];
      const pair = ch + next;

      if (pair === "\\b" || pair === "\\B") {
        const isBoundary = pair === "\\b";
        pushToken(
          pair,
          "anchor",
          i,
          i + 2,
          depth,
          isBoundary
            ? { en: "Word boundary", "zh-CN": "单词边界" }
            : { en: "Non-word boundary", "zh-CN": "非单词边界" },
          isBoundary
            ? {
                en: "Zero-width assertion at the boundary between a word and non-word character",
                "zh-CN": "零宽断言：匹配单词字符与非单词字符之间的位置",
              }
            : {
                en: "Zero-width assertion where a word boundary does not occur",
                "zh-CN": "零宽断言：匹配非单词边界位置",
              },
        );
        i += 2;
        continue;
      }

      if (SHORTHAND_MAP[pair]) {
        pushToken(
          pair,
          "shorthand",
          i,
          i + 2,
          depth,
          SHORTHAND_MAP[pair].title,
          SHORTHAND_MAP[pair].desc,
        );
        i += 2;
        continue;
      }

      // Unicode property escape: \p{...} / \P{...}
      if ((next === "p" || next === "P") && pattern[i + 2] === "{") {
        const close = pattern.indexOf("}", i + 3);
        if (close !== -1) {
          const raw = pattern.slice(i, close + 1);
          const propName = pattern.slice(i + 3, close);
          const negated = next === "P";
          pushToken(
            raw,
            "unicode-property",
            i,
            close + 1,
            depth,
            negated
              ? { en: "Negated Unicode property", "zh-CN": "反义 Unicode 属性" }
              : { en: "Unicode property", "zh-CN": "Unicode 属性转义" },
            negated
              ? {
                  en: `Matches any character NOT having Unicode property "${propName}" (requires u/v flag)`,
                  "zh-CN": `匹配不具备 Unicode 属性 "${propName}" 的字符（需启用 u 或 v 标志）`,
                }
              : {
                  en: `Matches any character with Unicode property "${propName}" (requires u/v flag)`,
                  "zh-CN": `匹配具备 Unicode 属性 "${propName}" 的字符（需启用 u 或 v 标志）`,
                },
          );
          i = close + 1;
          continue;
        }
      }

      // Named backreference: \k<name>
      if (next === "k" && pattern[i + 2] === "<") {
        const close = pattern.indexOf(">", i + 3);
        if (close !== -1) {
          const raw = pattern.slice(i, close + 1);
          const name = pattern.slice(i + 3, close);
          pushToken(
            raw,
            "backreference",
            i,
            close + 1,
            depth,
            { en: `Named backreference (${name})`, "zh-CN": `命名反向引用（${name}）` },
            {
              en: `Matches the exact text previously captured by group "${name}"`,
              "zh-CN": `匹配命名捕获组 "${name}" 先前捕获的相同文本`,
            },
          );
          i = close + 1;
          continue;
        }
      }

      // Numbered backreference: \1..\99
      if (next >= "1" && next <= "9") {
        let end = i + 2;
        while (end < pattern.length && pattern[end] >= "0" && pattern[end] <= "9") {
          end++;
        }
        const raw = pattern.slice(i, end);
        const num = raw.slice(1);
        pushToken(
          raw,
          "backreference",
          i,
          end,
          depth,
          { en: `Backreference #${num}`, "zh-CN": `反向引用 #${num}` },
          {
            en: `Matches the exact text previously captured by group #${num}`,
            "zh-CN": `匹配第 ${num} 号捕获组先前捕获的相同文本`,
          },
        );
        i = end;
        continue;
      }

      // Hex / Unicode escapes: \xHH, \uHHHH, \u{...}
      if (next === "x" && /^[0-9A-Fa-f]{2}/.test(pattern.slice(i + 2, i + 4))) {
        const raw = pattern.slice(i, i + 4);
        pushToken(
          raw,
          "escape",
          i,
          i + 4,
          depth,
          { en: "Hex character escape", "zh-CN": "十六进制字符转义" },
          {
            en: `Matches character with code 0x${raw.slice(2)}`,
            "zh-CN": `匹配码值为 0x${raw.slice(2)} 的字符`,
          },
        );
        i += 4;
        continue;
      }

      if (next === "u") {
        const braceMatch = /^\{([0-9A-Fa-f]+)\}/.exec(pattern.slice(i + 2));
        if (braceMatch) {
          const end = i + 2 + braceMatch[0].length;
          const raw = pattern.slice(i, end);
          pushToken(
            raw,
            "escape",
            i,
            end,
            depth,
            { en: "Unicode code point", "zh-CN": "Unicode 码点转义" },
            {
              en: `Matches Unicode code point U+${braceMatch[1].toUpperCase()}`,
              "zh-CN": `匹配 Unicode 码点 U+${braceMatch[1].toUpperCase()}`,
            },
          );
          i = end;
          continue;
        }
        if (/^[0-9A-Fa-f]{4}/.test(pattern.slice(i + 2, i + 6))) {
          const raw = pattern.slice(i, i + 6);
          pushToken(
            raw,
            "escape",
            i,
            i + 6,
            depth,
            { en: "Unicode escape", "zh-CN": "Unicode 转义" },
            {
              en: `Matches UTF-16 code unit U+${raw.slice(2).toUpperCase()}`,
              "zh-CN": `匹配 Unicode 字符 U+${raw.slice(2).toUpperCase()}`,
            },
          );
          i += 6;
          continue;
        }
      }

      // Control or literal escaped char
      const ctrlDesc = CONTROL_ESCAPE_MAP[next];
      pushToken(
        pair,
        "escape",
        i,
        i + 2,
        depth,
        ctrlDesc
          ? { en: "Control escape", "zh-CN": "控制字符转义" }
          : { en: "Escaped character", "zh-CN": "转义字面字符" },
        ctrlDesc ?? {
          en: `Matches the literal character "${next}"`,
          "zh-CN": `按字面匹配字符 "${next}"`,
        },
      );
      i += 2;
      continue;
    }

    // Character class [...] / [^...]
    if (ch === "[") {
      const start = i;
      i++;
      const negated = pattern[i] === "^";
      if (negated) i++;
      if (i < pattern.length && pattern[i] === "]") i++;
      while (i < pattern.length) {
        if (pattern[i] === "\\" && i + 1 < pattern.length) {
          i += 2;
          continue;
        }
        if (pattern[i] === "]") {
          i++;
          break;
        }
        i++;
      }
      const raw = pattern.slice(start, i);
      const inner = raw.slice(negated ? 2 : 1, raw.endsWith("]") ? -1 : undefined);
      pushToken(
        raw,
        "char-class",
        start,
        i,
        depth,
        negated
          ? { en: "Negated character class", "zh-CN": "反义字符类" }
          : { en: "Character class", "zh-CN": "字符类" },
        negated
          ? {
              en: `Matches any single character NOT in [${inner}]`,
              "zh-CN": `匹配除 [${inner}] 之外的任意单个字符`,
            }
          : {
              en: `Matches any single character in [${inner}]`,
              "zh-CN": `匹配 [${inner}] 中的任意单个字符`,
            },
      );
      continue;
    }

    // Anchors ^ and $
    if (ch === "^" || ch === "$") {
      const isStart = ch === "^";
      pushToken(
        ch,
        "anchor",
        i,
        i + 1,
        depth,
        isStart
          ? { en: "Start anchor", "zh-CN": "起始锚点" }
          : { en: "End anchor", "zh-CN": "结束锚点" },
        isStart
          ? {
              en: "Matches the start of the string (or start of each line with flag m)",
              "zh-CN": "匹配文本开头（启用 m 标志时匹配每行开头）",
            }
          : {
              en: "Matches the end of the string (or end of each line with flag m)",
              "zh-CN": "匹配文本结尾（启用 m 标志时匹配每行结尾）",
            },
      );
      i++;
      continue;
    }

    // Wildcard .
    if (ch === ".") {
      pushToken(
        ".",
        "shorthand",
        i,
        i + 1,
        depth,
        { en: "Any character", "zh-CN": "任意字符通配符" },
        {
          en: "Matches any character except line terminators (matches newlines too with flag s)",
          "zh-CN": "匹配除换行符外的任意单个字符（启用 s 标志时包含换行符）",
        },
      );
      i++;
      continue;
    }

    // Alternation |
    if (ch === "|") {
      pushToken(
        "|",
        "alternation",
        i,
        i + 1,
        depth,
        { en: "Alternation (OR)", "zh-CN": "分支选择（或）" },
        {
          en: "Matches either the expression before or after |",
          "zh-CN": "匹配左侧或右侧分支之一",
        },
      );
      i++;
      continue;
    }

    // Groups & lookaround assertions
    if (ch === "(") {
      if (pattern.startsWith("(?:", i)) {
        pushToken(
          "(?:",
          "group-open",
          i,
          i + 3,
          depth,
          { en: "Non-capturing group", "zh-CN": "非捕获分组" },
          {
            en: "Groups tokens together without creating a capture group",
            "zh-CN": "将子表达式组合但不保存捕获结果",
          },
        );
        depth++;
        i += 3;
        continue;
      }
      if (pattern.startsWith("(?=", i)) {
        pushToken(
          "(?=",
          "assertion",
          i,
          i + 3,
          depth,
          { en: "Positive lookahead", "zh-CN": "正向先行断言" },
          {
            en: "Zero-width assertion: succeeds if followed by the enclosed pattern",
            "zh-CN": "零宽断言：要求当前位置之后紧跟括号内模式",
          },
        );
        depth++;
        i += 3;
        continue;
      }
      if (pattern.startsWith("(?!", i)) {
        pushToken(
          "(?!",
          "assertion",
          i,
          i + 3,
          depth,
          { en: "Negative lookahead", "zh-CN": "负向先行断言" },
          {
            en: "Zero-width assertion: succeeds if NOT followed by the enclosed pattern",
            "zh-CN": "零宽断言：要求当前位置之后不能紧跟括号内模式",
          },
        );
        depth++;
        i += 3;
        continue;
      }
      if (pattern.startsWith("(?<=", i)) {
        pushToken(
          "(?<=",
          "assertion",
          i,
          i + 4,
          depth,
          { en: "Positive lookbehind", "zh-CN": "正向后行断言" },
          {
            en: "Zero-width assertion: succeeds if preceded by the enclosed pattern",
            "zh-CN": "零宽断言：要求当前位置之前紧邻括号内模式",
          },
        );
        depth++;
        i += 4;
        continue;
      }
      if (pattern.startsWith("(?<!", i)) {
        pushToken(
          "(?<!",
          "assertion",
          i,
          i + 4,
          depth,
          { en: "Negative lookbehind", "zh-CN": "负向后行断言" },
          {
            en: "Zero-width assertion: succeeds if NOT preceded by the enclosed pattern",
            "zh-CN": "零宽断言：要求当前位置之前不能紧邻括号内模式",
          },
        );
        depth++;
        i += 4;
        continue;
      }
      if (pattern.startsWith("(?<", i)) {
        const closeAngle = pattern.indexOf(">", i + 3);
        if (closeAngle !== -1) {
          groupCounter++;
          const raw = pattern.slice(i, closeAngle + 1);
          const name = pattern.slice(i + 3, closeAngle);
          pushToken(
            raw,
            "group-open",
            i,
            closeAngle + 1,
            depth,
            {
              en: `Named capturing group #${groupCounter} (${name})`,
              "zh-CN": `命名捕获组 #${groupCounter}（${name}）`,
            },
            {
              en: `Captures matched text as group #${groupCounter} and under name "${name}"`,
              "zh-CN": `捕获匹配内容，可通过 $${groupCounter} 或 $<${name}> 引用`,
            },
          );
          depth++;
          i = closeAngle + 1;
          continue;
        }
      }

      groupCounter++;
      pushToken(
        "(",
        "group-open",
        i,
        i + 1,
        depth,
        {
          en: `Capturing group #${groupCounter}`,
          "zh-CN": `捕获组 #${groupCounter}`,
        },
        {
          en: `Captures matched text as numbered group #${groupCounter} ($${groupCounter})`,
          "zh-CN": `捕获匹配内容并按顺序编号为 #${groupCounter}（$${groupCounter}）`,
        },
      );
      depth++;
      i++;
      continue;
    }

    if (ch === ")") {
      depth = Math.max(0, depth - 1);
      pushToken(
        ")",
        "group-close",
        i,
        i + 1,
        depth,
        { en: "End group", "zh-CN": "分组结束" },
        { en: "Closes the current group or assertion", "zh-CN": "结束当前分组或断言" },
      );
      i++;
      continue;
    }

    // Quantifiers: *, +, ?, {m}, {m,}, {m,n} + optional lazy ?
    if (ch === "*" || ch === "+" || ch === "?") {
      const lazy = pattern[i + 1] === "?";
      const end = lazy ? i + 2 : i + 1;
      const raw = pattern.slice(i, end);
      const baseDesc =
        ch === "*"
          ? { en: "0 or more times", "zh-CN": "匹配 0 次或多次" }
          : ch === "+"
            ? { en: "1 or more times", "zh-CN": "匹配 1 次或多次" }
            : { en: "0 or 1 time (optional)", "zh-CN": "匹配 0 次或 1 次（可选）" };
      pushToken(
        raw,
        "quantifier",
        i,
        end,
        depth,
        lazy
          ? { en: "Lazy quantifier", "zh-CN": "惰性量词" }
          : { en: "Quantifier", "zh-CN": "量词" },
        lazy
          ? {
              en: `${baseDesc.en}, as few as possible (non-greedy)`,
              "zh-CN": `${baseDesc["zh-CN"]}，尽可能少匹配（非贪婪）`,
            }
          : {
              en: `${baseDesc.en} (greedy)`,
              "zh-CN": `${baseDesc["zh-CN"]}（贪婪匹配）`,
            },
      );
      i = end;
      continue;
    }

    if (ch === "{") {
      const m = /^\{(\d+)(?:,(\d*))?\}(\?)?/.exec(pattern.slice(i));
      if (m) {
        const end = i + m[0].length;
        const min = m[1];
        const hasComma = m[0].includes(",");
        const max = m[2];
        const lazy = Boolean(m[3]);
        const rangeEn = !hasComma
          ? `exactly ${min} time(s)`
          : max === ""
            ? `${min} or more times`
            : `between ${min} and ${max} times`;
        const rangeZh = !hasComma
          ? `恰好重复 ${min} 次`
          : max === ""
            ? `至少重复 ${min} 次`
            : `重复 ${min} 到 ${max} 次`;
        pushToken(
          m[0],
          "quantifier",
          i,
          end,
          depth,
          lazy
            ? { en: "Lazy range quantifier", "zh-CN": "惰性范围量词" }
            : { en: "Range quantifier", "zh-CN": "范围量词" },
          lazy
            ? {
                en: `Matches ${rangeEn}, as few as possible`,
                "zh-CN": `${rangeZh}，尽可能少匹配（非贪婪）`,
              }
            : {
                en: `Matches ${rangeEn} (greedy)`,
                "zh-CN": `${rangeZh}（贪婪匹配）`,
              },
        );
        i = end;
        continue;
      }
    }

    // Literal character accumulation
    if (literalBuf.length === 0) {
      literalStart = i;
    }
    literalBuf += ch;
    i++;
  }

  flushLiteral(pattern.length);
  return tokens;
}
