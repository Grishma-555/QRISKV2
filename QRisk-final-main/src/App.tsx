import { useState, useEffect } from 'react';
import { Shield, Scan, History, Settings, CheckCircle, AlertTriangle, XCircle, Camera, Upload, Loader, LogOut, Plus, Trash2 } from 'lucide-react';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import LanguageSelector from './components/LanguageSelector';
import QRScanner from './components/QRScanner';
import ThreatAnalysis from './components/ThreatAnalysis';
import ScanHistory from './components/ScanHistory';
import { LoginPage } from './components/Auth/LoginPage';
import { SignUpPage } from './components/Auth/SignUpPage';
import { ForgotPasswordPage } from './components/Auth/ForgotPasswordPage';
import { GuestPage } from './components/Auth/GuestPage';
import { AdminLoginPage } from './components/Auth/AdminLoginPage';
import { SuperAdminPanel } from './components/SuperAdminPanel';
import { ScanResult, ThreatLevel, Language } from './types';
import { quickScan, deepScan, getSafeDomains } from './utils/threatAnalysis';
import { notifyDbUpdate } from './utils/dbEvents';
import { Browser } from '@capacitor/browser';

function AppContent() {
  const { language, setLanguage, t } = useLanguage();
  
  const { user, isAuthenticated, isGuest, guestScanCount, incrementGuestScanCount, logout } = useAuth();
  const [hash, setHash] = useState(() => window.location.hash || '#/login');

  useEffect(() => {
    const handleHashChange = () => {
      setHash(window.location.hash || '#/login');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Hash redirect route guards
  useEffect(() => {
    // #/admin-login is always accessible — never redirect away from it
    if (hash === '#/admin-login') return;

    if (!isAuthenticated && !isGuest) {
      if (hash !== '#/login' && hash !== '#/signup' && hash !== '#/forgot-password' && hash !== '#/guest') {
        window.location.hash = '#/login';
      }
    } else if (isGuest) {
      if (hash === '#/history') {
        window.location.hash = '#/scan';
      }
    }
  }, [hash, isAuthenticated, isGuest]);

  const [whitelist, setWhitelist] = useState<string[]>([]);
  const [newDomain, setNewDomain] = useState('');

  const handleAddDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newDomain.trim().toLowerCase();
    if (!clean) return;
    if (whitelist.includes(clean)) return;
    const updated = [...whitelist, clean];
    setWhitelist(updated);
    localStorage.setItem('qrisk-whitelist', JSON.stringify(updated));
    setNewDomain('');
  };

  const handleRemoveDomain = (domain: string) => {
    const updated = whitelist.filter(d => d !== domain);
    setWhitelist(updated);
    localStorage.setItem('qrisk-whitelist', JSON.stringify(updated));
  };

  useEffect(() => {
    if (user?.role === 'admin' || user?.role === 'superadmin') {
      setWhitelist(getSafeDomains());
    }
  }, [user, hash]);

  const [showLanguageSelector, setShowLanguageSelector] = useState(() => {
    return !localStorage.getItem('qrisk-language');
  });
  const [scanResults, setScanResults] = useState<ScanResult[]>([]);
  const [currentResult, setCurrentResult] = useState<ScanResult | null>(null);
  const [scanMode, setScanMode] = useState<'camera' | 'upload' | 'text'>('camera');
  const [manualUrl, setManualUrl] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  const handleLanguageSelect = (selectedLanguage: Language) => {
    setLanguage(selectedLanguage);
    setShowLanguageSelector(false);
  };

  useEffect(() => {
    setCurrentResult(null);
    if (user) {
      const storageKey = `qrisk-history_${user.email}`;
      const savedScansRaw = localStorage.getItem(storageKey);
      if (savedScansRaw) {
        try {
          const parsed = JSON.parse(savedScansRaw);
          const historyWithDates = parsed.map((result: any) => ({
            ...result,
            timestamp: new Date(result.timestamp)
          }));
          setScanResults(historyWithDates);
        } catch {
          setScanResults([]);
        }
      } else {
        setScanResults([]);
      }
    } else if (isGuest) {
      const guestId = sessionStorage.getItem('qrisk-guest-id') || 'guest';
      const guestHistoryRaw = sessionStorage.getItem(`qrisk-history_${guestId}`);
      if (guestHistoryRaw) {
        try {
          const parsed = JSON.parse(guestHistoryRaw);
          const historyWithDates = parsed.map((result: any) => ({
            ...result,
            timestamp: new Date(result.timestamp)
          }));
          setScanResults(historyWithDates);
        } catch {
          setScanResults([]);
        }
      } else {
        setScanResults([]);
      }
    } else {
      setScanResults([]);
    }
  }, [user, isGuest]);

  if (showLanguageSelector) {
    return <LanguageSelector onLanguageSelect={handleLanguageSelect} />;
  }

  // Admin login portal — always accessible regardless of auth state
  if (hash === '#/admin-login') {
    // If already authenticated as superadmin, go straight to the panel
    if (user?.role === 'superadmin') {
      window.location.hash = '#/superadmin';
      return null;
    }
    return <AdminLoginPage />;
  }

  // Auth Protector guards
  if (!isAuthenticated && !isGuest) {
    if (hash === '#/signup') return <SignUpPage />;
    if (hash === '#/forgot-password') return <ForgotPasswordPage />;
    if (hash === '#/guest') return <GuestPage />;
    return <LoginPage />;
  }

  // Super Admin view protection guard
  if (hash === '#/superadmin') {
    if (user?.role === 'superadmin') {
      return <SuperAdminPanel />;
    } else {
      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 text-center">
          <div className="max-w-md bg-slate-900 border border-slate-800 rounded-xl p-8 shadow-2xl">
            <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">403 Access Denied</h2>
            <p className="text-sm text-slate-400 mb-6 font-medium">You do not have permission to view the Super Admin control panel.</p>
            <a href="#/scan" className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-semibold text-sm transition-all inline-block">
              Return to Scanner
            </a>
          </div>
        </div>
      );
    }
  }

  const isScanTab = hash === '#/scan' || hash === '#/login' || hash === '#/signup' || hash === '#/forgot-password' || hash === '#/guest';
  const isHistoryTab = hash === '#/history' && !isGuest;
  const isSettingsTab = hash === '#/settings';

  const handleScanResult = async (content: string) => {
    if (isScanning) return;

    // Split content by whitespace or common delimiters to find multiple URLs
    const urlPattern = /(https?:\/\/[^\s,]+)/g;
    const urls = content.match(urlPattern) || [content];

    setIsScanning(true);

    for (const url of urls) {
      const scanId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // 1. Quick Scan (Synchronous)
      const quickAnalysis = quickScan(url);
      const initialResult: ScanResult = {
        id: scanId,
        content: url,
        timestamp: new Date(),
        threatAnalysis: quickAnalysis,
      };

      setCurrentResult(initialResult);

      // 2. Deep Scan (Async)
      try {
        const deepAnalysis = await deepScan(url);

        const finalResult: ScanResult = {
          ...initialResult,
          threatAnalysis: deepAnalysis,
        };

        setCurrentResult(finalResult);

        // Increment global scans counter for statistics
        const globalCountRaw = localStorage.getItem('qrisk-total-scans-count');
        const globalCount = globalCountRaw ? parseInt(globalCountRaw, 10) : 0;
        localStorage.setItem('qrisk-total-scans-count', (globalCount + 1).toString());

        // Append to global audit log for Super Admin monitoring
        const globalScansRaw = localStorage.getItem('qrisk-scans');
        const globalScans = globalScansRaw ? JSON.parse(globalScansRaw) : [];
        const globalRecord = {
          scanId,
          userId: user ? user.email : (isGuest ? 'guest' : 'anonymous'),
          qrContent: url,
          scanResult: finalResult,
          timestamp: new Date().toISOString()
        };
        const updatedGlobalScans = [globalRecord, ...globalScans];
        localStorage.setItem('qrisk-scans', JSON.stringify(updatedGlobalScans.slice(0, 2000)));
        notifyDbUpdate('qrisk-scans');

        if (user) {
          const storageKey = `qrisk-history_${user.email}`;
          const savedScansRaw = localStorage.getItem(storageKey);
          const userScans = savedScansRaw ? JSON.parse(savedScansRaw) : [];
          
          const newRecord = {
            ...finalResult,
            timestamp: new Date().toISOString()
          };
          
          const updatedUserScans = [newRecord, ...userScans];
          localStorage.setItem(storageKey, JSON.stringify(updatedUserScans.slice(0, 1000)));
          setScanResults(prev => [finalResult, ...prev]);
        } else if (isGuest) {
          const guestId = sessionStorage.getItem('qrisk-guest-id') || 'guest';
          const storageKey = `qrisk-history_${guestId}`;
          const guestHistoryRaw = sessionStorage.getItem(storageKey);
          const guestScans = guestHistoryRaw ? JSON.parse(guestHistoryRaw) : [];
          
          const newRecord = {
            ...finalResult,
            timestamp: new Date().toISOString()
          };
          
          const updatedGuest = [newRecord, ...guestScans];
          sessionStorage.setItem(storageKey, JSON.stringify(updatedGuest.slice(0, 100)));
          
          setScanResults(prev => [finalResult, ...prev]);
          incrementGuestScanCount();
        }



        // 3. Automatic Redirection for SAFE URLs (Strict Flow)
        if (deepAnalysis.level === 'safe') {
          const finalUrl = deepAnalysis.details.multiSignal?.redirect_chain.slice(-1)[0] || url;

          // Log the redirect
          console.log("Automatic Safe Redirect Performed:", {
            original_url: url,
            final_url: finalUrl,
            classification: deepAnalysis.level,
            redirect_chain: deepAnalysis.details.multiSignal?.redirect_chain || [url],
            redirect_performed: true,
            timestamp: new Date().toISOString()
          });

          setRedirecting(true);

          // Small delay for UI feedback
          await new Promise(resolve => setTimeout(resolve, 1500));

          try {
            await Browser.open({ url: finalUrl });
          } catch {
            window.open(finalUrl, '_blank');
          }

          setRedirecting(false);
        }

      } catch (error) {
        console.error("Deep scan failed for URL", url, error);
      }
    }

    setIsScanning(false);
  };

  const handleDeleteHistoryEntry = (scanId: string) => {
    if (user) {
      const storageKey = `qrisk-history_${user.email}`;
      const savedScansRaw = localStorage.getItem(storageKey);
      if (savedScansRaw) {
        try {
          const userScans = JSON.parse(savedScansRaw);
          const updatedScans = userScans.filter((item: any) => item.id !== scanId);
          localStorage.setItem(storageKey, JSON.stringify(updatedScans));
        } catch (e) {
          console.error(e);
        }
      }
      setScanResults(prev => prev.filter(r => r.id !== scanId));
    } else if (isGuest) {
      const guestId = sessionStorage.getItem('qrisk-guest-id') || 'guest';
      const storageKey = `qrisk-history_${guestId}`;
      const guestHistoryRaw = sessionStorage.getItem(storageKey);
      if (guestHistoryRaw) {
        try {
          const guestScans = JSON.parse(guestHistoryRaw);
          const updatedGuest = guestScans.filter((item: any) => item.id !== scanId);
          sessionStorage.setItem(storageKey, JSON.stringify(updatedGuest));
        } catch (e) {
          console.error(e);
        }
      }
      setScanResults(prev => prev.filter(r => r.id !== scanId));
    }
  };

  const handleClearHistory = () => {
    if (user) {
      localStorage.removeItem(`qrisk-history_${user.email}`);
      setScanResults([]);
    } else if (isGuest) {
      const guestId = sessionStorage.getItem('qrisk-guest-id') || 'guest';
      sessionStorage.removeItem(`qrisk-history_${guestId}`);
      setScanResults([]);
    }
  };

  const getThreatIcon = (level: ThreatLevel) => {
    switch (level) {
      case 'safe':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'dangerous':
        return <XCircle className="w-5 h-5 text-red-500" />;
    }
  };

  const getThreatColor = (level: ThreatLevel) => {
    switch (level) {
      case 'safe':
        return 'text-green-500 bg-green-50 border-green-200';
      case 'warning':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'dangerous':
        return 'text-red-600 bg-red-50 border-red-200';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 pb-20 md:pb-0">
      {/* Header */}
      <header className="bg-slate-800/50 backdrop-blur-lg border-b border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <div className="flex items-center space-x-4">
              <div className="p-2.5 bg-blue-600 rounded-lg">
                <Shield className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">{t('appTitle').split(' - ')[0]}</h1>
                <p className="text-sm text-slate-400">{t('appSubtitle')}</p>
              </div>
            </div>

            <nav className="hidden md:flex space-x-2">
              {[
                { id: '#/scan', label: t('scanner'), icon: Scan },
                ...(!isGuest ? [{ id: '#/history', label: t('history'), icon: History }] : []),
                { id: '#/settings', label: t('settings'), icon: Settings },
              ].map(({ id, label, icon: Icon }) => (
                <a
                  key={id}
                  href={id}
                  className={`flex items-center space-x-2 px-5 py-2.5 rounded-lg transition-all text-base ${
                    (id === '#/scan' && isScanTab) || (id === '#/history' && isHistoryTab) || (id === '#/settings' && isSettingsTab)
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{label}</span>
                </a>
              ))}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {isScanTab && (
          <div className="space-y-10">
            {/* Scan Mode Toggle */}
            <div className="flex justify-center">
              <div className="bg-slate-800 p-1.5 rounded-xl flex space-x-1">
                <button
                  onClick={() => setScanMode('camera')}
                  data-mode="camera"
                  className={`flex items-center space-x-2 px-5 py-2.5 rounded-lg transition-all text-base font-medium ${scanMode === 'camera'
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                    }`}
                >
                  <Camera className="w-5 h-5" />
                  <span>{t('cameraScan')}</span>
                </button>
                <button
                  onClick={() => setScanMode('upload')}
                  data-mode="upload"
                  className={`flex items-center space-x-2 px-5 py-2.5 rounded-lg transition-all text-base font-medium ${scanMode === 'upload'
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                    }`}
                >
                  <Upload className="w-5 h-5" />
                  <span>{t('uploadImage')}</span>
                </button>
                <button
                  onClick={() => setScanMode('text')}
                  data-mode="text"
                  className={`flex items-center space-x-2 px-5 py-2.5 rounded-lg transition-all text-base font-medium ${scanMode === 'text'
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                    }`}
                >
                  <Shield className="w-5 h-5" />
                  <span>URL</span>
                </button>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-8 lg:gap-12">
              {/* QR Scanner / Input */}
              <div className="space-y-8">
                {scanMode === 'text' ? (
                  <div className="bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 md:p-10 border border-slate-700 shadow-xl">
                    <h3 className="text-2xl font-bold text-white mb-6">{t('manualUrlInput') || 'Analyze URL'}</h3>
                    <div className="space-y-4">
                      <input
                        type="url"
                        value={manualUrl}
                        onChange={(e) => setManualUrl(e.target.value)}
                        placeholder="https://example.com"
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-5 py-3.5 text-white placeholder-slate-500 focus:ring-2 focus:ring-blue-500 outline-none transition-all text-base"
                      />
                      <button
                        onClick={() => handleScanResult(manualUrl)}
                        disabled={!manualUrl || isScanning}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white px-6 py-3.5 rounded-xl font-bold transition-all shadow-lg flex items-center justify-center space-x-2 text-base"
                      >
                        {isScanning ? <Loader className="w-5 h-5 animate-spin" /> : <Scan className="w-5 h-5" />}
                        <span>{t('analyzeNow') || 'Analyze Now'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <QRScanner
                    onScanResult={handleScanResult}
                    mode={scanMode as 'camera' | 'upload'}
                  />
                )}

                {/* Quick Stats */}
                <div className="bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 md:p-10 border border-slate-700 shadow-xl">
                  <h3 className="text-2xl font-bold text-white mb-6">{t('todaysScans')}</h3>
                  <div className="grid grid-cols-3 gap-6">
                    {[
                      { label: t('total'), value: scanResults.length, color: 'text-blue-400' },
                      { label: t('safe'), value: scanResults.filter(r => r.threatAnalysis.level === 'safe').length, color: 'text-green-400' },
                      { label: t('threats'), value: scanResults.filter(r => r.threatAnalysis.level === 'dangerous').length, color: 'text-red-400' },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="text-center">
                        <div className={`text-3xl font-extrabold ${color}`}>{value}</div>
                        <div className="text-base font-medium text-slate-400 mt-1">{label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-8">
                {redirecting && (
                  <div className="bg-blue-600/20 border border-blue-500/50 rounded-xl p-5 flex items-center space-x-3 animate-pulse shadow-lg">
                    <CheckCircle className="w-6 h-6 text-blue-400" />
                    <span className="text-blue-100 font-semibold text-base">{t('redirectingMessage')}</span>
                  </div>
                )}

                {currentResult ? (
                  <ThreatAnalysis result={currentResult} />
                ) : (
                  <div className="bg-slate-800/50 backdrop-blur-lg rounded-2xl p-16 border border-slate-700 text-center shadow-xl">
                    <Shield className="w-16 h-16 text-slate-500 mx-auto mb-4" />
                    <h3 className="text-2xl font-bold text-white mb-2">{t('readyToScan')}</h3>
                    <p className="text-slate-400 text-base max-w-sm mx-auto">
                      {t('readyToScanDesc')}
                    </p>
                  </div>
                )}

                {/* Recent Scans */}
                {scanResults.length > 0 && (
                  <div className="bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 border border-slate-700 shadow-xl">
                    <h3 className="text-2xl font-bold text-white mb-6">{t('recentScans')}</h3>
                    <div className="space-y-4">
                      {scanResults.slice(0, 3).map((result) => (
                        <button
                          key={result.id}
                          onClick={() => setCurrentResult(result)}
                          className="w-full flex items-center justify-between p-4 bg-slate-700/50 rounded-xl hover:bg-slate-700 transition-colors border border-slate-600/30"
                        >
                          <div className="flex items-center space-x-4 min-w-0">
                            {getThreatIcon(result.threatAnalysis.level)}
                            <div className="text-left min-w-0">
                              <div className="text-base font-semibold text-white truncate max-w-48 sm:max-w-64">
                                {result.content}
                              </div>
                              <div className="text-sm text-slate-400 mt-0.5">
                                {result.timestamp.toLocaleTimeString()}
                              </div>
                            </div>
                          </div>
                          <div className={`px-3 py-1.5 rounded-lg text-sm font-semibold border ${getThreatColor(result.threatAnalysis.level)}`}>
                            {t(result.threatAnalysis.level.toUpperCase())}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {isHistoryTab && (
          <ScanHistory 
            results={scanResults} 
            onSelectResult={setCurrentResult} 
            onDeleteEntry={handleDeleteHistoryEntry}
            onClearAll={handleClearHistory}
          />
        )}

        {isSettingsTab && (
          <div className="bg-slate-800/50 backdrop-blur-lg rounded-2xl p-8 md:p-10 border border-slate-700 max-w-3xl mx-auto shadow-xl">
            <h2 className="text-3xl font-bold text-white mb-8">{t('settingsTitle')}</h2>
            <div className="space-y-8">
              <div>
                <label className="block text-base font-semibold text-slate-300 mb-3">
                  {t('language')}
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-base focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="en">English</option>
                  <option value="ne">नेपाली</option>
                </select>
              </div>
              <div>
                <label className="block text-base font-semibold text-slate-300 mb-3">
                  {t('threatDetectionSensitivity')}
                </label>
                <select className="w-full bg-slate-700 border border-slate-600 rounded-xl px-4 py-2.5 text-white text-base focus:ring-2 focus:ring-blue-500 outline-none">
                  <option>{t('high')}</option>
                  <option>{t('medium')}</option>
                  <option>{t('low')}</option>
                </select>
              </div>
              <div>
                <label className="flex items-center space-x-3.5 cursor-pointer select-none">
                  <input type="checkbox" className="rounded bg-slate-700 border-slate-600 w-5 h-5 text-blue-600 focus:ring-blue-500" defaultChecked />
                  <span className="text-slate-300 text-base font-medium">{t('showDetailedExplanations')}</span>
                </label>
              </div>

              {/* Dynamic Whitelist Configuration (Admins/Superadmins only) */}
              {(user?.role === 'admin' || user?.role === 'superadmin') && (
                <div className="border-t border-slate-700/85 pt-8 mt-8">
                  <h3 className="text-base font-bold text-slate-400 uppercase tracking-wider mb-5">Safe Domains Whitelist</h3>
                  <form onSubmit={handleAddDomain} className="flex gap-3 mb-5">
                    <input
                      type="text"
                      value={newDomain}
                      onChange={(e) => setNewDomain(e.target.value)}
                      placeholder="e.g. trusted.com"
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-base outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-base font-bold flex items-center space-x-1.5 shadow"
                    >
                      <Plus className="w-5 h-5" />
                      <span>Add</span>
                    </button>
                  </form>
                  <div className="max-h-48 overflow-y-auto border border-slate-700/80 rounded-xl divide-y divide-slate-800 shadow-inner">
                    {whitelist.map(domain => (
                      <div key={domain} className="flex justify-between items-center px-5 py-3 text-base">
                        <span className="text-slate-300 font-medium">{domain}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDomain(domain)}
                          className="text-slate-500 hover:text-red-400 p-1.5 hover:bg-red-500/10 rounded-lg transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Profile card & logout control */}
              <div className="border-t border-slate-700/85 pt-8 mt-8">
                <h3 className="text-base font-bold text-slate-400 uppercase tracking-wider mb-5">Account Profile</h3>
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div>
                    {isGuest ? (
                      <>
                        <div className="text-base font-bold text-slate-300">Logged in as Guest User</div>
                        <p className="text-sm text-slate-500 mt-1">Scanned: {guestScanCount}/5 QR scans used. Register to scan unlimited URLs.</p>
                      </>
                    ) : (
                      <>
                        <div className="text-base font-bold text-slate-200">
                          {user?.name} <span className="text-sm font-normal text-slate-400">({user?.email})</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-2 flex items-center space-x-2">
                          <span>Role:</span>
                          <span className="uppercase text-[10px] bg-slate-850 text-blue-400 border border-slate-700 px-2.5 py-0.5 rounded-full font-bold">{user?.role}</span>
                        </p>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => {
                        logout();
                        window.location.hash = '#/login';
                      }}
                      className="flex items-center space-x-2 bg-red-600/15 hover:bg-red-600 hover:text-white text-red-400 px-5 py-2.5 rounded-xl text-base font-semibold transition-all border border-red-500/10 shadow"
                    >
                      <LogOut className="w-5 h-5" />
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}
      </main>

      {/* Mobile Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-800/95 backdrop-blur-lg border-t border-slate-700 z-10 shadow-lg">
        <div className="flex justify-around py-3">
          {[
            { id: '#/scan', label: t('scanner'), icon: Scan },
            ...(!isGuest ? [{ id: '#/history', label: t('history'), icon: History }] : []),
            { id: '#/settings', label: t('settings'), icon: Settings },
          ].map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={id}
              className={`flex flex-col items-center space-y-1.5 px-4 py-1 transition-all ${
                (id === '#/scan' && isScanTab) || (id === '#/history' && isHistoryTab) || (id === '#/settings' && isSettingsTab)
                  ? 'text-blue-400 scale-105'
                  : 'text-slate-400'
              }`}
            >
              <Icon className="w-6 h-6" />
              <span className="text-xs font-semibold">{label}</span>
            </a>
          ))}
        </div>
      </nav>
    </div>
  );
}


function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;