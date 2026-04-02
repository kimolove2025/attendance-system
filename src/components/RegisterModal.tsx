import { useState } from 'react';
import { UserRole, Stage, User as UserType } from '../types';
import { STAGES, loadUsers, saveUsers, generateId } from '../data';
import { X, User as UserIcon, Mail, Phone, Lock, Shield, Baby, BookOpen, School, Users } from 'lucide-react';

interface RegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const roles: { id: UserRole; icon: React.ReactNode; label: string; requiresStage: boolean }[] = [
  {
    id: 'teacher_kindergarten',
    icon: <Baby size={24} />,
    label: 'معلم رياض أطفال',
    requiresStage: true,
  },
  {
    id: 'teacher_elementary',
    icon: <BookOpen size={24} />,
    label: 'معلم ابتدائي',
    requiresStage: true,
  },
  {
    id: 'teacher_preparatory',
    icon: <School size={24} />,
    label: 'معلم إعدادي',
    requiresStage: true,
  },
  {
    id: 'parent',
    icon: <Users size={24} />,
    label: 'ولي أمر طالب',
    requiresStage: false,
  },
];

export default function RegisterModal({ isOpen, onClose, onSuccess }: RegisterModalProps) {
  const [formData, setFormData] = useState<{
    name: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
    role: UserRole | null;
    stage: Stage | null;
    grade: string;
    className: string;
    childName: string;
  }>({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: null,
    stage: null,
    grade: '',
    className: '',
    childName: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim()) {
      setError('أدخل الاسم');
      return;
    }

    if (!formData.password) {
      setError('أدخل كلمة المرور');
      return;
    }

    if (formData.password.length < 4) {
        setError('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
        return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('كلمة المرور غير متطابقة');
      return;
    }

    if (!formData.role) {
      setError('اختر نوع المستخدم');
      return;
    }

    if (formData.role.startsWith('teacher_') && !formData.stage) {
      setError('اختر المرحلة');
      return;
    }

    if (formData.role === 'parent') {
      if (!formData.childName.trim()) {
        setError('أدخل اسم الابن');
        return;
      }
      if (!formData.stage) {
        setError('اختر مرحلة الابن');
        return;
      }
      if (!formData.grade) {
        setError('اختر صف الابن');
        return;
      }
    }

    setLoading(true);

    try {
      const users = loadUsers();

      // Check if user already exists
      const existingUser = users.find(u => u.name === formData.name.trim() && u.role === formData.role);
      if (existingUser) {
        setError('المستخدم موجود بالفعل');
        return;
      }

      const newUser: UserType = {
        id: generateId(),
        name: formData.name.trim(),
        email: formData.email.trim() || undefined,
        phone: formData.phone.trim() || undefined,
        password: formData.password,
        role: formData.role,
        stage: formData.stage ?? undefined,
        grade: formData.role === 'parent' ? formData.grade : undefined,
        className: formData.role === 'parent' ? formData.className : undefined,
        childName: formData.role === 'parent' ? formData.childName.trim() : undefined,
        createdAt: new Date().toISOString(),
      };

      users.push(newUser);
      saveUsers(users);

      onSuccess();
      onClose();
      setFormData({
        name: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        role: null,
        stage: null,
        grade: '',
        className: '',
        childName: '',
      });
    } catch (err) {
      setError('حدث خطأ أثناء التسجيل');
    } finally {
      setLoading(false);
    }
  };

  const selectedRoleConfig = roles.find(r => r.id === formData.role);
  const selectedStage = STAGES.find(s => s.id === formData.stage);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900">تسجيل مستخدم جديد</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <UserIcon size={16} className="inline ml-1" />
              الاسم الكامل *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="أدخل اسمك الكامل"
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Mail size={16} className="inline ml-1" />
              البريد الإلكتروني (اختياري)
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="example@email.com"
            />
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Phone size={16} className="inline ml-1" />
              رقم الهاتف (اختياري)
            </label>
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="01234567890"
            />
          </div>

          {/* Role Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Shield size={16} className="inline ml-1" />
              نوع المستخدم *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {roles.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setFormData({ ...formData, role: role.id, stage: null, grade: '', className: '', childName: '' })}
                  className={`p-3 border-2 rounded-lg text-center transition-all ${
                    formData.role === role.id
                      ? 'border-blue-500 bg-blue-50 text-blue-700'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="mb-1">{role.icon}</div>
                  <p className="text-sm font-medium">{role.label}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Stage for Teachers */}
          {selectedRoleConfig?.requiresStage && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                المرحلة *
              </label>
              <select
                value={formData.stage ?? ''}
                onChange={(e) => setFormData({ ...formData, stage: e.target.value as Stage })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">اختر المرحلة</option>
                {STAGES.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Parent Fields */}
          {formData.role === 'parent' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  اسم الابن *
                </label>
                <input
                  type="text"
                  value={formData.childName}
                  onChange={(e) => setFormData({ ...formData, childName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="أدخل اسم الابن"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  مرحلة الابن *
                </label>
                <select
                  value={formData.stage ?? ''}
                  onChange={(e) => setFormData({ ...formData, stage: e.target.value as Stage })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">اختر المرحلة</option>
                  {STAGES.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.name}
                    </option>
                  ))}
                </select>
              </div>

              {formData.stage && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    صف الابن *
                  </label>
                  <select
                    value={formData.grade}
                    onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">اختر الصف</option>
                    {selectedStage?.grades.map((grade) => (
                      <option key={grade} value={grade}>
                        {selectedStage.id === 'kindergarten' ? grade : `الصف ${grade}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Lock size={16} className="inline ml-1" />
              كلمة المرور *
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="أدخل كلمة مرور قوية"
            />
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              <Lock size={16} className="inline ml-1" />
              تأكيد كلمة المرور *
            </label>
            <input
              type="password"
              value={formData.confirmPassword}
              onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="أعد إدخال كلمة المرور"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2 text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'جاري التسجيل...' : 'تسجيل'}
          </button>
        </form>
      </div>
    </div>
  );
}
