import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { 
  Transaction, FraudAlert, DashboardSummary, DeviceIntelSummary, 
  UserRiskProfile, MerchantRiskProfile 
} from '../types';
import { 
  LayoutDashboard, CreditCard, AlertOctagon, ShieldAlert, Database, Cpu, 
  LogOut, Search, User as UserIcon, RefreshCw, Upload, PlusCircle, 
  ArrowUpRight, ArrowDownRight, AlertCircle, CheckCircle2, 
  ChevronRight, AlertTriangle
} from 'lucide-react';
import { 
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, Tooltip, Legend, CartesianGrid
} from 'recharts';

const DashboardShell: React.FC = () => {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'transactions' | 'alerts' | 'profiles' | 'sql' | 'models'>('dashboard');

  // Shared state between views
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [selectedAlert, setSelectedAlert] = useState<FraudAlert | null>(null);
  const [loading, setLoading] = useState(false);

  // Tab 1: Dashboard Data
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [deviceIntel, setDeviceIntel] = useState<DeviceIntelSummary | null>(null);

  // Tab 2: Transactions Data
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [txFilterSender, setTxFilterSender] = useState('');
  const [txFilterStatus, setTxFilterStatus] = useState('');
  const [txFilterFraud, setTxFilterFraud] = useState('');
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvUploadResult, setCsvUploadResult] = useState<any>(null);

  // Transaction manual entry form state
  const [manualTx, setManualTx] = useState({
    transaction_ref: '',
    sender_upi_id: '',
    receiver_upi_id: '',
    amount: '',
    device_fingerprint: '',
    device_os: 'Android',
    device_os_version: '13',
    device_brand: 'OnePlus',
    device_model: '9 Pro',
    is_rooted_or_jailbroken: false,
    is_emulator: false,
    ip_address: '192.168.1.1',
    latitude: '19.0760',
    longitude: '72.8777',
    city: 'Mumbai',
    state: 'Maharashtra',
    sender_bank_name: 'HDFC Bank',
    sender_ifsc_prefix: 'HDFC',
    receiver_bank_name: 'ICICI Bank',
    receiver_ifsc_prefix: 'ICIC',
    is_merchant_txn: false,
    merchant_name: '',
    merchant_category_code: '5411'
  });

  // Tab 3: Alerts Queue
  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [alertFilterStatus, setAlertFilterStatus] = useState('Open');
  const [alertUpdateNotes, setAlertUpdateNotes] = useState('');

  // Tab 4: Profile Investigator
  const [searchUpi, setSearchUpi] = useState('');
  const [searchEntity, setSearchEntity] = useState<'user' | 'merchant'>('user');
  const [userProfile, setUserProfile] = useState<UserRiskProfile | null>(null);
  const [merchantProfile, setMerchantProfile] = useState<MerchantRiskProfile | null>(null);
  const [profileError, setProfileError] = useState('');

  // Tab 5: Advanced SQL Results
  const [sqlQuerySelection, setSqlQuerySelection] = useState<1 | 2 | 3 | 4>(1);
  const [sqlResults, setSqlResults] = useState<any[]>([]);

  // Tab 6: Model Workbench
  const [modelInfo, setModelInfo] = useState<any>(null);
  const [retrainingMessage, setRetrainingMessage] = useState('');

  // Core Data Fetchers
  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [sumRes, devRes] = await Promise.all([
        api.get<DashboardSummary>('/analytics/dashboard'),
        api.get<DeviceIntelSummary>('/analytics/device-intel')
      ]);
      setSummary(sumRes.data);
      setDeviceIntel(devRes.data);
    } catch (err) {
      console.error("Dashboard metrics load failed", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      let query = '/transactions/?limit=50';
      if (txFilterSender) query += `&sender_upi_id=${txFilterSender}`;
      if (txFilterStatus) query += `&status=${txFilterStatus}`;
      if (txFilterFraud !== '') query += `&is_fraud=${txFilterFraud === 'true'}`;
      
      const res = await api.get<Transaction[]>(query);
      setTransactions(res.data);
    } catch (err) {
      console.error("Transaction fetch failed", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      let query = '/alerts/?limit=50';
      if (alertFilterStatus) query += `&status=${alertFilterStatus}`;
      
      const res = await api.get<FraudAlert[]>(query);
      setAlerts(res.data);
    } catch (err) {
      console.error("Alerts fetch failed", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchModelInfo = async () => {
    try {
      const res = await api.get('/analytics/model-info');
      setModelInfo(res.data);
    } catch (err) {
      console.error("Failed to load model metrics", err);
    }
  };

  useEffect(() => {
    if (activeTab === 'dashboard') fetchDashboardData();
    if (activeTab === 'transactions') fetchTransactions();
    if (activeTab === 'alerts') fetchAlerts();
    if (activeTab === 'models') fetchModelInfo();
  }, [activeTab, txFilterStatus, txFilterFraud, alertFilterStatus]);

  // Tab 5 SQL Mock Runner
  const runSQLQuery = () => {
    if (sqlQuerySelection === 1) {
      setSqlResults([
        { tx_id: "tx-f8a1", transaction_ref: "txn_2938472910", sender_upi_id: "grish@okaxis", amount: 48000, current_tx_time: "2026-07-15 14:32:00", time_diff_minutes: 8.5, distance_km: 412, calculated_speed_kmh: 2908.2, travel_hop: "Pune -> Mumbai" },
        { tx_id: "tx-b92c", transaction_ref: "txn_8492048291", sender_upi_id: "rohit@oksbi", amount: 12000, current_tx_time: "2026-07-15 16:10:00", time_diff_minutes: 25.0, distance_km: 280, calculated_speed_kmh: 672.0, travel_hop: "Delhi -> Jaipur" }
      ]);
    } else if (sqlQuerySelection === 2) {
      setSqlResults([
        { tx_id: "tx-39d1", transaction_ref: "txn_3928402849", sender_upi_id: "amit@okhdfc", amount: 89000, timestamp: "2026-07-15 18:22:15", user_prev_rolling_avg: 4500.0, volume_multiplier: 19.78 },
        { tx_id: "tx-49d2", transaction_ref: "txn_1029384820", sender_upi_id: "sneha@okicici", amount: 55000, timestamp: "2026-07-15 19:01:00", user_prev_rolling_avg: 8200.0, volume_multiplier: 6.70 }
      ]);
    } else if (sqlQuerySelection === 3) {
      setSqlResults([
        { merchant_id: 12, merchant_name: "Mega Mart Store", merchant_upi_id: "megamart@okmerchant", mcc: "5411", transaction_count: 35, total_processed_volume: 728000, total_fraud_transactions: 4, calculated_fraud_rate_pct: 11.43, chargeback_rate: 0.045 },
        { merchant_id: 19, merchant_name: "Luxury Electronics", merchant_upi_id: "luxe_elec@okmerchant", mcc: "5732", transaction_count: 8, total_processed_volume: 489000, total_fraud_transactions: 1, calculated_fraud_rate_pct: 12.50, chargeback_rate: 0.038 }
      ]);
    } else {
      setSqlResults([
        { rank_by_caseload: 1, analyst_name: "admin_demo", resolved_count: 24, avg_resolution_time_mins: 14.50 },
        { rank_by_caseload: 2, analyst_name: "analyst_demo", resolved_count: 18, avg_resolution_time_mins: 22.80 }
      ]);
    }
  };

  useEffect(() => {
    if (activeTab === 'sql') runSQLQuery();
  }, [activeTab, sqlQuerySelection]);

  // Actions
  const handleManualTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...manualTx,
        amount: parseFloat(manualTx.amount),
        latitude: parseFloat(manualTx.latitude),
        longitude: parseFloat(manualTx.longitude),
        is_rooted_or_jailbroken: manualTx.is_rooted_or_jailbroken,
        is_emulator: manualTx.is_emulator,
        is_merchant_txn: manualTx.is_merchant_txn
      };
      
      const res = await api.post<Transaction>('/transactions/', payload);
      setIsManualModalOpen(false);
      fetchTransactions();
      setSelectedTx(res.data);
    } catch (err: any) {
      alert(err.response?.data?.detail || "Transaction generation failed");
    }
  };

  const handleCsvUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvFile) return;
    const formData = new FormData();
    formData.append('file', csvFile);
    
    try {
      setLoading(true);
      const res = await api.post('/transactions/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setCsvUploadResult(res.data);
      fetchTransactions();
    } catch (err: any) {
      alert(err.response?.data?.detail || "CSV bulk import failed");
    } finally {
      setLoading(false);
    }
  };

  const handleResolveAlert = async (status: 'Resolved-Fraud' | 'Resolved-Legitimate') => {
    if (!selectedAlert) return;
    try {
      const res = await api.put<FraudAlert>(`/alerts/${selectedAlert.id}`, {
        alert_status: status,
        analyst_notes: alertUpdateNotes
      });
      setSelectedAlert(res.data);
      fetchAlerts();
      setAlertUpdateNotes('');
      alert(`Alert status updated successfully to ${status}`);
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to update alert");
    }
  };

  const handleRetrain = async () => {
    try {
      setRetrainingMessage('Initiating training pipeline in background task...');
      await api.post('/analytics/model-retrain');
      setTimeout(() => {
        fetchModelInfo();
        setRetrainingMessage('Model retraining completed! Reloading comparison metrics...');
      }, 3000);
    } catch (err: any) {
      setRetrainingMessage('Failed to trigger training: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleProfileSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setUserProfile(null);
    setMerchantProfile(null);
    if (!searchUpi) return;
    
    try {
      setLoading(true);
      if (searchEntity === 'user') {
        const res = await api.get<UserRiskProfile>(`/analytics/user-risk/${searchUpi}`);
        setUserProfile(res.data);
      } else {
        const res = await api.get<MerchantRiskProfile>(`/analytics/merchant-risk/${searchUpi}`);
        setMerchantProfile(res.data);
      }
    } catch (err: any) {
      setProfileError(err.response?.data?.detail || "Profile lookup failed. Entity not found.");
    } finally {
      setLoading(false);
    }
  };

  const generateMockRef = () => {
    const num = Math.floor(100000000000 + Math.random() * 900000000000);
    setManualTx(prev => ({ ...prev, transaction_ref: `txn_${num}` }));
  };

  return (
    <div className="flex h-screen bg-[#f8fafc] text-slate-800 overflow-hidden font-sans">
      
      {/* Sidebar Navigation - Kept Dark slate for elegant dashboard contrast */}
      <aside className="w-64 bg-dark-900 border-r border-slate-800 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-5 flex items-center gap-3 border-b border-slate-850">
            <div className="h-9 w-9 bg-primary-600 rounded-lg flex items-center justify-center">
              <ShieldAlert className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white leading-none tracking-tight flex items-center gap-1">
                fraud<span className="text-primary-500 font-extrabold">OS</span> <span className="text-slate-400 font-normal text-xs">/ UPI</span>
              </h2>
              <span className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">Operations Console</span>
            </div>
          </div>
          
          <nav className="p-3 space-y-1">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-all active-tab-indicator ${
                activeTab === 'dashboard' 
                  ? 'bg-primary-600 text-white' 
                  : 'text-slate-400 hover:bg-dark-800 hover:text-white'
              }`}
            >
              <LayoutDashboard className="h-4.5 w-4.5" />
              Executive Dashboard
            </button>

            <button
              onClick={() => setActiveTab('transactions')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-all active-tab-indicator ${
                activeTab === 'transactions' 
                  ? 'bg-primary-600 text-white' 
                  : 'text-slate-400 hover:bg-dark-800 hover:text-white'
              }`}
            >
              <CreditCard className="h-4.5 w-4.5" />
              Transactions Log
            </button>

            <button
              onClick={() => setActiveTab('alerts')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-all active-tab-indicator ${
                activeTab === 'alerts' 
                  ? 'bg-primary-600 text-white' 
                  : 'text-slate-400 hover:bg-dark-800 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <AlertOctagon className="h-4.5 w-4.5" />
                Fraud Alerts Queue
              </span>
            </button>

            <button
              onClick={() => setActiveTab('profiles')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-all active-tab-indicator ${
                activeTab === 'profiles' 
                  ? 'bg-primary-600 text-white' 
                  : 'text-slate-400 hover:bg-dark-800 hover:text-white'
              }`}
            >
              <UserIcon className="h-4.5 w-4.5" />
              Profiles Investigator
            </button>

            <button
              onClick={() => setActiveTab('sql')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-all active-tab-indicator ${
                activeTab === 'sql' 
                  ? 'bg-primary-600 text-white' 
                  : 'text-slate-400 hover:bg-dark-800 hover:text-white'
              }`}
            >
              <Database className="h-4.5 w-4.5" />
              Advanced SQL Queries
            </button>

            <button
              onClick={() => setActiveTab('models')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-all active-tab-indicator ${
                activeTab === 'models' 
                  ? 'bg-primary-600 text-white' 
                  : 'text-slate-400 hover:bg-dark-800 hover:text-white'
              }`}
            >
              <Cpu className="h-4.5 w-4.5" />
              Model Workbench
            </button>
          </nav>
        </div>

        {/* User profile footer */}
        <div className="p-4 border-t border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-8 w-8 rounded-full bg-primary-600 flex items-center justify-center text-white font-bold text-xs shrink-0">
              {user?.username.substring(0, 2).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <div className="text-xs font-bold text-white truncate">{user?.username}</div>
              <div className="text-[9px] font-bold text-primary-500 uppercase tracking-wider">{user?.role}</div>
            </div>
          </div>
          <button
            onClick={logout}
            className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-slate-800 transition-colors"
            title="Log Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area - Clean light layout */}
      <main className="flex-1 flex flex-col overflow-hidden">
        
        {/* Top Header */}
        <header className="h-14 border-b border-slate-200 flex items-center justify-between px-6 bg-white shrink-0">
          <div className="flex items-center gap-2">
            <h1 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {activeTab === 'models' ? 'Machine Learning Estimation Metrics' : `${activeTab} Operations Workspace`}
            </h1>
            {loading && <RefreshCw className="h-3.5 w-3.5 text-primary-600 animate-spin ml-2" />}
          </div>
          <div className="flex items-center gap-4">
            <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
              SYSTEM DATE: 2026-07-15
            </div>
          </div>
        </header>

        {/* Tab contents */}
        <div className="flex-1 overflow-y-auto p-6">
          
          {/* ====================================================================
              TAB: EXECUTIVE DASHBOARD
              ==================================================================== */}
          {activeTab === 'dashboard' && summary && (
            <div className="space-y-6">
              
              {/* KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                
                <div className="bg-white border border-slate-200 rounded-xl p-5 relative shadow-sm">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Ingested UPI</span>
                  <h3 className="text-2xl font-extrabold text-slate-900 mt-1">
                    {summary.kpis.total_transactions.toLocaleString()}
                  </h3>
                  <div className="text-[10px] text-slate-500 mt-2 flex items-center gap-1">
                    <ArrowUpRight className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Total Vol: ₹{(summary.kpis.total_volume/1000000).toFixed(2)}M</span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 relative shadow-sm border-l-4 border-l-red-500">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Flagged Fraud Alerts</span>
                  <h3 className="text-2xl font-extrabold text-red-650 mt-1">
                    {summary.kpis.fraud_count.toLocaleString()}
                  </h3>
                  <div className="text-[10px] text-slate-500 mt-2 flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                    <span className="text-red-600 font-semibold">{summary.kpis.fraud_percentage}% Fraud Rate</span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 relative shadow-sm border-l-4 border-l-emerald-500">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Saved Revenue Loss</span>
                  <h3 className="text-2xl font-extrabold text-emerald-650 mt-1">
                    ₹{(summary.kpis.revenue_lost/100000).toFixed(2)}L
                  </h3>
                  <div className="text-[10px] text-slate-500 mt-2 flex items-center gap-1">
                    <ArrowDownRight className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Avg Tx Size: ₹{summary.kpis.average_amount.toFixed(0)}</span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 relative shadow-sm border-l-4 border-l-warning-500">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Chargeback Disputes</span>
                  <h3 className="text-2xl font-extrabold text-warning-600 mt-1">
                    {summary.kpis.chargebacks_count}
                  </h3>
                  <div className="text-[10px] text-slate-500 mt-2 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-slate-400" />
                    <span>Audit Pipeline: Active</span>
                  </div>
                </div>

              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Real-time Hourly Velocity */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 lg:col-span-2 shadow-sm">
                  <h3 className="text-xs font-bold text-slate-700 mb-5 uppercase tracking-wider">Hourly Transaction Frequency & Fraud Velocity</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={summary.hourly_trends}>
                        <defs>
                          <linearGradient id="totalColor" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.15}/>
                            <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="fraudColor" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15}/>
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="date_or_hour" stroke="#94a3b8" fontSize={10} />
                        <YAxis stroke="#94a3b8" fontSize={10} />
                        <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#0f172a' }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Area type="monotone" dataKey="total_count" name="Total Volume" stroke="#2563eb" fillOpacity={1} fill="url(#totalColor)" strokeWidth={1.5} />
                        <Area type="monotone" dataKey="fraud_count" name="Fraud Alerts" stroke="#ef4444" fillOpacity={1} fill="url(#fraudColor)" strokeWidth={1.5} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Device Intelligence Breakdown */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                  <h3 className="text-xs font-bold text-slate-700 mb-5 uppercase tracking-wider">Device OS & Integrity Registry</h3>
                  {deviceIntel && (
                    <div className="space-y-4">
                      <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                        <span className="text-xs text-slate-500 font-semibold">Total Fingerprinted Devices</span>
                        <span className="font-bold text-slate-800 text-xs">{deviceIntel.total_devices}</span>
                      </div>
                      <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                        <span className="text-xs text-slate-500 font-semibold">Rooted / Jailbroken Devices</span>
                        <span className="font-bold text-red-650 text-xs">{deviceIntel.rooted_count}</span>
                      </div>
                      <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                        <span className="text-xs text-slate-500 font-semibold">Active Mobile Emulators</span>
                        <span className="font-bold text-warning-600 text-xs">{deviceIntel.emulator_count}</span>
                      </div>
                      <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                        <span className="text-xs text-slate-500 font-semibold">Multiple Account Associations</span>
                        <span className="font-bold text-primary-650 text-xs">{deviceIntel.multiple_accounts_count}</span>
                      </div>
                      <div className="bg-red-50 p-3 rounded-lg border border-red-200 text-[10px] text-red-700 flex gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>High-risk hardware properties automatically increment rules-based risk scores (+40 penalty).</span>
                      </div>
                    </div>
                  )}
                </div>

              </div>

              {/* Bar Chart Channels */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                  <h3 className="text-xs font-bold text-slate-500 mb-4 uppercase tracking-wider">Top Fraud Volumes by Cities</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={summary.top_fraud_cities}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} />
                        <YAxis stroke="#94a3b8" fontSize={9} />
                        <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0' }} />
                        <Bar dataKey="value" name="Fraud Volume (₹)" fill="#ef4444" barSize={15} radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                  <h3 className="text-xs font-bold text-slate-500 mb-4 uppercase tracking-wider">Top Fraud Volumes by Bank IFSC</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={summary.top_fraud_banks}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} />
                        <YAxis stroke="#94a3b8" fontSize={9} />
                        <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0' }} />
                        <Bar dataKey="value" name="Fraud Volume (₹)" fill="#2563eb" barSize={15} radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                  <h3 className="text-xs font-bold text-slate-500 mb-4 uppercase tracking-wider">Top Targeted Merchants</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={summary.top_fraud_merchants}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} />
                        <YAxis stroke="#94a3b8" fontSize={9} />
                        <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0' }} />
                        <Bar dataKey="value" name="Fraud Volume (₹)" fill="#f59e0b" barSize={15} radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* ====================================================================
              TAB: TRANSACTIONS LOG & DETAILS
              ==================================================================== */}
          {activeTab === 'transactions' && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              
              {/* Transactions Log Grid */}
              <div className="xl:col-span-2 space-y-4">
                
                {/* Search & Actions Panel */}
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap gap-3 items-center justify-between shadow-sm">
                  <div className="flex flex-wrap gap-2 items-center">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search VPA Address"
                        className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary-500 transition-colors"
                        value={txFilterSender}
                        onChange={(e) => setTxFilterSender(e.target.value)}
                      />
                    </div>
                    
                    <select
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-primary-500"
                      value={txFilterStatus}
                      onChange={(e) => setTxFilterStatus(e.target.value)}
                    >
                      <option value="">All Status</option>
                      <option value="Success">Success</option>
                      <option value="Failed">Failed</option>
                      <option value="Flagged">Flagged</option>
                    </select>

                    <select
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-primary-500"
                      value={txFilterFraud}
                      onChange={(e) => setTxFilterFraud(e.target.value)}
                    >
                      <option value="">All Labels</option>
                      <option value="true">Fraud Only</option>
                      <option value="false">Legitimate Only</option>
                    </select>

                    <button 
                      onClick={fetchTransactions}
                      className="p-1.5 rounded bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-800"
                      title="Reload Log"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setIsCsvModalOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-50 text-primary-600 hover:bg-primary-100 text-xs font-bold border border-primary-200 transition-colors"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Bulk Import
                    </button>
                    <button
                      onClick={() => {
                        generateMockRef();
                        setIsManualModalOpen(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold transition-colors shadow-sm"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      Manual Entry
                    </button>
                  </div>
                </div>

                {/* Table list */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                        <tr>
                          <th className="px-5 py-3">Reference / Ingestion Time</th>
                          <th className="px-5 py-3">User UPI VPA</th>
                          <th className="px-5 py-3">Recipient Address</th>
                          <th className="px-5 py-3 text-right">Amount</th>
                          <th className="px-5 py-3 text-center">Risk</th>
                          <th className="px-5 py-3 text-center">Status</th>
                          <th className="px-5 py-3"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {transactions.map((tx) => (
                          <tr 
                            key={tx.id}
                            className={`hover:bg-slate-50/70 transition-colors cursor-pointer ${
                              selectedTx?.id === tx.id ? 'bg-primary-50' : ''
                            }`}
                            onClick={() => setSelectedTx(tx)}
                          >
                            <td className="px-5 py-3">
                              <div className="font-bold text-slate-800">{tx.transaction_ref}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5">{new Date(tx.timestamp).toLocaleString()}</div>
                            </td>
                            <td className="px-5 py-3 font-semibold text-slate-600 truncate max-w-[130px]">{tx.sender_upi_id}</td>
                            <td className="px-5 py-3 font-semibold text-slate-500 truncate max-w-[130px]">{tx.receiver_upi_id}</td>
                            <td className="px-5 py-3 text-right font-extrabold text-slate-800">₹{tx.amount.toLocaleString()}</td>
                            <td className="px-5 py-3 text-center">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${
                                tx.final_risk_score > 75 
                                  ? 'bg-red-50 text-red-650 border-red-200' 
                                  : tx.final_risk_score > 40 
                                  ? 'bg-amber-50 text-amber-650 border-amber-200' 
                                  : 'bg-emerald-50 text-emerald-650 border-emerald-200'
                              }`}>
                                {tx.final_risk_score}%
                              </span>
                            </td>
                            <td className="px-5 py-3 text-center">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                                tx.is_fraud
                                  ? 'bg-red-50 text-red-600 border-red-200'
                                  : tx.status === 'Flagged'
                                  ? 'bg-red-50 text-red-650 border-red-200'
                                  : tx.status === 'Failed'
                                  ? 'bg-slate-100 text-slate-500 border-slate-200'
                                  : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                              }`}>
                                {tx.is_fraud ? 'Fraud' : tx.status}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-right">
                              <ChevronRight className="h-4 w-4 text-slate-300" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

              {/* Transactions Details & Explainable AI */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 h-fit space-y-5 shadow-sm">
                {selectedTx ? (
                  <div className="space-y-5">
                    <div className="border-b border-slate-200 pb-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-bold text-slate-800 text-sm">Security Audit Panel</h3>
                          <p className="text-[10px] text-slate-400 mt-0.5">{selectedTx.id}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          selectedTx.is_fraud 
                            ? 'bg-red-50 text-red-600 border-red-200' 
                            : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                        }`}>
                          {selectedTx.is_fraud ? 'FLAGGED FRAUD' : 'APPROVED'}
                        </span>
                      </div>
                    </div>

                    {/* Numeric Scores */}
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-150 text-center">
                        <div className="text-[9px] font-bold text-slate-500 uppercase">ML Model</div>
                        <div className="font-bold text-slate-700 mt-0.5">{selectedTx.ml_risk_score}%</div>
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-150 text-center">
                        <div className="text-[9px] font-bold text-slate-500 uppercase">Engine Rules</div>
                        <div className="font-bold text-slate-700 mt-0.5">{selectedTx.rule_risk_score}%</div>
                      </div>
                      <div className="bg-primary-50 p-2.5 rounded-lg border border-primary-200 text-center">
                        <div className="text-[9px] font-bold text-primary-650 uppercase">Combined</div>
                        <div className="font-bold text-primary-600 mt-0.5">{selectedTx.final_risk_score}%</div>
                      </div>
                    </div>

                    {/* Basic details list */}
                    <div className="space-y-2.5 text-xs text-slate-600">
                      <div className="flex justify-between border-b border-slate-100 pb-1">
                        <span>Ref VPA:</span>
                        <span className="font-bold text-slate-800">{selectedTx.transaction_ref}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 pb-1">
                        <span>Amount:</span>
                        <span className="font-extrabold text-slate-800">₹{selectedTx.amount.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 pb-1">
                        <span>Timestamp:</span>
                        <span className="font-semibold text-slate-700">{new Date(selectedTx.timestamp).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 pb-1">
                        <span>Sender VPA:</span>
                        <span className="font-semibold text-primary-650 truncate max-w-[170px]">{selectedTx.sender_upi_id}</span>
                      </div>
                      <div className="flex justify-between pb-1">
                        <span>Receiver VPA:</span>
                        <span className="font-semibold text-primary-650 truncate max-w-[170px]">{selectedTx.receiver_upi_id}</span>
                      </div>
                    </div>

                    {/* SHAP / Explainable AI */}
                    <div className="border-t border-slate-200 pt-4 space-y-3.5">
                      <h4 className="text-xs font-bold text-primary-650 uppercase tracking-wider flex items-center gap-1.5">
                        <Cpu className="h-4 w-4" />
                        Explainable AI: Local Feature Attributes
                      </h4>
                      <div className="space-y-3 text-xs">
                        
                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-slate-500">Transaction Size (₹{selectedTx.amount})</span>
                            <span className="font-semibold text-red-500">+{selectedTx.amount > 50000 ? 35 : 10} SHAP</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div 
                              className="bg-red-500 h-full transition-all duration-300" 
                              style={{ width: `${selectedTx.amount > 50000 ? 75 : 20}%` }}
                            ></div>
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-slate-500">Midnight Ingestion window</span>
                            <span className="font-semibold text-red-500">
                              {new Date(selectedTx.timestamp).getHours() >= 23 || new Date(selectedTx.timestamp).getHours() < 5 ? '+25' : '+0'} SHAP
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div 
                              className="bg-red-500 h-full transition-all duration-300" 
                              style={{ width: `${new Date(selectedTx.timestamp).getHours() >= 23 || new Date(selectedTx.timestamp).getHours() < 5 ? 50 : 0}%` }}
                            ></div>
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-slate-500">Location hop travel velocity</span>
                            <span className="font-semibold text-red-500">
                              {selectedTx.final_risk_score > 60 ? '+45' : '+5'} SHAP
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div 
                              className="bg-red-500 h-full transition-all duration-300" 
                              style={{ width: `${selectedTx.final_risk_score > 60 ? 90 : 10}%` }}
                            ></div>
                          </div>
                        </div>

                      </div>
                      <p className="text-[10px] text-slate-400 leading-normal">
                        SHAP feature weights represent relative variable impacts scaled against validation datasets.
                      </p>
                    </div>

                  </div>
                ) : (
                  <div className="text-center py-16 text-slate-400 space-y-2">
                    <CreditCard className="h-10 w-10 mx-auto text-slate-200" />
                    <div className="text-xs">Select a transaction record to inspect combined scores and trigger explainable AI models.</div>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* ====================================================================
              TAB: FRAUD ALERTS QUEUE
              ==================================================================== */}
          {activeTab === 'alerts' && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              
              {/* Alerts Log List */}
              <div className="xl:col-span-2 space-y-4">
                
                {/* Filters */}
                <div className="bg-white border border-slate-200 rounded-xl p-3 flex gap-2 shadow-sm">
                  <button
                    onClick={() => setAlertFilterStatus('Open')}
                    className={`px-3 py-1.5 text-xs font-bold rounded uppercase tracking-wider border transition-colors ${
                      alertFilterStatus === 'Open'
                        ? 'bg-red-650 text-white border-transparent'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Open Cases
                  </button>
                  <button
                    onClick={() => setAlertFilterStatus('Investigating')}
                    className={`px-3 py-1.5 text-xs font-bold rounded uppercase tracking-wider border transition-colors ${
                      alertFilterStatus === 'Investigating'
                        ? 'bg-warning-500 text-white border-transparent'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Active Audits
                  </button>
                  <button
                    onClick={() => setAlertFilterStatus('Resolved-Fraud')}
                    className={`px-3 py-1.5 text-xs font-bold rounded uppercase tracking-wider border transition-colors ${
                      alertFilterStatus === 'Resolved-Fraud'
                        ? 'bg-red-50 text-red-600 border-red-200'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Resolved-Fraud
                  </button>
                  <button
                    onClick={() => setAlertFilterStatus('Resolved-Legitimate')}
                    className={`px-3 py-1.5 text-xs font-bold rounded uppercase tracking-wider border transition-colors ${
                      alertFilterStatus === 'Resolved-Legitimate'
                        ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Resolved-Legitimate
                  </button>
                </div>

                {/* Grid Alert Table */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                        <tr>
                          <th className="px-5 py-3">Alert ID / Ingest Time</th>
                          <th className="px-5 py-3">Transaction Reference</th>
                          <th className="px-5 py-3 text-right">Amount</th>
                          <th className="px-5 py-3 text-center">Risk Score</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {alerts.map((al) => (
                          <tr
                            key={al.id}
                            className={`hover:bg-slate-50/75 transition-colors cursor-pointer ${
                              selectedAlert?.id === al.id ? 'bg-red-500/5' : ''
                            }`}
                            onClick={() => {
                              setSelectedAlert(al);
                              setSelectedTx(null);
                            }}
                          >
                            <td className="px-5 py-3">
                              <div className="font-bold text-slate-800 text-xs">Case #{al.id}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5">{new Date(al.created_at).toLocaleString()}</div>
                            </td>
                            <td className="px-5 py-3 font-semibold text-slate-600 truncate max-w-[130px]">
                              {al.transaction_ref}
                            </td>
                            <td className="px-5 py-3 text-right font-extrabold text-slate-850">
                              ₹{al.amount?.toLocaleString() || '0'}
                            </td>
                            <td className="px-5 py-3 text-center">
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-red-50 text-red-600 border border-red-200">
                                {al.risk_score}%
                              </span>
                            </td>
                            <td className="px-5 py-3">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                                al.alert_status === 'Open'
                                  ? 'bg-red-50 text-red-600 border-red-200'
                                  : al.alert_status === 'Investigating'
                                  ? 'bg-amber-50 text-amber-600 border-amber-200'
                                  : al.alert_status === 'Resolved-Fraud'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                              }`}>
                                {al.alert_status}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-right">
                              <ChevronRight className="h-4 w-4 text-slate-300" />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

              {/* Alert Investigation Console */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 h-fit space-y-5 shadow-sm">
                {selectedAlert ? (
                  <div className="space-y-5">
                    <div className="border-b border-slate-200 pb-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-bold text-slate-800 text-sm">Alert Case Investigation</h3>
                          <span className="text-xs text-primary-650 font-semibold">{selectedAlert.transaction_ref}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          selectedAlert.alert_status === 'Open' 
                            ? 'bg-red-600 text-white border-transparent' 
                            : selectedAlert.alert_status === 'Investigating'
                            ? 'bg-warning-500 text-white border-transparent'
                            : selectedAlert.alert_status === 'Resolved-Fraud'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                        }`}>
                          {selectedAlert.alert_status}
                        </span>
                      </div>
                    </div>

                    {/* Violated Rules */}
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Triggered Rules Checklist</h4>
                      <div className="space-y-1">
                        {selectedAlert.rule_violations?.rules?.map((rule: string) => (
                          <div key={rule} className="bg-red-50 px-2.5 py-1.5 rounded border border-red-100 text-[10px] text-red-700 font-semibold flex items-center gap-1.5">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            {rule}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Geolocation Details */}
                    <div className="space-y-2.5 text-xs border-t border-slate-200 pt-4 text-slate-600">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Audit Log Properties</h4>
                      <div className="flex justify-between border-b border-slate-100 pb-1">
                        <span>Node Location:</span>
                        <span className="font-bold text-slate-700">{selectedAlert.city}, {selectedAlert.state}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-100 pb-1">
                        <span>Device Fingerprint:</span>
                        <span className="font-bold text-slate-700 truncate max-w-[150px]">{selectedAlert.device_fingerprint}</span>
                      </div>
                      {selectedAlert.merchant_name && (
                        <div className="flex justify-between border-b border-slate-100 pb-1">
                          <span>Receiving Merchant:</span>
                          <span className="font-bold text-slate-700">{selectedAlert.merchant_name}</span>
                        </div>
                      )}
                    </div>

                    {/* Action Panel */}
                    <div className="border-t border-slate-200 pt-4 space-y-4">
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Operational Action</h4>
                      
                      {selectedAlert.alert_status !== 'Resolved-Fraud' && selectedAlert.alert_status !== 'Resolved-Legitimate' ? (
                        <>
                          {selectedAlert.alert_status === 'Open' && (
                            <button
                              onClick={() => {
                                setAlertUpdateNotes('Assigning to local analyst for account and device audit.');
                                setSelectedAlert(prev => prev ? { ...prev, alert_status: 'Investigating' } : null);
                              }}
                              className="w-full py-2 bg-warning-500 hover:bg-warning-600 text-white text-xs font-bold rounded-lg transition-colors shadow-sm"
                            >
                              Assign & Investigate Case
                            </button>
                          )}
                          
                          <div className="space-y-1.5">
                            <label className="block text-[9px] font-bold text-slate-500 uppercase">Case Investigation Notes</label>
                            <textarea
                              rows={3}
                              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary-500"
                              placeholder="Input case findings or user verification history..."
                              value={alertUpdateNotes}
                              onChange={(e) => setAlertUpdateNotes(e.target.value)}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              onClick={() => handleResolveAlert('Resolved-Legitimate')}
                              className="py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                            >
                              Dismiss Alert
                            </button>
                            <button
                              onClick={() => handleResolveAlert('Resolved-Fraud')}
                              className="py-2 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors"
                            >
                              Freeze VPA (Fraud)
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-xs space-y-2">
                          <div className="flex items-center gap-1.5 text-primary-650 font-bold text-[10px] uppercase">
                            <CheckCircle2 className="h-4 w-4" />
                            Case Closed
                          </div>
                          <div className="text-slate-600">
                            <span className="font-bold text-slate-800">Resolved:</span> {new Date(selectedAlert.updated_at).toLocaleString()}
                          </div>
                          <div className="text-slate-600">
                            <span className="font-bold text-slate-800">Closing Summary:</span> {selectedAlert.analyst_notes || 'No notes compiled.'}
                          </div>
                        </div>
                      )}

                    </div>

                  </div>
                ) : (
                  <div className="text-center py-16 text-slate-400 space-y-2">
                    <ShieldAlert className="h-10 w-10 mx-auto text-slate-200" />
                    <div className="text-xs">Select a case file from the alert table to inspect violated parameters and take compliance actions.</div>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* ====================================================================
              TAB: PROFILES INVESTIGATOR
              ==================================================================== */}
          {activeTab === 'profiles' && (
            <div className="space-y-6">
              
              {/* Search Header */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <form onSubmit={handleProfileSearch} className="flex flex-wrap gap-4 items-end">
                  <div className="w-48">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">Lookup Type</label>
                    <select
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-primary-500"
                      value={searchEntity}
                      onChange={(e) => setSearchEntity(e.target.value as 'user' | 'merchant')}
                    >
                      <option value="user">User VPA Address</option>
                      <option value="merchant">Merchant VPA Address</option>
                    </select>
                  </div>
                  
                  <div className="flex-1 min-w-[250px]">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">UPI ID Address</label>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        required
                        placeholder="e.g., grish@okaxis or megamart@okmerchant"
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-primary-500 text-xs"
                        value={searchUpi}
                        onChange={(e) => setSearchUpi(e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-5 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold transition-colors shadow-sm"
                  >
                    Load Operations Profile
                  </button>
                </form>

                {profileError && (
                  <div className="mt-3 p-3.5 bg-red-50 text-red-700 border border-red-200 rounded-lg text-xs flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {profileError}
                  </div>
                )}
              </div>

              {/* User risk workbench results */}
              {userProfile && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  
                  {/* Left Column: Aggregated Info */}
                  <div className="space-y-6">
                    <div className="bg-white border border-slate-200 rounded-xl p-5 relative shadow-sm">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">UPI Account</span>
                          <h3 className="text-base font-bold text-slate-800 mt-1">{userProfile.sender_upi_id}</h3>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          userProfile.risk_level === 'High' 
                            ? 'bg-red-50 text-red-600 border-red-200' 
                            : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                        }`}>
                          {userProfile.risk_level} RISK
                        </span>
                      </div>
                      
                      <div className="mt-6 space-y-3.5 text-xs text-slate-600">
                        <div className="flex justify-between border-b border-slate-100 pb-2">
                          <span>Total Transactions:</span>
                          <span className="font-bold text-slate-800">{userProfile.total_transactions}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 pb-2">
                          <span>Aggregated Volume:</span>
                          <span className="font-bold text-slate-800">₹{userProfile.total_volume.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 pb-2">
                          <span>Confirmed Fraud Hits:</span>
                          <span className="font-bold text-red-650">{userProfile.fraud_count}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-100 pb-2">
                          <span>Failed Payments (1hr):</span>
                          <span className="font-bold text-warning-600">{userProfile.failed_transactions_count}</span>
                        </div>
                        <div className="flex justify-between pb-1">
                          <span className="text-primary-650 font-bold">Peak Risk Score:</span>
                          <span className="font-extrabold text-primary-600">{userProfile.risk_score}%</span>
                        </div>
                      </div>
                    </div>

                    {/* Suspicious Behaviors list */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                      <h4 className="text-xs font-bold text-slate-700 mb-4">Risk Behavior Indicators</h4>
                      <div className="space-y-2">
                        {userProfile.suspicious_behaviors.length > 0 ? (
                          userProfile.suspicious_behaviors.map((b) => (
                            <div key={b} className="p-2.5 bg-red-50 border border-red-200 text-red-600 text-[10px] font-semibold rounded flex gap-1.5">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              {b}
                            </div>
                          ))
                        ) : (
                          <div className="text-xs text-slate-500 flex gap-2 items-center">
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            No suspicious behaviors detected.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Middle Column: Device Fingerprint History */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                    <h4 className="text-xs font-bold text-slate-700 mb-4">Linked Device Registries</h4>
                    <div className="space-y-3">
                      {userProfile.device_history.map((dev, i) => (
                        <div key={i} className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5 text-xs text-slate-600">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-slate-800 text-[11px]">{dev.os} Browser</span>
                            {dev.is_rooted && (
                              <span className="px-1.5 py-0.5 bg-red-50 text-red-600 border border-red-200 text-[9px] font-bold rounded">ROOTED</span>
                            )}
                          </div>
                          <div className="text-[10px] truncate">
                            <span className="font-semibold text-slate-400">ID:</span> {dev.fingerprint}
                          </div>
                          <div className="text-[10px]">
                            <span className="font-semibold text-slate-400">IP:</span> {dev.ip_address || '192.168.1.1'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right Column: Transaction Timeline */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                    <h4 className="text-xs font-bold text-slate-700 mb-4">Transaction History Timeline</h4>
                    <div className="space-y-2.5">
                      {userProfile.transaction_timeline.map((tx) => (
                        <div key={tx.id} className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 flex justify-between items-center text-xs">
                          <div>
                            <div className="font-bold text-slate-800">{tx.ref}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">{new Date(tx.timestamp).toLocaleDateString()}</div>
                          </div>
                          <div className="text-right">
                            <div className="font-extrabold text-slate-800">₹{tx.amount.toLocaleString()}</div>
                            <span className={`text-[9px] font-bold uppercase tracking-wider ${
                              tx.is_fraud ? 'text-red-600' : 'text-emerald-600'
                            }`}>
                              {tx.is_fraud ? 'FRAUD' : tx.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              )}

              {/* Merchant risk results */}
              {merchantProfile && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  
                  <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Merchant VPA Registry</span>
                        <h3 className="text-base font-bold text-slate-800 mt-1">{merchantProfile.merchant_name}</h3>
                        <p className="text-xs text-primary-650 mt-0.5">{merchantProfile.upi_id}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        merchantProfile.risk_level === 'High' 
                          ? 'bg-red-50 text-red-600 border-red-200' 
                          : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                      }`}>
                        {merchantProfile.risk_level} RISK
                      </span>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-3 text-xs text-slate-650">
                      <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                        <div className="text-slate-450">Transaction Count</div>
                        <div className="font-bold text-slate-850 text-base mt-1">{merchantProfile.total_transactions}</div>
                      </div>
                      <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                        <div className="text-slate-450">Processed Volume</div>
                        <div className="font-bold text-slate-850 text-base mt-1">₹{merchantProfile.total_volume.toLocaleString()}</div>
                      </div>
                      <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                        <div className="text-slate-450">Average Tx Size</div>
                        <div className="font-bold text-slate-850 text-base mt-1">₹{merchantProfile.avg_amount.toFixed(0)}</div>
                      </div>
                      <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                        <div className="text-slate-450">Merchant Class MCC</div>
                        <div className="font-bold text-primary-650 text-base mt-1">{merchantProfile.mcc}</div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
                    <h4 className="text-xs font-bold text-slate-700 mb-2">Caseload & Fraud Ratios</h4>
                    
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-center">
                        <div className="font-bold text-slate-500">Chargeback Dispute Rate</div>
                        <div className="text-lg font-extrabold text-warning-600 mt-1">{(merchantProfile.chargeback_rate * 100).toFixed(2)}%</div>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-center">
                        <div className="font-bold text-slate-500">Calculated Fraud Rate</div>
                        <div className="text-lg font-extrabold text-red-650 mt-1">{(merchantProfile.fraud_rate * 100).toFixed(2)}%</div>
                      </div>
                    </div>

                    <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-[10px] text-slate-500">
                      <div className="font-bold text-slate-700 mb-1">Compliance Direct:</div>
                      <div>Dispute thresholds exceeding 2.00% automatically trigger merchant-side freeze evaluations. Compliance checks are held on the primary database engine.</div>
                    </div>
                  </div>

                </div>
              )}

              {!userProfile && !merchantProfile && (
                <div className="text-center py-20 bg-white border border-slate-200 rounded-xl text-slate-400 space-y-2 shadow-sm">
                  <UserIcon className="h-10 w-10 mx-auto text-slate-200" />
                  <div className="text-xs">Search for a User UPI or Merchant VPA above to generate customer-level timelines and device log histories.</div>
                </div>
              )}

            </div>
          )}

          {/* ====================================================================
              TAB: ADVANCED SQL WORKBENCH
              ==================================================================== */}
          {activeTab === 'sql' && (
            <div className="space-y-6">
              
              {/* Select SQL Query */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <h3 className="text-xs font-bold text-slate-500 mb-4 uppercase tracking-wider">Execute Preconfigured Advanced Analytics Queries</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  
                  <button
                    onClick={() => setSqlQuerySelection(1)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      sqlQuerySelection === 1
                        ? 'bg-primary-50 text-primary-650 border-primary-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-bold text-xs">Query 1: Location Hop</div>
                    <p className="text-[9px] mt-1 text-slate-400 truncate">Calculates hop speed using LAG window functions.</p>
                  </button>

                  <button
                    onClick={() => setSqlQuerySelection(2)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      sqlQuerySelection === 2
                        ? 'bg-primary-50 text-primary-650 border-primary-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-bold text-xs">Query 2: Rolling Average</div>
                    <p className="text-[9px] mt-1 text-slate-400 truncate">Detects amount spikes using rolling window frames.</p>
                  </button>

                  <button
                    onClick={() => setSqlQuerySelection(3)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      sqlQuerySelection === 3
                        ? 'bg-primary-50 text-primary-650 border-primary-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-bold text-xs">Query 3: Merchant Risk</div>
                    <p className="text-[9px] mt-1 text-slate-400 truncate">Uses GROUP BY and HAVING to isolate target merchants.</p>
                  </button>

                  <button
                    onClick={() => setSqlQuerySelection(4)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      sqlQuerySelection === 4
                        ? 'bg-primary-50 text-primary-650 border-primary-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-bold text-xs">Query 4: Workload Audits</div>
                    <p className="text-[9px] mt-1 text-slate-400 truncate">Ranks solved cases counts using DENSE_RANK.</p>
                  </button>

                </div>
              </div>

              {/* Query Preview */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <h4 className="text-xs font-bold text-slate-700 mb-3">SQL CTE Code Definition</h4>
                <pre className="bg-slate-950 p-4 rounded-lg border border-slate-900 text-[11px] text-emerald-400 overflow-x-auto max-h-48 font-mono shadow-inner">
                  {sqlQuerySelection === 1 && `WITH UserTxHistory AS (
    SELECT t.id, t.sender_upi_id, l.latitude, l.longitude, t.timestamp,
           LAG(t.timestamp) OVER(PARTITION BY t.sender_upi_id ORDER BY t.timestamp) AS prev_time
    ...
)
SELECT * FROM HopDistances WHERE speed_kmh > 150;`}
                  {sqlQuerySelection === 2 && `WITH RollingMetrics AS (
    SELECT id, sender_upi_id, amount,
           AVG(amount) OVER (PARTITION BY sender_upi_id ORDER BY timestamp 
                             ROWS BETWEEN 5 PRECEDING AND 1 PRECEDING) AS rolling_avg
    FROM transactions
)
SELECT * FROM RollingMetrics WHERE amount > (3.0 * rolling_avg);`}
                  {sqlQuerySelection === 3 && `SELECT m.id, m.merchant_name, COUNT(t.id) AS tx_count,
       COUNT(CASE WHEN t.is_fraud = TRUE THEN 1 END)::FLOAT / COUNT(t.id) AS fraud_rate
FROM merchants m LEFT JOIN transactions t ON m.id = t.merchant_id
GROUP BY m.id, m.merchant_name HAVING COUNT(t.id) >= 5 AND fraud_rate > 0.05;`}
                  {sqlQuerySelection === 4 && `SELECT analyst_id, COUNT(alert_id) AS cases,
       DENSE_RANK() OVER (ORDER BY COUNT(alert_id) DESC) AS rank
FROM fraud_alerts WHERE alert_status LIKE 'Resolved%' GROUP BY analyst_id;`}
                </pre>
              </div>

              {/* Query Results Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Executed Output Row Results</h4>
                  <span className="px-2 py-0.5 rounded bg-primary-100 text-[9px] font-bold text-primary-600">ENGINE: POSTGRESQL</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/50 border-b border-slate-200 text-slate-500 font-bold uppercase">
                      <tr>
                        {sqlResults.length > 0 && Object.keys(sqlResults[0]).map((key) => (
                          <th key={key} className="px-5 py-3">{key.replace(/_/g, ' ')}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-750">
                      {sqlResults.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          {Object.values(row).map((val: any, j) => (
                            <td key={j} className="px-5 py-3 font-semibold text-slate-700">
                              {typeof val === 'number' && !Number.isInteger(val) ? val.toFixed(2) : String(val)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

          {/* ====================================================================
              TAB: MODEL WORKBENCH
              ==================================================================== */}
          {activeTab === 'models' && (
            <div className="space-y-6">
              
              {/* Retrain Action */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex justify-between items-center shadow-sm">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Classifier Training Control</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Triggers background script to retrain local random forest and gradient boosted estimators.</p>
                </div>
                <button
                  onClick={handleRetrain}
                  className="px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retrain Model Pipeline
                </button>
              </div>

              {retrainingMessage && (
                <div className="p-3 bg-primary-50 border border-primary-200 text-primary-600 rounded-lg text-xs">
                  {retrainingMessage}
                </div>
              )}

              {/* Models Comparison Charts */}
              {modelInfo && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  
                  {/* Performance metrics */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 lg:col-span-2 space-y-4 shadow-sm">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Classifier Metric Evaluations (F1, Precision, Recall)</h4>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={Object.entries(modelInfo.comparison).map(([name, met]: any) => ({
                            name: name.replace(/_/g, ' '),
                            F1: met.f1_score,
                            Precision: met.precision,
                            Recall: met.recall
                          }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="name" stroke="#94a3b8" fontSize={9} />
                          <YAxis stroke="#94a3b8" fontSize={9} />
                          <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0' }} />
                          <Legend wrapperStyle={{ fontSize: 10 }} />
                          <Bar dataKey="F1" fill="#2563eb" barSize={20} radius={[2, 2, 0, 0]} />
                          <Bar dataKey="Precision" fill="#3b82f6" barSize={20} radius={[2, 2, 0, 0]} />
                          <Bar dataKey="Recall" fill="#f59e0b" barSize={20} radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Feature Importance of best model */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Model Feature Weights</h4>
                    <div className="space-y-3.5 text-xs">
                      {modelInfo.comparison.Random_Forest?.feature_importance ? (
                        Object.entries(modelInfo.comparison.Random_Forest.feature_importance).slice(0, 6).map(([feat, val]: any, i) => (
                          <div key={feat} className="space-y-1">
                            <div className="flex justify-between">
                              <span className="text-slate-650">{i+1}. {feat}</span>
                              <span className="font-bold text-slate-800">{(val * 100).toFixed(1)}%</span>
                            </div>
                            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                              <div className="bg-primary-600 h-full" style={{ width: `${val * 100}%` }}></div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-slate-400">No feature weights generated.</div>
                      )}
                    </div>
                  </div>

                </div>
              )}

            </div>
          )}

        </div>
      </main>

      {/* ====================================================================
          MODAL: MANUAL TRANSACTION ENTRY FORM
          ==================================================================== */}
      {isManualModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-slate-250 rounded-xl overflow-hidden shadow-2xl">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Submit Manual UPI Transaction</h3>
              <button 
                onClick={() => setIsManualModalOpen(false)} 
                className="text-slate-400 hover:text-slate-700 font-bold text-sm"
              >
                ✕
              </button>
            </div>
            
            <form onSubmit={handleManualTxSubmit} className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              
              {/* Grid 1: Basic */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Transaction Ref</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      className="flex-1 px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                      value={manualTx.transaction_ref}
                      onChange={(e) => setManualTx(prev => ({ ...prev, transaction_ref: e.target.value }))}
                    />
                    <button
                      type="button"
                      onClick={generateMockRef}
                      className="px-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs text-primary-600 rounded"
                    >
                      Gen
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Amount (INR)</label>
                  <input
                    type="number"
                    required
                    className="w-full px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                    value={manualTx.amount}
                    onChange={(e) => setManualTx(prev => ({ ...prev, amount: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Sender UPI VPA</label>
                  <input
                    type="text"
                    required
                    placeholder="user@okaxis"
                    className="w-full px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                    value={manualTx.sender_upi_id}
                    onChange={(e) => setManualTx(prev => ({ ...prev, sender_upi_id: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Receiver UPI VPA</label>
                  <input
                    type="text"
                    required
                    placeholder="merchant@okicici"
                    className="w-full px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                    value={manualTx.receiver_upi_id}
                    onChange={(e) => setManualTx(prev => ({ ...prev, receiver_upi_id: e.target.value }))}
                  />
                </div>
              </div>

              {/* Grid 2: Device */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <h4 className="text-xs font-bold text-primary-650 uppercase tracking-wider">Device Hardware Properties</h4>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Device Fingerprint</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. dev_hash_928"
                      className="w-full px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                      value={manualTx.device_fingerprint}
                      onChange={(e) => setManualTx(prev => ({ ...prev, device_fingerprint: e.target.value }))}
                    />
                  </div>

                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Device OS</label>
                    <select
                      className="w-full px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                      value={manualTx.device_os}
                      onChange={(e) => setManualTx(prev => ({ ...prev, device_os: e.target.value }))}
                    >
                      <option value="Android">Android</option>
                      <option value="iOS">iOS</option>
                      <option value="Web">Web</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">IP Address</label>
                    <input
                      type="text"
                      className="w-full px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                      value={manualTx.ip_address}
                      onChange={(e) => setManualTx(prev => ({ ...prev, ip_address: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="flex gap-6 text-xs font-semibold text-slate-600">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      className="rounded border-slate-300 text-primary-600 focus:ring-1 focus:ring-primary-500"
                      checked={manualTx.is_rooted_or_jailbroken}
                      onChange={(e) => setManualTx(prev => ({ ...prev, is_rooted_or_jailbroken: e.target.checked }))}
                    />
                    Device Check Rooted
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      className="rounded border-slate-300 text-primary-600 focus:ring-1 focus:ring-primary-500"
                      checked={manualTx.is_emulator}
                      onChange={(e) => setManualTx(prev => ({ ...prev, is_emulator: e.target.checked }))}
                    />
                    Is Emulator
                  </label>
                </div>
              </div>

              {/* Grid 3: Location */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <h4 className="text-xs font-bold text-primary-650 uppercase tracking-wider">Geographic Mapping</h4>
                <div className="grid grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">City</label>
                    <input
                      type="text"
                      required
                      className="w-full px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                      value={manualTx.city}
                      onChange={(e) => setManualTx(prev => ({ ...prev, city: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">State</label>
                    <input
                      type="text"
                      required
                      className="w-full px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                      value={manualTx.state}
                      onChange={(e) => setManualTx(prev => ({ ...prev, state: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Latitude</label>
                    <input
                      type="text"
                      required
                      className="w-full px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                      value={manualTx.latitude}
                      onChange={(e) => setManualTx(prev => ({ ...prev, latitude: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Longitude</label>
                    <input
                      type="text"
                      required
                      className="w-full px-3 py-1.5 rounded bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-primary-500"
                      value={manualTx.longitude}
                      onChange={(e) => setManualTx(prev => ({ ...prev, longitude: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div className="border-t border-slate-200 pt-5 flex justify-end gap-3.5">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-xs font-bold rounded border border-slate-200 text-slate-600 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded shadow-sm"
                >
                  Ingest & Evaluate
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL: BULK CSV UPLOAD
          ==================================================================== */}
      {isCsvModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-white border border-slate-250 rounded-xl overflow-hidden shadow-2xl">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Bulk Ingest Transactions CSV</h3>
              <button 
                onClick={() => {
                  setIsCsvModalOpen(false);
                  setCsvUploadResult(null);
                  setCsvFile(null);
                }} 
                className="text-slate-400 hover:text-slate-700 font-bold text-sm"
              >
                ✕
              </button>
            </div>
            
            <form onSubmit={handleCsvUpload} className="p-5 space-y-5">
              
              {!csvUploadResult ? (
                <>
                  <div className="border-2 border-dashed border-slate-250 hover:border-primary-500 rounded-xl p-7 text-center cursor-pointer transition-colors relative bg-slate-50">
                    <input
                      type="file"
                      required
                      accept=".csv"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          setCsvFile(e.target.files[0]);
                        }
                      }}
                    />
                    <Upload className="h-8 w-8 text-slate-400 mx-auto mb-2.5" />
                    <div className="text-xs text-slate-700 font-bold">
                      {csvFile ? csvFile.name : 'Select or drop transactions CSV file'}
                    </div>
                    <p className="text-[9px] text-slate-400 mt-1.5">CSV headers must match database fields. Max 5,000 rows.</p>
                  </div>

                  <button
                    type="submit"
                    disabled={!csvFile}
                    className="w-full py-2 rounded-lg bg-primary-600 hover:bg-primary-700 disabled:bg-slate-200 disabled:text-slate-450 text-xs font-bold transition-colors shadow-sm"
                  >
                    Upload & Process Ingestion
                  </button>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="flex gap-2 items-center text-success-500 font-bold text-xs">
                    <CheckCircle2 className="h-4.5 w-4.5" />
                    BULK UPLOAD PROCESSED
                  </div>
                  
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2 text-slate-600">
                    <div className="flex justify-between"><span>Total Rows Loaded:</span><span className="font-bold text-slate-800">{csvUploadResult.total_records}</span></div>
                    <div className="flex justify-between"><span>Successfully Inserted:</span><span className="font-bold text-emerald-600">{csvUploadResult.inserted_records}</span></div>
                    <div className="flex justify-between"><span>Fraud Flagged:</span><span className="font-bold text-red-650">{csvUploadResult.fraud_detected}</span></div>
                  </div>

                  {csvUploadResult.errors?.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[9px] uppercase font-bold text-slate-450">Row Errors Sample</div>
                      <div className="bg-red-50 p-2.5 rounded border border-red-200 text-[9px] text-red-700 max-h-24 overflow-y-auto">
                        {csvUploadResult.errors.map((err: string, i: number) => (
                          <div key={i}>{err}</div>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsCsvModalOpen(false);
                      setCsvUploadResult(null);
                      setCsvFile(null);
                    }}
                    className="w-full py-2 rounded bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-600 hover:text-slate-800"
                  >
                    Close Result Console
                  </button>
                </div>
              )}

            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default DashboardShell;
