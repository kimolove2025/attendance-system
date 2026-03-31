import { useState } from 'react';
import { Student, AttendanceRecord, AppSettings, UserSession } from '../types';
import { STAGES, ROLE_CONFIG, DEFAULT_SETTINGS, getSheetStructureGuide } from '../data';
import {
  generateDemoStudents, generateDemoAttendance,
  hasDemoData, countDemoData, removeDemoStudents, removeDemoAttendance,
  getDemoDataSummary,
} from '../demoData';
import {
  Database, Trash2, Download, Upload, Shield, Info, AlertTriangle, CheckCircle2,
  Key, School, Globe, Image, Users, Lock, Settings as SettingsIcon,
  FileSpreadsheet, Eye, EyeOff, RotateCcw, Sparkles, XCircle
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

type SettingsTab = 'school' | 'google' | 'passwords' | 'permissions' | 'backup' | 'danger';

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
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [showStructure, setShowStructure] = useState(false);

  const isAdmin = session.role === 'admin';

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

  const updatePassword = (role: string, value: string) => {
    onSettingsChange({
      ...settings,
      passwords: { ...settings.passwords, [role]: value },
    });
  };

  const updatePermission = (key: string, value: boolean) => {
    onSettingsChange({
      ...settings,
      permissions: { ...settings.permissions, [key]: value },
    });
  };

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
    { id: 'passwords', label: 'كلمات المرور', icon: <Key size={18} />, adminOnly: true },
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
              <label className="block text-sm font-medium text-slate-700 mb-1.5">اسم مدير المدرسة</label>
              <input type="text" value={settings.schoolInfo.principalName} onChange={(e) => updateSchoolInfo('principalName', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="اسم المدير" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">رقم الهاتف</label>
              <input type="tel" value={settings.schoolInfo.phone} onChange={(e) => updateSchoolInfo('phone', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="01XXXXXXXXX" dir="ltr" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">البريد الإلكتروني</label>
              <input type="email" value={settings.schoolInfo.email} onChange={(e) => updateSchoolInfo('email', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="school@example.com" dir="ltr" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">العنوان</label>
              <input type="text" value={settings.schoolInfo.address} onChange={(e) => updateSchoolInfo('address', e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="عنوان المدرسة" />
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
              إعداد Google Sheets API
            </h3>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-700">
              <p className="font-bold mb-2">📋 خطوات الإعداد:</p>
              <ol className="list-decimal pr-5 space-y-1 text-xs leading-relaxed">
                <li>افتح <a href="https://console.cloud.google.com" target="_blank" rel="noreferrer" className="underline font-medium">Google Cloud Console</a> وأنشئ مشروعاً جديداً</li>
                <li>فعّل Google Sheets API من قائمة APIs & Services</li>
                <li>أنشئ مفتاح API Key من Credentials</li>
                <li>أنشئ Google Spreadsheet وأضف بيانات الطلاب</li>
                <li>اجعل الشيت عاماً (Anyone with the link can view)</li>
                <li>انسخ معرف الشيت من الرابط وألصقه هنا</li>
              </ol>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                <Key size={14} className="inline ml-1" />
                مفتاح API Key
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
              أسماء الشيتات (الأوراق) لكل مرحلة
            </h3>
            <p className="text-xs text-slate-500">أدخل اسم الورقة (Sheet/Tab) الخاصة بكل مرحلة داخل الـ Spreadsheet</p>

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
                    placeholder={`اسم الشيت لـ ${stage.name}`} />
                </div>
              </div>
            ))}

            {/* Sheet Structure Guide */}
            <div className="border-t border-slate-100 pt-4">
              <button
                onClick={() => setShowStructure(!showStructure)}
                className="flex items-center gap-2 text-sm font-medium text-green-600 hover:text-green-700 transition-colors"
              >
                <Info size={16} />
                {showStructure ? 'إخفاء' : 'عرض'} هيكل الشيت المطلوب
              </button>
              {showStructure && (
                <div className="mt-3 bg-slate-50 rounded-xl p-4 border border-slate-200 animate-fadeIn">
                  <pre className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed font-sans">{getSheetStructureGuide()}</pre>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-xs border border-slate-300 rounded-lg overflow-hidden">
                      <thead>
                        <tr className="bg-green-100 text-green-800">
                          <th className="py-2 px-3 text-right border-l border-slate-300">A: اسم الطالب</th>
                          <th className="py-2 px-3 text-right border-l border-slate-300">B: الصف</th>
                          <th className="py-2 px-3 text-right border-l border-slate-300">C: الفصل</th>
                          <th className="py-2 px-3 text-right border-l border-slate-300">D: ولي الأمر</th>
                          <th className="py-2 px-3 text-right">E: الهاتف</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="bg-white">
                          <td className="py-2 px-3 border-l border-t border-slate-200">أحمد محمد</td>
                          <td className="py-2 px-3 border-l border-t border-slate-200">الأول</td>
                          <td className="py-2 px-3 border-l border-t border-slate-200 font-mono">1/1</td>
                          <td className="py-2 px-3 border-l border-t border-slate-200">محمد علي</td>
                          <td className="py-2 px-3 border-t border-slate-200">01012345678</td>
                        </tr>
                        <tr className="bg-slate-50">
                          <td className="py-2 px-3 border-l border-t border-slate-200">فاطمة حسن</td>
                          <td className="py-2 px-3 border-l border-t border-slate-200">الثاني</td>
                          <td className="py-2 px-3 border-l border-t border-slate-200 font-mono">3/2</td>
                          <td className="py-2 px-3 border-l border-t border-slate-200">حسن أحمد</td>
                          <td className="py-2 px-3 border-t border-slate-200">01198765432</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <button onClick={() => showNotification('تم حفظ إعدادات Google Sheets ✅')}
              className="bg-gradient-to-l from-green-500 to-emerald-600 text-white px-6 py-2.5 rounded-xl text-sm font-medium hover:shadow-lg transition-all">
              💾 حفظ الإعدادات
            </button>
          </div>
        </div>
      )}

      {/* === Passwords Tab === */}
      {activeTab === 'passwords' && isAdmin && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-6 animate-fadeIn">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <Key size={20} className="text-amber-500" />
            إدارة كلمات المرور
          </h3>
          <p className="text-sm text-slate-500">كلمة مرور موحدة لكل مرحلة. كل معلمي المرحلة يستخدمون نفس كلمة المرور.</p>

          <div className="space-y-4">
            {(Object.entries(ROLE_CONFIG) as [string, typeof ROLE_CONFIG.admin][]).map(([roleKey, roleInfo]) => (
              <div key={roleKey} className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center gap-3 flex-1">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${
                    roleKey === 'admin' ? 'bg-violet-100 border border-violet-200' :
                    roleKey === 'teacher_kindergarten' ? 'bg-pink-100 border border-pink-200' :
                    roleKey === 'teacher_elementary' ? 'bg-blue-100 border border-blue-200' :
                    'bg-emerald-100 border border-emerald-200'
                  }`}>
                    {roleInfo.icon}
                  </div>
                  <div>
                    <p className="font-medium text-slate-800">{roleInfo.label}</p>
                    <p className="text-xs text-slate-500">
                      {roleKey === 'admin' ? 'صلاحيات كاملة' : `تسجيل حضور ${roleInfo.label.replace('معلم ', '')}`}
                    </p>
                  </div>
                </div>
                <div className="relative flex-1 max-w-xs">
                  <input
                    type={showPasswords[roleKey] ? 'text' : 'password'}
                    value={(settings.passwords as any)[roleKey] || ''}
                    onChange={(e) => updatePassword(roleKey, e.target.value)}
                    className="w-full px-4 py-2.5 pl-12 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                    placeholder="كلمة المرور"
                  />
                  <button
                    onClick={() => setShowPasswords({ ...showPasswords, [roleKey]: !showPasswords[roleKey] })}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPasswords[roleKey] ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-700 flex items-start gap-3">
            <Lock size={18} className="mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">ملاحظة أمنية:</p>
              <p className="text-xs mt-1">كلمات المرور مخزنة محلياً في المتصفح. احرص على اختيار كلمات مرور قوية ومختلفة لكل مرحلة.</p>
            </div>
          </div>

          <button onClick={() => showNotification('تم حفظ كلمات المرور ✅')}
            className="bg-gradient-to-l from-amber-500 to-orange-600 text-white px-6 py-2.5 rounded-xl text-sm font-medium hover:shadow-lg transition-all">
            💾 حفظ كلمات المرور
          </button>
        </div>
      )}

      {/* === Permissions Tab === */}
      {activeTab === 'permissions' && isAdmin && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-6 animate-fadeIn">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <Shield size={20} className="text-indigo-500" />
            صلاحيات المعلمين
          </h3>
          <p className="text-sm text-slate-500">تحكم في ما يمكن للمعلمين الوصول إليه في النظام. مدير النظام لديه كل الصلاحيات دائماً.</p>

          <div className="space-y-4">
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
