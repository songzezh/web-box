/**
 * @file Metadata dictionaries for OpenType GSUB/GPOS feature tags, variable axes,
 * and standard Unicode blocks used by Font Studio.
 *
 * OpenType 特性标签、可变轴名称与常用 Unicode 区块元数据词典。
 */

export interface OpenTypeFeatureInfo {
  tag: string;
  label: string;
  labelZh: string;
}

export const OPENTYPE_FEATURE_MAP: Record<string, OpenTypeFeatureInfo> = {
  liga: { tag: "liga", label: "Standard Ligatures", labelZh: "标准连字" },
  dlig: { tag: "dlig", label: "Discretionary Ligatures", labelZh: "可选连字" },
  hlig: { tag: "hlig", label: "Historical Ligatures", labelZh: "历史连字" },
  clig: { tag: "clig", label: "Contextual Ligatures", labelZh: "上下文连字" },
  calt: { tag: "calt", label: "Contextual Alternates", labelZh: "上下文替代" },
  kern: { tag: "kern", label: "Kerning", labelZh: "字偶距微调" },
  tnum: { tag: "tnum", label: "Tabular Figures", labelZh: "等宽数字" },
  pnum: { tag: "pnum", label: "Proportional Figures", labelZh: "比例数字" },
  lnum: { tag: "lnum", label: "Lining Figures", labelZh: "等高数字" },
  onum: { tag: "onum", label: "Oldstyle Figures", labelZh: "旧式数字" },
  zero: { tag: "zero", label: "Slashed Zero", labelZh: "斜杠零" },
  frac: { tag: "frac", label: "Fractions", labelZh: "分数排版" },
  ordn: { tag: "ordn", label: "Ordinals", labelZh: "序数上标" },
  sups: { tag: "sups", label: "Superscript", labelZh: "上标" },
  subs: { tag: "subs", label: "Subscript", labelZh: "下标" },
  smcp: { tag: "smcp", label: "Small Capitals", labelZh: "小型大写" },
  c2sc: {
    tag: "c2sc",
    label: "Capitals to Small Caps",
    labelZh: "大写转小型大写",
  },
  case: {
    tag: "case",
    label: "Case-Sensitive Forms",
    labelZh: "大小写敏感标点",
  },
  cpsp: { tag: "cpsp", label: "Capital Spacing", labelZh: "大写字距" },
  salt: { tag: "salt", label: "Stylistic Alternates", labelZh: "风格替代字形" },
  swsh: { tag: "swsh", label: "Swash", labelZh: "花体装饰" },
  titl: { tag: "titl", label: "Titling", labelZh: "标题专用字形" },
  aalt: {
    tag: "aalt",
    label: "Access All Alternates",
    labelZh: "全部替代字形",
  },
  locl: { tag: "locl", label: "Localized Forms", labelZh: "本地化字形" },
  ccmp: { tag: "ccmp", label: "Glyph Composition", labelZh: "字形组合分解" },
  mark: { tag: "mark", label: "Mark Positioning", labelZh: "变音符号定位" },
  mkmk: { tag: "mkmk", label: "Mark to Mark", labelZh: "符号间定位" },
  fwid: { tag: "fwid", label: "Full Widths", labelZh: "全角形式" },
  pwid: { tag: "pwid", label: "Proportional Widths", labelZh: "比例宽度" },
  hwid: { tag: "hwid", label: "Half Widths", labelZh: "半角形式" },
  vert: { tag: "vert", label: "Vertical Alternates", labelZh: "竖排替代" },
};

export function getOpenTypeFeatureLabel(tag: string, isZh: boolean): string {
  const known = OPENTYPE_FEATURE_MAP[tag];
  if (known) return isZh ? known.labelZh : known.label;
  if (/^ss\d{2}$/.test(tag)) {
    const num = Number(tag.slice(2));
    return isZh ? `风格集 ${num}` : `Stylistic Set ${num}`;
  }
  if (/^cv\d{2}$/.test(tag)) {
    const num = Number(tag.slice(2));
    return isZh ? `字符变体 ${num}` : `Character Variant ${num}`;
  }
  return tag;
}

