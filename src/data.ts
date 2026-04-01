import { StageInfo, Student, AttendanceRecord, AppSettings, UserSession, UserRole, Stage } from './types';

export const STAGES: StageInfo[] = [
  {
    id: 'kindergarten',
    name: 'رياض أطفال',
    icon: '🌸',
    grades: ['KG1', 'KG2'],
    classesPerGrade: 2,
    color: 'text-pink-600',
    bgColor: 'bg-pink-50',
    borderColor: 'border-pink-200',
    gradient: 'from-pink-500 to-rose-500',
  },
  {
    id: 'elementary',
    name: 'المرحلة الابتدائية',
    icon: '📚',
    grades: ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'],
    classesPerGrade: 10,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
    gradient: 'from-blue-500 to-indigo-500',
  },
  {
    id: 'preparatory',
    name: 'المرحلة الإعدادية',
    icon: '🎓',
    grades: ['الأول', 'الثاني', 'الثالث'],
    classesPerGrade: 10,
    color: 'text-emerald-600',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
    gradient: 'from-emerald-500 to-teal-500',
  },
];

// Generate class names for a given stage and grade
// Format: classNumber/gradeNumber e.g., 1/2, 2/2, 3/2 for الصف الثاني
export function getClassNamesForGrade(stageId: Stage, grade: string): string[] {
  const stage = STAGES.find(s => s.id === stageId);
  if (!stage) return [];

  const gradeIndex = stage.grades.indexOf(grade);
  if (gradeIndex === -1) return [];

  const gradeNumber = gradeIndex + 1;
  const count = stage.classesPerGrade;
  const classes: string[] = [];

  for (let i = 1; i <= count; i++) {
    classes.push(`${i}/${gradeNumber}`);
  }

  return classes;
}

// Get all class names for a stage (all grades)
export function getAllClassNamesForStage(stageId: Stage): string[] {
  const stage = STAGES.find(s => s.id === stageId);
  if (!stage) return [];

  const allClasses: string[] = [];
  stage.grades.forEach((grade) => {
    const classes = getClassNamesForGrade(stageId, grade);
    allClasses.push(...classes);
  });

  return allClasses;
}

// Get grade display name with stage
export function getGradeDisplayName(stageId: Stage, grade: string): string {
  const stage = STAGES.find(s => s.id === stageId);
  if (!stage) return grade;
  if (stageId === 'kindergarten') return grade;
  return `الصف ${grade}`;
}

// Get class display name - e.g. "1/2" means الفصل 1 من الصف 2
export function getClassDisplayName(className: string): string {
  return className;
}

export const STATUS_CONFIG = {
  present: { label: 'حاضر', color: 'bg-green-100 text-green-700 border-green-300', icon: '✅', chartColor: '#22c55e' },
  absent: { label: 'غائب', color: 'bg-red-100 text-red-700 border-red-300', icon: '❌', chartColor: '#ef4444' },
  late: { label: 'متأخر', color: 'bg-yellow-100 text-yellow-700 border-yellow-300', icon: '⏰', chartColor: '#f59e0b' },
  excused: { label: 'إذن', color: 'bg-blue-100 text-blue-700 border-blue-300', icon: '📋', chartColor: '#3b82f6' },
};

export const ROLE_CONFIG: Record<UserRole, { label: string; icon: string; stage?: Stage }> = {
  admin: { label: 'مدير النظام', icon: '👨‍💼' },
  teacher_kindergarten: { label: 'معلم رياض أطفال', icon: '🌸', stage: 'kindergarten' },
  teacher_elementary: { label: 'معلم ابتدائي', icon: '📚', stage: 'elementary' },
  teacher_preparatory: { label: 'معلم إعدادي', icon: '🎓', stage: 'preparatory' },
};

export const STORAGE_KEYS = {
  students: 'school_attendance_students',
  attendance: 'school_attendance_records',
  settings: 'school_attendance_settings',
  session: 'school_attendance_session',
};

