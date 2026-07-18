import React, { createContext, useContext, useState, useEffect } from 'react';
// @ts-ignore
import CryptoJS from 'crypto-js';
import { User, UserRole, AuthContextType } from '../types';
import { notifyDbUpdate } from '../utils/dbEvents';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  // Store the active session
  const [user, setUser] = useState<User | null>(() => {
    const savedSession = localStorage.getItem('qrisk-auth-session');
    if (savedSession) {
      try {
        return JSON.parse(savedSession);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [isGuest, setIsGuest] = useState<boolean>(() => {
    return sessionStorage.getItem('qrisk-guest-mode') === 'true';
  });

  const [guestScanCount, setGuestScanCount] = useState<number>(() => {
    const savedCount = sessionStorage.getItem('qrisk-guest-scans-count');
    return savedCount ? parseInt(savedCount, 10) : 0;
  });

  const [usersList, setUsersList] = useState<User[]>([]);

  // Synchronize state with Storage
  useEffect(() => {
    if (user) {
      localStorage.setItem('qrisk-auth-session', JSON.stringify(user));
      sessionStorage.removeItem('qrisk-guest-mode');
      setIsGuest(false);
    } else {
      localStorage.removeItem('qrisk-auth-session');
    }
  }, [user]);

  useEffect(() => {
    if (isGuest) {
      sessionStorage.setItem('qrisk-guest-mode', 'true');
      setUser(null);
      localStorage.removeItem('qrisk-auth-session');
    } else {
      sessionStorage.removeItem('qrisk-guest-mode');
    }
  }, [isGuest]);

  useEffect(() => {
    sessionStorage.setItem('qrisk-guest-scans-count', guestScanCount.toString());
  }, [guestScanCount]);

  // Load and seed user database
  const loadUsersDatabase = () => {
    const savedUsers = localStorage.getItem('qrisk-users');
    let db: User[] = [];
    let databaseNeedsSave = false;

    if (savedUsers) {
      try {
        const parsed = JSON.parse(savedUsers);
        if (Array.isArray(parsed)) {
          // Keep only users with valid email property (removes legacy username accounts)
          db = parsed.filter((u: any) => u && typeof u.email === 'string');
          if (db.length !== parsed.length) {
            databaseNeedsSave = true;
          }
        }
      } catch {
        db = [];
        databaseNeedsSave = true;
      }
    }

    const defaultAdminHash = CryptoJS.SHA256('admin123').toString();
    const defaultSuperAdminHash = CryptoJS.SHA256('superadmin123').toString();
    const defaultUserHash = CryptoJS.SHA256('user123').toString();

    // Seed default Super Admin
    if (!db.some(u => u.email === 'superadmin@qrisk.com')) {
      db.push({
        id: 'superadmin@qrisk.com',
        name: 'Root Super Admin',
        email: 'superadmin@qrisk.com',
        role: 'superadmin',
        passwordHash: defaultSuperAdminHash,
        status: 'active',
        createdDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
      });
      databaseNeedsSave = true;
    }

    // Seed default Admin
    if (!db.some(u => u.email === 'admin@qrisk.com')) {
      db.push({
        id: 'admin@qrisk.com',
        name: 'System Admin',
        email: 'admin@qrisk.com',
        role: 'admin',
        passwordHash: defaultAdminHash,
        status: 'active',
        createdDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
      });
      databaseNeedsSave = true;
    }

    // Seed default Standard User
    if (!db.some(u => u.email === 'user@qrisk.com')) {
      db.push({
        id: 'user@qrisk.com',
        name: 'Standard User',
        email: 'user@qrisk.com',
        role: 'user',
        passwordHash: defaultUserHash,
        status: 'active',
        createdDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()
      });
      databaseNeedsSave = true;
    }

    if (databaseNeedsSave) {
      localStorage.setItem('qrisk-users', JSON.stringify(db));
    }
    
    setUsersList(db);
  };

  useEffect(() => {
    loadUsersDatabase();
  }, []);

  const login = async (email: string, password: string, isAdminFlow?: boolean): Promise<{ success: boolean; error?: string }> => {
    // Artificial latency for loading state
    await new Promise(resolve => setTimeout(resolve, 800));

    const dbRaw = localStorage.getItem('qrisk-users');
    const db: User[] = dbRaw ? JSON.parse(dbRaw) : [];

    const normalizedEmail = email.trim().toLowerCase();
    const enteredHash = CryptoJS.SHA256(password).toString();

    const matched = db.find(u => u.email.toLowerCase() === normalizedEmail);

    if (!matched) {
      return { success: false, error: 'Account does not exist' };
    }

    if (matched.status === 'blocked') {
      return { success: false, error: 'This account has been suspended by a Super Admin' };
    }

    if (matched.passwordHash !== enteredHash) {
      return { success: false, error: 'Incorrect email or password' };
    }

    // Gate checks based on login portal flow
    if (isAdminFlow) {
      if (matched.role !== 'superadmin' && matched.role !== 'admin') {
        return { success: false, error: 'Access Denied: Only administrators can log in here' };
      }
    } else {
      if (matched.role === 'superadmin') {
        return { success: false, error: 'Security Restriction: Super Admin logins are restricted to the dedicated portal' };
      }
    }

    // Success login
    const sessionUser: User = {
      id: matched.id || matched.email,
      name: matched.name,
      email: matched.email,
      role: matched.role,
      status: matched.status,
      createdDate: matched.createdDate || new Date().toISOString()
    };

    setUser(sessionUser);
    setIsGuest(false);
    return { success: true };
  };

  const signup = async (name: string, email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    await new Promise(resolve => setTimeout(resolve, 1000));

    const dbRaw = localStorage.getItem('qrisk-users');
    const db: User[] = dbRaw ? JSON.parse(dbRaw) : [];

    const normalizedEmail = email.trim().toLowerCase();

    if (db.some(u => u.email.toLowerCase() === normalizedEmail)) {
      return { success: false, error: 'An account with this email already exists' };
    }

    const passwordHash = CryptoJS.SHA256(password).toString();
    
    const newUser: User = {
      id: normalizedEmail,
      name: name.trim(),
      email: normalizedEmail,
      role: 'user',
      passwordHash,
      status: 'active',
      createdDate: new Date().toISOString()
    };

    db.push(newUser);
    localStorage.setItem('qrisk-users', JSON.stringify(db));
    setUsersList(db);
    notifyDbUpdate('qrisk-users');

    // Auto log in after signup
    const sessionUser: User = {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      status: newUser.status,
      createdDate: newUser.createdDate
    };
    setUser(sessionUser);
    setIsGuest(false);

    return { success: true };
  };

  const logout = () => {
    setUser(null);
    setIsGuest(false);
    setGuestScanCount(0);
    const guestId = sessionStorage.getItem('qrisk-guest-id');
    if (guestId) {
      sessionStorage.removeItem(`qrisk-history_${guestId}`);
    }
    sessionStorage.removeItem('qrisk-guest-mode');
    sessionStorage.removeItem('qrisk-guest-scans-count');
    sessionStorage.removeItem('qrisk-history-guest');
    sessionStorage.removeItem('qrisk-guest-id');
  };

  const setGuestMode = () => {
    setIsGuest(true);
    setUser(null);
    setGuestScanCount(0);
    const newGuestId = `guest_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    sessionStorage.setItem('qrisk-guest-mode', 'true');
    sessionStorage.setItem('qrisk-guest-id', newGuestId);
    sessionStorage.setItem('qrisk-guest-scans-count', '0');
    sessionStorage.removeItem('qrisk-history-guest');
  };

  const incrementGuestScanCount = () => {
    setGuestScanCount(prev => prev + 1);
  };

  const sendResetCode = async (email: string): Promise<{ success: boolean; code?: string; error?: string }> => {
    await new Promise(resolve => setTimeout(resolve, 800));

    const dbRaw = localStorage.getItem('qrisk-users');
    const db: User[] = dbRaw ? JSON.parse(dbRaw) : [];

    const normalizedEmail = email.trim().toLowerCase();
    const matched = db.find(u => u.email.toLowerCase() === normalizedEmail);

    if (!matched) {
      return { success: false, error: 'No account registered with this email address' };
    }

    // Generate simulated verification code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    localStorage.setItem(`qrisk-reset-${normalizedEmail}`, resetCode);

    return { success: true, code: resetCode };
  };

  const resetPassword = async (email: string, resetCode: string, newPassword: string): Promise<{ success: boolean; error?: string }> => {
    await new Promise(resolve => setTimeout(resolve, 800));

    const normalizedEmail = email.trim().toLowerCase();
    const savedCode = localStorage.getItem(`qrisk-reset-${normalizedEmail}`);

    if (!savedCode || savedCode !== resetCode.trim()) {
      return { success: false, error: 'Invalid or expired reset verification code' };
    }

    const dbRaw = localStorage.getItem('qrisk-users');
    const db: User[] = dbRaw ? JSON.parse(dbRaw) : [];

    const userIndex = db.findIndex(u => u.email.toLowerCase() === normalizedEmail);
    if (userIndex === -1) {
      return { success: false, error: 'Account not found' };
    }

    const newHash = CryptoJS.SHA256(newPassword).toString();
    db[userIndex].passwordHash = newHash;

    localStorage.setItem('qrisk-users', JSON.stringify(db));
    localStorage.removeItem(`qrisk-reset-${normalizedEmail}`);
    setUsersList(db);

    return { success: true };
  };

  // Admin and Super Admin Functions
  const updateUserRole = (email: string, role: UserRole) => {
    const dbRaw = localStorage.getItem('qrisk-users');
    if (!dbRaw) return;

    const db: User[] = JSON.parse(dbRaw);
    const index = db.findIndex(u => u.email.toLowerCase() === email.toLowerCase());

    if (index !== -1) {
      db[index].role = role;
      localStorage.setItem('qrisk-users', JSON.stringify(db));
      setUsersList(db);
      notifyDbUpdate('qrisk-users');

      // If updating role of currently logged in user, sync session
      if (user && user.email.toLowerCase() === email.toLowerCase()) {
        setUser(prev => prev ? { ...prev, role } : null);
      }
    }
  };

  const deleteUser = (email: string) => {
    const dbRaw = localStorage.getItem('qrisk-users');
    if (!dbRaw) return;

    const db: User[] = JSON.parse(dbRaw);
    const updated = db.filter(u => u.email.toLowerCase() !== email.toLowerCase());

    localStorage.setItem('qrisk-users', JSON.stringify(updated));
    setUsersList(updated);
    notifyDbUpdate('qrisk-users');

    // If deleting currently logged in user, log them out
    if (user && user.email.toLowerCase() === email.toLowerCase()) {
      logout();
    }
  };

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isGuest,
    guestScanCount,
    login,
    signup,
    logout,
    setGuestMode,
    incrementGuestScanCount,
    sendResetCode,
    resetPassword,
    usersList,
    updateUserRole,
    deleteUser
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
