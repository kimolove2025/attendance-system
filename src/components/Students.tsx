import { useState, useMemo } from 'react';
import { Student, Stage, AppSettings, UserSession } from '../types';
import { STAGES, generateId, fetchStudentsFromGoogleSheet, getClassNamesForGrade } from '../data';
import { Plus, Search, Edit3, Trash2, X, UserPlus, Filter, Users, RefreshCw, Cloud, CloudOff, Download, CheckCircle2, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';

interface StudentsProps {
  students: Student[];
  onStudentsChange: (students: Student[]) => void;
  settings: AppSettings;
  session: UserSession;
  onSettingsChange: (settings: AppSettings) => void;
}

const emptyStudent: Omit<Student, 'id' | 'createdAt'> = {
  name: '',
  gender: 'male',
  stage: 'elementary',
  grade: '',
  className: '1/1',
  guardianName: '',
  guardianPhone: '',
  notes: '',
};

export default function Students({ students, onStudentsChange, settings, session, onSettingsChange }: StudentsProps) {
  const isAdmin = session.role === 'admin';
  const canAdd = isAdmin || settings.permissions.teacherCanAddStudents;
  const canEdit = isAdmin || settings.permissions.teacherCanEditStudents;

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyStudent);
  const [search, setSearch] = useState('');
  const [filterStage, setFilterStage] = useState<Stage | 'all'>('all');
  const [filterGrade, setFilterGrade] = useState('all');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  // Google Sheets sync state
  const [syncing, setSyncing] = useState(false);
  const [syncStage, setSyncStage] = useState<Stage | 'all'>('all');
  const [syncResult, setSyncResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showSyncPanel, setShowSyncPanel] = useState(false);

  const currentStage = STAGES.find((s) => s.id === form.stage);
  const currentFormClasses = useMemo(() => {
    if (!form.stage || !form.grade) return [];
    return getClassNamesForGrade(form.stage, form.grade);
  }, [form.stage, form.grade]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchSearch = s.name.includes(search) || s.guardianName.includes(search);
      const matchStage = filterStage === 'all' || s.stage === filterStage;
      const matchGrade = filterGrade === 'all' || s.grade === filterGrade;
      return matchSearch && matchStage && matchGrade;
    });
  }, [students, search, filterStage, filterGrade]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { all: students.length };
    STAGES.forEach(s => {
      counts[s.id] = students.filter(st => st.stage === s.id).length;
    });
    return counts;
  }, [students]);

  const openAdd = () => {
    setEditingId(null);
    const defaultStage = STAGES[1];
    const defaultGrade = defaultStage.grades[0];
    const defaultClass = getClassNamesForGrade(defaultStage.id, defaultGrade)[0] || '1/1';
    setForm({ ...emptyStudent, stage: defaultStage.id, grade: defaultGrade, className: defaultClass });
    setShowModal(true);
  };

  const openEdit = (student: Student) => {
    setEditingId(student.id);
    setForm({
      name: student.name,
      gender: student.gender || 'male',
      stage: student.stage,
      grade: student.grade,
      className: student.className,
      guardianName: student.guardianName,
      guardianPhone: student.guardianPhone,
      notes: student.notes,
    });
    setShowModal(true);
  };

  const handleSave = () => {
    if (!form.name.trim()) return;
    if (editingId) {
      onStudentsChange(
        students.map((s) =>
          s.id === editingId ? { ...s, ...form } : s
        )
      );
    } else {
      onStudentsChange([
        ...students,
        { ...form, id: generateId(), createdAt: new Date().toISOString(), source: 'manual' },
      ]);
    }
    setShowModal(false);
  };

  const handleDelete = (id: string) => {
    onStudentsChange(students.filter((s) => s.id !== id));
    setShowDeleteConfirm(null);
  };

  const handleStageChange = (stage: Stage) => {
    const stageInfo = STAGES.find((s) => s.id === stage)!;
    const firstGrade = stageInfo.grades[0];
    const firstClass = getClassNamesForGrade(stage, firstGrade)[0] || '1/1';
    setForm({ ...form, stage, grade: firstGrade, className: firstClass });
  };

  const handleGradeChange = (grade: string) => {
    const firstClass = getClassNamesForGrade(form.stage, grade)[0] || '1/1';
    setForm({ ...form, grade, className: firstClass });
  };

  // Google Sheets Sync
  const handleSyncFromSheets = async (stageToSync: Stage | 'all') => {
    const { spreadsheetId, apiKey, sheetNames } = settings.googleSheets;

    if (!spreadsheetId || !apiKey) {
      setSyncResult({ type: 'error', message: 'يرجى إعداد معرف الشيت ومفتاح API أولاً من الإعدادات' });
      return;
    }

    setSyncing(true);
    setSyncResult(null);

    const stagesToSync = stageToSync === 'all'
      ? STAGES
      : STAGES.filter(s => s.id === stageToSync);

    let totalImported = 0;
    const errors: string[] = [];
    let currentStudents = [...students];

    for (const stage of stagesToSync) {
      const sheetName = sheetNames[stage.id];
      if (!sheetName) {
        errors.push(`لم يتم تحديد اسم الشيت لـ ${stage.name}`);
        continue;
      }

      try {
        const sheetStudents = await fetchStudentsFromGoogleSheet(spreadsheetId, sheetName, apiKey);

        // Remove old google_sheets students for this stage
        const remainingStudents = currentStudents.filter(
          s => !(s.stage === stage.id && s.source === 'google_sheets')
        );

        // Add new students from sheet
        const newStudents: Student[] = sheetStudents.map((ss, idx) => ({
          id: `gs_${stage.id}_${idx}_${Date.now()}`,
          name: ss.name,
          stage: stage.id,
          grade: ss.grade || stage.grades[0],
          className: ss.className || getClassNamesForGrade(stage.id, ss.grade || stage.grades[0])[0] || '1/1',
          guardianName: ss.guardianName,
          guardianPhone: ss.guardianPhone,
          notes: '',
          createdAt: new Date().toISOString(),
          source: 'google_sheets' as const,
        }));

        currentStudents = [...remainingStudents, ...newStudents];
        totalImported += newStudents.length;
      } catch (err: any) {
        errors.push(`${stage.name}: ${err.message}`);
      }
    }

    onStudentsChange(currentStudents);

    const updatedSettings = {
      ...settings,
      googleSheets: { ...settings.googleSheets, lastSync: new Date().toISOString() }
    };
    onSettingsChange(updatedSettings);

    setSyncing(false);

    if (errors.length > 0 && totalImported === 0) {
      setSyncResult({ type: 'error', message: errors.join(' | ') });
    } else if (errors.length > 0) {
      setSyncResult({ type: 'success', message: `تم استيراد ${totalImported} طالب. تحذيرات: ${errors.join(', ')}` });
    } else {
      setSyncResult({ type: 'success', message: `✨ تم استيراد ${totalImported} طالب بنجاح من Google Sheets` });
    }

    setTimeout(() => setSyncResult(null), 6000);
  };

  const filterStageInfo = filterStage !== 'all' ? STAGES.find((s) => s.id === filterStage) : null;
  const filterGrades = filterStageInfo ? filterStageInfo.grades : [];

  const hasGoogleConfig = settings.googleSheets.spreadsheetId && settings.googleSheets.apiKey;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">إدارة الطلاب</h2>
          <p className="text-slate-500 text-sm mt-1">إضافة وتعديل وحذف بيانات الطلاب ومزامنة مع Google Sheets</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {hasGoogleConfig && (
            <button
              onClick={() => setShowSyncPanel(!showSyncPanel)}
              className="flex items-center gap-2 bg-gradient-to-l from-green-500 to-emerald-600 text-white px-4 py-2.5 rounded-xl shadow-lg shadow-green-500/25 hover:shadow-green-500/40 transition-all text-sm font-medium"
            >
              <Cloud size={18} />
              مزامنة Google Sheets
              {showSyncPanel ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          )}
          {canAdd && (
            <button
              onClick={openAdd}
              className="flex items-center gap-2 bg-gradient-to-l from-blue-500 to-indigo-600 text-white px-5 py-2.5 rounded-xl shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 transition-all text-sm font-medium"
            >
              <UserPlus size={18} />
              إضافة طالب جديد
            </button>
          )}
        </div>
      </div>

      {/* Google Sheets Sync Panel */}
      {showSyncPanel && hasGoogleConfig && (
        <div className="bg-gradient-to-l from-green-50 to-emerald-50 rounded-2xl p-5 border-2 border-green-200 shadow-sm animate-fadeIn">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-green-500 flex items-center justify-center shadow-md">
              <Cloud size={22} className="text-white" />
            </div>
            <div>
              <h3 className="font-bold text-green-800">مزامنة الطلاب من Google Sheets</h3>
              <p className="text-xs text-green-600">
                {settings.googleSheets.lastSync
                  ? `آخر مزامنة: ${new Date(settings.googleSheets.lastSync).toLocaleString('ar-EG')}`
                  : 'لم تتم المزامنة بعد'}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-green-700 mb-1.5">اختر المرحلة للمزامنة</label>
              <select
                value={syncStage}
                onChange={(e) => setSyncStage(e.target.value as Stage | 'all')}
                className="w-full px-4 py-2.5 border border-green-200 rounded-xl text-sm focus:ring-2 focus:ring-green-500 focus:border-green-500 outline-none bg-white"
              >
                <option value="all">🔄 جميع المراحل</option>
                {STAGES.map((s) => (
                  <option key={s.id} value={s.id}>{s.icon} {s.name} (شيت: {settings.googleSheets.sheetNames[s.id]})</option>
                ))}
              </select>
            </div>
            <button
              onClick={() => handleSyncFromSheets(syncStage)}
              disabled={syncing}
              className="flex items-center gap-2 bg-green-600 text-white px-6 py-2.5 rounded-xl text-sm font-medium hover:bg-green-700 transition-all disabled:opacity-50 shadow-md"
            >
              <RefreshCw size={18} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'جاري المزامنة...' : 'بدء المزامنة'}
            </button>
          </div>

          {syncResult && (
            <div className={`mt-3 p-3 rounded-xl text-sm font-medium flex items-center gap-2 ${
              syncResult.type === 'error'
                ? 'bg-red-100 text-red-700 border border-red-200'
                : 'bg-green-100 text-green-700 border border-green-200'
            }`}>
              {syncResult.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
              {syncResult.message}
            </div>
          )}

          {!hasGoogleConfig && (
            <div className="mt-3 p-3 rounded-xl bg-yellow-100 text-yellow-700 border border-yellow-200 text-sm flex items-center gap-2">
              <CloudOff size={16} />
              يرجى إعداد Google Sheets API أولاً من صفحة الإعدادات
            </div>
          )}
        </div>
      )}

      {/* Stage Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          onClick={() => { setFilterStage('all'); setFilterGrade('all'); }}
          className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium text-sm transition-all border-2 ${
            filterStage === 'all'
              ? 'bg-gradient-to-l from-slate-600 to-slate-700 text-white border-transparent shadow-lg'
              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:shadow-sm'
          }`}
        >
          <Users size={18} />
          الكل
          <span className={`px-2 py-0.5 rounded-full text-xs ${filterStage === 'all' ? 'bg-white/20' : 'bg-slate-100'}`}>
            {stageCounts.all}
          </span>
        </button>
        {STAGES.map((stage) => (
          <button
            key={stage.id}
            onClick={() => { setFilterStage(stage.id); setFilterGrade('all'); }}
            className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium text-sm transition-all border-2 ${
              filterStage === stage.id
                ? `bg-gradient-to-l ${stage.gradient} text-white border-transparent shadow-lg`
                : `${stage.bgColor} ${stage.color} ${stage.borderColor} hover:shadow-sm`
            }`}
          >
            <span className="text-lg">{stage.icon}</span>
            <span className="hidden sm:inline">{stage.name}</span>
            <span className={`px-2 py-0.5 rounded-full text-xs ${filterStage === stage.id ? 'bg-white/20' : 'bg-white/80'}`}>
              {stageCounts[stage.id]}
            </span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="البحث بالاسم أو اسم ولي الأمر..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pr-10 pl-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
            />
          </div>
          {filterStage !== 'all' && (
            <select
              value={filterGrade}
              onChange={(e) => setFilterGrade(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white min-w-[140px]"
            >
              <option value="all">كل الصفوف</option>
              {filterGrades.map((g) => (
                <option key={g} value={g}>
                  {filterStage === 'kindergarten' ? g : `الصف ${g}`}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Students Count */}
      <div className="flex items-center justify-between text-sm text-slate-500">
        <div className="flex items-center gap-2">
          <Filter size={16} />
          <span>عرض {filteredStudents.length} من أصل {students.length} طالب</span>
        </div>
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <span className="flex items-center gap-1 text-green-600">
            <Cloud size={12} /> {students.filter(s => s.source === 'google_sheets').length} من الشيت
          </span>
          <span className="flex items-center gap-1 text-blue-600">
            <Plus size={12} /> {students.filter(s => s.source === 'manual' || !s.source).length} يدوي
          </span>
          <span className="flex items-center gap-1 text-purple-600">
            ✨ {students.filter(s => s.source === 'demo').length} تجريبي
          </span>
        </div>
      </div>

      {/* Students Table */}
      {filteredStudents.length > 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-right py-3.5 px-4 font-semibold text-slate-600">#</th>
                  <th className="text-right py-3.5 px-4 font-semibold text-slate-600">اسم الطالب</th>
                  <th className="text-center py-3.5 px-4 font-semibold text-slate-600">النوع</th>
                  <th className="text-right py-3.5 px-4 font-semibold text-slate-600">المرحلة</th>
                  <th className="text-right py-3.5 px-4 font-semibold text-slate-600">الصف</th>
                  <th className="text-right py-3.5 px-4 font-semibold text-slate-600">الفصل</th>
                  <th className="text-right py-3.5 px-4 font-semibold text-slate-600">ولي الأمر</th>
                  <th className="text-right py-3.5 px-4 font-semibold text-slate-600">الهاتف</th>
                  <th className="text-right py-3.5 px-4 font-semibold text-slate-600">المصدر</th>
                  {canEdit && <th className="text-center py-3.5 px-4 font-semibold text-slate-600">إجراءات</th>}
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student, i) => {
                  const stage = STAGES.find((s) => s.id === student.stage);
                  return (
                    <tr
                      key={student.id}
                      className="border-b border-slate-100 hover:bg-blue-50/30 transition-colors"
                    >
                      <td className="py-3 px-4 text-slate-400 font-medium">{i + 1}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${stage?.gradient} flex items-center justify-center text-white text-xs font-bold shadow-sm`}>
                            {student.name.charAt(0)}
                          </div>
                          <span className="font-medium text-slate-800">{student.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`text-lg`}>{student.gender === 'male' ? '👦' : student.gender === 'female' ? '👧' : '—'}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${stage?.bgColor} ${stage?.color} border ${stage?.borderColor}`}>
                          {stage?.icon} {stage?.name}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {student.stage === 'kindergarten' ? student.grade : `الصف ${student.grade}`}
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono font-bold">{student.className}</td>
                      <td className="py-3 px-4 text-slate-600">{student.guardianName || '—'}</td>
                      <td className="py-3 px-4 text-slate-600 font-mono text-xs">{student.guardianPhone || '—'}</td>
                      <td className="py-3 px-4">
                        {student.source === 'google_sheets' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-600 rounded-full text-[10px] font-medium border border-green-200">
                            <Cloud size={10} /> شيت
                          </span>
                        ) : student.source === 'demo' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-50 text-purple-600 rounded-full text-[10px] font-medium border border-purple-200">
                            ✨ تجريبي
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full text-[10px] font-medium border border-blue-200">
                            <Plus size={10} /> يدوي
                          </span>
                        )}
                      </td>
                      {canEdit && (
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => openEdit(student)}
                              className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                              title="تعديل"
                            >
                              <Edit3 size={16} />
                            </button>
                            <button
                              onClick={() => setShowDeleteConfirm(student.id)}
                              className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                              title="حذف"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-12 shadow-sm border border-slate-200 text-center">
          <Users size={56} className="mx-auto text-slate-300 mb-4" />
          <h3 className="text-lg font-bold text-slate-600 mb-2">لا يوجد طلاب</h3>
          <p className="text-slate-400 text-sm mb-4">
            {search || filterStage !== 'all'
              ? 'لا توجد نتائج تطابق معايير البحث'
              : 'ابدأ بإضافة طلاب جدد أو مزامنة من Google Sheets'}
          </p>
          <div className="flex gap-3 justify-center flex-wrap">
            {canAdd && !search && filterStage === 'all' && (
              <button
                onClick={openAdd}
                className="inline-flex items-center gap-2 bg-blue-500 text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-blue-600 transition-colors"
              >
                <Plus size={18} />
                إضافة طالب
              </button>
            )}
            {hasGoogleConfig && !search && (
              <button
                onClick={() => handleSyncFromSheets('all')}
                disabled={syncing}
                className="inline-flex items-center gap-2 bg-green-500 text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-green-600 transition-colors disabled:opacity-50"
              >
                <Download size={18} />
                جلب من Google Sheets
              </button>
            )}
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto animate-scaleIn">
            <div className="sticky top-0 bg-white border-b border-slate-200 p-5 rounded-t-2xl flex items-center justify-between z-10">
              <h3 className="text-lg font-bold text-slate-800">
                {editingId ? '✏️ تعديل بيانات الطالب' : '➕ إضافة طالب جديد'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X size={20} className="text-slate-400" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Name & Gender */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">اسم الطالب *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="أدخل اسم الطالب الكامل"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">النوع</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, gender: 'male' })}
                      className={`p-2 rounded-xl border-2 text-center text-sm font-medium transition-all ${
                        form.gender === 'male'
                          ? 'border-blue-400 bg-blue-50 text-blue-700'
                          : 'border-slate-200 text-slate-500 hover:border-slate-300'
                      }`}
                    >
                      👦 ذكر
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, gender: 'female' })}
                      className={`p-2 rounded-xl border-2 text-center text-sm font-medium transition-all ${
                        form.gender === 'female'
                          ? 'border-pink-400 bg-pink-50 text-pink-700'
                          : 'border-slate-200 text-slate-500 hover:border-slate-300'
                      }`}
                    >
                      👧 أنثى
                    </button>
                  </div>
                </div>
              </div>

              {/* Stage */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">المرحلة الدراسية</label>
                <div className="grid grid-cols-3 gap-2">
                  {STAGES.map((stage) => (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => handleStageChange(stage.id)}
                      className={`p-3 rounded-xl border-2 text-center transition-all ${
                        form.stage === stage.id
                          ? `${stage.borderColor} ${stage.bgColor} ${stage.color}`
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-2xl block mb-1">{stage.icon}</span>
                      <span className="text-xs font-medium">{stage.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Grade & Class */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">الصف</label>
                  <select
                    value={form.grade}
                    onChange={(e) => handleGradeChange(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
                  >
                    {currentStage?.grades.map((g) => (
                      <option key={g} value={g}>
                        {form.stage === 'kindergarten' ? g : `الصف ${g}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">الفصل</label>
                  <select
                    value={form.className}
                    onChange={(e) => setForm({ ...form, className: e.target.value })}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
                  >
                    {currentFormClasses.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Class info hint */}
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                <p className="text-xs text-slate-500">
                  💡 تنسيق الفصل: <span className="font-mono font-bold text-slate-700">رقم الفصل / رقم الصف</span>
                  <br />
                  مثال: <span className="font-mono font-bold text-blue-600">3/2</span> = الفصل الثالث من الصف الثاني
                </p>
              </div>

              {/* Guardian */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">اسم ولي الأمر</label>
                <input
                  type="text"
                  value={form.guardianName}
                  onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                  placeholder="اسم ولي الأمر"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">رقم الهاتف</label>
                <input
                  type="tel"
                  value={form.guardianPhone}
                  onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">ملاحظات</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="أي ملاحظات إضافية..."
                  rows={2}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleSave}
                  disabled={!form.name.trim()}
                  className="flex-1 bg-gradient-to-l from-blue-500 to-indigo-600 text-white py-2.5 rounded-xl font-medium text-sm hover:shadow-lg hover:shadow-blue-500/25 transition-all disabled:opacity-50"
                >
                  {editingId ? 'حفظ التعديلات' : 'إضافة الطالب'}
                </button>
                <button
                  onClick={() => setShowModal(false)}
                  className="px-6 border border-slate-200 py-2.5 rounded-xl text-slate-600 text-sm font-medium hover:bg-slate-50 transition-colors"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 animate-scaleIn text-center">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <Trash2 size={28} className="text-red-500" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">حذف الطالب</h3>
            <p className="text-slate-500 text-sm mb-2">
              {students.find((s) => s.id === showDeleteConfirm)?.name}
            </p>
            <p className="text-slate-400 text-xs mb-6">
              سيتم حذف الطالب وجميع سجلات الحضور الخاصة به
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => handleDelete(showDeleteConfirm)}
                className="flex-1 bg-red-500 text-white py-2.5 rounded-xl font-medium text-sm hover:bg-red-600 transition-colors"
              >
                نعم، احذف
              </button>
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="flex-1 border border-slate-200 py-2.5 rounded-xl text-slate-600 text-sm font-medium hover:bg-slate-50 transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
