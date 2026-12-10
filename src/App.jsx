import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './presentation/layouts/AdminLayout';
import TodayPage from './presentation/pages/Today/TodayPage';
import PeoplePage from './presentation/pages/People/PeoplePage';
import ReviewInstructorPage from './presentation/pages/PendingValidation/ReviewInstructorPage';
import LessonsPage from './presentation/pages/Lessons/LessonsPage';
import FinancePage from './presentation/pages/Finance/FinancePage';
import MarketPage from './presentation/pages/Market/MarketPage';
import SupportPage from './presentation/pages/Support/SupportPage';
import GrowthPage from './presentation/pages/Growth/GrowthPage';
import SystemPage from './presentation/pages/System/SystemPage';

function App() {
  return (
    <Routes>
      <Route path="/" element={<AdminLayout />}>
        {/* Redireciona a raiz para a Visão Hoje (Módulo 0) */}
        <Route index element={<Navigate to="/today" replace />} />

        {/* Módulos Operacionais Oficiais (Skill bepilot-painel-admin) */}
        <Route path="/today" element={<TodayPage />} />
        <Route path="/people" element={<PeoplePage />} />
        <Route path="/people/instructor/:id" element={<ReviewInstructorPage />} />
        <Route path="/lessons" element={<LessonsPage />} />
        <Route path="/finance" element={<FinancePage />} />
        <Route path="/market" element={<MarketPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/growth" element={<GrowthPage />} />
        <Route path="/system" element={<SystemPage />} />

        {/* Redirecionamentos de compatibilidade */}
        <Route path="/pending" element={<Navigate to="/people?tab=pending" replace />} />
        <Route path="/pending/:id" element={<ReviewInstructorPage />} />
        <Route path="/active" element={<Navigate to="/people?tab=instructors" replace />} />
      </Route>
    </Routes>
  );
}

export default App;
