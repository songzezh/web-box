/**
 * @file Compatibility adapter for old resource-category routes and the unified library.
 *
 * 旧资源分类路由与统一资源库的兼容适配层。
 */
import '../i18n/index'
import ResourceLibrary from '../features/resource/ResourceLibrary'

/**
 * Legacy catalog URLs and the library share one implementation.
 *
 * 旧目录地址与资源库共用同一实现。
 */
export default function ResourcesPage({ resourceCategoryId }: { resourceCategoryId?: string }) {
  return <ResourceLibrary legacyCategory={resourceCategoryId}/>
}
