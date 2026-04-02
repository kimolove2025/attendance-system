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
  parent: { label: 'ولي أمر طالب', icon: '👨‍👩‍👧‍👦' },
};

export const STORAGE_KEYS = {
  students: 'school_attendance_students',
  attendance: 'school_attendance_records',
  settings: 'school_attendance_settings',
  session: 'school_attendance_session',
  users: 'school_attendance_users',
  adminSecretPassword: 'school_admin_secret_password',
};

export const DEFAULT_SETTINGS: AppSettings = {
  schoolInfo: {
    name: 'مدرستنا',
    address: '',
    phone: '',
    email: '',
    logoUrl: '',
    principalName: '',
    managerName: '',
    managerPhone: '',
    managerEmail: '',
    elementaryPrincipalName: '',
    elementaryPrincipalPhone: '',
    elementaryPrincipalEmail: '',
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
    parent: 'parent123',
  },
  permissions: {
    teacherCanAddStudents: false,
    teacherCanEditStudents: false,
    teacherCanViewReports: true,
    teacherCanExportData: false,
    parentCanViewAttendance: true,
    parentCanViewReports: true,
    parentCanContactTeachers: true,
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

export function loadUsers(): User[] {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.users);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export function saveUsers(users: User[]): void {
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Initialize default admin user if none exists
export function initializeDefaultAdmin(): void {
  const users = loadUsers();
  const adminExists = users.some(u => u.role === 'admin');

  if (!adminExists) {
    const defaultAdmin: User = {
      id: generateId(),
      name: 'مدير النظام',
      email: 'admin@school.com',
      phone: '',
      password: 'admin123',
      role: 'admin',
      createdAt: new Date().toISOString(),
    };

    users.push(defaultAdmin);
    saveUsers(users);
    console.log('✅ تم إنشاء حساب مدير النظام الافتراضي');
    console.log('👤 اسم المستخدم: مدير النظام');
    console.log('🔑 كلمة المرور: admin123');
    console.log('💡 يمكنك أيضاً استخدام زر "دخول سريع لمدير النظام" في الصفحة الرئيسية');
  }
}

// Get admin credentials for display
export function getAdminCredentials(): { username: string; password: string } | null {
  const users = loadUsers();
  const admin = users.find(u => u.role === 'admin');
  return admin ? { username: admin.name, password: admin.password } : null;
}

// Admin Secret Password Management
export function getAdminSecretPassword(): string {
  try {
    const password = localStorage.getItem(STORAGE_KEYS.adminSecretPassword);
    return password || 'admin2024'; // Default secret password
  } catch {
    return 'admin2024';
  }
}

export function saveAdminSecretPassword(password: string): void {
  localStorage.setItem(STORAGE_KEYS.adminSecretPassword, password);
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
): Promise<{ code?: string; name: string; nationalId?: string; grade: string; className: string; guardianName: string; guardianPhone: string }[]> {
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
  // Expected columns: كود الطالب | الاسم | الرقم القومي | الصف | الفصل | ولي الأمر | الهاتف
  const students = rows.slice(1).filter(row => row[1]?.trim()).map(row => ({
    code: (row[0] || '').trim() || undefined,
    name: (row[1] || '').trim(),
    nationalId: (row[2] || '').trim() || undefined,
    grade: (row[3] || '').trim(),
    className: (row[4] || '1/1').trim(),
    guardianName: (row[5] || '').trim(),
    guardianPhone: (row[6] || '').trim(),
  }));
  
  return students;
}

export function getSheetStructureGuide(): string {
  return `
📋 هيكل الشيت المطلوب:

يجب أن يحتوي كل شيت (ورقة) على الأعمدة التالية في الصف الأول:

العمود A: كود الطالب (اختياري)
العمود B: اسم الطالب
العمود C: الرقم القومي (اختياري)
العمود D: الصف (مثال: الأول، الثاني، KG1)
العمود E: الفصل (مثال: 1/1، 2/3، 5/2)
العمود F: اسم ولي الأمر
العمود G: رقم الهاتف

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
