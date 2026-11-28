import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { ToastProvider } from './components/Toast'
import { RecoveryRedirect } from './auth/RecoveryRedirect'
import { RequireAuth } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import { CustomersPage } from './pages/CustomersPage'
import { LeadDetailPage } from './pages/LeadDetailPage'
import { LeadsPage } from './pages/LeadsPage'
import { LoginPage } from './pages/LoginPage'
import { NewLeadPage } from './pages/NewLeadPage'
import { OpportunitiesPage } from './pages/OpportunitiesPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { AgendaPage } from './pages/AgendaPage'
import { DashboardPage } from './pages/DashboardPage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { QueuePage } from './pages/QueuePage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { SearchPage } from './pages/SearchPage'

export function AppRoutes() {
  return (
    <>
      <RecoveryRedirect />
      <Routes>
        <Route path="/entrar" element={<LoginPage />} />
        <Route path="/nova-senha" element={<ResetPasswordPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<Layout />}>
            <Route index element={<QueuePage />} />
            <Route path="leads" element={<LeadsPage />} />
            <Route path="leads/novo" element={<NewLeadPage />} />
            <Route path="leads/:id" element={<LeadDetailPage />} />
            <Route path="oportunidades" element={<OpportunitiesPage />} />
            <Route path="clientes" element={<CustomersPage />} />
            <Route path="painel" element={<DashboardPage />} />
            <Route path="agenda" element={<AgendaPage />} />
            <Route path="busca" element={<SearchPage />} />
            <Route path="configuracoes" element={<PlaceholderPage page="settings" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
