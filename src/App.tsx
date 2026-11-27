import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { DashboardLayout } from './components/dashboard/DashboardLayout';
import { AuthProvider } from './context/AuthContext';
import { NutritionDataProvider } from './context/NutritionDataContext';
import { LandingPage } from './pages/LandingPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { LoginPage } from './pages/auth/LoginPage';
import { SignupPage } from './pages/auth/SignupPage';
import { AssistantPage } from './pages/dashboard/AssistantPage';
import { DashboardOverviewPage } from './pages/dashboard/DashboardOverviewPage';
import { FoodDiaryPage } from './pages/dashboard/FoodDiaryPage';
import { IngredientsPage } from './pages/dashboard/IngredientsPage';
import { MealSchedulePage } from './pages/dashboard/MealSchedulePage';
import { NutritionCalculatorPage } from './pages/dashboard/NutritionCalculatorPage';
import { ProfilePage } from './pages/dashboard/ProfilePage';
import { RecipesPage } from './pages/dashboard/RecipesPage';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <NutritionDataProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<DashboardLayout />}>
                <Route index element={<DashboardOverviewPage />} />
                <Route path="assistant" element={<AssistantPage />} />
                <Route path="meals" element={<MealSchedulePage />} />
                <Route path="calculator" element={<NutritionCalculatorPage />} />
                <Route path="ingredients" element={<IngredientsPage />} />
                <Route path="recipes" element={<RecipesPage />} />
                <Route path="diary" element={<FoodDiaryPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </NutritionDataProvider>
    </AuthProvider>
  );
};

export default App;
