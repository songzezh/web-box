/**
 * @file Category routing adapter for registered tool lists and legacy URL redirects.
 *
 * 已登记工具列表与旧 URL 重定向的分类路由适配层。
 */
import '../i18n/index'
import { useCatalogTranslation } from '../i18n/useCatalogTranslation'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useParams } from 'react-router-dom'
import { getCategoryById, getCategoryPath, getToolsByCategory } from '../registry'
import { ToolCard, ToolPageLayout } from '../components/Tools'
import { PageHelpButton } from '../components/PageHelpButton'
import NotFoundPage from './NotFoundPage'

/**
 * Show tools/counts for categoryId; unknown IDs render not-found, legacy URLs replace
 * history with the canonical route.
 *
 * 按 categoryId 展示登记工具与数量；未知分类显示未找到页，旧路径以 replace 跳转到规范路径。
 */
export default function CategoryPage() {
  const copy = useCatalogTranslation()
  const { t } = useTranslation(['common', 'navigation', 'categories', 'resources', 'tools'])
  const { categoryId = '' } = useParams()
  const { pathname } = useLocation()
  const category = getCategoryById(categoryId)
  if (!category) return <NotFoundPage />
  if (pathname.startsWith('/category/')) return <Navigate to={getCategoryPath(category.id)} replace />
  const tools = getToolsByCategory(category.id)
  const available = tools.filter(tool => tool.status === 'available').length

  return (
    <ToolPageLayout title={copy.category(category.id, 'name')} description={copy.category(category.id, 'description')}>
      <div className="compact-toolbar category-toolbar">
        <dl className="stats compact-stats category-stats">
          <div><dt>{t('common:plannedTools')}</dt><dd>{category.plannedToolCount}</dd></div>
          <div><dt>{t('common:registeredTools')}</dt><dd>{tools.length}</dd></div>
          <div><dt>{t('common:availableTools')}</dt><dd>{available}</dd></div>
        </dl>
        <div className="compact-toolbar-actions">
          <PageHelpButton
            title={copy.category(category.id, 'name')}
            description={copy.category(category.id, 'description')}
          />
        </div>
      </div>
      <section aria-label={t('common:toolsLabel', { name: copy.category(category.id) })}>
        {tools.length ? <div className="tool-grid">{tools.map(tool => <ToolCard key={tool.id} tool={tool} />)}</div> : (
          <div className="empty-state"><div><h2>{t('common:emptyToolsTitle')}</h2><p>{t('common:emptyToolsDescription')}</p></div></div>
        )}
      </section>
    </ToolPageLayout>
  )
}
