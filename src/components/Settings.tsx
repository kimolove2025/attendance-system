import { useState, useEffect } from 'react';
import { Student, AttendanceRecord, AppSettings, UserSession } from '../types';
import { STAGES, DEFAULT_SETTINGS, getSheetStructureGuide, loadUsers, saveUsers, getAdminSecretPassword, saveAdminSecretPassword, generateId } from '../data';
import {
  generateDemoStudents, generateDemoAttendance,
  hasDemoData, countDemoData, removeDemoStudents, removeDemoAttendance,
  getDemoDataSummary,
} from '../demoData';
import {
  Database, Trash2, Download, Upload, Shield, Info, AlertTriangle, CheckCircle2,
  Key, School, Globe, Image, Users, Settings as SettingsIcon,
  FileSpreadsheet, RotateCcw, Sparkles, XCircle, Eye, EyeOff,
  Plus, Edit, UserX, RefreshCw, Filter, UserCheck, X
} from 'lucide-react';

interface SettingsProps {
  students: Student[];
  attendance: AttendanceRecord[];
  onStudentsChange: (students: Student[]) => void;
  onAttendanceChange: (records: AttendanceRecord[]) => void;
  settings: AppSettings;
  onSettingsChange: (settings: AppSettings) => void;
  session: UserSession;
}

type SettingsTab = 'school' | 'google' | 'password' | 'users' | 'permissions' | 'backup' | 'danger';

