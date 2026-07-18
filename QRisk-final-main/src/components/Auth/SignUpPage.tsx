import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Shield, User, Mail, Lock, Loader, AlertCircle, CheckCircle } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { sendVerificationEmail } from '../../utils/emailService';

export const SignUpPage: React.FC = () => {
  const { signup, usersList } = useAuth();
  const { t } = useLanguage();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'details' | 'verify' | 'success'>('details');
  const [verificationCode, setVerificationCode] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [simulationAlert, setSimulationAlert] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const validateGmail = (val: string) => {
    return /^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(val.trim().toLowerCase());
  };

  const validatePasswordStrength = (pass: string) => {
    const minLength = pass.length >= 8;
    const hasUpper = /[A-Z]/.test(pass);
    const hasLower = /[a-z]/.test(pass);
    const hasDigit = /[0-9]/.test(pass);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(pass);

    const missingRules = [];
    if (!minLength) missingRules.push('at least 8 characters');
    if (!hasUpper) missingRules.push('one uppercase letter');
    if (!hasLower) missingRules.push('one lowercase letter');
    if (!hasDigit) missingRules.push('one number');
    if (!hasSpecial) missingRules.push('one special character (e.g. !@#$)');

    return {
      isValid: missingRules.length === 0,
      errorMessage: missingRules.length > 0 
        ? `Password must contain: ${missingRules.join(', ')}.`
        : null
    };
  };

  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSimulationAlert(null);
    setInfoMessage(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (!cleanName || !cleanEmail || !password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }

    if (!validateGmail(cleanEmail)) {
      setError('Please register with a valid Gmail address (ending in @gmail.com).');
      return;
    }

    // Check if already registered
    const emailExists = usersList.some(
      (u) => u.email.toLowerCase() === cleanEmail.toLowerCase()
    );
    if (emailExists) {
      setError('An account with this Gmail address already exists.');
      return;
    }

    const passwordStrength = validatePasswordStrength(password);
    if (!passwordStrength.isValid) {
      setError(passwordStrength.errorMessage);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      // Generate standard 6-digit verification code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedCode(code);

      const result = await sendVerificationEmail(cleanName, cleanEmail, code);

      if (result.success) {
        if (result.simulated) {
          setSimulationAlert(`[Developer Simulation] Verification code sent to ${cleanEmail}: ${code}`);
        } else {
          setInfoMessage(`A verification code has been sent to your Gmail: ${cleanEmail}. Please check your inbox.`);
        }
        setStep('verify');
      } else {
        setError(result.error || 'Failed to send verification email. Please try again.');
      }
    } catch (err) {
      setError('An error occurred during verification. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (verificationCode.trim() !== generatedCode) {
      setError('Invalid or incorrect verification code. Please check and try again.');
      return;
    }

    setLoading(true);
    try {
      const result = await signup(name.trim(), email.trim(), password);
      if (!result.success) {
        setError(result.error || 'Signup failed. Please try again.');
      } else {
        setStep('success');
        // Redirect to dashboard after a short delay
        setTimeout(() => {
          window.location.hash = '#/scan';
        }, 2500);
      }
    } catch (err) {
      setError('A connection error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md md:max-w-lg bg-slate-900/40 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-8 md:p-10 shadow-2xl relative z-10">
        
        {step === 'success' ? (
          <div className="flex flex-col items-center justify-center text-center py-8 space-y-6">
            <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-full text-green-400 animate-bounce">
              <CheckCircle className="w-16 h-16" />
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-extrabold text-white tracking-tight">Success!</h2>
              <p className="text-lg text-slate-300">Your account has been created successfully.</p>
            </div>
            <div className="flex items-center space-x-2 text-slate-400">
              <Loader className="w-5 h-5 animate-spin text-blue-500" />
              <span className="text-sm">Directing to threat scanner dashboard...</span>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center mb-8">
              <div className="p-3.5 bg-blue-600 rounded-xl shadow-lg shadow-blue-500/20 mb-4 animate-pulse">
                <Shield className="w-8 h-8 text-white" />
              </div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
                {step === 'details' ? 'Create Account' : 'Verify Email'}
              </h1>
              <p className="text-base text-slate-400 mt-2 text-center">
                {step === 'details' ? 'Register to start scanning with QRisk' : `Enter code sent to ${email}`}
              </p>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 mb-6 flex items-start space-x-3 text-red-200">
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <span className="text-sm md:text-base leading-relaxed">{error}</span>
              </div>
            )}

            {simulationAlert && (
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 mb-6 flex items-start space-x-3 text-yellow-200">
                <Shield className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" />
                <span className="text-sm md:text-base font-semibold leading-relaxed">{simulationAlert}</span>
              </div>
            )}

            {infoMessage && (
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 mb-6 flex items-start space-x-3 text-blue-200">
                <CheckCircle className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                <span className="text-sm md:text-base font-medium leading-relaxed">{infoMessage}</span>
              </div>
            )}

            {step === 'details' ? (
              <form onSubmit={handleDetailsSubmit} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="John Doe"
                      disabled={loading}
                      className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-12 pr-4 py-3.5 text-white placeholder-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all text-base"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Gmail Address</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      disabled={loading}
                      className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-12 pr-4 py-3.5 text-white placeholder-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all text-base"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 chars (Uppercase, lower, num, spec)"
                      disabled={loading}
                      className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-12 pr-4 py-3.5 text-white placeholder-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all text-base"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Confirm Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      disabled={loading}
                      className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-12 pr-4 py-3.5 text-white placeholder-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all text-base"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-slate-800 disabled:to-slate-800 text-white py-3.5 rounded-xl font-bold text-base transition-all shadow-lg flex items-center justify-center space-x-2 mt-8"
                >
                  {loading ? <Loader className="w-5 h-5 animate-spin text-white" /> : <span>Send Verification Code</span>}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCodeSubmit} className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Verification Code</label>
                  <input
                    type="text"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    disabled={loading}
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-5 py-3.5 text-white placeholder-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all text-base text-center font-mono tracking-widest"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-slate-800 disabled:to-slate-800 text-white py-3.5 rounded-xl font-bold text-base transition-all shadow-lg flex items-center justify-center space-x-2 mt-6"
                >
                  {loading ? <Loader className="w-5 h-5 animate-spin text-white" /> : <span>Verify and Create Account</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStep('details');
                    setSimulationAlert(null);
                    setInfoMessage(null);
                  }}
                  disabled={loading}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 py-3.5 rounded-xl font-semibold text-sm transition-all mt-3"
                >
                  Back to Edit Info
                </button>
              </form>
            )}

            <div className="mt-8 flex flex-col items-center">
              <p className="text-sm text-slate-500">
                Already have an account?{' '}
                <a href="#/login" className="text-blue-400 hover:text-blue-300 font-semibold ml-1">Sign In</a>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
