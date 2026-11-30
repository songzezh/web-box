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

/**
 * Home directory: registry totals, internal categories and external-resource entry;
 * planned/available counts remain distinct.
 *
 * 首页目录：展示 registry 汇总、内部分类卡片与外部资源入口；规划数与已可用数分别统计。
 */
export default function HomePage() {
  const { t } = useTranslation(['common', 'navigation', 'categories', 'resources', 'tools'])
  return (
    <>
      <section className="introduction page-grid">
        <p className="eyebrow intro-label">{t('common:homeEyebrow')}</p>
        <h1>{t('common:homeTitle')}</h1>
        <p className="lead">{t('common:homeDescription')}</p>
        <div className="intro-bottom">
          <dl className="stats">
            <div><dt>{t('common:toolCategories')}</dt><dd>{statistics.categories}</dd></div>
            <div><dt>{t('common:plannedTools')}</dt><dd>{statistics.planned}</dd></div>
            <div><dt>{t('common:availableTools')}</dt><dd>{statistics.available}</dd></div>
          </dl>
          <p className="privacy-note"><ShieldCheck size={20} aria-hidden="true" />{t('common:privacyNote')}</p>
        </div>
      </section>
      {/* Registry categories link to internal tool lists; availability statistics stay separate from planned counts.
          注册表分类链接至内部工具列表，可用统计与规划数量分开。 */}
      <section className="page-grid category-directory" aria-labelledby="categories-title">
        <div className="directory-intro">
          <div><p className="eyebrow">{t('common:browseCategory')}</p><h2 id="categories-title">{t('common:directoryTitle')}</h2></div>
          <p>{t('common:directoryDescription')}</p>
        </div>
        <div className="category-grid">{categories.map(category => <CategoryCard key={category.id} category={category} path={getCategoryPath(category.id)} count={t('common:plannedCount', { count: category.plannedToolCount })} />)}</div>
      </section>
      <section className="page-grid resource-entry" aria-labelledby="resource-entry-title">
        <div><p className="eyebrow">{t('common:beyondToolbox')}</p><h2 id="resource-entry-title">{t('resources:title')}</h2><p className="secondary">{t('common:resourceEntryDescription')}</p></div>
        <Link className="resource-entry-link" to="/resources">{t('common:browseResources')}<ArrowUpRight size={20} aria-hidden="true" /></Link>
      </section>
    </>
  )
}
