import { Student, AttendanceRecord } from './types';
import { STAGES } from './data';

// ===== Comprehensive Arabic Names Database =====
const MALE_FIRST_NAMES = [
  'أحمد', 'محمد', 'عمر', 'يوسف', 'علي', 'خالد', 'حسن', 'إبراهيم', 'ياسين', 'كريم',
  'عبدالله', 'عبدالرحمن', 'طارق', 'مصطفى', 'حسام', 'أيمن', 'سامي', 'وليد', 'ماجد', 'فيصل',
  'رامي', 'هشام', 'تامر', 'شريف', 'عادل', 'باسم', 'نادر', 'زياد', 'بلال', 'أنس',
  'حمزة', 'سعد', 'معاذ', 'آدم', 'يزيد', 'ريان', 'مالك', 'سيف', 'عمار', 'نور الدين',
  'جمال', 'كمال', 'صلاح', 'عصام', 'حاتم', 'منصور', 'رشيد', 'ناصر', 'سلطان', 'فهد',
  'محمود', 'أسامة', 'عثمان', 'مروان', 'إياد', 'عماد', 'جاسم', 'حيدر', 'رضوان', 'وسام',
];

const FEMALE_FIRST_NAMES = [
  'فاطمة', 'مريم', 'نور', 'سارة', 'هدى', 'آمنة', 'جنى', 'ملك', 'ليلى', 'عائشة',
  'رنا', 'دينا', 'ياسمين', 'شيماء', 'هبة', 'منى', 'سلمى', 'روان', 'لمى', 'داليا',
  'ريم', 'ندى', 'حنين', 'رغد', 'لين', 'تالا', 'ميرا', 'جوري', 'سدن', 'غادة',
  'إسراء', 'أسماء', 'زينب', 'خديجة', 'رقية', 'حفصة', 'سمية', 'نورهان', 'مها', 'لبنى',
  'وفاء', 'نجوى', 'سهام', 'أماني', 'إيمان', 'بسمة', 'تسنيم', 'أريج', 'شهد', 'لجين',
  'رزان', 'نوران', 'فرح', 'ألاء', 'ضحى', 'مروة', 'هاجر', 'سجى', 'تقى', 'وئام',
];

const LAST_NAMES = [
  'محمد', 'أحمد', 'علي', 'حسن', 'إبراهيم', 'عمر', 'خالد', 'سعيد', 'مصطفى', 'عبدالله',
  'الشريف', 'العلي', 'الحسيني', 'المنصور', 'الرشيدي', 'الفهد', 'السالم', 'الحربي', 'الدوسري', 'القحطاني',
  'البكري', 'الأنصاري', 'العمري', 'الزهراني', 'المالكي', 'الغامدي', 'الشهري', 'العتيبي', 'المطيري', 'الحارثي',
  'النجار', 'الحداد', 'البنا', 'الخياط', 'التميمي', 'الجهني', 'السبيعي', 'العنزي', 'الشمري', 'الرويلي',
  'عبدالعزيز', 'عبدالكريم', 'عبدالرحيم', 'عبدالحميد', 'عبدالمجيد', 'عبدالواحد', 'عبدالفتاح', 'عبدالسلام', 'عبدالباسط', 'عبداللطيف',
];

const GUARDIAN_RELATIONS = ['محمد', 'أحمد', 'حسن', 'علي', 'إبراهيم', 'خالد', 'عمر', 'سعيد', 'مصطفى', 'عبدالله'];

// Helper to get random item from array
function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Helper to generate Egyptian phone number
function generatePhone(): string {
  const prefixes = ['010', '011', '012', '015'];
  const prefix = randomItem(prefixes);
  const rest = String(Math.floor(Math.random() * 100000000)).padStart(8, '0');
  return prefix + rest;
}

// Generate a unique student name
function generateStudentName(index: number): { name: string; gender: 'male' | 'female' } {
  const isFemale = index % 3 === 0; // ~33% female
  const firstName = isFemale
    ? FEMALE_FIRST_NAMES[index % FEMALE_FIRST_NAMES.length]
    : MALE_FIRST_NAMES[index % MALE_FIRST_NAMES.length];
  const middleName = randomItem(GUARDIAN_RELATIONS);
  const lastName = LAST_NAMES[(index * 7 + 3) % LAST_NAMES.length];
  return {
    name: `${firstName} ${middleName} ${lastName}`,
    gender: isFemale ? 'female' : 'male',
  };
}