export const DEFAULT_SETTINGS: AppSettings = {
  schoolInfo: {
    name: 'مدرستنا',
    address: '',
    phone: '',
    email: '',
    logoUrl: '',
    principalName: '',
    academicYear: '2025-2026',
  },
  googleSheets: {
    spreadsheetId: '',
    sheetNames: {
      kindergarten: 'رياض أطفال',
      elementary: 'ابتدائي',
      preparatory: 'إعدادي',
    },
    apiKey: '',
    autoSync: false,
    lastSync: '',
  },
  passwords: {
    admin: 'admin123',
    teacher_kindergarten: 'kg123',
    teacher_elementary: 'elem123',
    teacher_preparatory: 'prep123',
  },
  permissions: {
    teacherCanAddStudents: false,
    teacherCanEditStudents: false,
    teacherCanViewReports: true,
    teacherCanExportData: false,
  },
  theme: {
    primaryColor: '#3b82f6',
    sidebarColor: '#1e293b',
  },
};

// Storage functions
export function loadStudents(): Student[] {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.students);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export function saveStudents(students: Student[]): void {
  localStorage.setItem(STORAGE_KEYS.students, JSON.stringify(students));
}

export function loadAttendance(): AttendanceRecord[] {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.attendance);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export function saveAttendance(records: AttendanceRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.attendance, JSON.stringify(records));
}

export function loadSettings(): AppSettings {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.settings);
    if (data) {
      const parsed = JSON.parse(data);
      return { ...DEFAULT_SETTINGS, ...parsed, passwords: { ...DEFAULT_SETTINGS.passwords, ...parsed.passwords }, permissions: { ...DEFAULT_SETTINGS.permissions, ...parsed.permissions } };
    }
    return { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export function loadSession(): UserSession | null {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.session);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: UserSession | null): void {
  if (session) {
    localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
  } else {
    localStorage.removeItem(STORAGE_KEYS.session);
  }
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

export function getTodayDate(): string {
  return new Date().toISOString().split('T')[0];
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
}

export function getStageName(stageId: string): string {
  return STAGES.find(s => s.id === stageId)?.name || stageId;
}

// Google Sheets integration
export async function fetchStudentsFromGoogleSheet(
  spreadsheetId: string,
  sheetName: string,
  apiKey: string
): Promise<{ name: string; grade: string; className: string; guardianName: string; guardianPhone: string }[]> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetName)}?key=${apiKey}`;
  
  const response = await fetch(url);
  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData?.error?.message || `فشل في جلب البيانات: ${response.status}`);
  }
  
  const data = await response.json();
  const rows: string[][] = data.values || [];
  
  if (rows.length < 2) return [];
  
  // First row is headers, data starts from row 2
  // Expected columns: الاسم | الصف | الفصل | ولي الأمر | الهاتف
  const students = rows.slice(1).filter(row => row[0]?.trim()).map(row => ({
    name: (row[0] || '').trim(),
    grade: (row[1] || '').trim(),
    className: (row[2] || '1/1').trim(),
    guardianName: (row[3] || '').trim(),
    guardianPhone: (row[4] || '').trim(),
  }));
  
  return students;
}

export function getSheetStructureGuide(): string {
  return `
📋 هيكل الشيت المطلوب:

يجب أن يحتوي كل شيت (ورقة) على الأعمدة التالية في الصف الأول:

العمود A: اسم الطالب
العمود B: الصف (مثال: الأول، الثاني، KG1)
العمود C: الفصل (مثال: 1/1، 2/3، 5/2)
العمود D: اسم ولي الأمر
العمود E: رقم الهاتف

📌 تنسيق الفصول:
- رياض أطفال: KG1 (فصل 1/1 أو 2/1) - KG2 (فصل 1/2 أو 2/2)
- ابتدائي: الصف الثاني مثلاً 1/2, 2/2, ..., 10/2
- إعدادي: الصف الأول مثلاً 1/1, 2/1, ..., 10/1

📌 ملاحظات:
- أنشئ شيت (ورقة) منفصل لكل مرحلة
- الصف الأول للعناوين والبيانات تبدأ من الصف الثاني
- اسم الطالب إلزامي، باقي الحقول اختيارية
  `.trim();
}
