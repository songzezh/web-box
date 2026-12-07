/**
 * @file Registry-driven landing directory and availability statistics.
 *
 * 注册表驱动的首页目录及可用数量统计。
 */
import '../i18n/index'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ShieldCheck } from 'lucide-react'
import { categories, getCategoryPath, statistics } from '../registry'
import { CategoryCard } from '../components/CategoryCard'
import { PageHelpButton } from '../components/PageHelpButton'

/**
 * Content-First home directory: compact single-row stats & help toolbar followed
 * immediately by internal category cards and external-resource entry; planned/available
 * counts remain distinct.
 *
 * 内容优先的首页目录：单行紧凑统计与帮助工具栏紧接分类卡片与外部资源入口；
 * 规划数与已可用数分别统计。
 */
export default function HomePage() {
  const { t } = useTranslation(['common', 'navigation', 'categories', 'resources', 'tools'])
  return (
    <div className="home-workspace">
      <h1 className="sr-only">{t('common:homeTitle')}</h1>
      <section className="page-grid home-toolbar compact-toolbar" aria-label={t('common:homeTitle')}>
        <dl className="stats compact-stats">
          <div><dt>{t('common:toolCategories')}</dt><dd>{statistics.categories}</dd></div>
          <div><dt>{t('common:plannedTools')}</dt><dd>{statistics.planned}</dd></div>
          <div><dt>{t('common:availableTools')}</dt><dd>{statistics.available}</dd></div>
        </dl>
        <div className="compact-toolbar-actions">
          <p className="privacy-note"><ShieldCheck size={15} aria-hidden="true" />{t('common:privacyNote')}</p>
          <PageHelpButton
            title={t('common:homeTitle')}
            description={t('common:homeDescription')}
          >
            <p className="page-help-desc">{t('common:directoryDescription')}</p>
          </PageHelpButton>
        </div>
      </section>
      {/* Registry categories link to internal tool lists; availability statistics stay separate from planned counts.
          注册表分类链接至内部工具列表，可用统计与规划数量分开。 */}
      <section className="page-grid category-directory" aria-labelledby="categories-title">
        <h2 id="categories-title" className="sr-only">{t('common:directoryTitle')}</h2>
        <div className="category-grid">{categories.map(category => <CategoryCard key={category.id} category={category} path={getCategoryPath(category.id)} count={t('common:plannedCount', { count: category.plannedToolCount })} />)}</div>
      </section>
      <section className="page-grid resource-entry-wrap" aria-labelledby="resource-entry-title">
        <div className="resource-entry">
          <div className="resource-entry-text">
            <h2 id="resource-entry-title">{t('resources:title')}</h2>
            <p className="secondary">{t('common:resourceEntryDescription')}</p>
          </div>
          <Link className="resource-entry-link" to="/resources">{t('common:browseResources')}<ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </section>
    </div>
  )
}
