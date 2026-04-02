import { useState } from 'react';
import { UserSession, AppSettings } from '../types';
import { loadUsers } from '../data';
import { GraduationCap, Lock, User as UserIcon, Eye, EyeOff, LogIn } from 'lucide-react';

interface LoginPageProps {
  settings: AppSettings;
  onLogin: (session: UserSession) => void;
  onGoBack: () => void;
}

export default function LoginPage({ settings, onLogin, onGoBack }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);

  const handleLogin = () => {
    if (!username.trim()) {
      setError('أدخل اسم المستخدم');
      return;
    }

    if (!password) {
      setError('أدخل كلمة المرور');
      return;
    }

    // البحث عن المستخدم في قاعدة البيانات المسجلة
    const users = loadUsers();
    const user = users.find(u => u.name === username.trim());

    if (!user || user.password !== password) {
      setError('اسم المستخدم أو كلمة المرور غير صحيحة');
      setShaking(true);
      setTimeout(() => setShaking(false), 500);
      return;
    }

    // تسجيل دخول المستخدم
    const session: UserSession = {
      role: user.role,
      name: user.name,
      stage: user.stage,
      grade: user.grade,
      className: user.className,
      childName: user.childName,
      loginTime: new Date().toISOString(),
    };

    onLogin(session);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleLogin();
  };

  const schoolName = settings.schoolInfo.name || 'نظام الحضور والغياب المدرسي';
  const logoUrl = settings.schoolInfo.logoUrl;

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

      <div className="relative w-full max-w-md">
        <div className="flex justify-between items-center mb-4 animate-fadeIn">
          <button
            onClick={onGoBack}
            className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg border border-white/20 font-medium text-xs"
          >
            ← الرجوع
          </button>
          <span className="text-xs text-blue-100/80">لاختيارات: مستخدم جديد | نسيت كلمة المرور</span>
        </div>

        {/* Logo & Title */}
        <div className="text-center mb-8 animate-fadeIn">
          {logoUrl ? (
            <img src={logoUrl} alt="شعار المدرسة" className="w-20 h-20 rounded-2xl mx-auto mb-4 shadow-2xl object-cover border-2 border-white/20" />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center mx-auto mb-4 shadow-2xl shadow-blue-500/30 border-2 border-white/20">
              <GraduationCap size={40} className="text-white" />
            </div>
          )}
          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">{schoolName}</h1>
          <p className="text-blue-200/70 text-sm">نظام الحضور والغياب الإلكتروني</p>
          {settings.schoolInfo.academicYear && (
            <div className="inline-flex items-center gap-2 mt-3 px-4 py-1.5 bg-white/10 rounded-full border border-white/10">
              <span className="text-blue-200 text-xs">العام الدراسي: {settings.schoolInfo.academicYear}</span>
            </div>
          )}
        </div>

        {/* Login Card */}
        <div className={`bg-white/10 backdrop-blur-xl rounded-3xl border border-white/20 shadow-2xl overflow-hidden animate-scaleIn ${shaking ? 'animate-shake' : ''}`}>
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-500/20 to-indigo-500/20 px-6 py-4 border-b border-white/10">
            <h2 className="text-white font-bold text-lg flex items-center gap-2">
              <LogIn size={20} className="text-blue-300" />
              تسجيل الدخول
            </h2>
            <p className="text-blue-200/60 text-xs mt-1">استخدم بيانات حسابك المسجل</p>
          </div>

          {/* Login Form */}
          <div className="p-6 space-y-4">
            {/* Username */}
            <div className="animate-fadeIn">
              <label className="block text-sm font-medium text-blue-200 mb-1.5">
                <UserIcon size={14} className="inline ml-1" />
                اسم المستخدم
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => { setUsername(e.target.value); setError(''); }}
                onKeyDown={handleKeyDown}
                placeholder="أدخل اسم المستخدم"
                className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none transition-all backdrop-blur-sm"
              />
            </div>

            {/* Password */}
            <div className="animate-fadeIn">
              <label className="block text-sm font-medium text-blue-200 mb-1.5">
                <Lock size={14} className="inline ml-1" />
                كلمة المرور
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                  onKeyDown={handleKeyDown}
                  placeholder="أدخل كلمة المرور"
                  className="w-full px-4 py-3 pl-12 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none transition-all backdrop-blur-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white/80 transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-500/20 border border-red-400/30 rounded-xl px-4 py-2.5 text-red-200 text-sm font-medium animate-fadeIn flex items-center gap-2">
                <span className="text-red-300">⚠️</span>
                {error}
              </div>
            )}

            {/* Info Message */}
            <div className="bg-blue-500/20 border border-blue-400/30 rounded-xl px-4 py-2.5 text-blue-200 text-xs">
              💡 إذا لم تكن لديك حساب، عد إلى الصفحة السابقة واختر "مستخدم جديد"
            </div>

            {/* Login Button */}
            <button
              onClick={handleLogin}
              className="w-full py-3.5 bg-gradient-to-l from-blue-500 to-indigo-600 text-white rounded-xl font-bold text-sm shadow-xl shadow-blue-500/25 hover:shadow-blue-500/40 transition-all flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.99]"
            >
              <LogIn size={20} />
              تسجيل الدخول
            </button>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-blue-200/30 text-xs mt-6">
          نظام الحضور والغياب الإلكتروني v3.0 © {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
