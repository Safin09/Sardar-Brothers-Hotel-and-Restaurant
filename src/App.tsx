import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { I18nProvider } from "@/i18n";
import { SettingsProvider } from "@/hooks/useSettings";
import { AppLayout } from "@/components/layout/AppLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { DailySalesPage } from "@/pages/DailySalesPage";
import { FoodItemsPage } from "@/pages/FoodItemsPage";
import { ExpensesPage } from "@/pages/ExpensesPage";
import { TransactionHistoryPage } from "@/pages/TransactionHistoryPage";
import { MonthlyReportPage } from "@/pages/MonthlyReportPage";
import { YearlyReportPage } from "@/pages/YearlyReportPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { MenuManagementPage } from "@/pages/MenuManagementPage";
import { SettingsPage } from "@/pages/SettingsPage";

export function App() {
  return (
    <BrowserRouter>
      <I18nProvider>
        <SettingsProvider>
          <AppLayout>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/daily-sales" element={<DailySalesPage />} />
              <Route path="/food-items" element={<FoodItemsPage />} />
              <Route path="/expenses" element={<ExpensesPage />} />
              <Route path="/transactions" element={<TransactionHistoryPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/reports/monthly" element={<MonthlyReportPage />} />
              <Route path="/reports/yearly" element={<YearlyReportPage />} />
              <Route path="/menu" element={<MenuManagementPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppLayout>
          <Toaster position="top-right" richColors />
        </SettingsProvider>
      </I18nProvider>
    </BrowserRouter>
  );
}

export default App;
