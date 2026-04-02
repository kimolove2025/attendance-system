import { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { Student, Stage, AppSettings, UserSession } from '../types';
import { STAGES, ROLE_CONFIG, generateId, fetchStudentsFromGoogleSheet, getClassNamesForGrade } from '../data';
import { Plus, Search, Edit3, Trash2, X, Filter, Users, RefreshCw, Cloud, CloudOff, Download, FileSpreadsheet, CheckCircle2, AlertTriangle, ChevronDown, ChevronUp, UserPlus } from 'lucide-react';

interface StudentsProps {
  students: Student[];
  onStudentsChange: (students: Student[]) => void;
  settings: AppSettings;
  session: UserSession;
  onSettingsChange: (settings: AppSettings) => void;
}

const emptyStudent: Omit<Student, 'id' | 'createdAt'> = {
  code: '',
  nationalId: '',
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
  const isTeacher = session.role.startsWith('teacher');

  // Get teacher's stage info for filtering
  const teacherStageId = isTeacher ? ROLE_CONFIG[session.role as keyof typeof ROLE_CONFIG]?.stage : undefined;
  const teacherStage = STAGES.find((s) => s.id === teacherStageId);

  // Filter students based on teacher permissions
  const accessibleStudents = isAdmin ? students : students.filter(s => s.stage === teacherStageId);

  // Force add mode active for admin/teacher; allow override via settings if needed
  const canAdd = true;
  const canEdit = isAdmin || isTeacher || settings.permissions.teacherCanEditStudents;

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyStudent);
  const [search, setSearch] = useState('');
  const [filterStage, setFilterStage] = useState<Stage | 'all'>(isAdmin ? 'all' : (teacherStage?.id as Stage) || 'elementary');
  const [filterGrade, setFilterGrade] = useState('all');
  const [filterClass, setFilterClass] = useState('all');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [formError, setFormError] = useState<string>('');
  const [formSuccess, setFormSuccess] = useState<string>('');

  // Excel import state
  const [importedStudentsBatch, setImportedStudentsBatch] = useState<Student[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string>('');

  // Google Sheets sync state
  const [syncing, setSyncing] = useState(false);
  const [syncStage, setSyncStage] = useState<Stage | 'all'>('all');
  const [syncResult, setSyncResult] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showSyncPanel, setShowSyncPanel] = useState(false);

  const currentStage = STAGES.find((s) => s.id === form.stage);

  const inferGenderFromNationalId = (nid: string): 'male' | 'female' => {
    const digits = nid.replace(/\D/g, '');
    if (digits.length === 0) return 'male';
    const last = digits[digits.length - 1];
    const val = parseInt(last, 10);
    if (!Number.isNaN(val)) {
      return val % 2 === 1 ? 'male' : 'female';
    }
    return 'male';
  };

  const currentFormClasses = useMemo(() => {
    if (!form.stage || !form.grade) return [];
    return getClassNamesForGrade(form.stage, form.grade);
  }, [form.stage, form.grade]);

  const filteredStudents = useMemo(() => {
    return accessibleStudents.filter((s) => {
      const matchSearch = s.name.includes(search) || s.guardianName.includes(search);
      const matchStage = filterStage === 'all' || s.stage === filterStage;
      const matchGrade = filterGrade === 'all' || s.grade === filterGrade;
      const matchClass = filterClass === 'all' || s.className === filterClass;
      return matchSearch && matchStage && matchGrade && matchClass;
    });
  }, [accessibleStudents, search, filterStage, filterGrade, filterClass]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { all: accessibleStudents.length };
    STAGES.forEach(s => {
      counts[s.id] = accessibleStudents.filter(st => st.stage === s.id).length;
    });
    return counts;
  }, [accessibleStudents]);

  const openAdd = () => {
    console.log('openAdd called - starting to open add modal');
    setEditingId(null);
    const defaultStage = teacherStage || STAGES[1];
    const defaultGrade = defaultStage.grades[0];
    const defaultClass = getClassNamesForGrade(defaultStage.id, defaultGrade)[0] || '1/1';
    setForm({ ...emptyStudent, code: '', nationalId: '', stage: defaultStage.id, grade: defaultGrade, className: defaultClass });
    setFormError('');
    setFormSuccess('');
    setShowModal(true);
    console.log('openAdd finished - showModal:', true);
  };

  const openEdit = (student: Student) => {
    setEditingId(student.id);
    setForm({
      code: student.code || '',
      nationalId: student.nationalId || '',
      name: student.name,
      gender: student.gender || 'male',
      stage: student.stage,
      grade: student.grade,
      className: student.className,
      guardianName: student.guardianName,
      guardianPhone: student.guardianPhone,
      notes: student.notes,
    });
    setFormError('');
    setFormSuccess('');
    setShowModal(true);
  };

  const handleSave = () => {
    if (!form.code?.trim()) {
      setFormError('الرجاء إدخال كود الطالب');
      setFormSuccess('');
      return;
    }

    if (!form.name.trim()) {
      setFormError('الرجاء إدخال اسم الطالب');
      setFormSuccess('');
      return;
    }

    if (!form.nationalId?.trim()) {
      setFormError('الرجاء إدخال الرقم القومي');
      setFormSuccess('');
      return;
    }

    const nidDigits = form.nationalId.replace(/\D/g, '');
    if (nidDigits.length !== 14) {
      setFormError('الرقم القومي يجب أن يتكون من 14 رقمًا');
      setFormSuccess('');
      return;
    }

    const normalizedCode = form.code.trim();
    const normalizedNationalId = nidDigits;

    const existingCodeConflict = accessibleStudents.some((s) => s.code?.trim() === normalizedCode && s.id !== editingId);
    if (existingCodeConflict) {
      setFormError('هذا الكود مستخدم بالفعل لطالب آخر');
      setFormSuccess('');
      return;
    }

    const existingNidConflict = accessibleStudents.some((s) => s.nationalId?.replace(/\D/g, '') === normalizedNationalId && s.id !== editingId);
    if (existingNidConflict) {
      setFormError('هذا الرقم القومي مستخدم بالفعل لطالب آخر');
      setFormSuccess('');
      return;
    }

    setFormError('');

    const studentPayload = {
      ...form,
      code: normalizedCode,
      nationalId: normalizedNationalId,
      gender: form.gender || inferGenderFromNationalId(normalizedNationalId),
    };

    if (editingId) {
      onStudentsChange(
        students.map((s) =>
          s.id === editingId ? { ...s, ...studentPayload } : s
        )
      );
      setFormSuccess('تم تحديث بيانات الطالب بنجاح');
    } else {
      onStudentsChange([
        ...students,
        { ...studentPayload, id: generateId(), createdAt: new Date().toISOString(), source: 'manual' },
      ]);
      setFormSuccess('تم إضافة الطالب بنجاح');
    }

    setTimeout(() => {
      setFormSuccess('');
    }, 4500);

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

  // Excel Import/Export
  const handleExportToExcel = () => {
    if (!accessibleStudents.length) return;

    const exportRows = accessibleStudents.map((st) => ({
      'كود الطالب': st.code || '',
      'اسم الطالب': st.name,
      'الرقم القومي': st.nationalId || '',
      'النوع': st.gender === 'female' ? 'أنثى' : 'ذكر',
      'المرحلة': STAGES.find(s => s.id === st.stage)?.name || st.stage,
      'الصف': st.stage === 'kindergarten' ? st.grade : `الصف ${st.grade}`,
      'الفصل': st.className,
      'اسم ولي الأمر': st.guardianName || '',
      'هاتف ولي الأمر': st.guardianPhone || '',
      'ملاحظات': st.notes || '',
      'المصدر': st.source || 'يدوي',
      'تاريخ الإضافة': new Date(st.createdAt).toLocaleDateString('ar-EG'),
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportRows, { header: [
      'كود الطالب', 'اسم الطالب', 'الرقم القومي', 'النوع', 'المرحلة', 'الصف', 'الفصل', 'اسم ولي الأمر', 'هاتف ولي الأمر', 'ملاحظات', 'المصدر', 'تاريخ الإضافة'
    ]});

    const colWidths = [
      {wch: 12}, {wch: 22}, {wch: 18}, {wch: 12}, {wch: 18}, {wch: 12}, {wch: 12}, {wch: 22}, {wch: 15}, {wch: 30}, {wch: 12}, {wch: 16}
    ];
    worksheet['!cols'] = colWidths;

    // header row bold
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
    for (let C = range.s.c; C <= range.e.c; ++C) {
      const cellRef = XLSX.utils.encode_cell({ r: 0, c: C });
      const cell = worksheet[cellRef];
      if (cell) {
        cell.s = { font: { bold: true } };
      }
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'الطلاب');

    const fileName = `students-export-${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  };

  const handleImportFromExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportMessage('جارٍ قراءة الملف...');

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const workbook = XLSX.read(evt.target?.result, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        if (!sheetName) throw new Error('الملف لا يحتوي على شيت');
        const wiz = XLSX.utils.sheet_to_json<any>(workbook.Sheets[sheetName], { defval: '' });

        const mapped: Student[] = wiz.map((row, index) => {
          const stage = (row.stage || row.Stage || row.المرحلة || '').toString().trim() as Stage;
          const grade = (row.grade || row.Grade || row['الصف'] || '').toString().trim();
          const className = (row.class || row.Class || row['الفصل'] || '').toString().trim();

          const safeStage = STAGES.some(s => s.id === stage) ? stage : 'kindergarten';
          const safeGrade = grade || STAGES.find(s => s.id === safeStage)?.grades[0] || '1';
          const safeClass = className || getClassNamesForGrade(safeStage, safeGrade)[0] || '1/1';

          return {
            id: `xls_${Date.now()}_${index}`,
            name: row.name || row.Name || row['اسم الطالب'] || 'غير معروف',
            code: row.code || row.Code || row['كود الطالب'] || '',
            nationalId: row.nationalId || row.NationalID || row['الرقم القومي'] || '',
            stage: safeStage,
            grade: safeGrade,
            className: safeClass,
            guardianName: row.guardianName || row.GuardianName || row['اسم ولي الأمر'] || '',
            guardianPhone: row.guardianPhone || row.GuardianPhone || row['هاتف ولي الأمر'] || '',
            notes: row.notes || row.Notes || row['ملاحظات'] || '',
            createdAt: new Date().toISOString(),
            source: 'manual',
          };
        });

        setImportedStudentsBatch(mapped);
        setImportMessage(`تم قراءة ${mapped.length} طالب من الملف. اضغط مزامنة لإضافتهم.`);
      } catch (err: any) {
        setImportMessage(`خطأ: ${err.message}`);
      } finally {
        setIsImporting(false);
      }
    };

    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleCommitImportedStudents = () => {
    if (!importedStudentsBatch.length) {
      setImportMessage('لا توجد بيانات للزامنة.');
      return;
    }

    const merged = [...students, ...importedStudentsBatch];
    onStudentsChange(merged);
    setImportedStudentsBatch([]);
    setImportMessage(`تم مزامنة ${merged.length} طالب (بما فيهم المستوردين)`);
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
    let currentStudents = [...accessibleStudents];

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
          code: ss.code,
          nationalId: ss.nationalId,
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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50">
      {/* Header Section */}
      <div className="bg-white border-b border-slate-200/60 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            {/* Title and Description */}
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/25">
                  <Users size={24} className="text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-800">إدارة الطلاب</h1>
                  <p className="text-slate-500 text-sm">إدارة شاملة لبيانات الطلاب والفصول الدراسية</p>
                </div>
              </div>

              {/* Quick Stats */}
              <div className="flex items-center gap-6 mt-4">
                <div className="flex items-center gap-2 text-sm">
                  <div className="w-2 h-2 rounded-full bg-green-500"></div>
                  <span className="text-slate-600">إجمالي الطلاب: <span className="font-semibold text-slate-800">{accessibleStudents.length}</span></span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  <span className="text-slate-600">المراحل: <span className="font-semibold text-slate-800">{isAdmin ? STAGES.length : 1}</span></span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                  <span className="text-slate-600">الفصول النشطة: <span className="font-semibold text-slate-800">{filteredStudents.length}</span></span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Add Student Button */}
              <button
                onClick={openAdd}
                className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-3 rounded-xl font-medium hover:shadow-lg shadow-blue-500/25 transition-all duration-200 transform hover:scale-105"
              >
                <UserPlus size={18} />
                إضافة طالب جديد
              </button>

              {/* Import/Export Actions */}
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-3 rounded-xl border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer">
                  <FileSpreadsheet size={16} />
                  <span className="text-sm font-medium">استيراد Excel</span>
                  <input type="file" accept=".xlsx,.xls" onChange={handleImportFromExcel} className="hidden" />
                </label>

                <button
                  onClick={handleExportToExcel}
                  disabled={!filteredStudents.length}
                  className="flex items-center gap-2 bg-amber-50 text-amber-700 px-4 py-3 rounded-xl border border-amber-200 hover:bg-amber-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Download size={16} />
                  <span className="text-sm font-medium">تصدير Excel</span>
                </button>
              </div>

              {/* Google Sheets Sync */}
              {isAdmin && hasGoogleConfig && (
                <button
                  onClick={() => setShowSyncPanel(!showSyncPanel)}
                  className="flex items-center gap-2 bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-3 rounded-xl font-medium hover:shadow-lg shadow-green-500/25 transition-all duration-200"
                >
                  <Cloud size={16} />
                  <span>مزامنة Google Sheets</span>
                  {showSyncPanel ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">


      {/* Google Sheets Sync Panel */}
      {showSyncPanel && hasGoogleConfig && (
        <div className="bg-gradient-to-br from-emerald-50 via-green-50 to-teal-50 rounded-2xl p-6 border border-emerald-200/50 shadow-lg backdrop-blur-sm">
          <div className="flex items-center gap-4 mb-5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shadow-lg">
              <Cloud size={24} className="text-white" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-lg text-emerald-800 mb-1">مزامنة الطلاب من Google Sheets</h3>
              <p className="text-sm text-emerald-600">
                {settings.googleSheets.lastSync
                  ? `آخر مزامنة: ${new Date(settings.googleSheets.lastSync).toLocaleString('ar-EG')}`
                  : 'لم تتم المزامنة بعد'}
              </p>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-end">
            <div className="flex-1 min-w-0">
              <label className="block text-sm font-semibold text-emerald-700 mb-2">اختر المرحلة للمزامنة</label>
              <select
                value={syncStage}
                onChange={(e) => setSyncStage(e.target.value as Stage | 'all')}
                className="w-full px-4 py-3 border border-emerald-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none bg-white/80 backdrop-blur-sm shadow-sm transition-all"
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
              className="flex items-center gap-3 bg-gradient-to-r from-emerald-600 to-green-600 text-white px-8 py-3 rounded-xl text-sm font-semibold hover:from-emerald-700 hover:to-green-700 transition-all disabled:opacity-50 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              <RefreshCw size={20} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'جاري المزامنة...' : 'بدء المزامنة'}
            </button>
          </div>

          {syncResult && (
            <div className={`mt-4 p-4 rounded-xl text-sm font-medium flex items-center gap-3 ${
              syncResult.type === 'error'
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            }`}>
              {syncResult.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
              {syncResult.message}
            </div>
          )}

          {!hasGoogleConfig && (
            <div className="mt-4 p-4 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 text-sm flex items-center gap-3">
              <CloudOff size={18} />
              يرجى إعداد Google Sheets API أولاً من صفحة الإعدادات
            </div>
          )}
        </div>
      )}

      {/* Stage Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {isAdmin ? (
          <>
            <button
              onClick={() => { setFilterStage('all'); setFilterGrade('all'); setFilterClass('all'); }}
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
                onClick={() => { setFilterStage(stage.id); setFilterGrade('all'); setFilterClass('all'); }}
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
          </>
        ) : (
          <button
            onClick={() => { setFilterStage(teacherStage!.id); setFilterGrade('all'); setFilterClass('all'); }}
            className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium text-sm transition-all border-2 col-span-full ${
              `bg-gradient-to-l ${teacherStage!.gradient} text-white border-transparent shadow-lg`
            }`}
          >
            <span className="text-lg">{teacherStage!.icon}</span>
            <span className="hidden sm:inline">{teacherStage!.name}</span>
            <span className="px-2 py-0.5 rounded-full text-xs bg-white/20">
              {stageCounts[teacherStage!.id]}
            </span>
          </button>
        )}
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
              onChange={(e) => { setFilterGrade(e.target.value); setFilterClass('all'); }}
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
          {filterStage !== 'all' && filterGrade !== 'all' && (
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white min-w-[140px]"
            >
              <option value="all">كل الفصول</option>
              {getClassNamesForGrade(filterStage, filterGrade).map((className) => (
                <option key={className} value={className}>الفصل {className}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Students Count */}
      <div className="flex items-center justify-between text-sm text-slate-500">
        <div className="flex items-center gap-2">
          <Filter size={16} />
          <span>عرض {filteredStudents.length} من أصل {accessibleStudents.length} طالب</span>
        </div>
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <span className="flex items-center gap-1 text-green-600">
            <Cloud size={12} /> {accessibleStudents.filter(s => s.source === 'google_sheets').length} من الشيت
          </span>
          <span className="flex items-center gap-1 text-blue-600">
            <Plus size={12} /> {accessibleStudents.filter(s => s.source === 'manual' || !s.source).length} يدوي
          </span>
          <span className="flex items-center gap-1 text-purple-600">
            ✨ {accessibleStudents.filter(s => s.source === 'demo').length} تجريبي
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
                  <th className="text-right py-3.5 px-4 font-semibold text-slate-600">كود الطالب</th>
                  <th className="text-right py-3.5 px-4 font-semibold text-slate-600">الرقم القومي</th>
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
                      <td className="py-3 px-4 text-slate-600">{student.code || '—'}</td>
                      <td className="py-3 px-4 text-slate-600 font-mono text-xs">{student.nationalId || '—'}</td>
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
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  console.log('add student empty state clicked');
                  alert('زر إضافة طالب في حالة فارغة تم الضغط عليه');
                  setFormError('');
                  setFormSuccess('');
                  openAdd();
                }}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto animate-scaleIn" style={{ backgroundColor: 'white', border: '1px solid #60a5fa' }}>
            {(() => { console.log('Modal is rendering'); return null; })()}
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
              {formError && (
                <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 text-sm">
                  {formSuccess}
                </div>
              )}
              {/* Code, National ID & Name / Gender */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">كود الطالب *</label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="كود الطالب"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">الرقم القومي *</label>
                  <input
                    type="text"
                    value={form.nationalId}
                    onChange={(e) => {
                      const nid = e.target.value;
                      setForm({ ...form, nationalId: nid, gender: inferGenderFromNationalId(nid) });
                    }}
                    placeholder="الرقم القومي"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">اسم الطالب *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="أدخل اسم الطالب الكامل"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  />
                </div>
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
                  disabled={!form.name.trim() || !form.code?.trim() || !form.nationalId?.trim()}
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
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowDeleteConfirm(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 animate-scaleIn text-center">
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <Trash2 size={28} className="text-red-500" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">حذف الطالب</h3>
            <p className="text-slate-500 text-sm mb-2">
              {accessibleStudents.find((s) => s.id === showDeleteConfirm)?.name}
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
  </div>
  );
}
