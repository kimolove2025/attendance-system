import { useState } from 'react';
import { UserRole, UserSession, AppSettings } from '../types';
import { ROLE_CONFIG } from '../data';
import { GraduationCap, Lock, User, Eye, EyeOff, LogIn, Shield, BookOpen, Baby, School } from 'lucide-react';

interface LoginPageProps {
  settings: AppSettings;
  onLogin: (session: UserSession) => void;
}

const roles: { id: UserRole; icon: React.ReactNode; gradient: string; shadow: string; desc: string }[] = [
  {
    id: 'admin',
    icon: <Shield size={32} />,
    gradient: 'from-violet-500 to-purple-600',
    shadow: 'shadow-violet-500/30',
    desc: 'إدارة كاملة للنظام',
  },
  {
    id: 'teacher_kindergarten',
    icon: <Baby size={32} />,
    gradient: 'from-pink-500 to-rose-500',
    shadow: 'shadow-pink-500/30',
    desc: 'تسجيل حضور رياض الأطفال',
  },
  {
    id: 'teacher_elementary',
    icon: <BookOpen size={32} />,
    gradient: 'from-blue-500 to-indigo-500',
    shadow: 'shadow-blue-500/30',
    desc: 'تسجيل حضور الابتدائي',
  },
  {
    id: 'teacher_preparatory',
    icon: <School size={32} />,
    gradient: 'from-emerald-500 to-teal-500',
    shadow: 'shadow-emerald-500/30',
    desc: 'تسجيل حضور الإعدادي',
  },
];

export default function LoginPage({ settings, onLogin }: LoginPageProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [teacherName, setTeacherName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);

  const handleLogin = () => {
    if (!selectedRole) {
      setError('اختر نوع المستخدم أولاً');
      return;
    }

    if (selectedRole !== 'admin' && !teacherName.trim()) {
      setError('أدخل اسم المعلم');
      return;
    }

    if (!password) {
      setError('أدخل كلمة المرور');
      return;
    }

    const correctPassword = settings.passwords[selectedRole];

    if (password !== correctPassword) {
      setError('كلمة المرور غير صحيحة');
      setShaking(true);
      setTimeout(() => setShaking(false), 500);
      return;
    }

    const roleConfig = ROLE_CONFIG[selectedRole];
    const session: UserSession = {
      role: selectedRole,
      name: selectedRole === 'admin' ? 'مدير النظام' : teacherName.trim(),
      stage: roleConfig.stage,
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
        {/* Floating shapes */}
        <div className="absolute top-20 right-20 w-4 h-4 bg-blue-400/20 rounded-full animate-pulse" />
        <div className="absolute top-40 left-32 w-3 h-3 bg-pink-400/20 rounded-full animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute bottom-32 right-40 w-5 h-5 bg-emerald-400/20 rounded-full animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      <div className="relative w-full max-w-xl">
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
          {/* Role Selection */}
          <div className="p-6 pb-0">
            <h2 className="text-white font-bold text-base mb-4 flex items-center gap-2">
              <User size={18} className="text-blue-300" />
              اختر نوع المستخدم
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {roles.map((role) => (
                <button
                  key={role.id}
                  onClick={() => {
                    setSelectedRole(role.id);
                    setError('');
                    setPassword('');
                  }}
                  className={`relative p-4 rounded-2xl border-2 transition-all duration-300 text-center group ${
                    selectedRole === role.id
                      ? `bg-gradient-to-br ${role.gradient} border-transparent text-white shadow-xl ${role.shadow} scale-[1.02]`
                      : 'border-white/10 hover:border-white/30 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  <div className={`mx-auto mb-2 ${selectedRole === role.id ? 'scale-110' : 'group-hover:scale-110'} transition-transform`}>
                    {role.icon}
                  </div>
                  <p className="text-xs font-bold leading-tight">{ROLE_CONFIG[role.id].label}</p>
                  {selectedRole === role.id && (
                    <div className="absolute -top-1 -right-1 w-5 h-5 bg-white rounded-full flex items-center justify-center shadow-lg">
                      <span className="text-green-500 text-xs">✓</span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Login Form */}
          <div className="p-6 space-y-4">
            {selectedRole && selectedRole !== 'admin' && (
              <div className="animate-fadeIn">
                <label className="block text-sm font-medium text-blue-200 mb-1.5">
                  <User size={14} className="inline ml-1" />
                  اسم المعلم
                </label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => { setTeacherName(e.target.value); setError(''); }}
                  onKeyDown={handleKeyDown}
                  placeholder="أدخل اسمك الكامل"
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/40 text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400 outline-none transition-all backdrop-blur-sm"
                />
              </div>
            )}

            {selectedRole && (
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
            )}

            {error && (
              <div className="bg-red-500/20 border border-red-400/30 rounded-xl px-4 py-2.5 text-red-200 text-sm font-medium animate-fadeIn flex items-center gap-2">
                <span className="text-red-300">⚠️</span>
                {error}
              </div>
            )}

            <button
              onClick={handleLogin}
              disabled={!selectedRole}
              className="w-full py-3.5 bg-gradient-to-l from-blue-500 to-indigo-600 text-white rounded-xl font-bold text-sm shadow-xl shadow-blue-500/25 hover:shadow-blue-500/40 transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99]"
            >
              <LogIn size={20} />
              تسجيل الدخول
            </button>

            {selectedRole && (
              <p className="text-center text-white/30 text-xs animate-fadeIn">
                {roles.find(r => r.id === selectedRole)?.desc}
              </p>
            )}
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
