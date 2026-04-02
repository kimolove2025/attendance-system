import { useState, useMemo, useRef } from 'react';
import { Student, AttendanceRecord, Stage, UserSession, AppSettings } from '../types';
import { STAGES, STATUS_CONFIG, formatDate, getClassNamesForGrade, getGradeDisplayName } from '../data';
import { FileText, Download, Printer, Calendar, Users, Filter, TrendingUp, ChevronDown, FileSpreadsheet, BookOpen } from 'lucide-react';
import * as XLSX from 'xlsx';

interface ReportsProps {
  students: Student[];
  attendance: AttendanceRecord[];
  session: UserSession;
  settings: AppSettings;
}

// Helper: get school days between two dates (exclude Fri/Sat)
function getSchoolDaysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  const start = new Date(from);
  const end = new Date(to);
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay();
    if (dow !== 5 && dow !== 6) {
      days.push(d.toISOString().split('T')[0]);
    }
  }
  return days;
}

// Helper: split dates into weeks (Sun-Thu)
function splitIntoWeeks(dates: string[]): { weekNum: number; label: string; dates: string[] }[] {
  if (dates.length === 0) return [];
  const weeks: { weekNum: number; label: string; dates: string[] }[] = [];
  let currentWeek: string[] = [];
  let weekNum = 1;

  dates.forEach((dateStr, i) => {
    const d = new Date(dateStr);
    currentWeek.push(dateStr);

    const nextDate = dates[i + 1] ? new Date(dates[i + 1]) : null;
    const isEndOfWeek = d.getDay() === 4; // Thursday
    const isGapToNext = nextDate && (nextDate.getTime() - d.getTime()) > 2 * 24 * 60 * 60 * 1000;
    const isLast = i === dates.length - 1;

    if (isEndOfWeek || isGapToNext || isLast) {
      const from = new Date(currentWeek[0]).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });
      const to = new Date(currentWeek[currentWeek.length - 1]).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });
      weeks.push({
        weekNum,
        label: currentWeek.length === 1 ? from : `${from} - ${to}`,
        dates: [...currentWeek],
      });
      currentWeek = [];
      weekNum++;
    }
  });

  return weeks;
}

