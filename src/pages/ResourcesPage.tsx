/**
 * @file Entry page for the in-memory, file-driven multi-scene Resource workbench.
 *
 * 纯内存、文件驱动的多场景资源工作台入口页面。
 */
import "../i18n/index";
import ResourceWorkbench from "../features/resource/workbench/ResourceWorkbench";

export default function ResourcesPage({
  resourceCategoryId,
}: {
  resourceCategoryId?: string;
}) {
  return <ResourceWorkbench legacyCategory={resourceCategoryId} />;
}
