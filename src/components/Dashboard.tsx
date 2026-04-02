import { useMemo } from 'react';
import { Student, AttendanceRecord } from '../types';
import { STAGES, STATUS_CONFIG, getTodayDate, formatDate } from '../data';
import { Users, UserCheck, UserX, Clock, TrendingUp, AlertTriangle, ClipboardList } from 'lucide-react';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface DashboardProps {
  students: Student[];
  attendance: AttendanceRecord[];
}

export default function Dashboard({ students, attendance }: DashboardProps) {
  const today = getTodayDate();

  const todayRecords = useMemo(
    () => attendance.filter((r) => r.date === today),
    [attendance, today]
  );

  const stats = useMemo(() => {
    const present = todayRecords.filter((r) => r.status === 'present').length;
    const absent = todayRecords.filter((r) => r.status === 'absent').length;
    const late = todayRecords.filter((r) => r.status === 'late').length;
    const excused = todayRecords.filter((r) => r.status === 'excused').length;
    return { present, absent, late, excused, total: students.length };
  }, [todayRecords, students]);

  const stageStats = useMemo(() => {
    return STAGES.map((stage) => {
      const stageStudents = students.filter((s) => s.stage === stage.id);
      const stageRecords = todayRecords.filter((r) =>
        stageStudents.some((s) => s.id === r.studentId)
      );
      return {
        name: stage.name,
        icon: stage.icon,
        total: stageStudents.length,
        present: stageRecords.filter((r) => r.status === 'present').length,
        absent: stageRecords.filter((r) => r.status === 'absent').length,
        late: stageRecords.filter((r) => r.status === 'late').length,
      };
    });
  }, [students, todayRecords]);

  const pieData = useMemo(() => {
    if (todayRecords.length === 0) return [];
    return [
      { name: 'حاضر', value: stats.present, color: STATUS_CONFIG.present.chartColor },
      { name: 'غائب', value: stats.absent, color: STATUS_CONFIG.absent.chartColor },
      { name: 'متأخر', value: stats.late, color: STATUS_CONFIG.late.chartColor },
      { name: 'إذن', value: stats.excused, color: STATUS_CONFIG.excused.chartColor },
    ].filter((d) => d.value > 0);
  }, [todayRecords, stats]);

  const weeklyData = useMemo(() => {
    const days: { name: string; حاضر: number; غائب: number; متأخر: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayRecords = attendance.filter((r) => r.date === dateStr);
      days.push({
        name: d.toLocaleDateString('ar-EG', { weekday: 'short' }),
        حاضر: dayRecords.filter((r) => r.status === 'present').length,
        غائب: dayRecords.filter((r) => r.status === 'absent').length,
        متأخر: dayRecords.filter((r) => r.status === 'late').length,
      });
    }
    return days;
  }, [attendance]);

  const frequentAbsentees = useMemo(() => {
    const last30 = new Date();
    last30.setDate(last30.getDate() - 30);
    const recentRecords = attendance.filter(
      (r) => r.status === 'absent' && new Date(r.date) >= last30
    );
    const counts: Record<string, number> = {};
    recentRecords.forEach((r) => {
      counts[r.studentId] = (counts[r.studentId] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, count]) => ({
        student: students.find((s) => s.id === id),
        count,
      }))
      .filter((x) => x.student);
  }, [attendance, students]);

  const statCards = [
    {
      label: 'إجمالي الطلاب',
      value: stats.total,
      icon: <Users size={24} />,
      gradient: 'from-blue-500 to-indigo-600',
      shadow: 'shadow-blue-500/25',
    },
    {
      label: 'حاضرون اليوم',
      value: stats.present,
      icon: <UserCheck size={24} />,
      gradient: 'from-emerald-500 to-green-600',
      shadow: 'shadow-emerald-500/25',
    },
    {
      label: 'غائبون اليوم',
      value: stats.absent,
      icon: <UserX size={24} />,
      gradient: 'from-red-500 to-rose-600',
      shadow: 'shadow-red-500/25',
    },
    {
      label: 'متأخرون اليوم',
      value: stats.late,
      icon: <Clock size={24} />,
      gradient: 'from-amber-500 to-orange-600',
      shadow: 'shadow-amber-500/25',
    },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">لوحة التحكم</h2>
          <p className="text-slate-500 text-sm mt-1">نظرة عامة على حضور وغياب الطلاب</p>
        </div>
        <div className="bg-white rounded-xl px-4 py-2.5 shadow-sm border border-slate-200 text-sm text-slate-600 font-medium">
          📅 {formatDate(today)}
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <div
            key={i}
            className={`bg-gradient-to-l ${card.gradient} rounded-2xl p-5 text-white shadow-lg ${card.shadow} animate-fadeIn`}
            style={{ animationDelay: `${i * 0.1}s` }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-white/80 text-sm">{card.label}</p>
                <p className="text-3xl font-bold mt-1">{card.value}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
                {card.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Stage Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stageStats.map((stage, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 hover:shadow-md transition-shadow animate-fadeIn"
            style={{ animationDelay: `${(i + 4) * 0.1}s` }}
          >
            <div className="flex items-center gap-3 mb-4">
              <span className="text-3xl">{stage.icon}</span>
              <div>
                <h3 className="font-bold text-slate-800">{stage.name}</h3>
                <p className="text-slate-500 text-xs">{stage.total} طالب</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-green-50 rounded-lg p-2 text-center">
                <p className="text-green-600 font-bold text-lg">{stage.present}</p>
                <p className="text-green-600/70 text-[11px]">حاضر</p>
              </div>
              <div className="bg-red-50 rounded-lg p-2 text-center">
                <p className="text-red-600 font-bold text-lg">{stage.absent}</p>
                <p className="text-red-600/70 text-[11px]">غائب</p>
              </div>
              <div className="bg-yellow-50 rounded-lg p-2 text-center">
                <p className="text-yellow-600 font-bold text-lg">{stage.late}</p>
                <p className="text-yellow-600/70 text-[11px]">متأخر</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie Chart */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 animate-fadeIn">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <TrendingUp size={20} className="text-blue-500" />
            توزيع الحضور اليوم
          </h3>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[280px] flex items-center justify-center text-slate-400">
              <div className="text-center">
                <ClipboardList size={48} className="mx-auto mb-2 opacity-30" />
                <p>لم يتم تسجيل حضور اليوم بعد</p>
              </div>
            </div>
          )}
        </div>

        {/* Bar Chart */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 animate-fadeIn">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <TrendingUp size={20} className="text-blue-500" />
            إحصائيات الأسبوع
          </h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={weeklyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="حاضر" fill="#22c55e" radius={[4, 4, 0, 0]} />
              <Bar dataKey="غائب" fill="#ef4444" radius={[4, 4, 0, 0]} />
              <Bar dataKey="متأخر" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Frequent Absentees */}
      {frequentAbsentees.length > 0 && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 animate-fadeIn">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <AlertTriangle size={20} className="text-amber-500" />
            أكثر الطلاب غياباً (آخر 30 يوم)
          </h3>
          <div className="space-y-3">
            {frequentAbsentees.map(({ student, count }, i) => (
              student && (
                <div
                  key={student.id}
                  className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-red-400 to-rose-500 flex items-center justify-center text-white font-bold text-sm shadow-sm">
                    {i + 1}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-slate-800">{student.name}</p>
                    <p className="text-xs text-slate-500">
                      {STAGES.find((s) => s.id === student.stage)?.name} - الصف {student.grade} ({student.className})
                    </p>
                  </div>
                  <div className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-sm font-bold">
                    {count} أيام غياب
                  </div>
                </div>
              )
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