// Generate PDF by opening a printable window
// This function opens a new window and triggers the browser's print dialog.
function generatePrintablePDF(title: string, content: string, schoolInfo?: SchoolInfo) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
    <head>
      <meta charset="UTF-8">
      <title>${title}</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Cairo', 'Segoe UI', sans-serif; direction: rtl; padding: 20px; background: white; color: #1e293b; font-size: 12px; }
        .header { text-align: center; margin-bottom: 20px; padding-bottom: 15px; border-bottom: 3px double #3b82f6; }
        .header h1 { font-size: 20px; color: #1e3a5f; margin-bottom: 4px; }
        .header h2 { font-size: 16px; color: #3b82f6; margin-bottom: 4px; }
        .header p { font-size: 11px; color: #64748b; }
        .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; margin-bottom: 15px; }
        .stat-box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px; text-align: center; }
        .stat-box .value { font-size: 20px; font-weight: 700; }
        .stat-box .label { font-size: 10px; color: #64748b; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 15px; font-size: 11px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: center; }
        th { background: #f1f5f9; font-weight: 700; color: #334155; }
        tr:nth-child(even) { background: #f8fafc; }
        .present { color: #16a34a; font-weight: 600; }
        .absent { color: #dc2626; font-weight: 600; }
        .late { color: #d97706; font-weight: 600; }
        .excused { color: #2563eb; font-weight: 600; }
        .summary-table th { background: #1e40af; color: white; }
        .footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 10px; color: #94a3b8; }
        @media print {
          body { padding: 10px; }
          @page { margin: 10mm; size: A4 landscape; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>${schoolInfo?.name || 'نظام إدارة الحضور والغياب'}</h1>
        <h2>${title}</h2>
        <p>تاريخ الطباعة: ${new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>
      ${content}
      <div class="footer">
        تم إنشاء هذا التقرير بواسطة نظام إدارة الحضور والغياب المدرسي
      </div>
    </body>
    </html>
  `);
  printWindow.document.close();
  setTimeout(() => printWindow.print(), 500);
}

export default function Reports({ students, attendance, session, settings }: ReportsProps) {
  const isAdmin = session.role === 'admin';
  const teacherStage = session.stage;
  const printRef = useRef<HTMLDivElement>(null);

  const availableStages = useMemo(() => {
    if (isAdmin) return STAGES;
    if (teacherStage) return STAGES.filter(s => s.id === teacherStage);
    return STAGES;
  }, [isAdmin, teacherStage]);

  const accessibleStudents = useMemo(() => {
    if (isAdmin) return students;
    if (teacherStage) return students.filter(s => s.stage === teacherStage);
    return students;
  }, [students, isAdmin, teacherStage]);

  const [reportType, setReportType] = useState<'daily' | 'student' | 'stage' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedStage, setSelectedStage] = useState<Stage | 'all'>(teacherStage || (isAdmin ? 'all' : 'kindergarten'));
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);

  const effectiveStage = !isAdmin && teacherStage ? teacherStage : selectedStage;

  // Get grades for selected stage
  const availableGrades = useMemo(() => {
    if (effectiveStage === 'all') return [];
    const stage = STAGES.find(s => s.id === effectiveStage);
    return stage ? stage.grades : [];
  }, [effectiveStage]);

  // Get classes for selected grade (فصول تحتوي على طلاب فقط)
  const availableClasses = useMemo(() => {
    if (effectiveStage === 'all' || selectedGrade === 'all') return [];
    const usedClasses = Array.from(new Set(
      accessibleStudents
        .filter(s => s.stage === effectiveStage && s.grade === selectedGrade)
        .map(s => s.className)
    ));
    if (usedClasses.length > 0) return usedClasses.sort((a, b) => a.localeCompare(b, 'ar-EG', { numeric: true }));
    return getClassNamesForGrade(effectiveStage as Stage, selectedGrade);
  }, [effectiveStage, selectedGrade, accessibleStudents]);

  // Reset filters when stage changes
  const handleStageChange = (val: Stage | 'all') => {
    setSelectedStage(val);
    setSelectedGrade('all');
    setSelectedClass('all');
  };

  const handleGradeChange = (val: string) => {
    setSelectedGrade(val);
    setSelectedClass('all');
  };

  // ==================== DAILY REPORT DATA ====================
  const dailyData = useMemo(() => {
    const dateRecords = attendance.filter(r => r.date === selectedDate);
    let stageStudents = effectiveStage === 'all'
      ? accessibleStudents
      : accessibleStudents.filter(s => s.stage === effectiveStage);

    if (selectedGrade !== 'all') {
      stageStudents = stageStudents.filter(s => s.grade === selectedGrade);
    }
    if (selectedClass !== 'all') {
      stageStudents = stageStudents.filter(s => s.className === selectedClass);
    }

    return stageStudents.map(student => {
      const record = dateRecords.find(r => r.studentId === student.id);
      return { student, record };
    });
  }, [attendance, accessibleStudents, selectedDate, effectiveStage, selectedGrade, selectedClass]);

  // Daily statistics with gender breakdown
  const dailyStats = useMemo(() => {
    const total = dailyData.length;
    const boys = dailyData.filter(d => d.student.gender === 'male');
    const girls = dailyData.filter(d => d.student.gender === 'female');
    const unknown = dailyData.filter(d => !d.student.gender);

    const calcStats = (data: typeof dailyData) => ({
      total: data.length,
      present: data.filter(d => d.record?.status === 'present').length,
      absent: data.filter(d => d.record?.status === 'absent').length,
      late: data.filter(d => d.record?.status === 'late').length,
      excused: data.filter(d => d.record?.status === 'excused').length,
      notRecorded: data.filter(d => !d.record).length,
    });

    return {
      total,
      all: calcStats(dailyData),
      boys: calcStats(boys),
      girls: calcStats(girls),
      unknown: calcStats(unknown),
    };
  }, [dailyData]);

  // ==================== STUDENT REPORT DATA ====================
  const studentData = useMemo(() => {
    if (!selectedStudentId) return { records: [], stats: null };
    const records = attendance
      .filter(r => r.studentId === selectedStudentId && r.date >= dateFrom && r.date <= dateTo)
      .sort((a, b) => b.date.localeCompare(a.date));

    const present = records.filter(r => r.status === 'present').length;
    const absent = records.filter(r => r.status === 'absent').length;
    const late = records.filter(r => r.status === 'late').length;
    const excused = records.filter(r => r.status === 'excused').length;
    const total = records.length;
    const rate = total > 0 ? ((present + late) / total) * 100 : 0;

    return { records, stats: { present, absent, late, excused, total, rate } };
  }, [selectedStudentId, attendance, dateFrom, dateTo]);

  // ==================== MONTHLY REPORT DATA ====================
  const monthlyTableData = useMemo(() => {
    let filteredStudents = effectiveStage === 'all'
      ? accessibleStudents
      : accessibleStudents.filter(s => s.stage === effectiveStage);

    if (selectedGrade !== 'all') {
      filteredStudents = filteredStudents.filter(s => s.grade === selectedGrade);
    }
    if (selectedClass !== 'all') {
      filteredStudents = filteredStudents.filter(s => s.className === selectedClass);
    }

    const schoolDays = getSchoolDaysBetween(dateFrom, dateTo);
    const weeks = splitIntoWeeks(schoolDays);

    const studentRows = filteredStudents.map(student => {
      const studentRecords = attendance.filter(
        r => r.studentId === student.id && r.date >= dateFrom && r.date <= dateTo
      );

      const weeklyData = weeks.map(week => {
        const weekRecords = studentRecords.filter(r => week.dates.includes(r.date));
        const absentDays = weekRecords.filter(r => r.status === 'absent').length;
        const presentDays = weekRecords.filter(r => r.status === 'present').length;
        const lateDays = weekRecords.filter(r => r.status === 'late').length;
        const excusedDays = weekRecords.filter(r => r.status === 'excused').length;
        return { absentDays, presentDays, lateDays, excusedDays, totalDays: week.dates.length };
      });

      const totalPresent = studentRecords.filter(r => r.status === 'present').length;
      const totalAbsent = studentRecords.filter(r => r.status === 'absent').length;
      const totalLate = studentRecords.filter(r => r.status === 'late').length;
      const totalExcused = studentRecords.filter(r => r.status === 'excused').length;
      const totalSchoolDays = schoolDays.length;
      const attendanceRate = totalSchoolDays > 0 ? ((totalPresent + totalLate) / totalSchoolDays) * 100 : 0;
      const absenceRate = totalSchoolDays > 0 ? (totalAbsent / totalSchoolDays) * 100 : 0;

      return {
        student,
        weeklyData,
        totalPresent,
        totalAbsent,
        totalLate,
        totalExcused,
        totalSchoolDays,
        attendanceRate,
        absenceRate,
      };
    });

    return { weeks, studentRows, schoolDays };
  }, [accessibleStudents, attendance, dateFrom, dateTo, effectiveStage, selectedGrade, selectedClass]);

  // ==================== STAGE COMPARISON DATA ====================
  const stageComparisonData = useMemo(() => {
    return availableStages.map(stage => {
      const stageStudents = accessibleStudents.filter(s => s.stage === stage.id);
      const stageRecords = attendance.filter(
        r => stageStudents.some(s => s.id === r.studentId) && r.date >= dateFrom && r.date <= dateTo
      );
      const present = stageRecords.filter(r => r.status === 'present').length;
      const absent = stageRecords.filter(r => r.status === 'absent').length;
      const late = stageRecords.filter(r => r.status === 'late').length;
      const total = stageRecords.length;
      const rate = total > 0 ? Math.round((present / total) * 100) : 0;
      return { stage, present, absent, late, total, rate, studentCount: stageStudents.length };
    });
  }, [accessibleStudents, attendance, dateFrom, dateTo, availableStages]);

  // ==================== EXPORT FUNCTIONS ====================

  const exportDailyExcel = () => {
    const stageName = effectiveStage !== 'all' ? STAGES.find(s => s.id === effectiveStage)?.name : 'كل المراحل';
    const gradeName = selectedGrade !== 'all' ? getGradeDisplayName(effectiveStage as Stage, selectedGrade) : 'كل الصفوف';
    const className = selectedClass !== 'all' ? selectedClass : 'كل الفصول';

    // Summary sheet data
    const summaryData = [
      ['تقرير الحضور اليومي'],
      [`التاريخ: ${formatDate(selectedDate)}`],
      [`المرحلة: ${stageName}`],
      [`الصف: ${gradeName}`],
      [`الفصل: ${className}`],
      [],
      ['البيان', 'بنون', 'بنات', 'الجملة'],
      ['إجمالي الطلاب', dailyStats.boys.total, dailyStats.girls.total, dailyStats.all.total],
      ['حاضر', dailyStats.boys.present, dailyStats.girls.present, dailyStats.all.present],
      ['غائب', dailyStats.boys.absent, dailyStats.girls.absent, dailyStats.all.absent],
      ['متأخر', dailyStats.boys.late, dailyStats.girls.late, dailyStats.all.late],
      ['إذن', dailyStats.boys.excused, dailyStats.girls.excused, dailyStats.all.excused],
      ['لم يسجل', dailyStats.boys.notRecorded, dailyStats.girls.notRecorded, dailyStats.all.notRecorded],
    ];

    // Details sheet data
    const detailsHeader = ['#', 'اسم الطالب', 'النوع', 'الصف', 'الفصل', 'الحالة', 'الملاحظات', 'توقيع مدرس الفرقة'];
    const detailsRows = dailyData.map(({ student, record }, i) => [
      i + 1,
      student.name,
      student.gender === 'male' ? 'ذكر' : student.gender === 'female' ? 'أنثى' : '-',
      student.stage === 'kindergarten' ? student.grade : `الصف ${student.grade}`,
      student.className,
      record ? STATUS_CONFIG[record.status].label : 'لم يسجل',
      record?.notes || '',
      '',
    ]);

    const wb = XLSX.utils.book_new();

    const ws1 = XLSX.utils.aoa_to_sheet(summaryData);
    ws1['!cols'] = [{ wch: 15 }, { wch: 10 }, { wch: 10 }, { wch: 10 }];
    XLSX.utils.book_append_sheet(wb, ws1, 'الإحصائيات');

    const ws2 = XLSX.utils.aoa_to_sheet([detailsHeader, ...detailsRows]);
    ws2['!cols'] = [{ wch: 5 }, { wch: 25 }, { wch: 8 }, { wch: 15 }, { wch: 8 }, { wch: 10 }, { wch: 18 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws2, 'التفاصيل');

    XLSX.writeFile(wb, `تقرير_يومي_${selectedDate}.xlsx`);
  };

  const exportDailyPDF = () => {
    const stageName = effectiveStage !== 'all' ? STAGES.find(s => s.id === effectiveStage)?.name : 'كل المراحل';
    const gradeName = selectedGrade !== 'all' ? getGradeDisplayName(effectiveStage as Stage, selectedGrade) : 'كل الصفوف';
    const className = selectedClass !== 'all' ? selectedClass : 'كل الفصول';

    let content = `
      <p style="margin-bottom:10px;"><strong>التاريخ:</strong> ${formatDate(selectedDate)} | <strong>المرحلة:</strong> ${stageName} | <strong>الصف:</strong> ${gradeName} | <strong>الفصل:</strong> ${className}</p>
      <table class="summary-table" style="margin-bottom:15px;">
        <thead>
          <tr><th>البيان</th><th>بنون 👦</th><th>بنات 👧</th><th>الجملة</th></tr>
        </thead>
        <tbody>
          <tr><td><strong>إجمالي الطلاب</strong></td><td>${dailyStats.boys.total}</td><td>${dailyStats.girls.total}</td><td><strong>${dailyStats.all.total}</strong></td></tr>
          <tr><td><strong>حاضر ✅</strong></td><td>${dailyStats.boys.present}</td><td>${dailyStats.girls.present}</td><td><strong>${dailyStats.all.present}</strong></td></tr>
          <tr><td><strong>غائب ❌</strong></td><td>${dailyStats.boys.absent}</td><td>${dailyStats.girls.absent}</td><td><strong>${dailyStats.all.absent}</strong></td></tr>
          <tr><td><strong>متأخر ⏰</strong></td><td>${dailyStats.boys.late}</td><td>${dailyStats.girls.late}</td><td><strong>${dailyStats.all.late}</strong></td></tr>
          <tr><td><strong>إذن 📋</strong></td><td>${dailyStats.boys.excused}</td><td>${dailyStats.girls.excused}</td><td><strong>${dailyStats.all.excused}</strong></td></tr>
        </tbody>
      </table>
      <table>
        <thead>
          <tr><th>#</th><th>اسم الطالب</th><th>النوع</th><th>الصف</th><th>الفصل</th><th>الحالة</th><th>الملاحظات</th><th>توقيع مدرس الفرقة</th></tr>
        </thead>
        <tbody>
          ${dailyData.map(({ student, record }, i) => `
            <tr>
              <td>${i + 1}</td>
              <td style="text-align:right;font-weight:600;">${student.name}</td>
              <td>${student.gender === 'male' ? 'ذكر' : student.gender === 'female' ? 'أنثى' : '-'}</td>
              <td>${student.stage === 'kindergarten' ? student.grade : `الصف ${student.grade}`}</td>
              <td>${student.className}</td>
              <td class="${record?.status || ''}">${record ? STATUS_CONFIG[record.status].label : 'لم يسجل'}</td>
              <td style="font-size:10px;">${record?.notes || '-'}</td>
              <td style="min-width:120px;"></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    generatePrintablePDF(`تقرير الحضور اليومي - ${formatDate(selectedDate)}`, content);
  };

  const exportDailyPDFProfessional = () => {
    const governorate = settings.schoolInfo.address || 'محافظة ...';
    const management = settings.schoolInfo.email || 'مديرية التربية والتعليم ...';
    const schoolName = settings.schoolInfo.name || 'مدرسة ...';
    const selectedTitleDate = formatDate(selectedDate);

    // Filter data according to stage/grade/class selected
    const stageKey = effectiveStage;
    let studentsForDaily = accessibleStudents;
    if (stageKey !== 'all') studentsForDaily = studentsForDaily.filter(s => s.stage === stageKey);
    if (selectedGrade !== 'all') studentsForDaily = studentsForDaily.filter(s => s.grade === selectedGrade);
    if (selectedClass !== 'all') studentsForDaily = studentsForDaily.filter(s => s.className === selectedClass);

    const recordsForDate = attendance.filter(r => r.date === selectedDate);
    const dailyRecords = studentsForDaily.map(student => {
      const r = recordsForDate.find(x => x.studentId === student.id);
      return { student, record: r };
    });

    const constructGroup = (title: string, stage: Stage, grades: string[]) => {
      const studentsInGroup = dailyRecords.filter(x => x.student.stage === stage && grades.includes(x.student.grade));
      if (!studentsInGroup.length) return '';

      const classNames = Array.from(new Set(studentsInGroup.map(x => x.student.className))).sort((a,b)=>a.localeCompare(b, 'ar-EG', {numeric:true}));
      let section = `<tr><td colspan="9" style="background:#fef3c7;font-weight:bold;padding:6px;border:1px solid #ccc;">${title}</td></tr>`;

      classNames.forEach(className => {
        const classStudents = studentsInGroup.filter(x => x.student.className === className);
        section += `<tr style="background:#f8fafc;"><td colspan="9" style="font-weight:bold;padding:4px;border:1px solid #ddd;">الفصل ${className} (عدد ${classStudents.length})</td></tr>`;
        classStudents.forEach((item, idx) => {
          section += `<tr>
            <td style="border:1px solid #ddd;padding:5px;text-align:center;">${idx+1}</td>
            <td style="border:1px solid #ddd;padding:5px;">${item.student.name}</td>
            <td style="border:1px solid #ddd;padding:5px;text-align:center;">${item.student.gender==='male'?'ذكر':'أنثى'}</td>
            <td style="border:1px solid #ddd;padding:5px;text-align:center;">${item.student.stage==='kindergarten'?item.student.grade:'الصف '+item.student.grade}</td>
            <td style="border:1px solid #ddd;padding:5px;text-align:center;">${item.student.className}</td>
            <td style="border:1px solid #ddd;padding:5px;text-align:center;">${item.record?STATUS_CONFIG[item.record.status].label:'لم يسجل'}</td>
            <td style="border:1px solid #ddd;padding:5px;text-align:center;">${item.record?item.record.notes:'-'}</td>
            <td style="border:1px solid #ddd;padding:5px;text-align:center;">${item.record?.status==='present'?'✔':item.record?.status==='absent'?'✖':item.record?.status==='late'?'⌛':item.record?.status==='excused'?'📋':''}</td>
            <td style="border:1px solid #ddd;padding:5px;text-align:center;">___________________</td>
          </tr>`;
        });
      });
      return section;
    };

    const groupsHtml = [
      constructGroup('الصفوف الأول والثاني والثالث الابتدائي', 'elementary', ['الأول', 'الثاني', 'الثالث']),
      constructGroup('الصفوف الرابع والخامس والسادس الابتدائي', 'elementary', ['الرابع', 'الخامس', 'السادس']),
      constructGroup('الصف الأول الإعدادي', 'preparatory', ['الأول']),
      constructGroup('الصف الثاني الإعدادي', 'preparatory', ['الثاني']),
      constructGroup('الصف الثالث الإعدادي', 'preparatory', ['الثالث']),
    ].filter(Boolean).join('');

    let content = `
      <div style="text-align:center;margin-bottom:16px;">
        <div style="font-weight:700;font-size:16px;">محافظة ${governorate}</div>
        <div style="font-size:14px;">إدارة ${management}</div>
        <div style="font-size:18px;margin-top:6px;">مدرسة ${schoolName}</div>
        <div style="margin-top:8px;font-size:20px;font-weight:700;">إجمالي حضور وغياب طلاب المدرسة</div>
        <div style="font-size:14px; margin-top:4px;">اليوم: ${selectedTitleDate}</div>
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:11px;">
        <thead>
          <tr style="background:#fde68a;border:1px solid #d1d5db;">
            <th style="border:1px solid #d1d5db; padding:6px;">#</th>
            <th style="border:1px solid #d1d5db; padding:6px;">اسم الطالب</th>
            <th style="border:1px solid #d1d5db; padding:6px;">النوع</th>
            <th style="border:1px solid #d1d5db; padding:6px;">المرحلة</th>
            <th style="border:1px solid #d1d5db; padding:6px;">الصف</th>
            <th style="border:1px solid #d1d5db; padding:6px;">الفصل</th>
            <th style="border:1px solid #d1d5db; padding:6px;">الحالة</th>
            <th style="border:1px solid #d1d5db; padding:6px;">الملاحظات</th>
            <th style="border:1px solid #d1d5db; padding:6px;">توقيع مدرس الفرقة</th>
          </tr>
        </thead>
        <tbody>
          ${groupsHtml || '<tr><td colspan="9" style="padding:10px; text-align:center;">لا يوجد بيانات في النطاق المحدد</td></tr>'}
        </tbody>
      </table>
      <div style="margin-top:20px; font-size:12px;">
        <table style="width:100%; border-collapse:collapse;">
          <tr>
            <td style="width:33%; text-align:center; padding:6px;">____________________<br>سكرتير المدرسة</td>
            <td style="width:33%; text-align:center; padding:6px;">____________________<br>مدير المرحلة الابتدائية</td>
            <td style="width:33%; text-align:center; padding:6px;">____________________<br>مدير المجمع</td>
          </tr>
        </table>
      </div>
    `;

    generatePrintablePDF(`تقرير الحضور اليومي الاحترافي - ${selectedTitleDate}`, content, { name: schoolName });
  };

  const exportMonthlyExcel = () => {
    const { weeks, studentRows, schoolDays } = monthlyTableData;
    const stageName = effectiveStage !== 'all' ? STAGES.find(s => s.id === effectiveStage)?.name : 'كل المراحل';
    const gradeName = selectedGrade !== 'all' ? getGradeDisplayName(effectiveStage as Stage, selectedGrade) : 'كل الصفوف';
    const className = selectedClass !== 'all' ? selectedClass : 'كل الفصول';

    const header = [
      '#',
      'اسم الطالب',
      'النوع',
      ...weeks.map(w => `الأسبوع ${w.weekNum}`),
      'إجمالي الغياب',
      'إجمالي الحضور',
      'نسبة الحضور %',
      'نسبة الغياب %',
    ];

    const rows = studentRows.map((row, i) => [
      i + 1,
      row.student.name,
      row.student.gender === 'male' ? 'ذكر' : row.student.gender === 'female' ? 'أنثى' : '-',
      ...row.weeklyData.map(w => w.absentDays),
      row.totalAbsent,
      row.totalPresent + row.totalLate,
      Math.round(row.attendanceRate) + '%',
      Math.round(row.absenceRate) + '%',
    ]);

    const infoRows = [
      ['التقرير الشهري للحضور والغياب'],
      [`الفترة: من ${formatDate(dateFrom)} إلى ${formatDate(dateTo)}`],
      [`المرحلة: ${stageName} | الصف: ${gradeName} | الفصل: ${className}`],
      [`عدد أيام الدراسة: ${schoolDays.length} يوم | عدد الأسابيع: ${weeks.length}`],
      [],
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([...infoRows, header, ...rows]);

    const cols = [{ wch: 5 }, { wch: 25 }, { wch: 8 }];
    weeks.forEach(() => cols.push({ wch: 12 }));
    cols.push({ wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 });
    ws['!cols'] = cols;

    XLSX.utils.book_append_sheet(wb, ws, 'التقرير الشهري');
    XLSX.writeFile(wb, `تقرير_شهري_${dateFrom}_${dateTo}.xlsx`);
  };

  const exportMonthlyPDF = () => {
    const { weeks, studentRows, schoolDays } = monthlyTableData;
    const stageName = effectiveStage !== 'all' ? STAGES.find(s => s.id === effectiveStage)?.name : 'كل المراحل';
    const gradeName = selectedGrade !== 'all' ? getGradeDisplayName(effectiveStage as Stage, selectedGrade) : 'كل الصفوف';
    const className = selectedClass !== 'all' ? selectedClass : 'كل الفصول';

    let content = `
      <p style="margin-bottom:10px;">
        <strong>الفترة:</strong> ${formatDate(dateFrom)} إلى ${formatDate(dateTo)} |
        <strong>المرحلة:</strong> ${stageName} |
        <strong>الصف:</strong> ${gradeName} |
        <strong>الفصل:</strong> ${className} |
        <strong>أيام الدراسة:</strong> ${schoolDays.length} يوم
      </p>
      <table style="font-size:10px;">
        <thead>
          <tr>
            <th>#</th>
            <th>اسم الطالب</th>
            <th>النوع</th>
            ${weeks.map(w => `<th>أ${w.weekNum}<br/><span style="font-size:8px;font-weight:normal;">${w.label}</span></th>`).join('')}
            <th>غياب</th>
            <th>حضور</th>
            <th>% حضور</th>
            <th>% غياب</th>
          </tr>
        </thead>
        <tbody>
          ${studentRows.map((row, i) => `
            <tr>
              <td>${i + 1}</td>
              <td style="text-align:right;font-weight:600;white-space:nowrap;">${row.student.name}</td>
              <td>${row.student.gender === 'male' ? 'ذكر' : row.student.gender === 'female' ? 'أنثى' : '-'}</td>
              ${row.weeklyData.map(w => `<td class="${w.absentDays > 0 ? 'absent' : ''}">${w.absentDays}</td>`).join('')}
              <td class="absent"><strong>${row.totalAbsent}</strong></td>
              <td class="present"><strong>${row.totalPresent + row.totalLate}</strong></td>
              <td class="present">${Math.round(row.attendanceRate)}%</td>
              <td class="${row.absenceRate > 25 ? 'absent' : ''}">${Math.round(row.absenceRate)}%</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
    generatePrintablePDF(`التقرير الشهري - ${formatDate(dateFrom)} إلى ${formatDate(dateTo)}`, content);
  };

  const exportStudentExcel = () => {
    if (!selectedStudentId || !studentData.stats) return;
    const student = accessibleStudents.find(s => s.id === selectedStudentId);
    if (!student) return;

    const infoRows = [
      ['تقرير الطالب الفردي'],
      [`الاسم: ${student.name}`],
      [`المرحلة: ${STAGES.find(s => s.id === student.stage)?.name} | الصف: ${student.grade} | الفصل: ${student.className}`],
      [`الفترة: من ${formatDate(dateFrom)} إلى ${formatDate(dateTo)}`],
      [],
      ['الإحصائيات'],
      ['البيان', 'العدد', 'النسبة'],
      ['حاضر', studentData.stats.present, studentData.stats.total > 0 ? Math.round((studentData.stats.present / studentData.stats.total) * 100) + '%' : '0%'],
      ['غائب', studentData.stats.absent, studentData.stats.total > 0 ? Math.round((studentData.stats.absent / studentData.stats.total) * 100) + '%' : '0%'],
      ['متأخر', studentData.stats.late, studentData.stats.total > 0 ? Math.round((studentData.stats.late / studentData.stats.total) * 100) + '%' : '0%'],
      ['إذن', studentData.stats.excused, studentData.stats.total > 0 ? Math.round((studentData.stats.excused / studentData.stats.total) * 100) + '%' : '0%'],
      [],
      ['التاريخ', 'اليوم', 'الحالة', 'الملاحظات'],
      ...studentData.records.map(r => [
        r.date,
        new Date(r.date).toLocaleDateString('ar-EG', { weekday: 'long' }),
        STATUS_CONFIG[r.status].label,
        r.notes || '-',
      ]),
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(infoRows);
    ws['!cols'] = [{ wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 25 }];
    XLSX.utils.book_append_sheet(wb, ws, 'تقرير الطالب');
    XLSX.writeFile(wb, `تقرير_طالب_${student.name}.xlsx`);
  };

  const reportTabs = useMemo(() => {
    const tabs: { id: 'daily' | 'student' | 'stage' | 'monthly'; label: string; icon: React.ReactNode }[] = [
      { id: 'daily', label: 'تقرير يومي', icon: <Calendar size={16} /> },
      { id: 'student', label: 'تقرير طالب', icon: <Users size={16} /> },
    ];
    if (isAdmin) {
      tabs.push({ id: 'stage', label: 'مقارنة المراحل', icon: <TrendingUp size={16} /> });
    }
    tabs.push({ id: 'monthly', label: 'تقرير شهري', icon: <BookOpen size={16} /> });
    return tabs;
  }, [isAdmin]);

  // Filter section renderer
  const renderStageGradeClassFilters = (showDate = false) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {showDate && (
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1">
            <Calendar size={13} /> التاريخ
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>
      )}

      {/* Stage */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1">
          <Filter size={13} /> المرحلة
        </label>
        {!isAdmin && teacherStage ? (
          <div className={`px-3 py-2.5 rounded-xl text-sm font-medium bg-gradient-to-l ${availableStages[0]?.gradient} text-white text-center`}>
            {availableStages[0]?.icon} {availableStages[0]?.name}
          </div>
        ) : (
          <select
            value={selectedStage}
            onChange={(e) => handleStageChange(e.target.value as Stage | 'all')}
            className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
          >
            <option value="all">كل المراحل</option>
            {availableStages.map(s => (
              <option key={s.id} value={s.id}>{s.icon} {s.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Grade */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1">
          <ChevronDown size={13} /> الصف الدراسي
        </label>
        <select
          value={selectedGrade}
          onChange={(e) => handleGradeChange(e.target.value)}
          disabled={effectiveStage === 'all'}
          className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <option value="all">كل الصفوف</option>
          {availableGrades.map(g => (
            <option key={g} value={g}>
              {effectiveStage === 'kindergarten' ? g : `الصف ${g}`}
            </option>
          ))}
        </select>
      </div>

      {/* Class */}
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1">
          <ChevronDown size={13} /> الفصل
        </label>
        <select
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          disabled={selectedGrade === 'all'}
          className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <option value="all">كل الفصول</option>
          {availableClasses.map(c => (
            <option key={c} value={c}>فصل {c}</option>
          ))}
        </select>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 animate-fadeIn" ref={printRef}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <FileText className="text-blue-500" size={24} />
            التقارير
          </h2>
          <p className="text-slate-500 text-sm mt-1">
            {!isAdmin && teacherStage
              ? `${availableStages[0]?.icon} تقارير ${availableStages[0]?.name}`
              : 'عرض وتصدير تقارير الحضور والغياب'}
          </p>
        </div>
      </div>

      {/* Report Type Tabs */}
      <div className="bg-white rounded-2xl p-1.5 shadow-sm border border-slate-200 flex gap-1">
        {reportTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setReportType(tab.id)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-all ${
              reportType === tab.id
                ? 'bg-gradient-to-l from-blue-500 to-indigo-500 text-white shadow-md'
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ======================== DAILY REPORT ======================== */}
      {reportType === 'daily' && (
        <>
          {/* Filters */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
            {renderStageGradeClassFilters(true)}
          </div>

          {/* Export buttons */}
          <div className="flex flex-wrap gap-2">
            <button onClick={exportDailyExcel}
              className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm">
              <FileSpreadsheet size={16} /> تصدير Excel
            </button>
            <button onClick={exportDailyPDF}
              className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm">
              <Download size={16} /> تصدير PDF
            </button>
            <button onClick={exportDailyPDFProfessional}
              className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm">
              <FileText size={16} /> PDF احترافي
            </button>
            <button onClick={() => window.print()}
              className="flex items-center gap-2 bg-slate-600 hover:bg-slate-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm">
              <Printer size={16} /> طباعة
            </button>
          </div>

          {/* Statistics Summary Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 bg-gradient-to-l from-blue-500 to-indigo-500">
              <h3 className="font-bold text-white flex items-center gap-2 text-base">
                📊 إحصائيات الحضور ليوم {formatDate(selectedDate)}
              </h3>
              {selectedClass !== 'all' && (
                <p className="text-blue-100 text-sm mt-1">
                  الفصل: {selectedClass} | {selectedGrade !== 'all' ? (effectiveStage === 'kindergarten' ? selectedGrade : `الصف ${selectedGrade}`) : ''}
                </p>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b-2 border-slate-200">
                    <th className="py-3 px-4 text-center font-bold text-slate-700 w-40">البيان</th>
                    <th className="py-3 px-4 text-center font-bold text-blue-600 bg-blue-50">👦 بنون</th>
                    <th className="py-3 px-4 text-center font-bold text-pink-600 bg-pink-50">👧 بنات</th>
                    <th className="py-3 px-4 text-center font-bold text-slate-700 bg-slate-100">📋 الجملة</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    <td className="py-3 px-4 font-bold text-slate-700 text-center">👥 عدد الطلاب</td>
                    <td className="py-3 px-4 text-center font-bold text-blue-700 text-lg">{dailyStats.boys.total}</td>
                    <td className="py-3 px-4 text-center font-bold text-pink-700 text-lg">{dailyStats.girls.total}</td>
                    <td className="py-3 px-4 text-center font-extrabold text-slate-800 text-lg bg-slate-50">{dailyStats.all.total}</td>
                  </tr>
                  <tr className="border-b border-slate-100 hover:bg-green-50/50">
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-green-100 text-green-700">✅ حاضر</span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-green-600 text-lg">{dailyStats.boys.present}</td>
                    <td className="py-3 px-4 text-center font-bold text-green-600 text-lg">{dailyStats.girls.present}</td>
                    <td className="py-3 px-4 text-center font-extrabold text-green-700 text-lg bg-green-50">{dailyStats.all.present}</td>
                  </tr>
                  <tr className="border-b border-slate-100 hover:bg-red-50/50">
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700">❌ غائب</span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-red-600 text-lg">{dailyStats.boys.absent}</td>
                    <td className="py-3 px-4 text-center font-bold text-red-600 text-lg">{dailyStats.girls.absent}</td>
                    <td className="py-3 px-4 text-center font-extrabold text-red-700 text-lg bg-red-50">{dailyStats.all.absent}</td>
                  </tr>
                  <tr className="border-b border-slate-100 hover:bg-yellow-50/50">
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-yellow-100 text-yellow-700">⏰ متأخر</span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-yellow-600 text-lg">{dailyStats.boys.late}</td>
                    <td className="py-3 px-4 text-center font-bold text-yellow-600 text-lg">{dailyStats.girls.late}</td>
                    <td className="py-3 px-4 text-center font-extrabold text-yellow-700 text-lg bg-yellow-50">{dailyStats.all.late}</td>
                  </tr>
                  <tr className="hover:bg-blue-50/50">
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-700">📋 إذن</span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-blue-600 text-lg">{dailyStats.boys.excused}</td>
                    <td className="py-3 px-4 text-center font-bold text-blue-600 text-lg">{dailyStats.girls.excused}</td>
                    <td className="py-3 px-4 text-center font-extrabold text-blue-700 text-lg bg-blue-50">{dailyStats.all.excused}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {/* Percentages bar */}
            {dailyStats.all.total > 0 && (
              <div className="p-4 bg-slate-50 border-t border-slate-200">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-xs font-semibold text-slate-500">نسبة الحضور</span>
                  <span className="text-sm font-bold text-green-600">
                    {Math.round(((dailyStats.all.present + dailyStats.all.late) / dailyStats.all.total) * 100)}%
                  </span>
                </div>
                <div className="w-full h-4 bg-slate-200 rounded-full overflow-hidden flex">
                  {dailyStats.all.present > 0 && (
                    <div className="bg-green-500 h-full transition-all" style={{ width: `${(dailyStats.all.present / dailyStats.all.total) * 100}%` }} title={`حاضر: ${dailyStats.all.present}`} />
                  )}
                  {dailyStats.all.late > 0 && (
                    <div className="bg-yellow-500 h-full transition-all" style={{ width: `${(dailyStats.all.late / dailyStats.all.total) * 100}%` }} title={`متأخر: ${dailyStats.all.late}`} />
                  )}
                  {dailyStats.all.excused > 0 && (
                    <div className="bg-blue-500 h-full transition-all" style={{ width: `${(dailyStats.all.excused / dailyStats.all.total) * 100}%` }} title={`إذن: ${dailyStats.all.excused}`} />
                  )}
                  {dailyStats.all.absent > 0 && (
                    <div className="bg-red-500 h-full transition-all" style={{ width: `${(dailyStats.all.absent / dailyStats.all.total) * 100}%` }} title={`غائب: ${dailyStats.all.absent}`} />
                  )}
                </div>
                <div className="flex flex-wrap gap-4 mt-2">
                  <span className="flex items-center gap-1 text-xs"><span className="w-3 h-3 rounded-full bg-green-500 inline-block"></span> حاضر</span>
                  <span className="flex items-center gap-1 text-xs"><span className="w-3 h-3 rounded-full bg-yellow-500 inline-block"></span> متأخر</span>
                  <span className="flex items-center gap-1 text-xs"><span className="w-3 h-3 rounded-full bg-blue-500 inline-block"></span> إذن</span>
                  <span className="flex items-center gap-1 text-xs"><span className="w-3 h-3 rounded-full bg-red-500 inline-block"></span> غائب</span>
                </div>
              </div>
            )}
          </div>

          {/* Daily Details Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <FileText size={18} className="text-blue-500" />
                كشف الحضور التفصيلي
              </h3>
              <span className="text-xs text-slate-500 bg-slate-200 px-3 py-1 rounded-full font-medium">
                {dailyData.length} طالب
              </span>
            </div>
            {dailyData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b-2 border-slate-200 bg-slate-50">
                      <th className="text-center py-3 px-3 font-bold text-slate-600 w-12">#</th>
                      <th className="text-right py-3 px-3 font-bold text-slate-600">اسم الطالب</th>
                      <th className="text-center py-3 px-3 font-bold text-slate-600 w-16">النوع</th>
                      {(effectiveStage === 'all' || isAdmin) && (
                        <th className="text-center py-3 px-3 font-bold text-slate-600">المرحلة</th>
                      )}
                      <th className="text-center py-3 px-3 font-bold text-slate-600 w-24">الصف</th>
                      <th className="text-center py-3 px-3 font-bold text-slate-600 w-16">الفصل</th>
                      <th className="text-center py-3 px-3 font-bold text-slate-600 w-24">الحالة</th>
                      <th className="text-right py-3 px-3 font-bold text-slate-600">الملاحظات</th>
                      <th className="text-center py-3 px-3 font-bold text-slate-600 w-40">توقيع مدرس الفرقة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailyData.map(({ student, record }, i) => (
                      <tr key={student.id} className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${
                        record?.status === 'absent' ? 'bg-red-50/30' : record?.status === 'late' ? 'bg-yellow-50/30' : ''
                      }`}>
                        <td className="py-2.5 px-3 text-center text-slate-400 font-mono text-xs">{i + 1}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{student.name}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`text-sm ${student.gender === 'male' ? 'text-blue-500' : 'text-pink-500'}`}>
                            {student.gender === 'male' ? '👦' : student.gender === 'female' ? '👧' : '—'}
                          </span>
                        </td>
                        {(effectiveStage === 'all' || isAdmin) && (
                          <td className="py-2.5 px-3 text-center text-xs">
                            {STAGES.find(s => s.id === student.stage)?.icon}
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-center text-slate-600 text-xs">
                          {student.stage === 'kindergarten' ? student.grade : student.grade}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-600 text-xs font-bold">{student.className}</td>
                        <td className="py-2.5 px-3 text-center">
                          {record ? (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${STATUS_CONFIG[record.status].color}`}>
                              {STATUS_CONFIG[record.status].icon} {STATUS_CONFIG[record.status].label}
                            </span>
                          ) : (
                            <span className="text-slate-300 text-xs">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-400 text-xs max-w-[150px] truncate">{record?.notes || '—'}</td>
                        <td className="py-2.5 px-3 text-center text-slate-600 text-xs">____________________</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-16 text-center">
                <div className="text-6xl mb-3">📋</div>
                <p className="text-slate-400 font-medium">لا توجد بيانات لعرضها</p>
                <p className="text-slate-300 text-sm mt-1">اختر المرحلة والصف والفصل والتاريخ</p>
              </div>
            )}
          </div>
        </>
      )}

      {/* ======================== STUDENT REPORT ======================== */}
      {reportType === 'student' && (
        <>
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">اختر الطالب</label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
                >
                  <option value="">-- اختر طالباً --</option>
                  {accessibleStudents.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} - {s.stage === 'kindergarten' ? s.grade : `الصف ${s.grade}`} ({s.className})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">من تاريخ</label>
                <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">إلى تاريخ</label>
                <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
            </div>
          </div>

          {selectedStudentId && studentData.stats && (() => {
            const student = accessibleStudents.find(s => s.id === selectedStudentId);
            return (
              <div className="space-y-4">
                {/* Student Info Card */}
                <div className="bg-gradient-to-l from-blue-500 to-indigo-600 rounded-2xl p-5 text-white shadow-lg">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-3xl">
                      {student?.gender === 'female' ? '👧' : '👦'}
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">{student?.name}</h3>
                      <p className="text-blue-100 text-sm mt-1">
                        {STAGES.find(s => s.id === student?.stage)?.icon} {STAGES.find(s => s.id === student?.stage)?.name} |{' '}
                        {student?.stage === 'kindergarten' ? student?.grade : `الصف ${student?.grade}`} | فصل {student?.className}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Export */}
                <div className="flex flex-wrap gap-2">
                  <button onClick={exportStudentExcel}
                    className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm">
                    <FileSpreadsheet size={16} /> تصدير Excel
                  </button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { label: 'إجمالي الأيام', value: studentData.stats.total, color: 'from-slate-500 to-slate-600', icon: '📅' },
                    { label: 'حاضر', value: studentData.stats.present, color: 'from-green-500 to-emerald-600', icon: '✅' },
                    { label: 'غائب', value: studentData.stats.absent, color: 'from-red-500 to-rose-600', icon: '❌' },
                    { label: 'متأخر', value: studentData.stats.late, color: 'from-yellow-500 to-amber-600', icon: '⏰' },
                    { label: 'إذن', value: studentData.stats.excused, color: 'from-blue-500 to-indigo-600', icon: '📋' },
                    { label: 'نسبة الحضور', value: `${studentData.stats.rate.toFixed(0)}%`, color: studentData.stats.rate >= 75 ? 'from-green-500 to-emerald-600' : 'from-red-500 to-rose-600', icon: '📊' },
                  ].map((stat, i) => (
                    <div key={i} className={`bg-gradient-to-br ${stat.color} rounded-xl p-4 text-white text-center shadow-md`}>
                      <p className="text-2xl mb-1">{stat.icon}</p>
                      <p className="text-2xl font-extrabold">{stat.value}</p>
                      <p className="text-xs opacity-80 mt-1">{stat.label}</p>
                    </div>
                  ))}
                </div>

                {/* Records Table */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                  <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <FileText size={18} className="text-blue-500" />
                      سجل الحضور التفصيلي
                    </h3>
                    <span className="text-xs bg-slate-200 px-3 py-1 rounded-full font-medium">{studentData.records.length} سجل</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-slate-50 border-b-2 border-slate-200">
                          <th className="text-center py-3 px-4 font-bold text-slate-600">#</th>
                          <th className="text-center py-3 px-4 font-bold text-slate-600">التاريخ</th>
                          <th className="text-center py-3 px-4 font-bold text-slate-600">اليوم</th>
                          <th className="text-center py-3 px-4 font-bold text-slate-600">الحالة</th>
                          <th className="text-right py-3 px-4 font-bold text-slate-600">الملاحظات</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentData.records.map((record, i) => (
                          <tr key={record.id} className={`border-b border-slate-100 hover:bg-slate-50 ${
                            record.status === 'absent' ? 'bg-red-50/30' : record.status === 'late' ? 'bg-yellow-50/30' : ''
                          }`}>
                            <td className="py-2.5 px-4 text-center text-slate-400 text-xs">{i + 1}</td>
                            <td className="py-2.5 px-4 text-center text-slate-600">{formatDate(record.date)}</td>
                            <td className="py-2.5 px-4 text-center text-slate-600">
                              {new Date(record.date).toLocaleDateString('ar-EG', { weekday: 'long' })}
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${STATUS_CONFIG[record.status].color}`}>
                                {STATUS_CONFIG[record.status].icon} {STATUS_CONFIG[record.status].label}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-500 text-xs">{record.notes || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {selectedStudentId && !studentData.stats && (
            <div className="bg-white rounded-2xl p-16 text-center shadow-sm border border-slate-200">
              <p className="text-6xl mb-3">🔍</p>
              <p className="text-slate-400">لا توجد سجلات في الفترة المحددة</p>
            </div>
          )}

          {!selectedStudentId && (
            <div className="bg-white rounded-2xl p-16 text-center shadow-sm border border-slate-200">
              <p className="text-6xl mb-3">👤</p>
              <p className="text-slate-400 font-medium">اختر طالباً لعرض تقريره</p>
            </div>
          )}
        </>
      )}

      {/* ======================== STAGE COMPARISON ======================== */}
      {reportType === 'stage' && isAdmin && (
        <>
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">من تاريخ</label>
                <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">إلى تاريخ</label>
                <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {stageComparisonData.map((data) => (
              <div key={data.stage.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className={`p-4 bg-gradient-to-l ${data.stage.gradient} text-white`}>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{data.stage.icon}</span>
                    <div>
                      <h3 className="font-bold">{data.stage.name}</h3>
                      <p className="text-sm opacity-80">{data.studentCount} طالب</p>
                    </div>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-600">نسبة الحضور</span>
                    <span className={`text-2xl font-extrabold ${data.rate >= 75 ? 'text-green-600' : data.rate >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                      {data.rate}%
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full bg-gradient-to-l ${data.stage.gradient} transition-all`}
                      style={{ width: `${data.rate}%` }} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    <div className="text-center p-2 bg-green-50 rounded-lg">
                      <p className="text-lg font-bold text-green-600">{data.present}</p>
                      <p className="text-xs text-green-500">حاضر</p>
                    </div>
                    <div className="text-center p-2 bg-red-50 rounded-lg">
                      <p className="text-lg font-bold text-red-600">{data.absent}</p>
                      <p className="text-xs text-red-500">غائب</p>
                    </div>
                    <div className="text-center p-2 bg-yellow-50 rounded-lg">
                      <p className="text-lg font-bold text-yellow-600">{data.late}</p>
                      <p className="text-xs text-yellow-500">متأخر</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ======================== MONTHLY REPORT ======================== */}
      {reportType === 'monthly' && (
        <>
          {/* Filters */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1">
                  <Calendar size={13} /> من تاريخ
                </label>
                <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 flex items-center gap-1">
                  <Calendar size={13} /> إلى تاريخ
                </label>
                <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              </div>
            </div>
            {renderStageGradeClassFilters(false)}
          </div>

          {/* Export buttons */}
          <div className="flex flex-wrap gap-2">
            <button onClick={exportMonthlyExcel}
              className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm">
              <FileSpreadsheet size={16} /> تصدير Excel
            </button>
            <button onClick={exportMonthlyPDF}
              className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm">
              <Download size={16} /> تصدير PDF
            </button>
            <button onClick={() => window.print()}
              className="flex items-center gap-2 bg-slate-600 hover:bg-slate-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm">
              <Printer size={16} /> طباعة
            </button>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-gradient-to-br from-slate-500 to-slate-600 rounded-xl p-4 text-white text-center shadow-md">
              <p className="text-2xl mb-1">👥</p>
              <p className="text-2xl font-extrabold">{monthlyTableData.studentRows.length}</p>
              <p className="text-xs opacity-80">عدد الطلاب</p>
            </div>
            <div className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl p-4 text-white text-center shadow-md">
              <p className="text-2xl mb-1">📅</p>
              <p className="text-2xl font-extrabold">{monthlyTableData.schoolDays.length}</p>
              <p className="text-xs opacity-80">أيام الدراسة</p>
            </div>
            <div className="bg-gradient-to-br from-purple-500 to-violet-600 rounded-xl p-4 text-white text-center shadow-md">
              <p className="text-2xl mb-1">📊</p>
              <p className="text-2xl font-extrabold">{monthlyTableData.weeks.length}</p>
              <p className="text-xs opacity-80">عدد الأسابيع</p>
            </div>
            <div className="bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl p-4 text-white text-center shadow-md">
              <p className="text-2xl mb-1">📈</p>
              <p className="text-2xl font-extrabold">
                {monthlyTableData.studentRows.length > 0
                  ? Math.round(monthlyTableData.studentRows.reduce((sum, r) => sum + r.attendanceRate, 0) / monthlyTableData.studentRows.length)
                  : 0}%
              </p>
              <p className="text-xs opacity-80">متوسط الحضور</p>
            </div>
          </div>

          {/* Monthly Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-gradient-to-l from-purple-500 to-violet-600">
              <h3 className="font-bold text-white flex items-center gap-2 text-base">
                📊 جدول الحضور والغياب الأسبوعي
              </h3>
              <p className="text-purple-100 text-sm mt-1">
                الفترة من {formatDate(dateFrom)} إلى {formatDate(dateTo)}
                {selectedClass !== 'all' && ` | الفصل: ${selectedClass}`}
              </p>
            </div>

            {monthlyTableData.studentRows.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b-2 border-slate-300">
                      <th className="py-3 px-2 text-center font-bold text-slate-700 sticky right-0 bg-slate-100 z-10 min-w-[40px]">#</th>
                      <th className="py-3 px-2 text-right font-bold text-slate-700 sticky right-[40px] bg-slate-100 z-10 min-w-[140px]">اسم الطالب</th>
                      <th className="py-3 px-2 text-center font-bold text-slate-700 min-w-[40px]">النوع</th>
                      {monthlyTableData.weeks.map(week => (
                        <th key={week.weekNum} className="py-2 px-2 text-center font-bold text-indigo-700 bg-indigo-50 min-w-[80px]">
                          <div>الأسبوع {week.weekNum}</div>
                          <div className="text-[10px] font-normal text-indigo-400 mt-0.5">{week.label}</div>
                          <div className="text-[10px] font-normal text-indigo-400">({week.dates.length} أيام)</div>
                        </th>
                      ))}
                      <th className="py-3 px-2 text-center font-bold text-red-700 bg-red-50 min-w-[60px]">
                        <div>❌</div>
                        <div className="text-[10px]">الغياب</div>
                      </th>
                      <th className="py-3 px-2 text-center font-bold text-green-700 bg-green-50 min-w-[60px]">
                        <div>✅</div>
                        <div className="text-[10px]">الحضور</div>
                      </th>
                      <th className="py-3 px-2 text-center font-bold text-green-700 bg-green-50 min-w-[65px]">
                        <div>📊</div>
                        <div className="text-[10px]">% حضور</div>
                      </th>
                      <th className="py-3 px-2 text-center font-bold text-red-700 bg-red-50 min-w-[65px]">
                        <div>📉</div>
                        <div className="text-[10px]">% غياب</div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyTableData.studentRows.map((row, i) => (
                      <tr key={row.student.id} className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${
                        row.absenceRate > 25 ? 'bg-red-50/40' : ''
                      }`}>
                        <td className="py-2 px-2 text-center text-slate-400 font-mono sticky right-0 bg-white z-10 border-l border-slate-100">{i + 1}</td>
                        <td className="py-2 px-2 text-right font-semibold text-slate-800 sticky right-[40px] bg-white z-10 border-l border-slate-100 whitespace-nowrap">
                          {row.student.name}
                        </td>
                        <td className="py-2 px-2 text-center">
                          {row.student.gender === 'male' ? '👦' : row.student.gender === 'female' ? '👧' : '—'}
                        </td>
                        {row.weeklyData.map((weekData, wi) => (
                          <td key={wi} className={`py-2 px-2 text-center font-bold ${
                            weekData.absentDays === 0 ? 'text-green-500' :
                            weekData.absentDays >= 3 ? 'text-red-600 bg-red-50' :
                            weekData.absentDays >= 2 ? 'text-orange-600 bg-orange-50' :
                            'text-yellow-600'
                          }`}>
                            {weekData.absentDays === 0 ? '—' : weekData.absentDays}
                          </td>
                        ))}
                        <td className="py-2 px-2 text-center font-extrabold text-red-600 bg-red-50/50 text-sm">
                          {row.totalAbsent}
                        </td>
                        <td className="py-2 px-2 text-center font-extrabold text-green-600 bg-green-50/50 text-sm">
                          {row.totalPresent + row.totalLate}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${
                            row.attendanceRate >= 90 ? 'bg-green-100 text-green-700' :
                            row.attendanceRate >= 75 ? 'bg-yellow-100 text-yellow-700' :
                            'bg-red-100 text-red-700'
                          }`}>
                            {Math.round(row.attendanceRate)}%
                          </span>
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${
                            row.absenceRate <= 10 ? 'bg-green-100 text-green-700' :
                            row.absenceRate <= 25 ? 'bg-yellow-100 text-yellow-700' :
                            'bg-red-100 text-red-700'
                          }`}>
                            {Math.round(row.absenceRate)}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>

                  {/* Summary footer */}
                  <tfoot>
                    <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold">
                      <td colSpan={3} className="py-3 px-3 text-center text-slate-700 sticky right-0 bg-slate-100 z-10">
                        📊 المجموع / المتوسط
                      </td>
                      {monthlyTableData.weeks.map((_, wi) => {
                        const totalAbsent = monthlyTableData.studentRows.reduce((sum, r) => sum + r.weeklyData[wi].absentDays, 0);
                        return (
                          <td key={wi} className="py-3 px-2 text-center text-indigo-700 bg-indigo-50/50">
                            {totalAbsent}
                          </td>
                        );
                      })}
                      <td className="py-3 px-2 text-center text-red-700 bg-red-50">
                        {monthlyTableData.studentRows.reduce((sum, r) => sum + r.totalAbsent, 0)}
                      </td>
                      <td className="py-3 px-2 text-center text-green-700 bg-green-50">
                        {monthlyTableData.studentRows.reduce((sum, r) => sum + r.totalPresent + r.totalLate, 0)}
                      </td>
                      <td className="py-3 px-2 text-center text-green-700 bg-green-50">
                        {monthlyTableData.studentRows.length > 0
                          ? Math.round(monthlyTableData.studentRows.reduce((sum, r) => sum + r.attendanceRate, 0) / monthlyTableData.studentRows.length)
                          : 0}%
                      </td>
                      <td className="py-3 px-2 text-center text-red-700 bg-red-50">
                        {monthlyTableData.studentRows.length > 0
                          ? Math.round(monthlyTableData.studentRows.reduce((sum, r) => sum + r.absenceRate, 0) / monthlyTableData.studentRows.length)
                          : 0}%
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="p-16 text-center">
                <div className="text-6xl mb-3">📊</div>
                <p className="text-slate-400 font-medium">لا توجد بيانات لعرضها</p>
                <p className="text-slate-300 text-sm mt-1">اختر المرحلة والصف والفصل والفترة الزمنية</p>
              </div>
            )}
          </div>

          {/* Legend */}
          {monthlyTableData.studentRows.length > 0 && (
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
              <h4 className="font-bold text-slate-700 mb-3 text-sm">📌 دليل الألوان</h4>
              <div className="flex flex-wrap gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded bg-green-100 border border-green-300 flex items-center justify-center text-green-700 text-[10px] font-bold">90+</span>
                  نسبة حضور ممتازة
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded bg-yellow-100 border border-yellow-300 flex items-center justify-center text-yellow-700 text-[10px] font-bold">75+</span>
                  نسبة حضور جيدة
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded bg-red-100 border border-red-300 flex items-center justify-center text-red-700 text-[10px] font-bold">&lt;75</span>
                  نسبة حضور ضعيفة
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded bg-red-50 border border-red-200"></span>
                  طالب تجاوز 25% غياب
                </span>
                <span className="flex items-center gap-1.5 text-green-500 font-bold">—</span>
                <span>لا يوجد غياب</span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
