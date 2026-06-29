import React, { useState } from 'react';
import { Search, Download, Trash2, CheckCircle, AlertTriangle, XCircle, Calendar, Filter } from 'lucide-react';
import { ScanResult, ThreatLevel } from '../types';
import { format } from 'date-fns';
import { useLanguage } from '../contexts/LanguageContext';

interface ScanHistoryProps {
  results: ScanResult[];
  onSelectResult: (result: ScanResult) => void;
  onDeleteEntry: (scanId: string) => void;
  onClearAll: () => void;
}

const ScanHistory: React.FC<ScanHistoryProps> = ({ results, onSelectResult, onDeleteEntry, onClearAll }) => {
  const { t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLevel, setFilterLevel] = useState<ThreatLevel | 'all'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'threat'>('newest');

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

  const filteredResults = results
    .filter(result => {
      const matchesSearch = result.content.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFilter = filterLevel === 'all' || result.threatAnalysis.level === filterLevel;
      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
        case 'oldest':
          return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
        case 'threat':
          return b.threatAnalysis.score - a.threatAnalysis.score;
        default:
          return 0;
      }
    });

  const exportHistory = () => {
    const csvContent = [
      ['Timestamp', 'Content', 'Threat Level', 'Score', 'Recommendation'],
      ...results.map(result => [
        result.timestamp.toISOString(),
        result.content,
        result.threatAnalysis.level,
        result.threatAnalysis.score.toString(),
        result.threatAnalysis.recommendation,
      ])
    ].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qrisk-history-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearHistory = () => {
    if (confirm(t('clearHistoryConfirm') || 'Are you sure you want to clear your scan history?')) {
      onClearAll();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
        <div>
          <h2 className="text-2xl font-bold text-white">{t('scanHistory')}</h2>
          <p className="text-slate-400">{results.length} {t('totalScans')}</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={exportHistory}
            className="flex items-center space-x-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>{t('export')}</span>
          </button>
          <button
            onClick={clearHistory}
            className="flex items-center space-x-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t('clear')}</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-800/50 backdrop-blur-lg rounded-xl p-6 border border-slate-700">
        <div className="flex flex-col lg:flex-row lg:items-center space-y-4 lg:space-y-0 lg:space-x-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
             placeholder={t('searchScans')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Filter by threat level */}
          <div className="flex items-center space-x-2">
            <Filter className="w-5 h-5 text-slate-400" />
            <select
              value={filterLevel}
              onChange={(e) => setFilterLevel(e.target.value as ThreatLevel | 'all')}
              className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">{t('allThreats')}</option>
              <option value="safe">{t('safe')}</option>
              <option value="warning">{t('WARNING')}</option>
              <option value="dangerous">{t('DANGEROUS')}</option>
            </select>
          </div>

          {/* Sort */}
          <div className="flex items-center space-x-2">
            <Calendar className="w-5 h-5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'threat')}
              className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="newest">{t('newestFirst')}</option>
              <option value="oldest">{t('oldestFirst')}</option>
              <option value="threat">{t('highestThreat')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results */}
      {filteredResults.length === 0 ? (
        <div className="bg-slate-800/50 backdrop-blur-lg rounded-xl p-12 border border-slate-700 text-center">
          <Search className="w-16 h-16 text-slate-500 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-white mb-2">{t('noResultsFound')}</h3>
          <p className="text-slate-400">
            {searchTerm || filterLevel !== 'all' 
              ? t('adjustCriteria')
              : t('noScansYet')
            }
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredResults.map((result) => (
            <div
              key={result.id}
              className="w-full bg-slate-800/50 backdrop-blur-lg rounded-xl p-6 border border-slate-700 hover:border-slate-600 transition-all text-left flex items-start justify-between group"
            >
              <div 
                onClick={() => onSelectResult(result)} 
                className="flex items-start space-x-4 flex-1 min-w-0 cursor-pointer"
              >
                {getThreatIcon(result.threatAnalysis.level)}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-3 mb-2">
                    <h3 className="text-lg font-semibold text-white truncate">
                      {result.content.length > 60 
                        ? `${result.content.substring(0, 60)}...` 
                        : result.content
                      }
                    </h3>
                    <div className={`px-2 py-1 rounded text-xs font-medium border ${getThreatColor(result.threatAnalysis.level)}`}>
                      {t(result.threatAnalysis.level.toUpperCase())}
                    </div>
                  </div>
                  <div className="flex items-center space-x-4 text-sm text-slate-400">
                    <span>{format(new Date(result.timestamp), 'MMM dd, yyyy HH:mm')}</span>
                    <span>{t('score')}: {result.threatAnalysis.score}/100</span>
                    <span>{result.threatAnalysis.reasons.length} {t('findings')}</span>
                  </div>
                </div>
              </div>
              <div className="ml-4 flex items-center space-x-4">
                <div className="text-right">
                  <div className="text-2xl font-bold text-slate-300">
                    {result.threatAnalysis.score}
                  </div>
                  <div className="text-xs text-slate-500">
                    /100
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm('Are you sure you want to delete this scan entry from your history?')) {
                      onDeleteEntry(result.id);
                    }
                  }}
                  className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                  title="Delete scan entry"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ScanHistory;