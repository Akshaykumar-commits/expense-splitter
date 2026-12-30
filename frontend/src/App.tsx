import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { getCurrentUserId } from "./api/client";
import { Layout } from "./components/Layout";
import { HomePage } from "./pages/HomePage";
import { AccountPage } from "./pages/AccountPage";
import { MoneyPage } from "./pages/MoneyPage";
import { ExpensesPage } from "./pages/ExpensesPage";
import { GroupPage } from "./pages/GroupPage";
import { GroupsPage } from "./pages/GroupsPage";
import { LoginPage } from "./pages/LoginPage";
import { NewExpensePage } from "./pages/NewExpensePage";
import { SettlementsPage } from "./pages/SettlementsPage";
import { ToolsPage } from "./pages/ToolsPage";
import { WelcomePage } from "./pages/WelcomePage";
import { ToastProvider } from "./components/Toast";
import { CalculatorToolPage } from "./pages/CalculatorToolPage";
import { GstToolPage } from "./pages/GstToolPage";
import { EmiToolPage } from "./pages/EmiToolPage";
import { BillSplitToolPage } from "./pages/BillSplitToolPage";
import { ConverterToolPage } from "./pages/ConverterToolPage";
import { RecurringPage } from "./pages/RecurringPage";
import { SavingsGoalsPage } from "./pages/SavingsGoalsPage";
import { SplitServicePage } from "./pages/SplitServicePage";
import { ScanPaymentPage } from "./pages/ScanPaymentPage";
import { MoneyServicePage } from "./pages/MoneyServicePage";

function EntryRedirect() {
  return <Navigate to={localStorage.getItem("expense-splitter-welcome-seen") ? "/home" : "/welcome"} replace />;
}

function RequireSelectedUser() {
  if (!getCurrentUserId()) return <Navigate to="/login" replace />;
  if (!localStorage.getItem("expense-splitter-welcome-seen")) return <Navigate to="/welcome" replace />;
  return <Outlet />;
}

export function App() {
  return (
    <ToastProvider><BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/" element={<EntryRedirect />} />
        <Route element={<RequireSelectedUser />}>
          <Route element={<Layout />}>
            <Route path="/home" element={<HomePage />} />
            <Route path="/money" element={<MoneyPage />} />
            <Route path="/money/recurring" element={<RecurringPage />} />
            <Route path="/money/view/:view" element={<MoneyServicePage />} />
            <Route path="/scan" element={<ScanPaymentPage />} />
            <Route path="/goals" element={<SavingsGoalsPage />} />
            <Route path="/tools" element={<ToolsPage />} />
            <Route path="/tools/calculator" element={<CalculatorToolPage />} />
            <Route path="/tools/gst" element={<GstToolPage />} />
            <Route path="/tools/emi" element={<EmiToolPage />} />
            <Route path="/tools/bill-split" element={<BillSplitToolPage />} />
            <Route path="/tools/converter" element={<ConverterToolPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/groups" element={<GroupsPage />} />
            <Route path="/split/:service" element={<SplitServicePage />} />
            <Route path="/groups/:groupId" element={<GroupPage />} />
            <Route path="/groups/:groupId/expenses" element={<ExpensesPage />} />
            <Route path="/groups/:groupId/expenses/new" element={<NewExpensePage />} />
            <Route path="/groups/:groupId/settlements" element={<SettlementsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </BrowserRouter></ToastProvider>
  );
}
