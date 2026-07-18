import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Shield, Sparkles, ArrowRight } from 'lucide-react';

export const GuestPage: React.FC = () => {
  const { setGuestMode } = useAuth();

  const handleGuestEntry = () => {
    setGuestMode();
    window.location.hash = '#/scan';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md md:max-w-lg bg-slate-900/40 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-8 md:p-10 shadow-2xl relative z-10 text-center">
        <div className="flex flex-col items-center mb-6">
          <div className="p-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl shadow-lg mb-4 animate-pulse">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
            Continue as Guest
          </h1>
        </div>

        <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-6 mb-8 text-left text-slate-300 space-y-4">
          <div className="flex items-start space-x-3">
            <Sparkles className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <p className="text-base">Scan up to **5 QR codes / URLs** for free.</p>
          </div>
          <div className="flex items-start space-x-3">
            <Sparkles className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <p className="text-base">Access deep scanning ML analysis modules.</p>
          </div>
          <div className="flex items-start space-x-3">
            <Sparkles className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <p className="text-base">History is **not saved** in guest mode.</p>
          </div>
        </div>

        <button
          onClick={handleGuestEntry}
          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3.5 rounded-xl font-bold text-base transition-all shadow-lg flex items-center justify-center space-x-2"
        >
          <span>Launch Scanner Dashboard</span>
          <ArrowRight className="w-5 h-5" />
        </button>

        <p className="text-sm text-slate-500 mt-6">
          Changed your mind?
          <a href="#/login" className="text-blue-400 hover:text-blue-300 font-semibold ml-1.5">Sign In</a>
        </p>
      </div>
    </div>
  );
};
