/**
 * @file Public barrel export for the zero-dependency CSP-safe JSONPath query engine (T-29).
 *
 * 零依赖无 eval 的安全 JSONPath 查询引擎导出入口。
 */
export { formatQueryMatchesAsJson, queryJsonPath } from "./engine.ts";
export { evaluateJsonPath } from "./evaluator.ts";
export { parseJsonWithNormalizedPaths } from "./jsonParser.ts";
export {
  escapeNormalizedName,
  formatNormalizedSegment,
  joinNormalizedPath,
} from "./normalizedPath.ts";
export { parseJsonPath } from "./parser.ts";
export {
  JSONPATH_TOOL_LIMITS,
  type FilterComparisonOp,
  type FilterExpr,
  type FilterFunctionCall,
  type FilterFunctionName,
  type FilterValueExpr,
  type JsonOutputFormat,
  type JsonPathError,
  type JsonPathErrorCode,
  type JsonPathErrorStage,
  type JsonPathFailureResult,
  type JsonPathMatch,
  type JsonPathQueryAst,
  type JsonPathQueryOptions,
  type JsonPathQueryResult,
  type JsonPathSegment,
  type JsonPathSelector,
  type JsonPathSuccessResult,
} from "./types.ts";
