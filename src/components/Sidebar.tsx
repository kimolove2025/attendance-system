import React from 'react';
import { Page, UserSession, AppSettings } from '../types';
import { ROLE_CONFIG } from '../data';
import {
  LayoutDashboard,
  Users,
  ClipboardCheck,
  BarChart3,
  Settings,
  GraduationCap,
  X,
  LogOut,
} from 'lucide-react';

interface SidebarProps {
  currentPage: Page;
  onPageChange: (page: Page) => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
  session: UserSession;
  settings: AppSettings;
  onLogout: () => void;
}

export default function Sidebar({ currentPage, onPageChange, mobileOpen, onMobileClose, session, settings, onLogout }: SidebarProps) {
  const isAdmin = session.role === 'admin';

  // Teachers only see: attendance + reports
  // Admin sees everything
  const menuItems: { id: Page; label: string; icon: React.ReactNode; visible: boolean }[] = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: <LayoutDashboard size={22} />, visible: isAdmin },
    { id: 'students', label: 'إدارة الطلاب', icon: <Users size={22} />, visible: isAdmin },
    { id: 'attendance', label: 'تسجيل الغياب', icon: <ClipboardCheck size={22} />, visible: true },
    { id: 'reports', label: 'التقارير', icon: <BarChart3 size={22} />, visible: true },
    { id: 'settings', label: 'الإعدادات', icon: <Settings size={22} />, visible: isAdmin },
  ];

  const visibleItems = menuItems.filter(item => item.visible);

  const handleClick = (page: Page) => {
    onPageChange(page);
    onMobileClose();
  };

  const roleConfig = ROLE_CONFIG[session.role];
  const logoUrl = settings.schoolInfo.logoUrl;

  // Get stage info for teacher
  const getStageLabel = () => {
    if (isAdmin) return 'جميع المراحل';
    if (session.role === 'teacher_kindergarten') return '🌸 رياض أطفال';
    if (session.role === 'teacher_elementary') return '📚 ابتدائي';
    if (session.role === 'teacher_preparatory') return '🎓 إعدادي';
    return '';
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="p-5 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          {logoUrl ? (
            <img src={logoUrl} alt="شعار" className="w-11 h-11 rounded-xl object-cover shadow-lg border border-white/10" />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <GraduationCap size={24} className="text-white" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-white font-bold text-sm leading-tight truncate">{settings.schoolInfo.name || 'نظام الحضور'}</h1>
            <p className="text-slate-400 text-[10px] mt-0.5">{settings.schoolInfo.academicYear || 'إدارة الغياب المدرسي'}</p>
          </div>
        </div>
      </div>

      {/* User Info */}
      <div className="px-4 py-3 border-b border-slate-700/50">
        <div className="flex items-center gap-3 bg-slate-700/30 rounded-xl px-3 py-2.5">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg ${
            session.role === 'admin' ? 'bg-violet-500/20' :
            session.role === 'teacher_kindergarten' ? 'bg-pink-500/20' :
            session.role === 'teacher_elementary' ? 'bg-blue-500/20' :
            'bg-emerald-500/20'
          }`}>
            {roleConfig.icon}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-xs font-bold truncate">{session.name}</p>
            <p className="text-slate-400 text-[10px]">{roleConfig.label}</p>
          </div>
        </div>
        {!isAdmin && (
          <div className="mt-2 bg-slate-700/20 rounded-lg px-3 py-1.5 text-center">
            <p className="text-slate-300 text-[11px] font-medium">{getStageLabel()}</p>
          </div>
        )}
      </div>

      {/* Menu */}
      <nav className="flex-1 p-3 space-y-1">
        {visibleItems.map((item) => (
          <button
            key={item.id}
            onClick={() => handleClick(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
              currentPage === item.id
                ? 'bg-gradient-to-l from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25'
                : 'text-slate-300 hover:bg-slate-700/50 hover:text-white'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Logout & Footer */}
      <div className="p-3 border-t border-slate-700/50 space-y-3">
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-300 hover:bg-red-500/10 hover:text-red-200 transition-all"
        >
          <LogOut size={20} />
          تسجيل الخروج
        </button>
        <div className="bg-gradient-to-l from-blue-600/20 to-indigo-600/20 rounded-xl p-3 border border-blue-500/20">
          <p className="text-blue-300 text-[10px] font-medium">الإصدار 3.0 Pro</p>
          <p className="text-slate-400 text-[9px] mt-0.5">نظام متكامل لإدارة الحضور</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block fixed right-0 top-0 h-screen w-64 bg-gradient-to-b from-slate-800 to-slate-900 z-40 shadow-2xl">
        {sidebarContent}
      </aside>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onMobileClose} />
          <aside className="absolute right-0 top-0 h-full w-72 bg-gradient-to-b from-slate-800 to-slate-900 shadow-2xl animate-slideIn">
            <button
              onClick={onMobileClose}
              className="absolute left-3 top-3 text-slate-400 hover:text-white p-2 rounded-lg hover:bg-slate-700/50 transition-colors"
            >
              <X size={20} />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
