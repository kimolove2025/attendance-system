import { useState, useMemo } from 'react';
import { Student, AttendanceRecord, AttendanceStatus, Stage, UserSession } from '../types';
import { STAGES, STATUS_CONFIG, getTodayDate, generateId, getClassNamesForGrade } from '../data';
import { CheckCircle2, Save, Calendar, Users, Lock } from 'lucide-react';

interface AttendanceProps {
  students: Student[];
  attendance: AttendanceRecord[];
  onAttendanceChange: (records: AttendanceRecord[]) => void;
  session: UserSession;
}

export default function Attendance({ students, attendance, onAttendanceChange, session }: AttendanceProps) {
  const isAdmin = session.role === 'admin';
  const teacherStage = session.stage;

  // Determine available stages based on role
  const availableStages = useMemo(() => {
    if (isAdmin) return STAGES;
    if (teacherStage) return STAGES.filter(s => s.id === teacherStage);
    return STAGES;
  }, [isAdmin, teacherStage]);

  const defaultStage = availableStages[0]?.id || 'kindergarten';

  const [selectedDate, setSelectedDate] = useState(getTodayDate());
  const [selectedStage, setSelectedStage] = useState<Stage>(defaultStage);
  const [selectedGrade, setSelectedGrade] = useState('all');
  const [selectedClass, setSelectedClass] = useState('all');
  const [localStatuses, setLocalStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [localNotes, setLocalNotes] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const stageInfo = STAGES.find((s) => s.id === selectedStage) || STAGES[0];

  // Get class names based on selected stage and grade
  const availableClasses = useMemo(() => {
    if (selectedGrade === 'all') {
      // Get all classes for this stage
      const allClasses: string[] = [];
      stageInfo.grades.forEach(grade => {
        allClasses.push(...getClassNamesForGrade(selectedStage, grade));
      });
      return [...new Set(allClasses)];
    }
    return getClassNamesForGrade(selectedStage, selectedGrade);
  }, [selectedStage, selectedGrade, stageInfo]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchStage = s.stage === selectedStage;
      const matchGrade = selectedGrade === 'all' || s.grade === selectedGrade;
      const matchClass = selectedClass === 'all' || s.className === selectedClass;
      return matchStage && matchGrade && matchClass;
    });
  }, [students, selectedStage, selectedGrade, selectedClass]);

  // Load existing records for selected date
  useEffect(() => {
    const dateRecords = attendance.filter((r) => r.date === selectedDate);
    const statuses: Record<string, AttendanceStatus> = {};
    const notes: Record<string, string> = {};
    dateRecords.forEach((r) => {
      statuses[r.studentId] = r.status;
      if (r.notes) {
        notes[r.studentId] = r.notes;
      }
    });
    setLocalStatuses(statuses);
    setLocalNotes(notes);
    setSaved(false);
  }, [selectedDate, attendance]);

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setLocalStatuses((prev) => ({ ...prev, [studentId]: status }));
    setSaved(false);
  };

  const handleNoteChange = (studentId: string, note: string) => {
    setLocalNotes((prev) => ({ ...prev, [studentId]: note }));
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    const newStatuses = { ...localStatuses };
    filteredStudents.forEach((s) => {
      newStatuses[s.id] = status;
    });
    setLocalStatuses(newStatuses);
    setSaved(false);
  };

  const handleSave = () => {
    const studentIds = new Set(filteredStudents.map((s) => s.id));
    const otherRecords = attendance.filter(
      (r) => !(r.date === selectedDate && studentIds.has(r.studentId))
    );

    const newRecords: AttendanceRecord[] = filteredStudents
      .filter((s) => localStatuses[s.id])
      .map((s) => ({
        id: generateId(),
        studentId: s.id,
        date: selectedDate,
        status: localStatuses[s.id],
        notes: localNotes[s.id] || '',
        createdAt: new Date().toISOString(),
        recordedBy: session.name,
      }));

    onAttendanceChange([...otherRecords, ...newRecords]);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const recordedCount = filteredStudents.filter((s) => localStatuses[s.id]).length;
  const presentCount = filteredStudents.filter((s) => localStatuses[s.id] === 'present').length;
  const absentCount = filteredStudents.filter((s) => localStatuses[s.id] === 'absent').length;
  const lateCount = filteredStudents.filter((s) => localStatuses[s.id] === 'late').length;
  const excusedCount = filteredStudents.filter((s) => localStatuses[s.id] === 'excused').length;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">تسجيل الحضور والغياب</h2>
          <p className="text-slate-500 text-sm mt-1">
            {!isAdmin && teacherStage && (
              <span className="inline-flex items-center gap-1">
                <Lock size={12} />
                {availableStages[0]?.icon} {availableStages[0]?.name}
              </span>
            )}
            {isAdmin && 'سجّل حضور وغياب الطلاب لكل يوم'}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
        {/* Stage Tabs - Only show if admin or multiple stages */}
        {availableStages.length > 1 ? (
          <div className="flex gap-2">
            {availableStages.map((stage) => (
              <button
                key={stage.id}
                onClick={() => {
                  setSelectedStage(stage.id);
                  setSelectedGrade('all');
                  setSelectedClass('all');
                }}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-sm transition-all border-2 ${
                  selectedStage === stage.id
                    ? `bg-gradient-to-l ${stage.gradient} text-white border-transparent shadow-lg`
                    : `${stage.bgColor} ${stage.color} ${stage.borderColor} hover:shadow-sm`
                }`}
              >
                <span className="text-lg">{stage.icon}</span>
                <span className="hidden sm:inline">{stage.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className={`flex items-center justify-center gap-3 py-3 rounded-xl bg-gradient-to-l ${availableStages[0]?.gradient} text-white shadow-lg`}>
            <span className="text-2xl">{availableStages[0]?.icon}</span>
            <span className="font-bold text-lg">{availableStages[0]?.name}</span>
          </div>
        )}

        {/* Date, Grade, Class filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              <Calendar size={14} className="inline ml-1" />
              التاريخ
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">الصف الدراسي</label>
            <select
              value={selectedGrade}
              onChange={(e) => {
                setSelectedGrade(e.target.value);
                setSelectedClass('all');
              }}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
            >
              <option value="all">كل الصفوف</option>
              {stageInfo.grades.map((g) => (
                <option key={g} value={g}>
                  {selectedStage === 'kindergarten' ? g : `الصف ${g}`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">الفصل</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
            >
              <option value="all">كل الفصول</option>
              {availableClasses.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Quick Actions & Stats */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap text-sm">
          <span className="bg-slate-100 px-3 py-1.5 rounded-lg text-slate-600 font-medium">
            <Users size={14} className="inline ml-1" />
            {filteredStudents.length} طالب
          </span>
          <span className="bg-green-50 px-3 py-1.5 rounded-lg text-green-700 font-medium border border-green-200">
            ✅ {presentCount}
          </span>
          <span className="bg-red-50 px-3 py-1.5 rounded-lg text-red-700 font-medium border border-red-200">
            ❌ {absentCount}
          </span>
          <span className="bg-yellow-50 px-3 py-1.5 rounded-lg text-yellow-700 font-medium border border-yellow-200">
            ⏰ {lateCount}
          </span>
          <span className="bg-blue-50 px-3 py-1.5 rounded-lg text-blue-700 font-medium border border-blue-200">
            📋 {excusedCount}
          </span>
          <span className="text-slate-400 text-xs">({recordedCount}/{filteredStudents.length} مسجل)</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => handleMarkAll('present')}
            className="px-3 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-lg text-xs font-medium hover:bg-green-100 transition-colors"
          >
            تحضير الكل ✅
          </button>
          <button
            onClick={() => handleMarkAll('absent')}
            className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors"
          >
            تغييب الكل ❌
          </button>
        </div>
      </div>

      {/* Students List */}
      {filteredStudents.length > 0 ? (
        <div className="space-y-3">
          {filteredStudents.map((student, i) => {
            const status = localStatuses[student.id];
            const note = localNotes[student.id] || '';
            const statusBg = status
              ? status === 'present'
                ? 'border-green-200 bg-green-50/50'
                : status === 'absent'
                ? 'border-red-200 bg-red-50/50'
                : status === 'late'
                ? 'border-yellow-200 bg-yellow-50/50'
                : 'border-blue-200 bg-blue-50/50'
              : 'border-slate-200 bg-white';

            return (
              <div
                key={student.id}
                className={`rounded-2xl p-4 shadow-sm border-2 transition-all ${statusBg} animate-fadeIn`}
                style={{ animationDelay: `${i * 0.03}s` }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  {/* Student Info */}
                  <div className="flex items-center gap-3 flex-1">
                    <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${stageInfo.gradient} flex items-center justify-center text-white text-sm font-bold shadow-sm`}>
                      {student.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">{student.name}</p>
                      <p className="text-xs text-slate-500">
                        {selectedStage === 'kindergarten' ? student.grade : `الصف ${student.grade}`} - فصل {student.className}
                      </p>
                    </div>
                  </div>

                  {/* Status Buttons */}
                  <div className="flex gap-1.5 flex-wrap">
                    {(Object.entries(STATUS_CONFIG) as [AttendanceStatus, typeof STATUS_CONFIG.present][]).map(
                      ([key, config]) => (
                        <button
                          key={key}
                          onClick={() => handleStatusChange(student.id, key)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                            status === key
                              ? `${config.color} border-current shadow-sm scale-105`
                              : 'bg-white text-slate-400 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {config.icon} {config.label}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Note input - show when absent or late or excused */}
                {(status === 'absent' || status === 'late' || status === 'excused') && (
                  <div className="mt-3">
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => handleNoteChange(student.id, e.target.value)}
                      placeholder="سبب الغياب أو ملاحظة..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white/80"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-12 shadow-sm border border-slate-200 text-center">
          <Users size={56} className="mx-auto text-slate-300 mb-4" />
          <h3 className="text-lg font-bold text-slate-600 mb-2">لا يوجد طلاب</h3>
          <p className="text-slate-400 text-sm">
            لم يتم العثور على طلاب في هذا الصف / الفصل. تأكد من إضافة طلاب أولاً.
          </p>
        </div>
      )}

      {/* Save Button */}
      {filteredStudents.length > 0 && (
        <div className="sticky bottom-4 z-30">
          <button
            onClick={handleSave}
            disabled={recordedCount === 0}
            className={`w-full py-4 rounded-2xl font-bold text-base shadow-2xl transition-all flex items-center justify-center gap-2 ${
              saved
                ? 'bg-green-500 text-white shadow-green-500/30'
                : 'bg-gradient-to-l from-blue-500 to-indigo-600 text-white shadow-blue-500/30 hover:shadow-blue-500/50'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {saved ? (
              <>
                <CheckCircle2 size={22} />
                تم الحفظ بنجاح ✨
              </>
            ) : (
              <>
                <Save size={22} />
                حفظ سجل الحضور ({recordedCount} طالب)
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
