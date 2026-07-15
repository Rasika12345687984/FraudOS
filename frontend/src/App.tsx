import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './features/login';
import DashboardShell from './features/dashboard-shell';
import { Shield } from 'lucide-react';

const NavigationGate: React.FC = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-900 flex flex-col items-center justify-center text-gray-400 gap-3">
        <Shield className="h-10 w-10 text-indigo-500 animate-spin" />
        <span className="text-xs uppercase tracking-wider font-bold">Validating Authorization...</span>
      </div>
    );
  }

  return isAuthenticated ? <DashboardShell /> : <Login />;
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <NavigationGate />
    </AuthProvider>
  );
};

export default App;
