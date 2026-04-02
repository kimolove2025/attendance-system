import { useState } from 'react';
import { GraduationCap, UserPlus, Key, LogIn, Shield, X, Lock } from 'lucide-react';
import { loadUsers, getAdminSecretPassword } from '../data';

interface WelcomePageProps {
  onGoToLogin: () => void;
  onShowRegister: () => void;
  onShowForgotPassword: () => void;
  onAdminLogin: () => void;
}

export default function WelcomePage({ onGoToLogin, onShowRegister, onShowForgotPassword, onAdminLogin }: WelcomePageProps) {
  const [quickClickCount, setQuickClickCount] = useState(0);
  const [quickLoginType, setQuickLoginType] = useState<'regular' | 'secret' | null>(null);
  const [quickPasswordInput, setQuickPasswordInput] = useState('');
  const [quickError, setQuickError] = useState('');
  const [showQuickModal, setShowQuickModal] = useState(false);

  const handleAdminQuickButton = () => {
    const nextCount = quickClickCount + 1;
    setQuickClickCount(nextCount);

    if (nextCount === 1) {
      setQuickLoginType('regular');
      setShowQuickModal(true);
    }

    if (nextCount === 5) {
      setQuickLoginType('secret');
      setShowQuickModal(true);
      setQuickClickCount(0);
    }
  };

  const handleQuickLoginConfirm = () => {
    setQuickError('');
    const password = quickPasswordInput.trim();
    if (!password) {
      setQuickError('أدخل كلمة المرور');
      return;
    }

    const users = loadUsers();
    const adminUser = users.find(u => u.role === 'admin');

    if (quickLoginType === 'regular') {
      if (adminUser && password === adminUser.password) {
        onAdminLogin();
        setShowQuickModal(false);
        setQuickPasswordInput('');
        return;
      }
      setQuickError('كلمة مرور المدير غير صحيحة');
      return;
    }

    if (quickLoginType === 'secret') {
      const secret = getAdminSecretPassword();
      if (password === secret) {
        onAdminLogin();
        setShowQuickModal(false);
        setQuickPasswordInput('');
        return;
      }
      setQuickError('الكلمة السرية غير صحيحة');
      return;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/5 rounded-full blur-3xl" />
        <div className="absolute top-20 right-20 w-4 h-4 bg-blue-400/20 rounded-full animate-pulse" />
        <div className="absolute top-40 left-32 w-3 h-3 bg-pink-400/20 rounded-full animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute bottom-32 right-40 w-5 h-5 bg-emerald-400/20 rounded-full animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      <div className="relative w-full max-w-2xl text-center">
        {/* Logo & Title */}
        <div className="mb-12 animate-fadeIn">
          <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-blue-500/30 border-2 border-white/20">
            <GraduationCap size={48} className="text-white" />
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-4">أهلاً ومرحبا بكم</h1>
          <h2 className="text-2xl sm:text-3xl font-semibold text-blue-200 mb-2">في نظام مدرستنا الذكي</h2>
          <p className="text-xl font-medium text-blue-300">مجمع فاطمة الزهراء للتعليم الأساسي</p>
          <p className="text-xl font-medium text-blue-300">تصميم وبرمجة أ / كرم أحمد رفاعى</p>
        </div>

        {/* Main Actions */}
        <div className="space-y-6 animate-scaleIn">
          <button
            onClick={onGoToLogin}
            className="w-full max-w-md mx-auto py-4 bg-gradient-to-l from-blue-500 to-indigo-600 text-white rounded-2xl font-bold text-lg shadow-xl shadow-blue-500/25 hover:shadow-blue-500/40 transition-all flex items-center justify-center gap-3 hover:scale-[1.02] active:scale-[0.98]"
          >
            <LogIn size={24} />
            تسجيل الدخول
          </button>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={onShowRegister}
              className="flex-1 max-w-xs py-3 bg-white/10 backdrop-blur-xl border border-white/20 text-white rounded-xl font-semibold hover:bg-white/20 transition-all flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98]"
            >
              <UserPlus size={20} />
              مستخدم جديد
            </button>

            <button
              onClick={onShowForgotPassword}
              className="flex-1 max-w-xs py-3 bg-white/10 backdrop-blur-xl border border-white/20 text-white rounded-xl font-semibold hover:bg-white/20 transition-all flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98]"
            >
              <Key size={20} />
              نسيت كلمة السر
            </button>
          </div>
        </div>

          <div className="mt-4 text-sm text-center space-y-1">
            <button
              onClick={handleAdminQuickButton}
              className="mx-auto px-3 py-2 bg-amber-500/90 hover:bg-amber-600 text-white rounded-lg font-semibold transition-colors"
            >
              دخول سريع لمدير النظام
            </button>
            <p className="text-amber-200/70">انقر مرة واحدة لكلمة مرور المدير، 5 مرات لكلمة المرور السرية</p>
            <p className="text-xs text-white/80">النقر الحالي: {quickClickCount}</p>
          </div>

        {/* Footer */}
        <p className="text-center text-blue-200/30 text-sm mt-12">
          نظام الحضور والغياب الإلكتروني v3.0 © {new Date().getFullYear()}
        </p>
      </div>

      {showQuickModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <Shield size={20} className="text-amber-500" />
                {quickLoginType === 'regular' ? 'دخول مدير النظام' : 'دخول مدير النظام (سرّي)'}
              </h3>
              <button
                onClick={() => { setShowQuickModal(false); setQuickError(''); setQuickPasswordInput(''); }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-medium text-slate-700">أدخل كلمة المرور</label>
              <div className="relative">
                <input
                  type="password"
                  value={quickPasswordInput}
                  onChange={(e) => setQuickPasswordInput(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                  placeholder={quickLoginType === 'regular' ? 'كلمة مرور المدير العادية' : 'كلمة المرور السرية'}
                />
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>

              {quickError && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2 text-red-700 text-sm">
                  ⚠️ {quickError}
                </div>
              )}

              <button
                onClick={handleQuickLoginConfirm}
                className="w-full py-2.5 bg-gradient-to-l from-amber-500 to-orange-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all"
              >
                تسجيل الدخول
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}