export default function Settings({
  students,
  attendance,
  onStudentsChange,
  onAttendanceChange,
  settings,
  onSettingsChange,
  session,
}: SettingsProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('school');
  const [showDeleteAll, setShowDeleteAll] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<'students' | 'attendance' | 'all'>('all');
  const [importResult, setImportResult] = useState<string | null>(null);
  const [showSampleData, setShowSampleData] = useState(false);
  const [showDeleteDemo, setShowDeleteDemo] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [showStructure, setShowStructure] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState({ current: false, new: false, confirm: false });
  const [passwordError, setPasswordError] = useState('');
  const [adminCurrentPassword, setAdminCurrentPassword] = useState('');
  const [secretPassword, setSecretPassword] = useState('');
  const [newSecretPassword, setNewSecretPassword] = useState('');
  const [confirmSecretPassword, setConfirmSecretPassword] = useState('');
  const [showSecretPasswords, setShowSecretPasswords] = useState({ current: false, new: false, confirm: false });
  const [secretPasswordError, setSecretPasswordError] = useState('');
  const [users, setUsers] = useState<any[]>([]);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [showDeleteUserModal, setShowDeleteUserModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [userFilter, setUserFilter] = useState<string>('all');
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'parent' as any,
    stage: '' as any,
    grade: '',
    className: '',
    childName: '',
  });
  const [editUser, setEditUser] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'parent' as any,
    stage: '' as any,
    grade: '',
    className: '',
    childName: '',
  });
  const [userPassword, setUserPassword] = useState({
    newPassword: '',
    confirmPassword: '',
  });
  const [userPasswordError, setUserPasswordError] = useState('');

  const [sheetCreationInfo, setSheetCreationInfo] = useState('');
  const [showSheetTemplate, setShowSheetTemplate] = useState(false);

  const isAdmin = session.role === 'admin';

  // Load admin current password when password tab is opened
  useEffect(() => {
    if (activeTab === 'password' && isAdmin) {
      const users = loadUsers();
      const adminUser = users.find(u => u.role === 'admin');
      if (adminUser) {
        setAdminCurrentPassword(adminUser.password);
        // Pre-fill current password field for admin
        setCurrentPassword(adminUser.password);
      }
      // Load secret password
      setSecretPassword(getAdminSecretPassword());
    }
  }, [activeTab, isAdmin]);

  // Load users when users tab is opened
  useEffect(() => {
    if (activeTab === 'users' && isAdmin) {
      const allUsers = loadUsers();
      setUsers(allUsers);
    }
  }, [activeTab, isAdmin]);

  const showNotification = (msg: string) => {
    setSaveMsg(msg);
    setTimeout(() => setSaveMsg(''), 3000);
  };

  const updateSchoolInfo = (field: string, value: string) => {
    onSettingsChange({
      ...settings,
      schoolInfo: { ...settings.schoolInfo, [field]: value },
    });
  };

  const updateGoogleSheets = (field: string, value: any) => {
    onSettingsChange({
      ...settings,
      googleSheets: { ...settings.googleSheets, [field]: value },
    });
  };

  const updateSheetName = (stage: string, value: string) => {
    onSettingsChange({
      ...settings,
      googleSheets: {
        ...settings.googleSheets,
        sheetNames: { ...settings.googleSheets.sheetNames, [stage]: value },
      },
    });
  };

  const updatePermission = (key: string, value: boolean) => {
    onSettingsChange({
      ...settings,
      permissions: { ...settings.permissions, [key]: value },
    });
  };

  const generateCSV = (headers: string[], rows: Array<string[]> = []) => {
    const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;
    return [headers, ...rows].map(row => row.map(quote).join(',')).join('\n');
  };

  const downloadTextFile = (content: string, filename: string, mimeType = 'application/json') => {
    let newContent = content;
    if (mimeType.startsWith('text/csv')) {
      newContent = "\uFEFF" + content;
    }
    const blob = new Blob([newContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsvTemplate = (stage: { id: string, name: string }) => {
    const headers = ['كود الطالب', 'اسم الطالب', 'الرقم القومي', 'الصف', 'الفصل', 'اسم ولي الأمر', 'هاتف ولي الأمر'];
    const csvContent = generateCSV(headers);
    downloadTextFile(csvContent, `قالب-${stage.name}.csv`, 'text/csv;charset=utf-8;');
    showNotification(`تم تنزيل قالب CSV لـ ${stage.name}`);
  };

  const handleChangePassword = () => {
    setPasswordError('');

    if (!currentPassword.trim()) {
      setPasswordError('أدخل كلمة المرور الحالية');
      return;
    }


    if (!newPassword.trim()) {
      setPasswordError('أدخل كلمة المرور الجديدة');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('كلمات المرور الجديدة غير متطابقة');
      return;
    }

    if (newPassword.length < 4) {
      setPasswordError('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
      return;
    }

    // التحقق من كلمة المرور الحالية
    const users = loadUsers();
    const currentUser = users.find((u: any) => u.name === session.name);

    if (!currentUser || currentUser.password !== currentPassword) {
      setPasswordError('كلمة المرور الحالية غير صحيحة');
      return;
    }

    // تحديث كلمة المرور
    currentUser.password = newPassword;
    const updatedUsers = users.map((u: any) => u.id === currentUser.id ? currentUser : u);
    saveUsers(updatedUsers);

    // تحديث الحالة المحلية
    setAdminCurrentPassword(newPassword);

    // تنظيف النموذج
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    showNotification('تم تحديث كلمة المرور بنجاح ✅');
  };

  const handleChangeSecretPassword = () => {
    setSecretPasswordError('');

    if (!secretPassword.trim()) {
      setSecretPasswordError('أدخل كلمة المرور السرية الحالية');
      return;
    }

    if (!newSecretPassword.trim()) {
      setSecretPasswordError('أدخل كلمة المرور السرية الجديدة');
      return;
    }

    if (newSecretPassword !== confirmSecretPassword) {
      setSecretPasswordError('كلمات المرور السرية الجديدة غير متطابقة');
      return;
    }

    if (newSecretPassword.length < 6) {
      setSecretPasswordError('كلمة المرور السرية يجب أن تكون 6 أحرف على الأقل');
      return;
    }

    // التحقق من كلمة المرور السرية الحالية
    const currentSecretPassword = getAdminSecretPassword();
    if (currentSecretPassword !== secretPassword) {
      setSecretPasswordError('كلمة المرور السرية الحالية غير صحيحة');
      return;
    }

    // تحديث كلمة المرور السرية
    saveAdminSecretPassword(newSecretPassword);

    // تحديث الحالة المحلية
    setSecretPassword(newSecretPassword);

    // تنظيف النموذج
    setNewSecretPassword('');
    setConfirmSecretPassword('');
    showNotification('تم تحديث كلمة المرور السرية بنجاح ✅');
  };

  // User Management Functions
  const handleAddUser = () => {
    if (!newUser.name.trim()) {
      showNotification('أدخل اسم المستخدم');
      return;
    }

    if (!newUser.password.trim()) {
      showNotification('أدخل كلمة المرور');
      return;
    }

    if (newUser.password.length < 4) {
      showNotification('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
      return;
    }

    // Check if user already exists
    const existingUsers = loadUsers();
    if (existingUsers.some(u => u.name === newUser.name.trim())) {
      showNotification('اسم المستخدم موجود بالفعل');
      return;
    }

    const user = {
      id: generateId(),
      name: newUser.name.trim(),
      email: newUser.email.trim() || undefined,
      phone: newUser.phone.trim() || undefined,
      password: newUser.password,
      role: newUser.role,
      stage: newUser.role !== 'parent' ? newUser.stage : undefined,
      grade: newUser.role !== 'parent' ? newUser.grade : undefined,
      className: newUser.role !== 'parent' ? newUser.className : undefined,
      childName: newUser.role === 'parent' ? newUser.childName : undefined,
      createdAt: new Date().toISOString(),
    };

    const updatedUsers = [...existingUsers, user];
    saveUsers(updatedUsers);
    setUsers(updatedUsers);

    // Reset form
    setNewUser({
      name: '',
      email: '',
      phone: '',
      password: '',
      role: 'parent',
      stage: '',
      grade: '',
      className: '',
      childName: '',
    });

    setShowAddUserModal(false);
    showNotification('تم إضافة المستخدم بنجاح ✅');
  };

  const handleEditUser = () => {
    if (!editUser.name.trim()) {
      showNotification('أدخل اسم المستخدم');
      return;
    }

    const existingUsers = loadUsers();
    const updatedUsers = existingUsers.map(u =>
      u.id === selectedUser.id
        ? {
            ...u,
            name: editUser.name.trim(),
            email: editUser.email.trim() || undefined,
            phone: editUser.phone.trim() || undefined,
            role: editUser.role,
            stage: editUser.role !== 'parent' ? editUser.stage : undefined,
            grade: editUser.role !== 'parent' ? editUser.grade : undefined,
            className: editUser.role !== 'parent' ? editUser.className : undefined,
            childName: editUser.role === 'parent' ? editUser.childName : undefined,
          }
        : u
    );

    saveUsers(updatedUsers);
    setUsers(updatedUsers);
    setShowEditUserModal(false);
    setSelectedUser(null);
    showNotification('تم تحديث المستخدم بنجاح ✅');
  };

  const handleDeleteUser = () => {
    if (!selectedUser) return;

    const existingUsers = loadUsers();
    const updatedUsers = existingUsers.filter(u => u.id !== selectedUser.id);
    saveUsers(updatedUsers);
    setUsers(updatedUsers);
    setShowDeleteUserModal(false);
    setSelectedUser(null);
    showNotification('تم حذف المستخدم بنجاح ✅');
  };

  const handleResetUserPassword = (userId: string) => {
    const existingUsers = loadUsers();
    const updatedUsers = existingUsers.map(u =>
      u.id === userId
        ? { ...u, password: '123456' } // Default reset password
        : u
    );
    saveUsers(updatedUsers);
    setUsers(updatedUsers);
    showNotification('تم إعادة تعيين كلمة المرور إلى 123456 ✅');
  };

  const handleChangeUserPassword = () => {
    setUserPasswordError('');

    if (!userPassword.newPassword.trim()) {
      setUserPasswordError('أدخل كلمة المرور الجديدة');
      return;
    }

    if (userPassword.newPassword !== userPassword.confirmPassword) {
      setUserPasswordError('كلمات المرور غير متطابقة');
      return;
    }

    if (userPassword.newPassword.length < 4) {
      setUserPasswordError('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
      return;
    }

    if (!selectedUser) return;

    const existingUsers = loadUsers();
    const updatedUsers = existingUsers.map(u =>
      u.id === selectedUser.id
        ? { ...u, password: userPassword.newPassword }
        : u
    );
    saveUsers(updatedUsers);
    setUsers(updatedUsers);
    setShowChangePasswordModal(false);
    setSelectedUser(null);
    setUserPassword({ newPassword: '', confirmPassword: '' });
    showNotification(`تم تغيير كلمة مرور ${selectedUser.name} بنجاح ✅`);
  };

  const filteredUsers = users.filter(user => {
    if (userFilter === 'all') return true;
    return user.role === userFilter;
  });

  const handleGenerateGoogleSheetsTemplate = () => {
    // TODO: Implement this function
  };

  const handleCopySheetTemplate = () => {
    // TODO: Implement this function
  }

  const handleDownloadSheetTemplate = () => {
    // TODO: Implement this function
  }

  const handleExportAll = () => {
    const data = {
      version: '3.0',
      exportDate: new Date().toISOString(),
      students,
      attendance,
      settings,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `school_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('تم تصدير النسخة الاحتياطية ✅');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (data.students && Array.isArray(data.students)) onStudentsChange(data.students);
        if (data.attendance && Array.isArray(data.attendance)) onAttendanceChange(data.attendance);
        if (data.settings) onSettingsChange({ ...DEFAULT_SETTINGS, ...data.settings });
        setImportResult('تم استيراد البيانات بنجاح ✨');
      } catch {
        setImportResult('خطأ في قراءة الملف. تأكد من صحة التنسيق.');
      }
      setTimeout(() => setImportResult(null), 3000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDelete = () => {
    if (deleteTarget === 'students' || deleteTarget === 'all') onStudentsChange([]);
    if (deleteTarget === 'attendance' || deleteTarget === 'all') onAttendanceChange([]);
    setShowDeleteAll(false);
    showNotification('تم حذف البيانات');
  };

  const handleAddSampleData = () => {
    const demoStudents = generateDemoStudents();
    const demoAttendance = generateDemoAttendance(demoStudents);
    // Remove any existing demo data first, then add fresh
    const cleanStudents = removeDemoStudents(students);
    const cleanAttendance = removeDemoAttendance(attendance, students);
    onStudentsChange([...cleanStudents, ...demoStudents]);
    onAttendanceChange([...cleanAttendance, ...demoAttendance]);
    setShowSampleData(false);
    showNotification(`تمت إضافة ${demoStudents.length} طالب تجريبي مع سجلات الحضور ✅`);
  };

  const handleRemoveSampleData = () => {
    const cleanStudents = removeDemoStudents(students);
    const cleanAttendance = removeDemoAttendance(attendance, students);
    onStudentsChange(cleanStudents);
    onAttendanceChange(cleanAttendance);
    setShowDeleteDemo(false);
    showNotification('تم حذف جميع البيانات التجريبية ✅');
  };

  const demoExists = hasDemoData(students);
  const demoCounts = demoExists ? countDemoData(students, attendance) : { students: 0, attendance: 0 };
  const demoSummary = demoExists ? getDemoDataSummary(students) : [];

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      updateSchoolInfo('logoUrl', base64);
      showNotification('تم تحديث الشعار ✅');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode; adminOnly?: boolean }[] = [
    { id: 'school', label: 'بيانات المدرسة', icon: <School size={18} /> },
    { id: 'google', label: 'Google Sheets', icon: <FileSpreadsheet size={18} /> },
    { id: 'password', label: 'كلمة المرور', icon: <Key size={18} /> },
    { id: 'users', label: 'المستخدمين', icon: <Users size={18} />, adminOnly: true },
    { id: 'permissions', label: 'الصلاحيات', icon: <Shield size={18} />, adminOnly: true },
    { id: 'backup', label: 'النسخ الاحتياطي', icon: <Database size={18} /> },
    { id: 'danger', label: 'متقدم', icon: <AlertTriangle size={18} />, adminOnly: true },
  ];

  const visibleTabs = tabs.filter(t => !t.adminOnly || isAdmin);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <SettingsIcon size={24} className="text-blue-500" />
          الإعدادات
        </h2>
        <p className="text-slate-500 text-sm mt-1">إدارة وتكوين النظام بالكامل</p>
      </div>

      {saveMsg && (
        <div className="bg-green-50 text-green-700 border border-green-200 rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 size={16} />
          {saveMsg}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="bg-white rounded-2xl p-2 shadow-sm border border-slate-200 flex flex-wrap gap-1">
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-blue-500 text-white shadow-md'
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* === School Info Tab === */}
      {activeTab === 'school' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-6 animate-fadeIn">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <School size={20} className="text-blue-500" />
            بيانات المدرسة
          </h3>

          {/* Logo Upload */}
          <div className="flex items-center gap-6">
            <div className="relative">
              {settings.schoolInfo.logoUrl ? (
                <img src={settings.schoolInfo.logoUrl} alt="شعار المدرسة" className="w-24 h-24 rounded-2xl object-cover border-2 border-slate-200 shadow-md" />
              ) : (
                <div className="w-24 h-24 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center">
                  <Image size={32} className="text-slate-400" />
                </div>
              )}
            </div>
            <div>
              <h4 className="font-medium text-slate-700 mb-1">شعار المدرسة</h4>
              <p className="text-xs text-slate-500 mb-3">يظهر في صفحة الدخول والتقارير (PNG, JPG)</p>
              <div className="flex gap-2">
                <label className="flex items-center gap-2 bg-blue-50 text-blue-600 border border-blue-200 px-4 py-2 rounded-xl text-xs font-medium cursor-pointer hover:bg-blue-100 transition-colors">
                  <Upload size={14} />
                  رفع شعار
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                {settings.schoolInfo.logoUrl && (
                  <button
                    onClick={() => { updateSchoolInfo('logoUrl', ''); showNotification('تم حذف الشعار'); }}
                    className="flex items-center gap-2 bg-red-50 text-red-600 border border-red-200 px-4 py-2 rounded-xl text-xs font-medium hover:bg-red-100 transition-colors"
                  >
                    <Trash2 size={14} />
                    حذف
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* School Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* بيانات المدرسة الأساسية */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">اسم المدرسة</label>
              <input type="text" value={settings.schoolInfo.name} onChange={(e) => updateSchoolInfo('name', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="أدخل اسم المدرسة" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">العام الدراسي</label>
              <input type="text" value={settings.schoolInfo.academicYear} onChange={(e) => updateSchoolInfo('academicYear', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="2025-2026" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">رقم هاتف المدرسة</label>
              <input type="tel" value={settings.schoolInfo.phone} onChange={(e) => updateSchoolInfo('phone', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="01XXXXXXXXX" dir="ltr" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">البريد الإلكتروني للمدرسة</label>
              <input type="email" value={settings.schoolInfo.email} onChange={(e) => updateSchoolInfo('email', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="school@example.com" dir="ltr" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">العنوان</label>
              <input type="text" value={settings.schoolInfo.address} onChange={(e) => updateSchoolInfo('address', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="عنوان المدرسة" />
            </div>

            {/* فاصل بصري */}
            <div className="sm:col-span-2 border-t border-slate-200 pt-4 mt-2">
              <h4 className="font-semibold text-slate-800 text-sm mb-4">👔 بيانات مديري المراحل</h4>
            </div>

            {/* بيانات مدير المجمع */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">اسم مدير المجمع</label>
              <input type="text" value={settings.schoolInfo.managerName} onChange={(e) => updateSchoolInfo('managerName', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="اسم مدير المجمع" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">رقم هاتف مدير المجمع</label>
              <input type="tel" value={settings.schoolInfo.managerPhone} onChange={(e) => updateSchoolInfo('managerPhone', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="01XXXXXXXXX" dir="ltr" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">بريد إلكتروني مدير المجمع</label>
              <input type="email" value={settings.schoolInfo.managerEmail} onChange={(e) => updateSchoolInfo('managerEmail', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="manager@example.com" dir="ltr" />
            </div>

            {/* بيانات مدير الابتدائي */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">اسم مدير الابتدائي</label>
              <input type="text" value={settings.schoolInfo.elementaryPrincipalName} onChange={(e) => updateSchoolInfo('elementaryPrincipalName', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="اسم مدير الابتدائي" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">رقم هاتف مدير الابتدائي</label>
              <input type="tel" value={settings.schoolInfo.elementaryPrincipalPhone} onChange={(e) => updateSchoolInfo('elementaryPrincipalPhone', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="01XXXXXXXXX" dir="ltr" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">بريد إلكتروني مدير الابتدائي</label>
              <input type="email" value={settings.schoolInfo.elementaryPrincipalEmail} onChange={(e) => updateSchoolInfo('elementaryPrincipalEmail', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="elementary@example.com" dir="ltr" />
            </div>
          </div>

          <button onClick={() => showNotification('تم حفظ بيانات المدرسة ✅')}
            className="bg-gradient-to-l from-blue-500 to-indigo-600 text-white px-6 py-2.5 rounded-xl text-sm font-medium hover:shadow-lg transition-all">
            💾 حفظ البيانات
          </button>
        </div>
      )}

      {/* === Google Sheets Tab === */}
      {activeTab === 'google' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-5">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <FileSpreadsheet size={20} className="text-green-500" />
              إعداد Google Sheets API (للقراءة فقط)
            </h3>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-700">
              <p className="font-bold mb-2">📋 خطوات الإعداد:</p>
              <ol className="list-decimal pr-5 space-y-1 text-xs leading-relaxed">
                <li>أنشئ ملف Google Spreadsheet جديد.</li>
                <li>من قائمة "مشاركة" (Share)، اجعل الشيت عاماً (Anyone with the link can <strong>view</strong>).</li>
                <li>انسخ "معرف الشيت" من الرابط وألصقه بالأسفل.</li>
                <li>لكل مرحلة دراسية، قم بإنشاء تبويب (ورقة عمل) داخل الملف.</li>
                <li>استخدم الأزرار بالأسفل لتنزيل قوالب CSV لكل مرحلة.</li>
                <li>لكل تبويب، اذهب إلى `ملف &gt; استيراد &gt; تحميل` (`File &gt; Import &gt; Upload`) وقم برفع ملف القالب المناسب.</li>
              </ol>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                <Key size={14} className="inline ml-1" />
                مفتاح API Key (اختياري، للقراءة المتقدمة)
              </label>
              <input type="text" value={settings.googleSheets.apiKey} onChange={(e) => updateGoogleSheets('apiKey', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none font-mono text-xs" placeholder="AIzaSy..." dir="ltr" />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                <Globe size={14} className="inline ml-1" />
                معرف الـ Spreadsheet (Spreadsheet ID)
              </label>
              <input type="text" value={settings.googleSheets.spreadsheetId} onChange={(e) => updateGoogleSheets('spreadsheetId', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none font-mono text-xs" placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms" dir="ltr" />
              <p className="text-xs text-slate-400 mt-1">الجزء الموجود في رابط الشيت بين /d/ و /edit</p>
            </div>
          </div>

          {/* Sheet Names per Stage */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <FileSpreadsheet size={20} className="text-emerald-500" />
              أسماء التبويبات (الأوراق) لكل مرحلة
            </h3>
            <p className="text-xs text-slate-500">أدخل اسم الورقة (Sheet/Tab) الخاصة بكل مرحلة داخل الـ Spreadsheet. يجب أن يكون مطابقاً للاسم في ملفك.</p>

            {STAGES.map((stage) => (
              <div key={stage.id} className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${stage.bgColor} ${stage.color} flex items-center justify-center text-lg border ${stage.borderColor}`}>
                  {stage.icon}
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">{stage.name}</label>
                  <input type="text"
                    value={settings.googleSheets.sheetNames[stage.id]}
                    onChange={(e) => updateSheetName(stage.id, e.target.value)}
                    className="w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none"
                    placeholder={`اسم شيت ${stage.name}`} />
                </div>
              </div>
            ))}
          </div>

          {/* Download CSV Templates */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <Download size={20} className="text-blue-500" />
              تنزيل قوالب الشيتات (CSV)
            </h3>
            <p className="text-xs text-slate-500">استخدم هذه القوالب لإنشاء الشيتات برؤوس الأعمدة الصحيحة عبر ميزة الاستيراد في Google Sheets.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {STAGES.map((stage) => (
                <button
                  key={stage.id}
                  onClick={() => handleDownloadCsvTemplate(stage)}
                  className={`flex items-center gap-2 justify-center p-3 rounded-xl border-2 transition-all ${stage.bgColor} ${stage.color} ${stage.borderColor} hover:shadow-md`}
                >
                  <Download size={16} />
                  <span className="font-medium text-sm">قالب {stage.name}</span>
                </button>
              ))}
            </div>
          </div>

          <button onClick={() => showNotification('تم حفظ إعدادات Google Sheets ✅')}
            className="bg-gradient-to-l from-green-500 to-emerald-600 text-white px-6 py-2.5 rounded-xl text-sm font-medium hover:shadow-lg transition-all">
            💾 حفظ كل الإعدادات
          </button>
        </div>
      )}

      {/* === Password Tab === */}
      {activeTab === 'password' && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-6 animate-fadeIn">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <Key size={20} className="text-amber-500" />
            🔐 تغيير كلمة المرور
          </h3>

          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-700">
            <p className="font-medium mb-2">👤 بيانات حسابك الحالي:</p>
            <p className="text-sm">اسم المستخدم: <strong>{session.name}</strong></p>
            <p className="text-xs text-blue-600 mt-1">الدور: <strong>{session.role === 'admin' ? 'مدير النظام' : session.role === 'teacher_kindergarten' ? 'معلم رياض أطفال' : session.role === 'teacher_elementary' ? 'معلم ابتدائي' : session.role === 'teacher_preparatory' ? 'معلم إعدادي' : 'ولي أمر'}</strong></p>
          </div>

          {/* Admin Password Warning */}
          {isAdmin && adminCurrentPassword === 'admin123' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-700">
              <div className="flex items-start gap-3">
                <span className="text-lg">⚠️</span>
                <div>
                  <p className="font-medium mb-1">تحذير أمني مهم:</p>
                  <p className="text-xs mb-2">كلمة المرور الحالية الافتراضية: <strong>admin123</strong></p>
                  <p className="text-xs">يجب تغيير كلمة المرور فوراً لحماية النظام من الوصول غير المصرح به.</p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {/* Current Password */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                كلمة المرور الحالية *
              </label>
              <div className="relative">
                <input
                  type={showPasswords.current ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => { setCurrentPassword(e.target.value); setPasswordError(''); }}
                  placeholder="أدخل كلمة المرور الحالية"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                />
                <button
                  onClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPasswords.current ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                كلمة المرور الجديدة *
              </label>
              <div className="relative">
                <input
                  type={showPasswords.new ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => { setNewPassword(e.target.value); setPasswordError(''); }}
                  placeholder="أدخل كلمة المرور الجديدة"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                />
                <button
                  onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPasswords.new ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                تأكيد كلمة المرور الجديدة *
              </label>
              <div className="relative">
                <input
                  type={showPasswords.confirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); setPasswordError(''); }}
                  placeholder="أعد إدخال كلمة المرور الجديدة"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                />
                <button
                  onClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPasswords.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>

          {/* Error Message */}
          {passwordError && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-sm">
              ⚠️ {passwordError}
            </div>
          )}

          {/* Security Note */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-700 flex items-start gap-3">
            <span className="text-lg">🔒</span>
            <div>
              <p className="font-medium">ملاحظات أمنية:</p>
              <ul className="text-xs mt-1 space-y-1 list-disc pr-3">
                <li>اختر كلمة مرور قوية وسهلة الذكر</li>
                <li>لا تشارك كلمة المرور مع أحد</li>
                <li>تأكد من إغلاق المتصفح عند الانتهاء</li>
              </ul>
            </div>
          </div>

          {/* Submit Button */}
          <button
            onClick={handleChangePassword}
            className="w-full py-3 bg-gradient-to-l from-amber-500 to-orange-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all"
          >
            💾 تحديث كلمة المرور
          </button>

          {/* Admin Secret Password Section */}
          {isAdmin && (
            <>
              <div className="border-t border-slate-200 pt-6 mt-6">
                <h4 className="font-semibold text-slate-800 flex items-center gap-2 mb-4">
                  <Shield size={18} className="text-red-500" />
                  🔐 كلمة المرور السرية للدخول السريع
                </h4>

                <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700 mb-4">
                  <p className="font-medium mb-1">تحذير أمني:</p>
                  <p className="text-xs">كلمة المرور السرية تُستخدم للدخول السريع في حالات الطوارئ. غيرها بانتظام ولا تشاركها مع أي شخص.</p>
                </div>

                <div className="space-y-4">
                  {/* Current Secret Password */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      كلمة المرور السرية الحالية *
                    </label>
                    <div className="relative">
                      <input
                        type={showSecretPasswords.current ? 'text' : 'password'}
                        value={secretPassword}
                        onChange={(e) => { setSecretPassword(e.target.value); setSecretPasswordError(''); }}
                        placeholder="أدخل كلمة المرور السرية الحالية"
                        className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none"
                      />
                      <button
                        onClick={() => setShowSecretPasswords({ ...showSecretPasswords, current: !showSecretPasswords.current })}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showSecretPasswords.current ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  {/* New Secret Password */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      كلمة المرور السرية الجديدة *
                    </label>
                    <div className="relative">
                      <input
                        type={showSecretPasswords.new ? 'text' : 'password'}
                        value={newSecretPassword}
                        onChange={(e) => { setNewSecretPassword(e.target.value); setSecretPasswordError(''); }}
                        placeholder="أدخل كلمة المرور السرية الجديدة"
                        className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none"
                      />
                      <button
                        onClick={() => setShowSecretPasswords({ ...showSecretPasswords, new: !showSecretPasswords.new })}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showSecretPasswords.new ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Secret Password */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      تأكيد كلمة المرور السرية الجديدة *
                    </label>
                    <div className="relative">
                      <input
                        type={showSecretPasswords.confirm ? 'text' : 'password'}
                        value={confirmSecretPassword}
                        onChange={(e) => { setConfirmSecretPassword(e.target.value); setSecretPasswordError(''); }}
                        placeholder="أعد إدخال كلمة المرور السرية الجديدة"
                        className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none"
                      />
                      <button
                        onClick={() => setShowSecretPasswords({ ...showSecretPasswords, confirm: !showSecretPasswords.confirm })}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showSecretPasswords.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Secret Password Error */}
                {secretPasswordError && (
                  <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-sm mt-4">
                    ⚠️ {secretPasswordError}
                  </div>
                )}

                {/* Update Secret Password Button */}
                <button
                  onClick={handleChangeSecretPassword}
                  className="w-full py-3 bg-gradient-to-l from-red-500 to-pink-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all mt-4"
                >
                  🔐 تحديث كلمة المرور السرية
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* === Users Tab === */}
      {activeTab === 'users' && isAdmin && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <Users size={20} className="text-blue-500" />
              إدارة المستخدمين
            </h3>
            <button
              onClick={() => setShowAddUserModal(true)}
              className="bg-gradient-to-l from-blue-500 to-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:shadow-lg transition-all flex items-center gap-2"
            >
              <Plus size={16} />
              إضافة مستخدم
            </button>
          </div>

          <p className="text-sm text-slate-500">إدارة جميع مستخدمي النظام: المعلمين وأولياء الأمور والمدير</p>

          {/* Filter */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Filter size={16} className="text-slate-500" />
              <span className="text-sm font-medium text-slate-700">تصفية:</span>
            </div>
            <select
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            >
              <option value="all">جميع المستخدمين</option>
              <option value="admin">المدير</option>
              <option value="teacher_kindergarten">معلم رياض أطفال</option>
              <option value="teacher_elementary">معلم ابتدائي</option>
              <option value="teacher_preparatory">معلم إعدادي</option>
              <option value="parent">ولي أمر</option>
            </select>
          </div>

          {/* Users List */}
          <div className="space-y-3">
            {filteredUsers.map((user) => (
              <div key={user.id} className="bg-slate-50 rounded-xl p-4 border border-slate-200 hover:bg-slate-100 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                      <UserCheck size={20} className="text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">{user.name}</p>
                      <p className="text-xs text-slate-500">
                        {user.role === 'admin' ? 'مدير النظام' :
                         user.role === 'teacher_kindergarten' ? 'معلم رياض أطفال' :
                         user.role === 'teacher_elementary' ? 'معلم ابتدائي' :
                         user.role === 'teacher_preparatory' ? 'معلم إعدادي' : 'ولي أمر'}
                        {user.stage && ` - ${user.stage}`}
                        {user.grade && ` - ${user.grade}`}
                        {user.className && ` - ${user.className}`}
                        {user.childName && ` - ${user.childName}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setSelectedUser(user);
                        setEditUser({
                          name: user.name,
                          email: user.email || '',
                          phone: user.phone || '',
                          role: user.role,
                          stage: user.stage || '',
                          grade: user.grade || '',
                          className: user.className || '',
                          childName: user.childName || '',
                        });
                        setShowEditUserModal(true);
                      }}
                      className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="تعديل المستخدم"
                    >
                      <Edit size={16} />
                    </button>

                    <button
                      onClick={() => handleResetUserPassword(user.id)}
                      className="p-2 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                      title="إعادة تعيين كلمة المرور"
                    >
                      <RefreshCw size={16} />
                    </button>

                    <button
                      onClick={() => {
                        setSelectedUser(user);
                        setUserPassword({ newPassword: '', confirmPassword: '' });
                        setUserPasswordError('');
                        setShowChangePasswordModal(true);
                      }}
                      className="p-2 text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                      title="تغيير كلمة المرور"
                    >
                      <Key size={16} />
                    </button>

                    {user.role !== 'admin' && (
                      <button
                        onClick={() => {
                          setSelectedUser(user);
                          setShowDeleteUserModal(true);
                        }}
                        className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="حذف المستخدم"
                      >
                        <UserX size={16} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
                  <span>تم الإنشاء: {new Date(user.createdAt).toLocaleDateString('ar-EG')}</span>
                  <span>البريد: {user.email || 'غير محدد'}</span>
                  <span>الهاتف: {user.phone || 'غير محدد'}</span>
                </div>
              </div>
            ))}

            {filteredUsers.length === 0 && (
              <div className="text-center py-8 text-slate-500">
                <Users size={48} className="mx-auto mb-4 opacity-50" />
                <p>لا توجد مستخدمين في هذه الفئة</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* === Permissions Tab === */}
      {activeTab === 'permissions' && isAdmin && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-6 animate-fadeIn">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <Shield size={20} className="text-indigo-500" />
            صلاحيات المستخدمين
          </h3>
          <p className="text-sm text-slate-500">تحكم في ما يمكن للمعلمين وأولياء الأمور الوصول إليه في النظام. مدير النظام لديه كل الصلاحيات دائماً.</p>

          {/* Teacher Permissions */}
          <div className="space-y-4">
            <h4 className="font-semibold text-slate-700 flex items-center gap-2">
              👨‍🏫 صلاحيات المعلمين
            </h4>
            {[
              { key: 'teacherCanAddStudents', label: 'إضافة طلاب جدد', desc: 'السماح للمعلمين بإضافة طلاب يدوياً', icon: <Users size={18} /> },
              { key: 'teacherCanEditStudents', label: 'تعديل وحذف الطلاب', desc: 'السماح للمعلمين بتعديل بيانات الطلاب وحذفهم', icon: <Users size={18} /> },
              { key: 'teacherCanViewReports', label: 'عرض التقارير', desc: 'السماح للمعلمين بمشاهدة تقارير الحضور والغياب', icon: <FileSpreadsheet size={18} /> },
              { key: 'teacherCanExportData', label: 'تصدير البيانات', desc: 'السماح للمعلمين بتصدير البيانات وطباعة التقارير', icon: <Download size={18} /> },
            ].map((perm) => (
              <div key={perm.key} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200 hover:bg-slate-100 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
                    {perm.icon}
                  </div>
                  <div>
                    <p className="font-medium text-slate-800 text-sm">{perm.label}</p>
                    <p className="text-xs text-slate-500">{perm.desc}</p>
                  </div>
                </div>
                <label className="relative cursor-pointer">
                  <input
                    type="checkbox"
                    checked={(settings.permissions as any)[perm.key]}
                    onChange={(e) => updatePermission(perm.key, e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-12 h-6 bg-slate-300 peer-checked:bg-indigo-500 rounded-full transition-colors"></div>
                  <div className="absolute top-0.5 right-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-all peer-checked:-translate-x-6"></div>
                </label>
              </div>
            ))}
          </div>

          {/* Parent Permissions */}
          <div className="space-y-4">
            <h4 className="font-semibold text-slate-700 flex items-center gap-2">
              👨‍👩‍👧‍👦 صلاحيات أولياء الأمور
            </h4>
            {[
              { key: 'parentCanViewAttendance', label: 'عرض حضور الطفل', desc: 'السماح لأولياء الأمور بمشاهدة حضور وغياب أطفالهم', icon: <FileSpreadsheet size={18} /> },
              { key: 'parentCanViewReports', label: 'عرض التقارير', desc: 'السماح لأولياء الأمور بمشاهدة تقارير أداء أطفالهم', icon: <FileSpreadsheet size={18} /> },
              { key: 'parentCanContactTeachers', label: 'التواصل مع المعلمين', desc: 'السماح لأولياء الأمور بالتواصل مع معلمي أطفالهم', icon: <Users size={18} /> },
            ].map((perm) => (
              <div key={perm.key} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200 hover:bg-slate-100 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
                    {perm.icon}
                  </div>
                  <div>
                    <p className="font-medium text-slate-800 text-sm">{perm.label}</p>
                    <p className="text-xs text-slate-500">{perm.desc}</p>
                  </div>
                </div>
                <label className="relative cursor-pointer">
                  <input
                    type="checkbox"
                    checked={(settings.permissions as any)[perm.key]}
                    onChange={(e) => updatePermission(perm.key, e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-12 h-6 bg-slate-300 peer-checked:bg-emerald-500 rounded-full transition-colors"></div>
                  <div className="absolute top-0.5 right-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-all peer-checked:-translate-x-6"></div>
                </label>
              </div>
            ))}
          </div>

          <button onClick={() => showNotification('تم حفظ الصلاحيات ✅')}
            className="bg-gradient-to-l from-indigo-500 to-violet-600 text-white px-6 py-2.5 rounded-xl text-sm font-medium hover:shadow-lg transition-all">
            💾 حفظ الصلاحيات
          </button>
        </div>
      )}

      {/* === Backup Tab === */}
      {activeTab === 'backup' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Database Stats */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Database size={20} className="text-blue-500" />
              إحصائيات قاعدة البيانات
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-blue-50 rounded-xl p-4 text-center border border-blue-100">
                <p className="text-2xl font-bold text-blue-600">{students.length}</p>
                <p className="text-xs text-blue-600/70 mt-1">إجمالي الطلاب</p>
              </div>
              <div className="bg-indigo-50 rounded-xl p-4 text-center border border-indigo-100">
                <p className="text-2xl font-bold text-indigo-600">{attendance.length}</p>
                <p className="text-xs text-indigo-600/70 mt-1">سجلات الحضور</p>
              </div>
              {STAGES.map((stage) => (
                <div key={stage.id} className={`${stage.bgColor} rounded-xl p-4 text-center border ${stage.borderColor}`}>
                  <p className={`text-2xl font-bold ${stage.color}`}>{students.filter(s => s.stage === stage.id).length}</p>
                  <p className={`text-xs ${stage.color} opacity-70 mt-1`}>{stage.icon} {stage.name}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Backup & Restore */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Shield size={20} className="text-green-500" />
              النسخ الاحتياطي والاستعادة
            </h3>

            {importResult && (
              <div className={`mb-4 p-3 rounded-xl text-sm font-medium flex items-center gap-2 ${
                importResult.includes('خطأ') ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'
              }`}>
                {importResult.includes('خطأ') ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
                {importResult}
              </div>
            )}

            <div className="space-y-3">
              <button onClick={handleExportAll}
                className="w-full flex items-center gap-3 p-4 rounded-xl border border-slate-200 hover:bg-blue-50 hover:border-blue-200 transition-all group">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <Download size={20} className="text-blue-600" />
                </div>
                <div className="text-right">
                  <p className="font-medium text-slate-800">تصدير نسخة احتياطية</p>
                  <p className="text-xs text-slate-500">تحميل جميع البيانات والإعدادات كملف JSON</p>
                </div>
              </button>

              <label className="w-full flex items-center gap-3 p-4 rounded-xl border border-slate-200 hover:bg-green-50 hover:border-green-200 transition-all cursor-pointer">
                <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                  <Upload size={20} className="text-green-600" />
                </div>
                <div className="text-right">
                  <p className="font-medium text-slate-800">استيراد نسخة احتياطية</p>
                  <p className="text-xs text-slate-500">استعادة البيانات من ملف JSON</p>
                </div>
                <input type="file" accept=".json" onChange={handleImport} className="hidden" />
              </label>
            </div>
          </div>

          {/* Sample Data */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Sparkles size={20} className="text-purple-500" />
              البيانات التجريبية
            </h3>

            {demoExists ? (
              <div className="space-y-4">
                {/* Demo Data Stats */}
                <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-3 h-3 rounded-full bg-purple-500 animate-pulse" />
                    <p className="text-sm font-bold text-purple-800">البيانات التجريبية مُفعّلة</p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                    <div className="bg-white rounded-lg p-3 text-center border border-purple-100">
                      <p className="text-xl font-bold text-purple-600">{demoCounts.students}</p>
                      <p className="text-xs text-purple-500">طالب تجريبي</p>
                    </div>
                    <div className="bg-white rounded-lg p-3 text-center border border-purple-100">
                      <p className="text-xl font-bold text-indigo-600">{demoCounts.attendance}</p>
                      <p className="text-xs text-indigo-500">سجل حضور</p>
                    </div>
                  </div>
                  {/* Per stage breakdown */}
                  <div className="flex flex-wrap gap-2">
                    {demoSummary.map((item) => (
                      <div key={item.stage} className="bg-white rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 border border-purple-100 flex items-center gap-1">
                        <span>{item.icon}</span>
                        <span>{item.stage}:</span>
                        <span className="text-purple-600 font-bold">{item.count}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button onClick={() => setShowDeleteDemo(true)}
                    className="flex items-center gap-2 bg-red-500 text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-red-600 transition-colors shadow-sm">
                    <XCircle size={16} />
                    حذف البيانات التجريبية
                  </button>
                  <button onClick={() => setShowSampleData(true)}
                    className="flex items-center gap-2 bg-purple-100 text-purple-700 border border-purple-200 px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-purple-200 transition-colors">
                    <Sparkles size={16} />
                    إعادة توليد البيانات
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <p className="text-sm text-slate-600 mb-1">لا توجد بيانات تجريبية حالياً</p>
                  <p className="text-xs text-slate-400">أضف بيانات تجريبية لاختبار النظام بشكل كامل - ستشمل طلاب في جميع المراحل مع سجلات حضور</p>
                </div>
                <button onClick={() => setShowSampleData(true)}
                  className="flex items-center gap-2 bg-purple-500 text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-purple-600 transition-colors shadow-sm">
                  <Sparkles size={16} />
                  إضافة بيانات تجريبية
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* === Danger Zone Tab === */}
      {activeTab === 'danger' && isAdmin && (
        <div className="space-y-6 animate-fadeIn">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-blue-200">
            <h3 className="font-bold text-blue-700 mb-4 flex items-center gap-2">
              <FileSpreadsheet size={20} />
              إنشاء شيتات Google تلقائياً
            </h3>
            <p className="text-sm text-slate-600 mb-4">
              اضغط الزر لمزامنة أسماء الشيت في الإعدادات وإنشاء قالب Sheets كامل بترتيب الأعمدة والتنسيقات المطلوبة.
            </p>
            <button
              onClick={handleGenerateGoogleSheetsTemplate}
              className="w-full py-3 bg-gradient-to-l from-blue-500 to-indigo-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all"
            >
              ➕ إنشاء شيتات النظام
            </button>

            {showSheetTemplate && (
              <div className="mt-4 p-3 border border-slate-200 rounded-xl bg-slate-50">
                <div className="flex flex-wrap gap-2 mb-3">
                  <button
                    onClick={handleCopySheetTemplate}
                    className="px-3 py-1.5 bg-indigo-500 text-white rounded-lg text-xs font-medium hover:bg-indigo-600"
                  >نسخ القالب</button>
                  <button
                    onClick={handleDownloadSheetTemplate}
                    className="px-3 py-1.5 bg-green-500 text-white rounded-lg text-xs font-medium hover:bg-green-600"
                  >تنزيل JSON</button>
                </div>
                <p className="text-xs text-slate-500 mb-2">قالب الشيتات الناتج:</p>
                <pre className="overflow-auto max-h-60 p-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 whitespace-pre-wrap">{sheetCreationInfo}</pre>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-red-200">
            <h3 className="font-bold text-red-600 mb-4 flex items-center gap-2">
              <AlertTriangle size={20} />
              منطقة الخطر
            </h3>
            <div className="space-y-3">
              <button onClick={() => { setDeleteTarget('attendance'); setShowDeleteAll(true); }}
                className="w-full flex items-center gap-3 p-4 rounded-xl border border-red-100 hover:bg-red-50 transition-all text-right">
                <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
                  <Trash2 size={20} className="text-red-500" />
                </div>
                <div>
                  <p className="font-medium text-slate-800">حذف سجلات الحضور</p>
                  <p className="text-xs text-slate-500">حذف جميع سجلات الحضور والغياب فقط</p>
                </div>
              </button>

              <button onClick={() => { setDeleteTarget('students'); setShowDeleteAll(true); }}
                className="w-full flex items-center gap-3 p-4 rounded-xl border border-red-100 hover:bg-red-50 transition-all text-right">
                <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
                  <Users size={20} className="text-red-500" />
                </div>
                <div>
                  <p className="font-medium text-slate-800">حذف جميع الطلاب</p>
                  <p className="text-xs text-slate-500">حذف بيانات الطلاب فقط</p>
                </div>
              </button>

              <button onClick={() => { setDeleteTarget('all'); setShowDeleteAll(true); }}
                className="w-full flex items-center gap-3 p-4 rounded-xl border border-red-200 hover:bg-red-50 transition-all text-right">
                <div className="w-10 h-10 rounded-lg bg-red-200 flex items-center justify-center">
                  <Trash2 size={20} className="text-red-600" />
                </div>
                <div>
                  <p className="font-medium text-red-700">حذف جميع البيانات</p>
                  <p className="text-xs text-red-500">حذف جميع الطلاب وسجلات الحضور نهائياً</p>
                </div>
              </button>

              <button onClick={() => { onSettingsChange(DEFAULT_SETTINGS); showNotification('تم إعادة ضبط الإعدادات'); }}
                className="w-full flex items-center gap-3 p-4 rounded-xl border border-amber-200 hover:bg-amber-50 transition-all text-right">
                <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center">
                  <RotateCcw size={20} className="text-amber-600" />
                </div>
                <div>
                  <p className="font-medium text-amber-700">إعادة ضبط الإعدادات</p>
                  <p className="text-xs text-amber-600">إرجاع كل الإعدادات إلى القيم الافتراضية</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === User Management Modals === */}

      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <Plus size={20} className="text-blue-500" />
                إضافة مستخدم جديد
              </h3>
              <button
                onClick={() => setShowAddUserModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  اسم المستخدم *
                </label>
                <input
                  type="text"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  placeholder="أدخل اسم المستخدم"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  placeholder="أدخل البريد الإلكتروني (اختياري)"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  رقم الهاتف
                </label>
                <input
                  type="tel"
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  placeholder="أدخل رقم الهاتف (اختياري)"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  كلمة المرور *
                </label>
                <input
                  type="password"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  placeholder="أدخل كلمة المرور"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  الدور *
                </label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value as any })}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  <option value="parent">ولي أمر</option>
                  <option value="teacher_kindergarten">معلم رياض أطفال</option>
                  <option value="teacher_elementary">معلم ابتدائي</option>
                  <option value="teacher_preparatory">معلم إعدادي</option>
                </select>
              </div>

              {newUser.role !== 'parent' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      المرحلة *
                    </label>
                    <select
                      value={newUser.stage}
                      onChange={(e) => setNewUser({ ...newUser, stage: e.target.value as any })}
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value="">اختر المرحلة</option>
                      <option value="kindergarten">رياض أطفال</option>
                      <option value="elementary">المرحلة الابتدائية</option>
                      <option value="preparatory">المرحلة الإعدادية</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      الصف *
                    </label>
                    <input
                      type="text"
                      value={newUser.grade}
                      onChange={(e) => setNewUser({ ...newUser, grade: e.target.value })}
                      placeholder="مثال: الأول، الثاني، KG1"
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      الفصل *
                    </label>
                    <input
                      type="text"
                      value={newUser.className}
                      onChange={(e) => setNewUser({ ...newUser, className: e.target.value })}
                      placeholder="مثال: 1/2 (الفصل 1 من الصف 2)"
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    />
                  </div>
                </>
              )}

              {newUser.role === 'parent' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    اسم الطفل *
                  </label>
                  <input
                    type="text"
                    value={newUser.childName}
                    onChange={(e) => setNewUser({ ...newUser, childName: e.target.value })}
                    placeholder="أدخل اسم الطفل"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
              )}

              <button
                onClick={handleAddUser}
                className="w-full py-3 bg-gradient-to-l from-blue-500 to-indigo-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all"
              >
                ➕ إضافة المستخدم
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditUserModal && selectedUser && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <Edit size={20} className="text-amber-500" />
                تعديل المستخدم
              </h3>
              <button
                onClick={() => setShowEditUserModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  اسم المستخدم *
                </label>
                <input
                  type="text"
                  value={editUser.name}
                  onChange={(e) => setEditUser({ ...editUser, name: e.target.value })}
                  placeholder="أدخل اسم المستخدم"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  value={editUser.email}
                  onChange={(e) => setEditUser({ ...editUser, email: e.target.value })}
                  placeholder="أدخل البريد الإلكتروني (اختياري)"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  رقم الهاتف
                </label>
                <input
                  type="tel"
                  value={editUser.phone}
                  onChange={(e) => setEditUser({ ...editUser, phone: e.target.value })}
                  placeholder="أدخل رقم الهاتف (اختياري)"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  الدور *
                </label>
                <select
                  value={editUser.role}
                  onChange={(e) => setEditUser({ ...editUser, role: e.target.value as any })}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                >
                  <option value="parent">ولي أمر</option>
                  <option value="teacher_kindergarten">معلم رياض أطفال</option>
                  <option value="teacher_elementary">معلم ابتدائي</option>
                  <option value="teacher_preparatory">معلم إعدادي</option>
                </select>
              </div>

              {editUser.role !== 'parent' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      المرحلة *
                    </label>
                    <select
                      value={editUser.stage}
                      onChange={(e) => setEditUser({ ...editUser, stage: e.target.value as any })}
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                    >
                      <option value="">اختر المرحلة</option>
                      <option value="kindergarten">رياض أطفال</option>
                      <option value="elementary">المرحلة الابتدائية</option>
                      <option value="preparatory">المرحلة الإعدادية</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      الصف *
                    </label>
                    <input
                      type="text"
                      value={editUser.grade}
                      onChange={(e) => setEditUser({ ...editUser, grade: e.target.value })}
                      placeholder="مثال: الأول، الثاني، KG1"
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      الفصل *
                    </label>
                    <input
                      type="text"
                      value={editUser.className}
                      onChange={(e) => setEditUser({ ...editUser, className: e.target.value })}
                      placeholder="مثال: 1/2 (الفصل 1 من الصف 2)"
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                    />
                  </div>
                </>
              )}

              {editUser.role === 'parent' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    اسم الطفل *
                  </label>
                  <input
                    type="text"
                    value={editUser.childName}
                    onChange={(e) => setEditUser({ ...editUser, childName: e.target.value })}
                    placeholder="أدخل اسم الطفل"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                  />
                </div>
              )}

              <button
                onClick={handleEditUser}
                className="w-full py-3 bg-gradient-to-l from-amber-500 to-orange-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all"
              >
                💾 حفظ التغييرات
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete User Modal */}
      {showDeleteUserModal && selectedUser && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-red-600 flex items-center gap-2">
                <UserX size={20} />
                حذف المستخدم
              </h3>
              <button
                onClick={() => setShowDeleteUserModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle size={28} className="text-red-500" />
              </div>
              <p className="text-slate-700 font-medium mb-2">هل أنت متأكد من حذف هذا المستخدم؟</p>
              <p className="text-slate-500 text-sm">{selectedUser.name}</p>
              <p className="text-red-500 text-xs mt-2">⚠️ هذا الإجراء لا يمكن التراجع عنه</p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleDeleteUser}
                className="flex-1 bg-red-500 text-white py-2.5 rounded-xl font-medium text-sm hover:bg-red-600 transition-colors"
              >
                نعم، احذف
              </button>
              <button
                onClick={() => setShowDeleteUserModal(false)}
                className="flex-1 border border-slate-200 py-2.5 rounded-xl text-slate-600 text-sm font-medium hover:bg-slate-50 transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {showChangePasswordModal && selectedUser && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <Key size={20} className="text-purple-500" />
                تغيير كلمة المرور
              </h3>
              <button
                onClick={() => setShowChangePasswordModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 mb-4 text-sm text-purple-700">
              <p className="font-medium mb-1">تغيير كلمة مرور: <strong>{selectedUser.name}</strong></p>
              <p className="text-xs">الدور: {selectedUser.role === 'admin' ? 'مدير النظام' :
                         selectedUser.role === 'teacher_kindergarten' ? 'معلم رياض أطفال' :
                         selectedUser.role === 'teacher_elementary' ? 'معلم ابتدائي' :
                         selectedUser.role === 'teacher_preparatory' ? 'معلم إعدادي' : 'ولي أمر'}</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  كلمة المرور الجديدة *
                </label>
                <input
                  type="password"
                  value={userPassword.newPassword}
                  onChange={(e) => setUserPassword({ ...userPassword, newPassword: e.target.value })}
                  placeholder="أدخل كلمة المرور الجديدة"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  تأكيد كلمة المرور الجديدة *
                </label>
                <input
                  type="password"
                  value={userPassword.confirmPassword}
                  onChange={(e) => setUserPassword({ ...userPassword, confirmPassword: e.target.value })}
                  placeholder="أعد إدخال كلمة المرور الجديدة"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none"
                />
              </div>

              {userPasswordError && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
                  <p className="font-medium">خطأ في الإدخال:</p>
                  <p>{userPasswordError}</p>
                </div>
              )}

              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-700">
                <p className="font-medium mb-1">متطلبات كلمة المرور:</p>
                <ul className="list-disc pr-4 space-y-0.5">
                  <li>يجب أن تكون 4 أحرف على الأقل</li>
                  <li>يجب أن تتطابق كلمة المرور مع التأكيد</li>
                </ul>
              </div>

              <button
                onClick={handleChangeUserPassword}
                className="w-full py-3 bg-gradient-to-l from-purple-500 to-indigo-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all"
              >
                🔑 تغيير كلمة المرور
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteAll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowDeleteAll(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 animate-scaleIn text-center">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle size={28} className="text-red-500" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">تأكيد الحذف</h3>
            <p className="text-slate-500 text-sm mb-6">
              {deleteTarget === 'all' ? 'هل أنت متأكد من حذف جميع البيانات؟' :
               deleteTarget === 'attendance' ? 'هل أنت متأكد من حذف جميع سجلات الحضور؟' :
               'هل أنت متأكد من حذف جميع بيانات الطلاب؟'}
            </p>
            <div className="flex gap-3">
              <button onClick={handleDelete}
                className="flex-1 bg-red-500 text-white py-2.5 rounded-xl font-medium text-sm hover:bg-red-600 transition-colors">
                نعم، احذف
              </button>
              <button onClick={() => setShowDeleteAll(false)}
                className="flex-1 border border-slate-200 py-2.5 rounded-xl text-slate-600 text-sm font-medium hover:bg-slate-50 transition-colors">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sample Data Modal */}
      {showSampleData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowSampleData(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-scaleIn text-center">
            <div className="w-16 h-16 rounded-full bg-purple-100 flex items-center justify-center mx-auto mb-4">
              <Sparkles size={28} className="text-purple-500" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">
              {demoExists ? 'إعادة توليد البيانات التجريبية' : 'إضافة بيانات تجريبية'}
            </h3>
            <p className="text-slate-500 text-sm mb-4">
              {demoExists
                ? 'سيتم حذف البيانات التجريبية القديمة واستبدالها ببيانات جديدة'
                : 'سيتم إضافة طلاب تجريبيين في جميع المراحل مع سجلات حضور'}
            </p>
            <div className="bg-purple-50 rounded-xl p-3 mb-5 text-right">
              <p className="text-xs font-bold text-purple-700 mb-2">سيتم إضافة:</p>
              <div className="space-y-1 text-xs text-purple-600">
                <p>🌸 رياض أطفال: ~48 طالب (KG1 + KG2 × فصلين × 12 طالب)</p>
                <p>📚 ابتدائي: ~180 طالب (6 صفوف × 3 فصول × 10 طلاب)</p>
                <p>🎓 إعدادي: ~90 طالب (3 صفوف × 3 فصول × 10 طلاب)</p>
                <p className="border-t border-purple-200 pt-1 mt-1 font-bold">📊 + سجلات حضور لآخر 10 أيام دراسية</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={handleAddSampleData}
                className="flex-1 bg-purple-500 text-white py-2.5 rounded-xl font-medium text-sm hover:bg-purple-600 transition-colors">
                {demoExists ? '♻️ إعادة التوليد' : '✨ إضافة'}
              </button>
              <button onClick={() => setShowSampleData(false)}
                className="flex-1 border border-slate-200 py-2.5 rounded-xl text-slate-600 text-sm font-medium hover:bg-slate-50 transition-colors">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Demo Data Modal */}
      {showDeleteDemo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowDeleteDemo(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-scaleIn text-center">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <XCircle size={28} className="text-red-500" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">حذف البيانات التجريبية</h3>
            <p className="text-slate-500 text-sm mb-4">
              هل أنت متأكد من حذف جميع البيانات التجريبية؟<br/>
              <span className="text-red-500 font-medium">البيانات المُدخلة يدوياً والمستوردة من Google Sheets لن تتأثر.</span>
            </p>
            <div className="bg-red-50 rounded-xl p-3 mb-5">
              <p className="text-xs font-bold text-red-700 mb-2">سيتم حذف:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                <span className="bg-white rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200">
                  🎓 {demoCounts.students} طالب تجريبي
                </span>
                <span className="bg-white rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200">
                  📋 {demoCounts.attendance} سجل حضور
                </span>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={handleRemoveSampleData}
                className="flex-1 bg-red-500 text-white py-2.5 rounded-xl font-medium text-sm hover:bg-red-600 transition-colors">
                🗑️ نعم، احذف التجريبية
              </button>
              <button onClick={() => setShowDeleteDemo(false)}
                className="flex-1 border border-slate-200 py-2.5 rounded-xl text-slate-600 text-sm font-medium hover:bg-slate-50 transition-colors">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