export const AXIS_NAME_FALLBACK: Record<string, { en: string; zh: string }> = {
  wght: { en: "Weight", zh: "字重 (Weight)" },
  wdth: { en: "Width", zh: "字宽 (Width)" },
  slnt: { en: "Slant", zh: "倾斜 (Slant)" },
  ital: { en: "Italic", zh: "斜体 (Italic)" },
  opsz: { en: "Optical Size", zh: "视觉字号 (Optical Size)" },
  GRAD: { en: "Grade", zh: "字级 (Grade)" },
};

export interface UnicodeBlockDef {
  id: string;
  label: string;
  labelZh: string;
  start: number;
  end: number;
}

export const UNICODE_BLOCK_DEFS: readonly UnicodeBlockDef[] = [
  {
    id: "basic-latin",
    label: "Basic Latin",
    labelZh: "基本拉丁字母",
    start: 0x0020,
    end: 0x007f,
  },
  {
    id: "latin-1",
    label: "Latin-1 Supplement",
    labelZh: "拉丁字母补充-1",
    start: 0x0080,
    end: 0x00ff,
  },
  {
    id: "latin-ext-a",
    label: "Latin Extended-A",
    labelZh: "拉丁字母扩展-A",
    start: 0x0100,
    end: 0x017f,
  },
  {
    id: "latin-ext-b",
    label: "Latin Extended-B",
    labelZh: "拉丁字母扩展-B",
    start: 0x0180,
    end: 0x024f,
  },
  {
    id: "greek",
    label: "Greek & Coptic",
    labelZh: "希腊字母与科普特文",
    start: 0x0370,
    end: 0x03ff,
  },
  {
    id: "cyrillic",
    label: "Cyrillic",
    labelZh: "西里尔字母",
    start: 0x0400,
    end: 0x04ff,
  },
  {
    id: "punctuation",
    label: "General Punctuation",
    labelZh: "常用标点",
    start: 0x2000,
    end: 0x206f,
  },
  {
    id: "currency",
    label: "Currency Symbols",
    labelZh: "货币符号",
    start: 0x20a0,
    end: 0x20cf,
  },
  {
    id: "arrows-math",
    label: "Arrows & Math Operators",
    labelZh: "箭头与数学符号",
    start: 0x2190,
    end: 0x22ff,
  },
  {
    id: "geometric",
    label: "Geometric & Box Drawing",
    labelZh: "几何图形与制表符",
    start: 0x2500,
    end: 0x25ff,
  },
  {
    id: "cjk-punct",
    label: "CJK Symbols & Punctuation",
    labelZh: "中日韩符号和标点",
    start: 0x3000,
    end: 0x303f,
  },
  {
    id: "hiragana-katakana",
    label: "Hiragana & Katakana",
    labelZh: "日文平假名与片假名",
    start: 0x3040,
    end: 0x30ff,
  },
  {
    id: "cjk-unified",
    label: "CJK Unified Ideographs",
    labelZh: "中日韩统一表意文字",
    start: 0x4e00,
    end: 0x9fff,
  },
  {
    id: "cjk-ext-a",
    label: "CJK Extension A",
    labelZh: "中日韩扩展 A 区",
    start: 0x3400,
    end: 0x4dbf,
  },
  {
    id: "hangul",
    label: "Hangul Syllables",
    labelZh: "韩文音节",
    start: 0xac00,
    end: 0xd7af,
  },
  {
    id: "fullwidth",
    label: "Halfwidth & Fullwidth Forms",
    labelZh: "半角与全角形式",
    start: 0xff00,
    end: 0xffef,
  },
];

export function matchUnicodeBlock(codepoint: number): UnicodeBlockDef | null {
  for (const block of UNICODE_BLOCK_DEFS) {
    if (codepoint >= block.start && codepoint <= block.end) {
      return block;
    }
  }
  return null;
}
