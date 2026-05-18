import './styles/global/index.css';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './modules/auth/contexts/AuthContext';
import { ThemeProvider } from './common/contexts/ThemeContext';
import ProtectedRoute from './common/components/ProtectedRoute';
import Sidebar from './common/components/Sidebar';
import TopBar from './common/components/TopBar';
import LoginPage from './modules/auth/pages/LoginPage';
import ChatPage from './modules/chatbot/pages/ChatPage';
import KnowledgeBasePage from './modules/admin/pages/KnowledgeBasePage';
import TicketsPage from './modules/tickets/pages/TicketsPage';
import RosterPage from './modules/roaster/pages/RosterPage';
import RcaDashboard from './modules/rca/pages/RcaDashboard';
import RunbooksPage from './modules/automation/pages/RunbooksPage';
import AutomationPage from './modules/automation/pages/AutomationPage';
import DynatracePage from './modules/automation/pages/DynatracePage';
import UserManagementPage from './modules/admin/pages/UserManagementPage';

function AppLayout({ children }) {
    return (
        <div className="app-layout">
            <Sidebar />
            <div className="app-main">
                <TopBar />
                {children}
            </div>
        </div>
    );
}

export default function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <BrowserRouter>
                    <Routes>
                        <Route path="/login" element={<LoginPage />} />

                        <Route path="/chat" element={
                            <ProtectedRoute><AppLayout><ChatPage /></AppLayout></ProtectedRoute>
                        } />
                        <Route path="/knowledge" element={
                            <ProtectedRoute><AppLayout><KnowledgeBasePage /></AppLayout></ProtectedRoute>
                        } />
                        <Route path="/tickets" element={
                            <ProtectedRoute><AppLayout><TicketsPage /></AppLayout></ProtectedRoute>
                        } />
                        <Route path="/roster" element={
                            <ProtectedRoute><AppLayout><RosterPage /></AppLayout></ProtectedRoute>
                        } />
                        <Route path="/runbooks" element={
                            <ProtectedRoute><AppLayout><RunbooksPage /></AppLayout></ProtectedRoute>
                        } />
                        <Route path="/rca" element={
                            <ProtectedRoute><AppLayout><RcaDashboard /></AppLayout></ProtectedRoute>
                        } />
                        <Route path="/automation" element={
                            <ProtectedRoute><AppLayout><AutomationPage /></AppLayout></ProtectedRoute>
                        } />
                        <Route path="/dynatrace" element={
                            <ProtectedRoute><AppLayout><DynatracePage /></AppLayout></ProtectedRoute>
                        } />
                        <Route path="/users" element={
                            <ProtectedRoute><AppLayout><UserManagementPage /></AppLayout></ProtectedRoute>
                        } />

                        <Route path="*" element={<Navigate to="/chat" replace />} />
                    </Routes>
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
    );
}
