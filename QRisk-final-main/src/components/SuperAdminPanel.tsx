import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getSafeDomains } from '../utils/threatAnalysis';
import { notifyDbUpdate, DB_UPDATE_EVENT } from '../utils/dbEvents';
import { 
  BarChart3, ShieldAlert, ShieldCheck, ListFilter, Users, 
  Trash2, Plus, Search, LogOut, ArrowLeft, Cpu, Activity, RefreshCw, UserMinus, ShieldAlert as BlockIcon, ShieldCheck as UnblockIcon, AlertOctagon
} from 'lucide-react';
import { ScanResult, User, UserRole, ThreatLevel } from '../types';

interface ReportedQR {
  id: string;
  url: string;
  reportedBy: string;
  reporterEmail?: string;
  reporterName?: string;
  timestamp: string;
  status: 'pending' | 'approved' | 'rejected';
  reportReason?: string;
  comments?: string;
  threatLevel?: ThreatLevel;
  riskScore?: number;
  reasons?: string[];
}

interface GroupedReport {
  url: string;
  reportCount: number;
  uniqueReportersCount: number;
  status: 'pending' | 'approved' | 'rejected';
  reports: ReportedQR[];
}

export const SuperAdminPanel: React.FC = () => {
  const { logout, user, updateUserRole, deleteUser } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'reports' | 'whitelist' | 'blacklist' | 'logs'>('overview');
  
  const [users, setUsers] = useState<User[]>([]);
  const [whitelist, setWhitelist] = useState<string[]>([]);
  const [newDomain, setNewDomain] = useState('');
  const [scanLogs, setScanLogs] = useState<ScanResult[]>([]);
  const [reportedQRs, setReportedQRs] = useState<ReportedQR[]>([]);
  const [maliciousDB, setMaliciousDB] = useState<any[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<GroupedReport | null>(null);
  
  const [newMaliciousUrl, setNewMaliciousUrl] = useState('');
  const [newMaliciousCategory, setNewMaliciousCategory] = useState('Phishing / Scam');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<string>('most-reported');
  const [activeConfirmation, setActiveConfirmation] = useState<{
    type: 'approve' | 'reject' | 'delete';
    url: string;
    threatCategory?: string;
  } | null>(null);

  const loadData = () => {
    // Load Whitelist
    setWhitelist(getSafeDomains());
    
    // Load Logs
    const savedScansRaw = localStorage.getItem('qrisk-scans');
    if (savedScansRaw) {
      try {
        const parsed = JSON.parse(savedScansRaw);
        const converted = parsed.map((item: any) => ({
          ...item.scanResult,
          timestamp: new Date(item.timestamp)
        }));
        setScanLogs(converted);
      } catch {
        setScanLogs([]);
      }
    } else {
      setScanLogs([]);
    }

    // Load Users
    const savedUsers = localStorage.getItem('qrisk-users');
    setUsers(savedUsers ? JSON.parse(savedUsers) : []);

    // Load Reported QRs
    const savedReports = localStorage.getItem('qrisk-reported-qrs');
    setReportedQRs(savedReports ? JSON.parse(savedReports) : []);

    // Load Malicious DB
    const savedMalicious = localStorage.getItem('qrisk-malicious-database');
    setMaliciousDB(savedMalicious ? JSON.parse(savedMalicious) : []);
  };

  useEffect(() => {
    loadData();
    
    // Database sync
    const interval = setInterval(() => {
      loadData();
    }, 3000);

    // Sync when storage is updated in ANOTHER tab/window (native event)
    const handleStorageChange = (e: StorageEvent) => {
      if (
        e.key === 'qrisk-users' ||
        e.key === 'qrisk-reported-qrs' ||
        e.key === 'qrisk-malicious-database' ||
        e.key === 'qrisk-scans'
      ) {
        loadData();
      }
    };
    window.addEventListener('storage', handleStorageChange);

    // Sync when storage is updated in the SAME tab (custom event)
    const handleDbUpdate = () => loadData();
    window.addEventListener(DB_UPDATE_EVENT, handleDbUpdate);

    // Handle Escape key to cancel modals
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveConfirmation(null);
        setSelectedGroup(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener(DB_UPDATE_EVENT, handleDbUpdate);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleAddDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDomain = newDomain.trim().toLowerCase();
    if (!cleanDomain) return;

    if (whitelist.includes(cleanDomain)) {
      alert('Domain is already whitelisted.');
      return;
    }

    const updated = [...whitelist, cleanDomain];
    setWhitelist(updated);
    localStorage.setItem('qrisk-whitelist', JSON.stringify(updated));
    notifyDbUpdate('qrisk-whitelist');
    setNewDomain('');
  };

  const handleRemoveDomain = (domainToRemove: string) => {
    const updated = whitelist.filter(d => d !== domainToRemove);
    setWhitelist(updated);
    localStorage.setItem('qrisk-whitelist', JSON.stringify(updated));
    notifyDbUpdate('qrisk-whitelist');
  };

  const handleRoleChange = (email: string, role: UserRole) => {
    updateUserRole(email, role);
    setTimeout(loadData, 50);
  };

  const handleDeleteUser = (email: string) => {
    if (email.toLowerCase() === user?.email.toLowerCase()) {
      alert('You cannot delete your own active account!');
      return;
    }
    if (window.confirm(`Are you sure you want to permanently delete user account: ${email}?`)) {
      deleteUser(email);
      setTimeout(loadData, 50);
    }
  };

  const handleToggleBlock = (email: string) => {
    if (email.toLowerCase() === user?.email.toLowerCase()) {
      alert('You cannot block your own active account!');
      return;
    }
    
    const dbRaw = localStorage.getItem('qrisk-users');
    if (!dbRaw) return;
    const db: User[] = JSON.parse(dbRaw);
    const idx = db.findIndex(u => u.email.toLowerCase() === email.toLowerCase());
    
    if (idx !== -1) {
      db[idx].status = db[idx].status === 'blocked' ? 'active' : 'blocked';
      localStorage.setItem('qrisk-users', JSON.stringify(db));
      notifyDbUpdate('qrisk-users');
      loadData();
    }
  };

  const handleClearLogs = () => {
    if (window.confirm('Clear all system audit logs?')) {
      localStorage.removeItem('qrisk-scans');
      setScanLogs([]);
    }
  };

  // Grouped QR Handlers
  const handleAcceptGroup = (url: string, threatCategory?: string) => {
    const updatedReports = reportedQRs.map(r => 
      r.url.trim().toLowerCase() === url.trim().toLowerCase() 
        ? { ...r, status: 'approved' as const } 
        : r
    );
    setReportedQRs(updatedReports);
    localStorage.setItem('qrisk-reported-qrs', JSON.stringify(updatedReports));
    notifyDbUpdate('qrisk-reported-qrs');

    const dbRaw = localStorage.getItem('qrisk-malicious-database');
    const db = dbRaw ? JSON.parse(dbRaw) : [];
    if (!db.some((item: any) => item.qrContent.trim().toLowerCase() === url.trim().toLowerCase())) {
      const newEntry = {
        qrContent: url,
        threatCategory: threatCategory || 'Phishing / Scam',
        verificationDate: new Date().toISOString(),
        verifiedByAdmin: user?.email || 'superadmin@qrisk.com'
      };
      const updatedDB = [...db, newEntry];
      localStorage.setItem('qrisk-malicious-database', JSON.stringify(updatedDB));
      setMaliciousDB(updatedDB);
      notifyDbUpdate('qrisk-malicious-database');
    }
  };

  const handleRejectGroup = (url: string) => {
    const updatedReports = reportedQRs.map(r => 
      r.url.trim().toLowerCase() === url.trim().toLowerCase() 
        ? { ...r, status: 'rejected' as const } 
        : r
    );
    setReportedQRs(updatedReports);
    localStorage.setItem('qrisk-reported-qrs', JSON.stringify(updatedReports));
    notifyDbUpdate('qrisk-reported-qrs');
  };

  const handleDeleteGroup = (url: string) => {
    const updatedReports = reportedQRs.filter(r => 
      r.url.trim().toLowerCase() !== url.trim().toLowerCase()
    );
    setReportedQRs(updatedReports);
    localStorage.setItem('qrisk-reported-qrs', JSON.stringify(updatedReports));
    notifyDbUpdate('qrisk-reported-qrs');
  };

  const confirmAction = () => {
    if (!activeConfirmation) return;
    const { type, url, threatCategory } = activeConfirmation;
    if (type === 'approve') {
      handleAcceptGroup(url, threatCategory);
      alert('Report approved! URL has been added to the Malicious QR Database and blocked globally.');
    } else if (type === 'reject') {
      handleRejectGroup(url);
      alert('Report rejected.');
    } else if (type === 'delete') {
      handleDeleteGroup(url);
      alert('Report and associated logs permanently deleted.');
    }
    
    // Auto-update SelectedGroup details if open
    if (selectedGroup && selectedGroup.url.trim().toLowerCase() === url.trim().toLowerCase()) {
      if (type === 'delete') {
        setSelectedGroup(null);
      } else {
        const nextStatus = type === 'approve' ? ('approved' as const) : ('rejected' as const);
        setSelectedGroup(prev => {
          if (!prev) return null;
          return {
            ...prev,
            status: nextStatus,
            reports: prev.reports.map(r => ({ ...r, status: nextStatus }))
          };
        });
      }
    }
    
    setActiveConfirmation(null);
  };

  const handleAddMalicious = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = newMaliciousUrl.trim();
    if (!cleanUrl) return;

    if (maliciousDB.some(item => item.qrContent.trim().toLowerCase() === cleanUrl.toLowerCase())) {
      alert('URL is already in the Malicious QR Database.');
      return;
    }

    const newEntry = {
      qrContent: cleanUrl,
      threatCategory: newMaliciousCategory,
      verificationDate: new Date().toISOString(),
      verifiedByAdmin: user?.email || 'superadmin@qrisk.com'
    };

    const updated = [...maliciousDB, newEntry];
    setMaliciousDB(updated);
    localStorage.setItem('qrisk-malicious-database', JSON.stringify(updated));
    notifyDbUpdate('qrisk-malicious-database');
    setNewMaliciousUrl('');
    alert('URL manually blacklisted.');
  };

  const handleRemoveMalicious = (urlToRemove: string) => {
    if (confirm(`Remove ${urlToRemove} from the Malicious QR Database?`)) {
      const updated = maliciousDB.filter(item => item.qrContent !== urlToRemove);
      setMaliciousDB(updated);
      localStorage.setItem('qrisk-malicious-database', JSON.stringify(updated));
      notifyDbUpdate('qrisk-malicious-database');
    }
  };

  // Grouped Reports calculation
  const groupedReports = React.useMemo(() => {
    const groupsMap = new Map<string, ReportedQR[]>();
    
    reportedQRs.forEach(r => {
      const key = (r.url || '').trim().toLowerCase();
      if (!key) return;
      const existing = groupsMap.get(key) || [];
      existing.push(r);
      groupsMap.set(key, existing);
    });

    const list: GroupedReport[] = [];
    groupsMap.forEach((reports, key) => {
      const displayUrl = reports[0].url;

      let status: 'pending' | 'approved' | 'rejected' = 'rejected';
      if (reports.some(r => r.status === 'approved')) {
        status = 'approved';
      } else if (reports.some(r => r.status === 'pending')) {
        status = 'pending';
      }

      const uniqueEmails = new Set(reports.map(r => (r.reportedBy || r.reporterEmail || '').trim().toLowerCase()));
      const uniqueReportersCount = uniqueEmails.size;

      list.push({
        url: displayUrl,
        reportCount: reports.length,
        uniqueReportersCount,
        status,
        reports
      });
    });

    return list;
  }, [reportedQRs]);

  const filteredGroups = React.useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return groupedReports;

    return groupedReports.filter(group => {
      if (group.url.toLowerCase().includes(query)) return true;
      return group.reports.some(r => 
        (r.reporterName || '').toLowerCase().includes(query) ||
        (r.reportedBy || r.reporterEmail || '').toLowerCase().includes(query) ||
        (r.reportReason || '').toLowerCase().includes(query)
      );
    });
  }, [groupedReports, searchQuery]);

  const sortedGroups = React.useMemo(() => {
    const getGroupNewestTimestamp = (g: GroupedReport) => {
      if (g.reports.length === 0) return 0;
      return Math.max(...g.reports.map(r => new Date(r.timestamp).getTime()));
    };

    return [...filteredGroups].sort((a, b) => {
      switch (sortBy) {
        case 'most-reported':
          return b.reportCount - a.reportCount;
        case 'least-reported':
          return a.reportCount - b.reportCount;
        case 'newest':
          return getGroupNewestTimestamp(b) - getGroupNewestTimestamp(a);
        case 'oldest':
          return getGroupNewestTimestamp(a) - getGroupNewestTimestamp(b);
        case 'pending-first':
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (a.status !== 'pending' && b.status === 'pending') return 1;
          return 0;
        case 'approved-first':
          if (a.status === 'approved' && b.status !== 'approved') return -1;
          if (a.status !== 'approved' && b.status === 'approved') return 1;
          return 0;
        case 'rejected-first':
          if (a.status === 'rejected' && b.status !== 'rejected') return -1;
          if (a.status !== 'rejected' && b.status === 'rejected') return 1;
          return 0;
        default:
          return 0;
      }
    });
  }, [filteredGroups, sortBy]);

  // Stats calculation
  const filteredUsers = users.filter(u => 
    (u.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (u.email || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredLogs = scanLogs.filter(log => 
    log.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    log.threatAnalysis.level.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getBadgeColor = (level: ThreatLevel) => {
    switch (level) {
      case 'safe': return 'bg-green-500/10 text-green-400 border-green-500/20';
      case 'warning': return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
      case 'dangerous': return 'bg-red-500/10 text-red-400 border-red-500/20';
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between shadow-md sticky top-0 z-20">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-gradient-to-r from-red-600 to-indigo-600 rounded-lg animate-pulse">
            <Cpu className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-wide">QRisk Superadmin Console</h1>
            <p className="text-[10px] text-slate-400">Authenticated: {user?.email} (Role: SUPERADMIN)</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <a 
            href="#/scan"
            className="flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-lg text-sm font-medium transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Launch Scanner</span>
          </a>
          <button 
            onClick={logout}
            className="flex items-center space-x-2 bg-red-600/15 hover:bg-red-600 hover:text-white text-red-400 px-4 py-2 rounded-lg text-sm font-medium transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Control layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-6 grid md:grid-cols-[240px_1fr] gap-8">
        
        {/* Navigation Sidebar */}
        <aside className="space-y-2">
          <p className="text-xs font-semibold text-slate-500 uppercase px-3 tracking-wider mb-2">Management</p>
          {[
            { id: 'overview', label: 'System Overview', icon: BarChart3 },
            { id: 'users', label: 'User Directory', icon: Users },
            { id: 'reports', label: 'Reported QRs', icon: AlertOctagon },
            { id: 'whitelist', label: 'Dynamic Whitelist', icon: ShieldCheck },
            { id: 'blacklist', label: 'Malicious Database', icon: ShieldAlert },
            { id: 'logs', label: 'Security Logs', icon: ListFilter },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id as any)}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === id
                  ? 'bg-red-700 text-white shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </aside>

        {/* Dashboard Display Screens */}
        <main className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl min-h-[500px]">
          
          {/* Tab: System Overview */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">System Metrics</h2>
                  <p className="text-sm text-slate-400">Real-time summaries of threat scans and users</p>
                </div>
                <button 
                  onClick={loadData}
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg hover:text-white transition-colors"
                  title="Refresh stats"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>

              {/* Stats Grid */}
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">User Statistics</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                      { label: 'Total Registered Users', value: users.length, icon: Users, color: 'text-blue-400 bg-blue-500/10' },
                      { label: 'New Users Today', value: users.filter(u => u.createdDate && new Date(u.createdDate).toDateString() === new Date().toDateString()).length, icon: Cpu, color: 'text-green-400 bg-green-500/10' },
                      { label: 'Active Users', value: users.filter(u => u.status === 'active' || !u.status).length, icon: ShieldCheck, color: 'text-indigo-400 bg-indigo-500/10' },
                    ].map(({ label, value, icon: Icon, color }) => (
                      <div key={label} className="bg-slate-950 border border-slate-800 p-5 rounded-xl flex items-center space-x-4">
                        <div className={`p-3 rounded-lg ${color}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xl font-bold">{value}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{label}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">QR Statistics</h3>
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    {[
                      { label: 'Total Scans', value: parseInt(localStorage.getItem('qrisk-total-scans-count') || '0', 10), icon: Activity, color: 'text-blue-400 bg-blue-500/10' },
                      { label: 'Total Reported QR Codes', value: reportedQRs.length, icon: AlertOctagon, color: 'text-yellow-400 bg-yellow-500/10' },
                      { label: 'Pending Reports', value: reportedQRs.filter(r => r.status === 'pending').length, icon: ShieldAlert, color: 'text-orange-400 bg-orange-500/10' },
                      { label: 'Approved Malicious QR Codes', value: maliciousDB.length, icon: ShieldCheck, color: 'text-red-400 bg-red-500/10' },
                      { label: 'Rejected Reports', value: reportedQRs.filter(r => r.status === 'rejected').length, icon: Trash2, color: 'text-slate-400 bg-slate-500/10' },
                    ].map(({ label, value, icon: Icon, color }) => (
                      <div key={label} className="bg-slate-950 border border-slate-800 p-5 rounded-xl flex items-center space-x-4">
                        <div className={`p-3 rounded-lg ${color}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xl font-bold">{value}</div>
                          <div className="text-xs text-slate-400 mt-0.5">{label}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Visual Threat Chart Mockup */}
              <div className="bg-slate-950 border border-slate-800 p-6 rounded-xl space-y-4">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Threat Level Distribution</h3>
                <div className="space-y-4">
                  {[
                    { name: 'Safe (Risk Score <= 40)', count: scanLogs.filter(l => l.threatAnalysis.level === 'safe').length, color: 'bg-green-500' },
                    { name: 'Warning (Risk Score 41 - 75)', count: scanLogs.filter(l => l.threatAnalysis.level === 'warning').length, color: 'bg-yellow-500' },
                    { name: 'Dangerous (Risk Score > 75)', count: scanLogs.filter(l => l.threatAnalysis.level === 'dangerous').length, color: 'bg-red-500' },
                  ].map(({ name, count, color }) => {
                    const totalScans = scanLogs.length;
                    const pct = totalScans > 0 ? (count / totalScans) * 100 : 0;
                    return (
                      <div key={name} className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>{name}</span>
                          <span className="font-semibold">{count} ({pct.toFixed(1)}%)</span>
                        </div>
                        <div className="w-full bg-slate-900 h-3 rounded-full overflow-hidden">
                          <div className={`${color} h-full rounded-full transition-all duration-700`} style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Tab: User Directory & Role management */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">User Access Directory (RBAC)</h2>
                <p className="text-sm text-slate-400">Promote, demote, block, or delete registered user accounts dynamically.</p>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search users by name or email..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:border-red-500 outline-none text-sm transition-all"
                />
              </div>

              {/* Users Directory Table */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/30 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="px-5 py-3">User Details</th>
                      <th className="px-5 py-3 text-center">Status</th>
                      <th className="px-5 py-3">Role Authority</th>
                      <th className="px-5 py-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-sm">
                    {filteredUsers.map((u) => {
                      const isSelf = u.email.toLowerCase() === user?.email.toLowerCase();
                      return (
                        <tr key={u.email} className="hover:bg-slate-900/40 transition-colors">
                          <td className="px-5 py-3">
                            <div className="font-semibold text-slate-200">{u.name} {isSelf && <span className="text-xs text-blue-400 font-normal ml-1">(You)</span>}</div>
                            <div className="text-xs text-slate-500 mt-0.5">{u.email}</div>
                            <div className="text-[11px] text-slate-400 mt-1">
                              Registered: {u.createdDate ? new Date(u.createdDate).toLocaleDateString() : 'N/A'}
                            </div>
                          </td>
                          <td className="px-5 py-3 text-center">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              u.status === 'blocked' 
                                ? 'bg-red-500/10 text-red-400 border-red-500/20' 
                                : 'bg-green-500/10 text-green-400 border-green-500/20'
                            }`}>
                              {u.status === 'blocked' ? 'BLOCKED' : 'ACTIVE'}
                            </span>
                          </td>
                          <td className="px-5 py-3">
                            <select
                              value={u.role}
                              disabled={isSelf}
                              onChange={(e) => handleRoleChange(u.email, e.target.value as UserRole)}
                              className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200 focus:outline-none text-xs disabled:opacity-60"
                            >
                              <option value="user">User</option>
                              <option value="admin">Admin</option>
                              <option value="superadmin">Super Admin</option>
                            </select>
                          </td>
                          <td className="px-5 py-3 text-center">
                            <div className="flex items-center justify-center space-x-2">
                              <button
                                onClick={() => handleToggleBlock(u.email)}
                                disabled={isSelf}
                                className={`p-1.5 rounded transition-all disabled:opacity-40 ${
                                  u.status === 'blocked'
                                    ? 'text-green-500 hover:bg-green-500/10'
                                    : 'text-yellow-500 hover:bg-yellow-500/10'
                                }`}
                                title={u.status === 'blocked' ? 'Unblock user' : 'Block user'}
                              >
                                {u.status === 'blocked' ? <UnblockIcon className="w-4 h-4" /> : <BlockIcon className="w-4 h-4" />}
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u.email)}
                                disabled={isSelf}
                                className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-all disabled:opacity-40"
                                title="Delete account"
                              >
                                <UserMinus className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab: Reported QRs Processing */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">User-Reported QR Codes / URLs</h2>
                <p className="text-sm text-slate-400">Review reported links and evidence. Approving a report adds the URL to the verified Malicious QR Database.</p>
              </div>

              {/* Filters and Search */}
              <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
                {/* Search Bar */}
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search reports by URL, reporter name/email, or reason..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:border-red-500 outline-none text-sm transition-all"
                  />
                </div>
                
                {/* Sorting Select */}
                <div className="flex items-center space-x-2 shrink-0">
                  <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Sort By:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 text-sm outline-none focus:border-red-500 transition-all cursor-pointer"
                  >
                    <option value="most-reported">Most Reported</option>
                    <option value="least-reported">Least Reported</option>
                    <option value="newest">Newest Report</option>
                    <option value="oldest">Oldest Report</option>
                    <option value="pending-first">Pending First</option>
                    <option value="approved-first">Approved First</option>
                    <option value="rejected-first">Rejected First</option>
                  </select>
                </div>
              </div>

              {/* Reports Table */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[700px]">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/30 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="px-5 py-3">QR Code / URL</th>
                      <th className="px-5 py-3 text-center">Report Count</th>
                      <th className="px-5 py-3 text-center">Status</th>
                      <th className="px-5 py-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-sm">
                    {sortedGroups.length > 0 ? (
                      sortedGroups.map((group) => (
                        <tr key={group.url} className="hover:bg-slate-900/40 transition-colors">
                          <td className="px-5 py-4">
                            <button 
                              onClick={() => setSelectedGroup(group)}
                              className="font-mono text-xs text-left text-blue-400 hover:text-blue-300 font-semibold break-all max-w-[400px] hover:underline"
                            >
                              {group.url}
                            </button>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-800/80 text-slate-300 border border-slate-700">
                              {group.reportCount}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold border uppercase ${
                              group.status === 'approved'
                                ? 'bg-red-500/10 text-red-400 border-red-500/20'
                                : group.status === 'rejected'
                                  ? 'bg-slate-800 text-slate-500 border-slate-700'
                                  : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                            }`}>
                              {group.status}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <div className="flex items-center justify-center space-x-2">
                              <button
                                onClick={() => setSelectedGroup(group)}
                                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded text-xs transition-colors"
                              >
                                View Details
                              </button>
                              {group.status === 'pending' && (
                                <>
                                  <button
                                    onClick={() => setActiveConfirmation({
                                      type: 'approve',
                                      url: group.url,
                                      threatCategory: group.reports[0]?.reportReason
                                    })}
                                    className="px-2.5 py-1 bg-red-600/20 hover:bg-red-600 hover:text-white text-red-400 border border-red-500/30 rounded text-xs transition-colors whitespace-nowrap"
                                  >
                                    Approve & Block
                                  </button>
                                  <button
                                    onClick={() => setActiveConfirmation({
                                      type: 'reject',
                                      url: group.url
                                    })}
                                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded text-xs transition-colors"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => setActiveConfirmation({
                                  type: 'delete',
                                  url: group.url
                                })}
                                className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-all"
                                title="Delete group"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-slate-500 text-sm">No reported QR codes found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab: Dynamic Whitelist */}
          {activeTab === 'whitelist' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">Whitelist Control Panel</h2>
                <p className="text-sm text-slate-400">Domains listed here bypass deep scanning threat modules and are treated as 100% Safe.</p>
              </div>

              {/* Add New Whitelisted Domain */}
              <form onSubmit={handleAddDomain} className="flex gap-3 bg-slate-950/80 p-4 rounded-xl border border-slate-800/80">
                <input
                  type="text"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="e.g. securebank.com"
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:border-red-500 outline-none text-sm transition-all"
                />
                <button
                  type="submit"
                  className="bg-red-700 hover:bg-red-800 text-white px-5 py-2.5 rounded-lg text-sm font-semibold flex items-center space-x-1.5 transition-all shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Domain</span>
                </button>
              </form>

              {/* Whitelist Domains Table */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/30 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Domain Name</span>
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Action</span>
                </div>
                {whitelist.length > 0 ? (
                  <div className="divide-y divide-slate-800/80 max-h-[350px] overflow-y-auto">
                    {whitelist.map((domain) => (
                      <div key={domain} className="px-5 py-3 flex items-center justify-between hover:bg-slate-900/40 transition-colors">
                        <span className="text-sm font-medium text-slate-200">{domain}</span>
                        <button
                          onClick={() => handleRemoveDomain(domain)}
                          className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-all"
                          title="Remove from whitelist"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-5 py-8 text-center text-slate-500 text-sm">No domains currently whitelisted.</div>
                )}
              </div>
            </div>
          )}

          {/* Tab: Malicious Blacklist DB */}
          {activeTab === 'blacklist' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">Malicious QR / URL Blacklist</h2>
                <p className="text-sm text-slate-400">Add or manage verified malicious links. Scans matching these URLs will immediately trigger warnings.</p>
              </div>

              {/* Add New Blacklisted URL */}
              <form onSubmit={handleAddMalicious} className="grid grid-cols-1 md:grid-cols-[1fr_200px_150px] gap-3 bg-slate-950/80 p-4 rounded-xl border border-slate-800/80">
                <input
                  type="text"
                  value={newMaliciousUrl}
                  onChange={(e) => setNewMaliciousUrl(e.target.value)}
                  placeholder="e.g. http://phishing-site.xyz/login"
                  className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-2.5 text-white placeholder-slate-500 focus:border-red-500 outline-none text-sm transition-all"
                  required
                />
                <select
                  value={newMaliciousCategory}
                  onChange={(e) => setNewMaliciousCategory(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 text-sm outline-none focus:border-red-500"
                >
                  <option value="Phishing / Scam">Phishing / Scam</option>
                  <option value="Malware Distribution">Malware Distribution</option>
                  <option value="Suspicious Redirect">Suspicious Redirect</option>
                  <option value="Offensive/Inappropriate Content">Offensive/Inappropriate Content</option>
                  <option value="Other">Other</option>
                </select>
                <button
                  type="submit"
                  className="bg-red-700 hover:bg-red-800 text-white px-5 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center space-x-1.5 transition-all shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>Block URL</span>
                </button>
              </form>

              {/* Blacklisted Database Table */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/30 grid grid-cols-[1fr_200px_200px_100px] text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  <span>Blocked QR Content / URL</span>
                  <span>Threat Category</span>
                  <span>Verification Info</span>
                  <span className="text-center">Action</span>
                </div>
                {maliciousDB.length > 0 ? (
                  <div className="divide-y divide-slate-800/80 max-h-[350px] overflow-y-auto">
                    {maliciousDB.map((item) => (
                      <div key={item.qrContent} className="px-5 py-3.5 grid grid-cols-[1fr_200px_200px_100px] items-center hover:bg-slate-900/40 transition-colors">
                        <span className="text-sm font-mono text-red-400 break-all pr-4">{item.qrContent}</span>
                        <span className="text-sm font-medium text-slate-300">{item.threatCategory}</span>
                        <span className="text-xs text-slate-500">
                          <div>By: {item.verifiedByAdmin}</div>
                          <div className="mt-0.5">{new Date(item.verificationDate).toLocaleDateString()}</div>
                        </span>
                        <button
                          onClick={() => handleRemoveMalicious(item.qrContent)}
                          className="justify-self-center p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-all"
                          title="Remove from database"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="px-5 py-8 text-center text-slate-500 text-sm">No malicious QR codes currently blacklisted.</div>
                )}
              </div>
            </div>
          )}

          {/* Tab: Scan Audit Logs */}
          {activeTab === 'logs' && (
            <div className="space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">Audit & Threat Logs</h2>
                  <p className="text-sm text-slate-400">Historical records of all decoded URLs and risk scores</p>
                </div>
                {scanLogs.length > 0 && (
                  <button
                    onClick={handleClearLogs}
                    className="self-start lg:self-auto text-xs font-semibold text-red-400 hover:text-red-300 hover:bg-red-500/10 border border-red-500/20 px-3.5 py-2 rounded-lg transition-all"
                  >
                    Clear All Logs
                  </button>
                )}
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search logs by URL or threat status..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:border-red-500 outline-none text-sm transition-all"
                />
              </div>

              {/* Logs Table */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/30 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="px-5 py-3">Scanned Input</th>
                      <th className="px-5 py-3 text-center">Score</th>
                      <th className="px-5 py-3">Classification</th>
                      <th className="px-5 py-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-sm">
                    {filteredLogs.length > 0 ? (
                      filteredLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-900/40 transition-colors">
                          <td className="px-5 py-3 max-w-[280px] lg:max-w-[380px]">
                            <div className="font-medium truncate text-slate-200" title={log.content}>{log.content}</div>
                            {log.threatAnalysis.reasons.length > 0 && (
                              <div className="text-xs text-slate-500 mt-0.5 truncate">{log.threatAnalysis.reasons.join(', ')}</div>
                            )}
                          </td>
                          <td className="px-5 py-3 text-center font-mono font-bold text-slate-300">
                            {log.threatAnalysis.score}
                          </td>
                          <td className="px-5 py-3">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getBadgeColor(log.threatAnalysis.level)}`}>
                              {log.threatAnalysis.level.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-400 whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-slate-500 text-sm">No scan audit logs found.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {selectedGroup && (
        <div 
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setSelectedGroup(null)}
        >
          <div 
            className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-6 shadow-2xl relative flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 shrink-0">
              <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                <ShieldAlert className="w-5 h-5 text-red-500" />
                <span>Reported QR Investigation</span>
              </h3>
              <button
                onClick={() => setSelectedGroup(null)}
                className="text-slate-400 hover:text-white transition-colors font-bold text-lg"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="space-y-6 overflow-y-auto pr-1 flex-1">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Reported Content / URL</label>
                <code className="block text-xs bg-slate-950 border border-slate-850 p-3 rounded-lg text-red-400 break-all font-mono mt-1">
                  {selectedGroup.url}
                </code>
              </div>

              {/* Summary Stats */}
              <div className="grid grid-cols-3 gap-4 border-t border-slate-800 pt-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Current Status</label>
                  <div className="mt-1">
                    <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold border uppercase inline-block ${
                      selectedGroup.status === 'approved'
                        ? 'bg-red-500/10 text-red-400 border-red-500/20'
                        : selectedGroup.status === 'rejected'
                          ? 'bg-slate-850 text-slate-500 border-slate-700'
                          : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20'
                    }`}>
                      {selectedGroup.status}
                    </span>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Total Reports</label>
                  <div className="text-lg font-bold text-slate-200 mt-0.5">{selectedGroup.reportCount}</div>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Unique Reporters</label>
                  <div className="text-lg font-bold text-slate-200 mt-0.5">{selectedGroup.uniqueReportersCount}</div>
                </div>
              </div>

              {/* List of Individual Reports */}
              <div className="border-t border-slate-800 pt-4 space-y-4">
                <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                  Individual Reports ({selectedGroup.reports.length})
                </label>
                <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1">
                  {selectedGroup.reports.map((report, idx) => (
                    <div 
                      key={report.id || idx} 
                      className="bg-slate-950/60 border border-slate-850 p-4 rounded-xl space-y-3"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-semibold text-slate-200 text-sm">
                            {report.reporterName || 'Guest User'}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">{report.reportedBy || report.reporterEmail || 'guest@qrisk.com'}</div>
                        </div>
                        <div className="text-[10px] text-slate-500 text-right">
                          {new Date(report.timestamp).toLocaleString()}
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4 border-t border-slate-850/80 pt-2">
                        <div>
                          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Reason</span>
                          <span className="text-xs text-slate-300 font-medium">{report.reportReason || 'Phishing / Scam'}</span>
                        </div>
                        {report.riskScore !== undefined && (
                          <div>
                            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Scan Risk Score</span>
                            <span className={`text-xs font-bold ${
                              report.riskScore > 75 
                                ? 'text-red-400' 
                                : report.riskScore > 40 
                                  ? 'text-yellow-400' 
                                  : 'text-green-400'
                            }`}>{report.riskScore}/100</span>
                          </div>
                        )}
                      </div>

                      {report.comments && (
                        <div className="bg-slate-900 border border-slate-850 p-2.5 rounded text-xs text-slate-300 italic">
                          <span className="font-bold text-[9px] text-slate-500 uppercase tracking-wider not-italic block mb-0.5">Comments:</span>
                          "{report.comments}"
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex gap-3 border-t border-slate-800 pt-4 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedGroup(null)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-lg text-xs font-semibold transition-all"
              >
                Close
              </button>
              {selectedGroup.status === 'pending' && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveConfirmation({
                      type: 'approve',
                      url: selectedGroup.url,
                      threatCategory: selectedGroup.reports[0]?.reportReason
                    })}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-lg text-xs font-semibold transition-all border border-red-500/30"
                  >
                    Approve & Block
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveConfirmation({
                      type: 'reject',
                      url: selectedGroup.url
                    })}
                    className="flex-1 bg-slate-750 hover:bg-slate-700 text-slate-200 py-2.5 rounded-lg text-xs font-semibold transition-all border border-slate-650"
                  >
                    Reject
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setActiveConfirmation({
                  type: 'delete',
                  url: selectedGroup.url
                })}
                className="px-3 bg-red-950/20 hover:bg-red-900/40 text-red-400 hover:text-red-300 border border-red-900/30 py-2.5 rounded-lg text-xs font-semibold transition-all"
                title="Delete this report group"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {activeConfirmation && (
        <div 
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setActiveConfirmation(null)}
        >
          <div 
            className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-6 shadow-2xl relative animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Title */}
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <ShieldAlert className={`w-5 h-5 ${activeConfirmation.type === 'approve' ? 'text-blue-500' : 'text-red-500'}`} />
                <span>
                  {activeConfirmation.type === 'approve' && 'Confirm Approval'}
                  {activeConfirmation.type === 'reject' && 'Confirm Rejection'}
                  {activeConfirmation.type === 'delete' && 'Confirm Deletion'}
                </span>
              </h3>
            </div>

            {/* Message */}
            <p className="text-sm text-slate-300 leading-relaxed font-medium">
              {activeConfirmation.type === 'approve' && 'Are you sure you want to approve this report and add this QR code to the global malicious database? Once approved, this QR code will be flagged as dangerous for all users.'}
              {activeConfirmation.type === 'reject' && 'Are you sure you want to reject this report? This QR code will not be added to the malicious database.'}
              {activeConfirmation.type === 'delete' && 'Are you sure you want to permanently delete this report and all associated user reports? This action cannot be undone.'}
            </p>

            {/* Selected QR Display */}
            <div className="bg-slate-950 border border-slate-850 p-3 rounded-lg">
              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Target QR Code / URL</span>
              <code className="text-xs text-slate-400 break-all font-mono">{activeConfirmation.url}</code>
            </div>

            {/* Buttons */}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveConfirmation(null)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-lg text-xs font-semibold transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAction}
                className={`flex-1 text-white py-2.5 rounded-lg text-xs font-semibold transition-all border ${
                  activeConfirmation.type === 'approve' 
                    ? 'bg-blue-600 hover:bg-blue-700 border-blue-500/30' 
                    : activeConfirmation.type === 'reject' 
                      ? 'bg-amber-600 hover:bg-amber-700 border-amber-500/30' 
                      : 'bg-red-600 hover:bg-red-700 border-red-500/30'
                }`}
              >
                {activeConfirmation.type === 'approve' && 'Yes, Approve & Block'}
                {activeConfirmation.type === 'reject' && 'Yes, Reject'}
                {activeConfirmation.type === 'delete' && 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
