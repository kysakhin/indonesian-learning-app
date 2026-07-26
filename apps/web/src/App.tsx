import { BrowserRouter, Routes, Route } from 'react-router';
import { AuthProvider } from './context/AuthContext';
import { BreadcrumbProvider } from './context/BreadcrumbContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { StatsPage } from './pages/StatsPage';
import { StudentStatsDetailPage } from './pages/stats/StudentStatsDetailPage';
import { StudentStatsPage } from './pages/stats/StudentStatsPage';
import { PracticePage } from './pages/practice/PracticePage';
import { LevelsPage } from './pages/levels/LevelsPage';
import { VocabularyPage } from './pages/levels/VocabularyPage';
import { LessonDetailPage } from './pages/lessons/LessonDetailPage';
import { LessonPreviewPage } from './pages/lessons/LessonPreviewPage';
import { QuestionCreatePage } from './pages/questions/QuestionCreatePage';
import { QuestionEditPage } from './pages/questions/QuestionEditPage';
import { GrammarTopicsPage } from './pages/grammar/GrammarTopicsPage';
import { GrammarTopicDetailPage } from './pages/grammar/GrammarTopicDetailPage';
import { GrammarQuestionCreatePage } from './pages/grammar/GrammarQuestionCreatePage';
import { GrammarQuestionEditPage } from './pages/grammar/GrammarQuestionEditPage';
import { StudentsAccessPage } from './pages/students/StudentsAccessPage';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <BreadcrumbProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<DashboardPage />} />
              <Route path="/students" element={<StudentsAccessPage />} />
              <Route path="/stats" element={<StatsPage />} />
              <Route path="/stats/students" element={<StudentStatsPage />} />
              <Route path="/stats/students/:studentId" element={<StudentStatsDetailPage />} />
              <Route path="/grammar" element={<GrammarTopicsPage />} />
              <Route path="/grammar/:topicId" element={<GrammarTopicDetailPage />} />
              <Route path="/grammar/:topicId/questions/new" element={<GrammarQuestionCreatePage />} />
              <Route path="/grammar/questions/:id/edit" element={<GrammarQuestionEditPage />} />
              <Route path="/practice" element={<PracticePage />} />
              <Route path="/levels" element={<LevelsPage />} />
              <Route path="/vocabulary" element={<VocabularyPage />} />
              <Route path="/lessons/:lessonId" element={<LessonDetailPage />} />
              <Route path="/lessons/:lessonId/preview" element={<LessonPreviewPage />} />
              <Route path="/questions/new" element={<QuestionCreatePage />} />
              <Route path="/questions/:id/edit" element={<QuestionEditPage />} />
            </Route>
          </Routes>
        </BreadcrumbProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
