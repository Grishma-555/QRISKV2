import React from 'react';
import { AlertTriangle, XCircle, CheckCircle, ExternalLink, Eye, EyeOff, FileJson, Globe } from 'lucide-react';
import { ScanResult, ThreatLevel } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { Browser } from '@capacitor/browser';
import { notifyDbUpdate } from '../utils/dbEvents';
import { useAuth } from '../contexts/AuthContext';

interface ThreatAnalysisProps {
  result: ScanResult;
}

const ThreatAnalysis: React.FC<ThreatAnalysisProps> = ({ result }) => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { threatAnalysis, content } = result;
  const [showDetails, setShowDetails] = React.useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = React.useState(false);
  const [reportReason, setReportReason] = React.useState('Phishing / Scam');
  const [reportComments, setReportComments] = React.useState('');

  const getThreatConfig = (level: ThreatLevel) => {
    switch (level) {
      case 'safe':
        return {
          icon: CheckCircle,
          color: 'text-green-500',
          bgColor: 'bg-green-50',
          borderColor: 'border-green-200',
          progressColor: 'bg-green-500',
          title: t('safeContent'),
        };
      case 'warning':
        return {
          icon: AlertTriangle,
          color: 'text-yellow-500',
          bgColor: 'bg-yellow-50',
          borderColor: 'border-yellow-200',
          progressColor: 'bg-yellow-500',
          title: t('potentiallySuspicious'),
        };
      case 'dangerous':
        return {
          icon: XCircle,
          color: 'text-red-500',
          bgColor: 'bg-red-50',
          borderColor: 'border-red-200',
          progressColor: 'bg-red-500',
          title: t('dangerousContent'),
        };
    }
  };

  const config = getThreatConfig(threatAnalysis.level);
  const Icon = config.icon;

  const isURL = content.startsWith('http://') || content.startsWith('https://');
  const finalLandingUrl = threatAnalysis.details.multiSignal?.redirect_chain.slice(-1)[0] || content;
  const isRedirected = finalLandingUrl !== content;

  const handleOpenUrl = async () => {
    if (threatAnalysis.level === 'dangerous') return;
    try {
      await Browser.open({ url: finalLandingUrl });
    } catch {
      window.open(finalLandingUrl, '_blank');
    }
  };

  return (
    <div className="bg-slate-800/50 backdrop-blur-lg rounded-xl p-6 border border-slate-700 space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-3">
        <div className={`p-2 rounded-lg ${config.bgColor}`}>
          <Icon className={`w-6 h-6 ${config.color}`} />
        </div>
        <div>
          <h3 className="text-xl font-semibold text-white">{config.title}</h3>
          <p className="text-slate-400">{t('analysisComplete')}</p>
        </div>
      </div>

      {/* Front Page - Layman Friendly */}
      <div className="space-y-4">
        {/* Verified Malicious Alert Block */}
        {(threatAnalysis.details.reputation === 'Malicious' || 
          threatAnalysis.reasons.some(r => r.includes('Warning: This QR code has been reported and verified'))) && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-5 text-red-200 flex items-start space-x-3 shadow-lg">
            <AlertTriangle className="w-6 h-6 text-red-500 shrink-0 mt-0.5 animate-pulse" />
            <div>
              <h4 className="font-bold text-red-400 text-base">Verified Security Alert</h4>
              <p className="text-sm font-semibold mt-1 leading-relaxed">
                Warning: This QR code has been reported and verified as potentially malicious. Proceed with caution.
              </p>
            </div>
          </div>
        )}

        {/* Scanned Content Preview (Simplified) */}
        <div className="bg-slate-900/40 rounded-lg p-4 border border-slate-700/50 flex flex-col space-y-2">
          <div className="flex items-center space-x-3">
            <Globe className="w-5 h-5 text-blue-400 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">{t('landingPage')}</div>
              <code className="text-sm text-slate-200 break-all">
                {threatAnalysis.details.multiSignal?.final_url || content}
              </code>
            </div>
          </div>
        </div>

        {/* Recommendation (Simple View) */}
        <div className="bg-slate-700/50 rounded-lg p-5 border-l-4 border-blue-500">
          <div className="flex items-center justify-between mb-1">
            <h4 className="text-lg font-semibold text-white">{t('status')}</h4>
          </div>
          <p className="text-slate-200 text-lg leading-relaxed">
            {threatAnalysis.level === 'safe'
              ? t('safeToUse')
              : threatAnalysis.level === 'warning'
                ? t('exerciseCaution')
                : t('dangerousDoNotProceed')}
          </p>
          <p className="text-slate-400 mt-1 text-sm italic">{threatAnalysis.recommendation}</p>
        </div>

        {/* Threat Score (Layman View) */}
        <div className="bg-slate-800/80 rounded-xl p-4 border border-slate-700/50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-slate-400 text-sm font-medium">{t('threatScore')}</span>
            <span className={`text-xl font-bold ${config.color}`}>{threatAnalysis.score}/100</span>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all duration-1000 ${config.progressColor}`}
              style={{ width: `${threatAnalysis.score}%` }}
            />
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        {isURL && (
          <>
            <button
              onClick={handleOpenUrl}
              disabled={threatAnalysis.level === 'dangerous'}
              className={`flex items-center space-x-2 px-6 py-2 rounded-lg font-bold transition-all ${threatAnalysis.level === 'dangerous'
                ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                : threatAnalysis.level === 'warning'
                  ? 'bg-yellow-600 hover:bg-yellow-700 text-white shadow-lg'
                  : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg'
                }`}
            >
              <ExternalLink className="w-4 h-4" />
              <span>
                {threatAnalysis.level === 'dangerous'
                  ? t('blocked')
                  : isRedirected
                    ? `${t('visitSite')} (${threatAnalysis.details.urlFeatures?.domain})`
                    : t('visitSite')}
              </span>
            </button>

            <button
              onClick={() => setShowDetails(!showDetails)}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-colors ${showDetails ? 'bg-slate-500 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                }`}
            >
              {showDetails ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{showDetails ? t('hideTechnicalDetails') : t('viewTechnicalDetails')}</span>
            </button>

            <button
              onClick={() => {
                const ms = threatAnalysis.details.multiSignal;
                const report = {
                  scanId: result.id,
                  timestamp: result.timestamp,
                  urls: {
                    original: ms?.original_url,
                    normalized: ms?.normalized_url,
                    final: ms?.final_url
                  },
                  threatLevel: threatAnalysis.level,
                  riskScore: threatAnalysis.score,
                  scoringBreakdown: {
                    mlPhishing: ms?.ml_probability,
                    domainAge: ms?.domain_age_days,
                    urlEntropy: ms?.entropy_score,
                    redirectHops: ms?.redirect_depth,
                    protocolScore: ms?.protocol_score,
                    htmlRisk: ms?.phishing_keyword_score,
                    tldRisk: ms?.tld_flag ? 'High' : 'Low',
                    typosquattingMatch: ms?.dataset_match ? 'Detected' : 'None'
                  },
                  redirectChain: ms?.redirect_chain,
                  indicators: threatAnalysis.reasons
                };
                const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `qrisk-technical-audit-${Date.now()}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="flex items-center space-x-2 px-4 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-300 rounded-lg font-medium transition-colors border border-slate-600"
            >
              <FileJson className="w-4 h-4" />
              <span>{t('exportAuditReport')}</span>
            </button>
          </>
        )}

        <button
          onClick={() => {
            const reportedRaw = localStorage.getItem('qrisk-reported-qrs');
            const list = reportedRaw ? JSON.parse(reportedRaw) : [];
            
            const exists = list.some((item: any) => item.url === content && item.status === 'pending');
            if (exists) {
              alert('This QR code is already reported and under review by administrators.');
              return;
            }
            setIsReportModalOpen(true);
          }}
          className="flex items-center space-x-2 px-4 py-2 bg-red-600/20 hover:bg-red-600/30 hover:text-red-300 text-red-400 rounded-lg font-medium transition-colors border border-red-500/30"
        >
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <span>Report QR Code</span>
        </button>
      </div>

      {/* Expanded Details - Audit Mode */}
      {showDetails && (
        <div className="space-y-6 pt-6 border-t border-slate-700 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex items-center justify-between">
            <h4 className="text-xl font-bold text-white tracking-tight">{t('auditBreakdown')}</h4>
            <span className="text-[10px] bg-blue-900/50 text-blue-300 px-2 py-0.5 rounded uppercase font-bold tracking-widest border border-blue-500/30">
              Technical Audit Mode
            </span>
          </div>

          {/* Combined Signal Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Primary AI Risk */}
            <div className="bg-slate-900/40 rounded-xl p-4 border border-slate-700/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t('aiClassification')}</span>
                <span className="text-sm font-mono text-blue-400">{((threatAnalysis.details.multiSignal?.ml_probability || 0) * 100).toFixed(1)}%</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-1.5">
                <div
                  className="bg-blue-500 h-1.5 rounded-full transition-all duration-1000"
                  style={{ width: `${(threatAnalysis.details.multiSignal?.ml_probability || 0) * 100}%` }}
                />
              </div>
            </div>

            {/* Typosquatting AI Risk */}
            <div className="bg-slate-900/40 rounded-xl p-4 border border-slate-700/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{t('typosquattingProb')}</span>
                <span className="text-sm font-mono text-red-400">{((threatAnalysis.details.multiSignal?.typosquatting_prob || 0) * 100).toFixed(1)}%</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-1.5">
                <div
                  className="bg-red-500 h-1.5 rounded-full transition-all duration-1000"
                  style={{ width: `${(threatAnalysis.details.multiSignal?.typosquatting_prob || 0) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Technical Metadata Grid */}
          <div className="grid grid-cols-1 gap-3">
            <div className="bg-slate-800/40 rounded-lg p-3 border border-slate-700/50 space-y-2">
              <div className="flex flex-col">
                <div className="text-[10px] text-slate-500 uppercase font-bold">{t('originalUrl')}</div>
                <code className="text-[11px] text-slate-400 break-all">{threatAnalysis.details.multiSignal?.original_url || content}</code>
              </div>
              <div className="flex flex-col">
                <div className="text-[10px] text-slate-500 uppercase font-bold">{t('normalizedUrl') || 'Normalized URL (HTTPS Attempt)'}</div>
                <code className="text-[11px] text-slate-300 break-all">{threatAnalysis.details.multiSignal?.normalized_url}</code>
              </div>
              <div className="flex flex-col">
                <div className="text-[10px] text-slate-500 uppercase font-bold">{t('finalLandingUrl') || 'Final Landing URL'}</div>
                <code className="text-[11px] text-blue-400 break-all font-bold">{threatAnalysis.details.multiSignal?.final_url}</code>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: t('entropy'), value: threatAnalysis.details.multiSignal?.entropy_score.toFixed(3) },
                { label: t('age'), value: `${threatAnalysis.details.multiSignal?.domain_age_days}d` },
                { label: t('redirects'), value: threatAnalysis.details.multiSignal?.redirect_depth },
                { label: t('tldRisk'), value: threatAnalysis.details.multiSignal?.tld_flag ? t('HIGH') : t('LOW') },
                {
                  label: t('protocol'),
                  value: threatAnalysis.details.multiSignal?.protocol_score === 0 ? 'HTTPS (Secure)' : `HTTP (${t('insecure')})`
                },
                { label: t('datasetMatch'), value: threatAnalysis.details.multiSignal?.dataset_match ? t('YES') : t('NO') },
              ].map(({ label, value }) => (
                <div key={label} className="bg-slate-800/60 rounded-lg p-3 border border-slate-700/30">
                  <div className="text-[10px] text-slate-500 uppercase font-bold">{label}</div>
                  <div className="text-sm font-semibold text-slate-200 mt-0.5">{value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Redirect Chain List */}
          {threatAnalysis.details.multiSignal && threatAnalysis.details.multiSignal.redirect_chain.length > 1 && (
            <div className="space-y-3 bg-slate-900/30 rounded-xl p-4 border border-slate-800">
              <h5 className="text-xs font-bold text-slate-400 uppercase tracking-widest">{t('fullRedirectPath')}</h5>
              <div className="space-y-2 relative before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-700">
                {threatAnalysis.details.multiSignal.redirect_chain.map((url, index) => (
                  <div key={index} className="flex items-center space-x-3 pl-6 relative">
                    <div className="absolute left-0 w-4 h-4 rounded-full bg-slate-800 border-2 border-slate-600 z-10" />
                    <code className="text-xs text-slate-500 break-all">{url}</code>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Detailed Indicator Log */}
          <div className="space-y-3">
            <h5 className="text-xs font-bold text-slate-400 uppercase tracking-widest">{t('signalDetails')}</h5>
            <div className="grid gap-2">
              {threatAnalysis.reasons.map((reason, index) => (
                <div key={index} className="flex items-start space-x-3 bg-slate-800/40 rounded-lg p-3 border border-slate-700/50">
                  <AlertTriangle className="w-4 h-4 text-yellow-500/80 mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-slate-300 font-medium">{reason}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Report QR Code Modal Overlay */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md shadow-2xl relative space-y-4 animate-in zoom-in-95 duration-200">
            <div>
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-500" />
                <span>Report Suspicious QR Code</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">Submit this URL to the Super Admin queue for threat classification.</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Reported Content</label>
                <div className="mt-1 bg-slate-950 px-3 py-2 rounded-lg text-slate-300 font-mono text-xs break-all border border-slate-800/80">
                  {content}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Reason for Report</label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 text-sm outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-all"
                >
                  <option value="Phishing / Scam">Phishing / Scam</option>
                  <option value="Malware Distribution">Malware Distribution</option>
                  <option value="Suspicious Redirect">Suspicious Redirect</option>
                  <option value="Offensive/Inappropriate Content">Offensive/Inappropriate Content</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Optional Comments</label>
                <textarea
                  value={reportComments}
                  onChange={(e) => setReportComments(e.target.value)}
                  placeholder="Provide details about why you think this QR code is malicious..."
                  rows={3}
                  className="mt-1 w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 text-sm placeholder-slate-600 outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-all resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsReportModalOpen(false);
                  setReportComments('');
                }}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-lg text-xs font-semibold transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const reportedRaw = localStorage.getItem('qrisk-reported-qrs');
                  const list = reportedRaw ? JSON.parse(reportedRaw) : [];
                  
                  const newReport = {
                    id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                    url: content,
                    reportedBy: user?.email || 'guest@qrisk.com',
                    reporterName: user?.name || 'Guest User',
                    timestamp: new Date().toISOString(),
                    status: 'pending',
                    reportReason,
                    comments: reportComments.trim(),
                    threatLevel: threatAnalysis.level,
                    riskScore: threatAnalysis.score,
                    reasons: threatAnalysis.reasons
                  };

                  localStorage.setItem('qrisk-reported-qrs', JSON.stringify([newReport, ...list]));
                  notifyDbUpdate('qrisk-reported-qrs');
                  alert('Thank you! This QR code has been reported and will be verified by a Super Admin.');
                  setIsReportModalOpen(false);
                  setReportComments('');
                }}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-lg text-xs font-semibold transition-all border border-red-500/30"
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ThreatAnalysis;