/**
 * @file Localized fallback for unmatched routes and unknown catalog IDs.
 *
 * 未匹配路由及未知目录 ID 的本地化回退页面。
 */
import '../i18n/index'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ToolPageLayout } from '../components/Tools'

/**
 * Shared not-found view using the tool-page shell and an internal home link.
 *
 * 统一的未找到页面，复用工具页面壳并提供返回首页的内部链接。
 */
export default function NotFoundPage() {
  const { t } = useTranslation(['common', 'navigation', 'categories', 'resources', 'tools'])
  return (
    <ToolPageLayout title={t('common:notFoundTitle')} description={t('common:notFoundDescription')}>
      <div className="empty-state">
        <div>
          <h2>{t('common:notFoundTitle')}</h2>
          <p>{t('common:notFoundDescription')}</p>
          <Link className="text-link" to="/">{t('common:returnCategories')}</Link>
        </div>
      </div>
    </ToolPageLayout>
  )
}
