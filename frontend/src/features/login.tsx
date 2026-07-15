import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Shield, Lock, User as UserIcon, Mail } from 'lucide-react';

const Login: React.FC = () => {
  const { login, register } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Viewer');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        await register(username, email, password, role);
        setIsRegister(false);
        setPassword('');
        setError('Registration successful! Please login with your credentials.');
      } else {
        await login(username, password);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || 'An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const setDemoCredentials = (u: string, p: string, r?: string) => {
    setUsername(u);
    setPassword(p);
    if (r) {
      setRole(r);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
        
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="h-11 w-11 bg-primary-600 rounded-lg flex items-center justify-center mb-3">
            <Shield className="h-5.5 w-5.5 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-1">
            fraud<span className="text-primary-600 font-extrabold">OS</span> <span className="text-slate-400 font-normal text-lg">/ UPI</span>
          </h1>
          <p className="text-slate-500 mt-1 text-xs text-center">Transaction Safety & Risk Operations Center</p>
        </div>

        {error && (
          <div className={`p-3.5 rounded-lg text-xs mb-5 border ${
            error.includes('successful') 
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
              : 'bg-red-50 text-red-700 border-red-200'
          }`}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Username</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3">
                <UserIcon className="h-4 w-4 text-slate-400" />
              </span>
              <input
                type="text"
                required
                className="w-full pl-9 pr-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-950 placeholder-slate-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 text-xs transition-colors"
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
          </div>

          {isRegister && (
            <>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Email Address</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3">
                    <Mail className="h-4 w-4 text-slate-400" />
                  </span>
                  <input
                    type="email"
                    required
                    className="w-full pl-9 pr-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-950 placeholder-slate-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 text-xs transition-colors"
                    placeholder="Enter email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Access Role</label>
                <select
                  className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-950 text-xs focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-colors"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="Viewer">Viewer (Read-Only)</option>
                  <option value="Bank Officer">Bank Officer</option>
                  <option value="Fraud Analyst">Fraud Analyst</option>
                  <option value="Admin">Admin (Full Control)</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Password</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3">
                <Lock className="h-4 w-4 text-slate-400" />
              </span>
              <input
                type="password"
                required
                className="w-full pl-9 pr-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-950 placeholder-slate-400 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 text-xs transition-colors"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-primary-600 text-white text-xs font-bold hover:bg-primary-700 active:bg-primary-800 transition-colors shadow-sm"
          >
            {loading ? 'Processing...' : isRegister ? 'Register Account' : 'Sign In to Portal'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
            className="text-primary-600 hover:text-primary-700 text-xs font-semibold transition-colors focus:outline-none"
          >
            {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Sign up here"}
          </button>
        </div>

        {/* Demo profiles quick selection */}
        {!isRegister && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5 text-center">Quick Demo Profiles</h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => setDemoCredentials('admin_demo', 'admin123', 'Admin')}
                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-primary-600 text-slate-600 transition-colors text-left"
              >
                <div className="font-bold text-primary-600 text-[10px] uppercase">Admin Platform</div>
                <div className="text-[10px] mt-0.5 text-slate-500">User: admin_demo</div>
              </button>
              <button
                onClick={() => setDemoCredentials('analyst_demo', 'analyst123', 'Fraud Analyst')}
                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-primary-600 text-slate-600 transition-colors text-left"
              >
                <div className="font-bold text-red-600 text-[10px] uppercase">Fraud Analyst</div>
                <div className="text-[10px] mt-0.5 text-slate-500">User: analyst_demo</div>
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default Login;