// ===== Generate Demo Students =====
export function generateDemoStudents(): Student[] {
  const students: Student[] = [];
  let globalIndex = 0;

  STAGES.forEach((stage) => {
    stage.grades.forEach((grade, gradeIndex) => {
      const gradeNumber = gradeIndex + 1;

      // For KG: 2 classes, ~12 students per class
      // For Elementary/Preparatory: first 3 classes only with ~10 students each (to keep data manageable)
      const classCount = stage.id === 'kindergarten' ? 2 : 3;
      const studentsPerClass = stage.id === 'kindergarten' ? 12 : 10;

      for (let classNum = 1; classNum <= classCount; classNum++) {
        const className = `${classNum}/${gradeNumber}`;

        for (let s = 0; s < studentsPerClass; s++) {
          const { name, gender } = generateStudentName(globalIndex);
          const guardianFirstName = randomItem(GUARDIAN_RELATIONS);
          const guardianLastName = LAST_NAMES[(globalIndex * 3 + 5) % LAST_NAMES.length];

          students.push({
            id: `demo_${stage.id}_${gradeNumber}_${classNum}_${s}`,
            name,
            gender,
            stage: stage.id,
            grade,
            className,
            guardianName: `${guardianFirstName} ${guardianLastName}`,
            guardianPhone: generatePhone(),
            notes: '',
            createdAt: new Date().toISOString(),
            source: 'demo',
          });

          globalIndex++;
        }
      }
    });
  });

  return students;
}

// ===== Generate Demo Attendance Records =====
export function generateDemoAttendance(students: Student[]): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  const statuses: Array<'present' | 'absent' | 'late' | 'excused'> = [
    'present', 'present', 'present', 'present', 'present', 'present', 'present',
    'absent', 'late', 'excused',
  ];
  const absenceNotes = [
    'مريض', 'ظروف عائلية', 'موعد طبي', 'سفر', '', '', '',
  ];

  // Generate attendance for last 10 days (excluding weekends)
  for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
    const d = new Date();
    d.setDate(d.getDate() - dayOffset);

    // Skip Friday and Saturday (weekend in Arab countries)
    const dayOfWeek = d.getDay();
    if (dayOfWeek === 5 || dayOfWeek === 6) continue;

    const dateStr = d.toISOString().split('T')[0];

    students.forEach((student) => {
      const status = randomItem(statuses);
      records.push({
        id: `demo_att_${student.id}_${dayOffset}`,
        studentId: student.id,
        date: dateStr,
        status,
        notes: status === 'absent' ? randomItem(absenceNotes) : '',
        createdAt: new Date().toISOString(),
        recordedBy: 'نظام تجريبي',
      });
    });
  }

  return records;
}

// ===== Check if demo data exists =====
export function hasDemoData(students: Student[]): boolean {
  return students.some(s => (s as any).source === 'demo' || s.id.startsWith('demo_'));
}

// ===== Count demo data =====
export function countDemoData(students: Student[], attendance: AttendanceRecord[]): { students: number; attendance: number } {
  const demoStudentIds = new Set(
    students.filter(s => (s as any).source === 'demo' || s.id.startsWith('demo_')).map(s => s.id)
  );
  const demoAttendance = attendance.filter(a => a.id.startsWith('demo_att_') || demoStudentIds.has(a.studentId));

  return {
    students: demoStudentIds.size,
    attendance: demoAttendance.length,
  };
}

// ===== Remove demo data =====
export function removeDemoStudents(students: Student[]): Student[] {
  return students.filter(s => (s as any).source !== 'demo' && !s.id.startsWith('demo_'));
}

export function removeDemoAttendance(attendance: AttendanceRecord[], students: Student[]): AttendanceRecord[] {
  const demoStudentIds = new Set(
    students.filter(s => (s as any).source === 'demo' || s.id.startsWith('demo_')).map(s => s.id)
  );
  return attendance.filter(a => !a.id.startsWith('demo_att_') && !demoStudentIds.has(a.studentId));
}

// ===== Summary of demo data =====
export function getDemoDataSummary(students: Student[]): { stage: string; icon: string; count: number }[] {
  const demoStudents = students.filter(s => (s as any).source === 'demo' || s.id.startsWith('demo_'));
  return STAGES.map(stage => ({
    stage: stage.name,
    icon: stage.icon,
    count: demoStudents.filter(s => s.stage === stage.id).length,
  }));
}
