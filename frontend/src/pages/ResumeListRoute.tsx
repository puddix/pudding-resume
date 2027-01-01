import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageLoading } from '../components/common/PageLoading';

const MyResumePage = lazy(() => import('./MyResumePage'));

export function ResumeListRoute() {
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation('resume');

  return (
    <main className="app-content flex flex-col">
      {/* Keep the animation mounted across both the module and data requests. */}
      {loading && <PageLoading label={t('list.loadingResumes')} />}
      <Suspense fallback={null}>
        <MyResumePage onLoadingChange={setLoading} />
      </Suspense>
    </main>
  );
}

