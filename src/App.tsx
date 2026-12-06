import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { PageLoading } from '@/components/layout/PageLoading';
import Dashboard from '@/pages/Dashboard';

const CoursesPage = lazy(() => import('@/pages/CoursesPage'));
const CoursePage = lazy(() => import('@/pages/CoursePage'));
const TopicPage = lazy(() => import('@/pages/TopicPage'));
const PracticePage = lazy(() => import('@/pages/PracticePage'));
const ReviewPage = lazy(() => import('@/pages/ReviewPage'));
const MixedPage = lazy(() => import('@/pages/MixedPage'));
const SkillTreePage = lazy(() => import('@/pages/SkillTreePage'));
const SearchPage = lazy(() => import('@/pages/SearchPage'));
const FormulaSheetPage = lazy(() => import('@/pages/FormulaSheetPage'));
const WorksheetPage = lazy(() => import('@/pages/WorksheetPage'));
const ClassPage = lazy(() => import('@/pages/ClassPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const NotFound = lazy(() => import('@/pages/NotFound'));

export default function App() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        {/* Print pages render without the app chrome */}
        <Route path="/print/:kind/:id" element={<WorksheetPage />} />
        <Route path="/print/:kind" element={<WorksheetPage />} />
        <Route element={<AppShell />}>
          <Route index element={<Dashboard />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="course/:courseId" element={<CoursePage />} />
          <Route path="topic/:topicId" element={<TopicPage />} />
          <Route path="practice/:topicId" element={<PracticePage />} />
          <Route path="review" element={<ReviewPage />} />
          <Route path="mixed/:kind/:id" element={<MixedPage />} />
          <Route path="tree" element={<SkillTreePage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="formulas/:courseId" element={<FormulaSheetPage />} />
          <Route path="class" element={<ClassPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
