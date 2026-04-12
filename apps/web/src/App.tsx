import { BrowserRouter, Routes, Route } from 'react-router';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { StatsPage } from './pages/StatsPage';
import { PracticePage } from './pages/practice/PracticePage';
import { LevelsPage } from './pages/levels/LevelsPage';
import { LevelDetailPage } from './pages/levels/LevelDetailPage';
import { SectionDetailPage } from './pages/sections/SectionDetailPage';
import { LessonDetailPage } from './pages/lessons/LessonDetailPage';
import { QuestionCreatePage } from './pages/questions/QuestionCreatePage';
import { QuestionEditPage } from './pages/questions/QuestionEditPage';
import { GrammarTopicsPage } from './pages/grammar/GrammarTopicsPage';
import { GrammarTopicDetailPage } from './pages/grammar/GrammarTopicDetailPage';
import { GrammarQuestionCreatePage } from './pages/grammar/GrammarQuestionCreatePage';
import { GrammarQuestionEditPage } from './pages/grammar/GrammarQuestionEditPage';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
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
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/grammar" element={<GrammarTopicsPage />} />
            <Route path="/grammar/:topicId" element={<GrammarTopicDetailPage />} />
            <Route path="/grammar/:topicId/questions/new" element={<GrammarQuestionCreatePage />} />
            <Route path="/grammar/questions/:id/edit" element={<GrammarQuestionEditPage />} />
            <Route path="/practice" element={<PracticePage />} />
            <Route path="/levels" element={<LevelsPage />} />
            <Route path="/levels/:id" element={<LevelDetailPage />} />
            <Route path="/levels/:id/sections/:sectionId" element={<SectionDetailPage />} />
            <Route path="/lessons/:lessonId" element={<LessonDetailPage />} />
            <Route path="/questions/new" element={<QuestionCreatePage />} />
            <Route path="/questions/:id/edit" element={<QuestionEditPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
