import { useState, useCallback, useEffect } from 'react';
import { Page, Student, AttendanceRecord, UserSession, AppSettings } from './types';
import {
  loadStudents, saveStudents,
  loadAttendance, saveAttendance,
  loadSettings, saveSettings,
  loadSession, saveSession,
  initializeDefaultAdmin,
  ROLE_CONFIG,
} from './data';
import { generateDemoStudents, generateDemoAttendance } from './demoData';
import WelcomePage from './components/WelcomePage';
import LoginPage from './components/LoginPage';
import RegisterModal from './components/RegisterModal';
import ForgotPasswordModal from './components/ForgotPasswordModal';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Students from './components/Students';
import Attendance from './components/Attendance';
import Reports from './components/Reports';
import Settings from './components/Settings';
import { Menu, LogOut } from 'lucide-react';

type AuthPage = 'welcome' | 'login';

export default function App() {
  const [session, setSession] = useState<UserSession | null>(loadSession);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [currentPage, setCurrentPage] = useState<Page>('attendance');
  const [authPage, setAuthPage] = useState<AuthPage>('welcome');
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);
  const [students, setStudents] = useState<Student[]>(() => {
    const existing = loadStudents();
    if (existing.length === 0) {
      // Auto-load demo data on first run
      const demoStudents = generateDemoStudents();
      saveStudents(demoStudents);
      return demoStudents;
    }
    return existing;
  });
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() => {
    const existing = loadAttendance();
    if (existing.length === 0) {
      const currentStudents = loadStudents();
      if (currentStudents.length > 0 || students.length > 0) {
        const studs = currentStudents.length > 0 ? currentStudents : students;
        const demoAttendance = generateDemoAttendance(studs);
        saveAttendance(demoAttendance);
        return demoAttendance;
      }
    }
    return existing;
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Save settings whenever they change
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Initialize default admin user on app start
  useEffect(() => {
    initializeDefaultAdmin();
  }, []);

  const handleStudentsChange = useCallback((newStudents: Student[]) => {
    setStudents(newStudents);
    saveStudents(newStudents);
  }, []);

  const handleAttendanceChange = useCallback((newAttendance: AttendanceRecord[]) => {
    setAttendance(newAttendance);
    saveAttendance(newAttendance);
  }, []);

  const handleSettingsChange = useCallback((newSettings: AppSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
  }, []);

  const handleLogin = useCallback((newSession: UserSession) => {
    setSession(newSession);
    saveSession(newSession);
    // Set default page based on role
    if (newSession.role === 'admin') {
      setCurrentPage('dashboard');
    } else {
      // Teachers go directly to attendance
      setCurrentPage('attendance');
    }
  }, []);

  const handleAdminLogin = useCallback(() => {
    // Quick admin login with default credentials
    const adminSession: UserSession = {
      role: 'admin',
      name: 'مدير النظام',
      loginTime: new Date().toISOString(),
    };
    setSession(adminSession);
    saveSession(adminSession);
    setCurrentPage('dashboard');
  }, []);

  const handleLogout = useCallback(() => {
    setSession(null);
    saveSession(null);
  }, []);

  // If not logged in, show auth pages
  if (!session) {
    return (
      <>
        {authPage === 'welcome' ? (
          <WelcomePage
            onGoToLogin={() => setAuthPage('login')}
            onShowRegister={() => setShowRegisterModal(true)}
            onShowForgotPassword={() => setShowForgotPasswordModal(true)}
            onAdminLogin={handleAdminLogin}
          />
        ) : (
          <LoginPage settings={settings} onLogin={handleLogin} onGoBack={() => setAuthPage('welcome')} />
        )}
        <RegisterModal
          isOpen={showRegisterModal}
          onClose={() => setShowRegisterModal(false)}
          onSuccess={() => {
            alert('تم التسجيل بنجاح! يمكنك الآن تسجيل الدخول.');
            setShowRegisterModal(false);
            setAuthPage('login');
          }}
        />
        <ForgotPasswordModal
          isOpen={showForgotPasswordModal}
          onClose={() => setShowForgotPasswordModal(false)}
          onSuccess={() => {
            alert('تم تحديث كلمة المرور بنجاح!');
            setShowForgotPasswordModal(false);
          }}
        />
      </>
    );
  }

  const isAdmin = session.role === 'admin';

  // Teachers have access to attendance, reports, and students (for their stage)
  const handlePageChange = (page: Page) => {
    if (!isAdmin && (page === 'dashboard' || page === 'settings')) {
      return; // Block access for teachers
    }
    setCurrentPage(page);
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return isAdmin ? <Dashboard students={students} attendance={attendance} /> : null;
      case 'students':
        return (
          <Students
            students={students}
            onStudentsChange={handleStudentsChange}
            settings={settings}
            session={session}
            onSettingsChange={handleSettingsChange}
          />
        );
      case 'attendance':
        return (
          <Attendance
            students={students}
            attendance={attendance}
            onAttendanceChange={handleAttendanceChange}
            session={session}
          />
        );
      case 'reports':
        return <Reports students={students} attendance={attendance} session={session} settings={settings} />;
      case 'settings':
        return isAdmin ? (
          <Settings
            students={students}
            attendance={attendance}
            onStudentsChange={handleStudentsChange}
            onAttendanceChange={handleAttendanceChange}
            settings={settings}
            onSettingsChange={handleSettingsChange}
            session={session}
          />
        ) : null;
    }
  };

  const pageTitle: Record<Page, string> = {
    dashboard: 'لوحة التحكم',
    students: 'إدارة الطلاب',
    attendance: 'تسجيل الغياب',
    reports: 'التقارير',
    settings: 'الإعدادات',
  };

  const roleConfig = ROLE_CONFIG[session.role];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50/30 to-slate-100">
      <Sidebar
        currentPage={currentPage}
        onPageChange={handlePageChange}
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
        session={session}
        settings={settings}
        onLogout={handleLogout}
      />

      {/* Main Content */}
      <main className="lg:mr-64 min-h-screen">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-lg border-b border-slate-200/50 px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 hover:bg-slate-100 rounded-xl transition-colors"
            >
              <Menu size={22} className="text-slate-600" />
            </button>
            <div className="flex-1">
              <h1 className="text-lg font-bold text-slate-800">{pageTitle[currentPage]}</h1>
              {!isAdmin && session.stage && (
                <p className="text-xs text-slate-500">
                  {roleConfig.icon} {roleConfig.label}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 bg-slate-100 rounded-xl px-3 py-1.5">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-xs text-slate-600 font-medium">{session.name}</span>
              </div>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-md ${
                isAdmin ? 'bg-gradient-to-br from-violet-500 to-purple-600 shadow-violet-500/20' :
                session.role === 'teacher_kindergarten' ? 'bg-gradient-to-br from-pink-500 to-rose-600 shadow-pink-500/20' :
                session.role === 'teacher_elementary' ? 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/20' :
                'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/20'
              }`}>
                {session.name.charAt(0)}
              </div>
              <button
                onClick={handleLogout}
                className="p-2 hover:bg-red-50 rounded-xl transition-colors text-slate-400 hover:text-red-500"
                title="تسجيل الخروج"
              >
                <LogOut size={18} />
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-4 sm:p-6 lg:p-8">
          {renderPage()}
        </div>
      </main>
    </div>
  );
}
