export type Stage = 'kindergarten' | 'elementary' | 'preparatory';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export type UserRole = 'admin' | 'teacher_kindergarten' | 'teacher_elementary' | 'teacher_preparatory' | 'parent';

export interface Student {
  id: string;
  name: string;
  code?: string; // كود الطالب
  nationalId?: string; // الرقم القومي
  gender?: 'male' | 'female';
  stage: Stage;
  grade: string;
  className: string;
  guardianName: string;
  guardianPhone: string;
  notes: string;
  createdAt: string;
  source?: 'manual' | 'google_sheets' | 'demo';
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string;
  status: AttendanceStatus;
  notes: string;
  createdAt: string;
  recordedBy?: string;
}

export interface StageInfo {
  id: Stage;
  name: string;
  icon: string;
  grades: string[];
  classesPerGrade: number;
  color: string;
  bgColor: string;
  borderColor: string;
  gradient: string;
}

export interface SchoolInfo {
  name: string;
  address: string;
  phone: string;
  email: string;
  logoUrl: string;
  principalName: string;
  managerName?: string; // اسم مدير المجمع
  managerPhone?: string; // رقم هاتف مدير المجمع
  managerEmail?: string; // بريد إلكتروني مدير المجمع
  elementaryPrincipalName?: string; // اسم مدير الابتدائي
  elementaryPrincipalPhone?: string; // رقم هاتف مدير الابتدائي
  elementaryPrincipalEmail?: string; // بريد إلكتروني مدير الابتدائي
  academicYear: string;
}

export interface GoogleSheetsConfig {
  spreadsheetId: string;
  sheetNames: {
    kindergarten: string;
    elementary: string;
    preparatory: string;
  };
  apiKey: string;
  autoSync: boolean;
  lastSync: string;
}

export interface PasswordConfig {
  admin: string;
  teacher_kindergarten: string;
  teacher_elementary: string;
  teacher_preparatory: string;
  parent: string;
}

export interface AppSettings {
  schoolInfo: SchoolInfo;
  googleSheets: GoogleSheetsConfig;
  passwords: PasswordConfig;
  permissions: {
    teacherCanAddStudents: boolean;
    teacherCanEditStudents: boolean;
    teacherCanViewReports: boolean;
    teacherCanExportData: boolean;
    parentCanViewAttendance: boolean;
    parentCanViewReports: boolean;
    parentCanContactTeachers: boolean;
  };
  theme: {
    primaryColor: string;
    sidebarColor: string;
  };
}

export interface User {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  password: string;
  role: UserRole;
  stage?: Stage;
  grade?: string;
  className?: string;
  childName?: string; // For parents
  createdAt: string;
}

export interface UserSession {
  role: UserRole;
  name: string;
  stage?: Stage;
  grade?: string;
  className?: string;
  childName?: string;
  loginTime: string;
}

export type Page = 'dashboard' | 'students' | 'attendance' | 'reports' | 'settings';
