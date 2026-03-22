import { BrowserRouter, Routes, Route } from 'react-router';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { StatsPage } from './pages/StatsPage';
import { GrammarPage } from './pages/grammar/GrammarPage';
import { PracticePage } from './pages/practice/PracticePage';
import { LevelsPage } from './pages/levels/LevelsPage';
import { LevelDetailPage } from './pages/levels/LevelDetailPage';
import { SectionDetailPage } from './pages/sections/SectionDetailPage';
import { LessonDetailPage } from './pages/lessons/LessonDetailPage';
import { QuestionCreatePage } from './pages/questions/QuestionCreatePage';
import { QuestionEditPage } from './pages/questions/QuestionEditPage';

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
            <Route path="/grammar" element={<GrammarPage />} />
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
