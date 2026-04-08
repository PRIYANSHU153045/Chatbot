import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import LoginPage from './pages/LoginPage';
import ChatPage from './pages/ChatPage';
import AdminDashboard from './pages/AdminDashboard';
import KnowledgeBasePage from './pages/KnowledgeBasePage';
import TicketsPage from './pages/TicketsPage';
import RosterPage from './pages/RosterPage';
import RunbooksPage from './pages/RunbooksPage';
import AutomationPage from './pages/AutomationPage';
import './index.css';

function AppLayout({ children }) {
    return (
        <div className="app-layout">
            <Sidebar />
            <div className="app-main">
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
                            <ProtectedRoute>
                                <AppLayout><ChatPage /></AppLayout>
                            </ProtectedRoute>
                        } />

                        <Route path="/knowledge" element={
                            <ProtectedRoute>
                                <AppLayout><KnowledgeBasePage /></AppLayout>
                            </ProtectedRoute>
                        } />

                        <Route path="/tickets" element={
                            <ProtectedRoute>
                                <AppLayout><TicketsPage /></AppLayout>
                            </ProtectedRoute>
                        } />

                        <Route path="/roster" element={
                            <ProtectedRoute>
                                <AppLayout><RosterPage /></AppLayout>
                            </ProtectedRoute>
                        } />

                        <Route path="/runbooks" element={
                            <ProtectedRoute>
                                <AppLayout><RunbooksPage /></AppLayout>
                            </ProtectedRoute>
                        } />

                        <Route path="/automation" element={
                            <ProtectedRoute>
                                <AppLayout><AutomationPage /></AppLayout>
                            </ProtectedRoute>
                        } />

                        <Route path="/admin" element={
                            <ProtectedRoute adminOnly>
                                <AppLayout><AdminDashboard /></AppLayout>
                            </ProtectedRoute>
                        } />

                        <Route path="*" element={<Navigate to="/chat" replace />} />
                    </Routes>
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
    );
}
