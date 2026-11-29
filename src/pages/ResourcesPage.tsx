import '../i18n/index'
import ResourceLibrary from '../features/resource/ResourceLibrary'

/** Legacy catalog URLs and the library share one implementation. */
export default function ResourcesPage({ resourceCategoryId }: { resourceCategoryId?: string }) {
  return <ResourceLibrary legacyCategory={resourceCategoryId}/>
}
