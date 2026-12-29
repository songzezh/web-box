/**
 * @file Public entry point for T-53 Lorem Ipsum Generator pure local engine (FEAT-T-53).
 */

export * from "./types.ts";
export { LOREM_CORPORA, type LoremCorpus } from "./corpora.ts";
export {
  createLoremPrng,
  createFreshSeedToken,
  type LoremPrng,
} from "./prng.ts";
export {
  buildLoremExportMeta,
  generateLoremIpsum,
  getDefaultCountForUnit,
  getMaxCountForUnit,
  validateLoremInput,
  type ValidatedLoremRequest,
} from "./engine.ts";
