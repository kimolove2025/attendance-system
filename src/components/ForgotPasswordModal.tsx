import { useState } from 'react';
import { UserRole } from '../types';
import { loadUsers, saveUsers } from '../data';
import { X, User as UserIcon, Lock, Shield, Baby, BookOpen, School, Users } from 'lucide-react';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const roles: { id: UserRole; icon: React.ReactNode; label: string }[] = [
  {
    id: 'teacher_kindergarten',
    icon: <Baby size={20} />,
    label: 'معلم رياض أطفال',
  },
  {
    id: 'teacher_elementary',
    icon: <BookOpen size={20} />,
    label: 'معلم ابتدائي',
  },
  {
    id: 'teacher_preparatory',
    icon: <School size={20} />,
    label: 'معلم إعدادي',
  },
  {
    id: 'parent',
    icon: <Users size={20} />,
    label: 'ولي أمر طالب',
  },
];

export default function ForgotPasswordModal({ isOpen, onClose, onSuccess }: ForgotPasswordModalProps) {
  const [formData, setFormData] = useState<{
    name: string;
    role: UserRole | null;
    newPassword: string;
    confirmPassword: string;
  }>({
    name: '',
    role: null,
    newPassword: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'verify' | 'reset'>('verify');

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim()) {
      setError('أدخل الاسم');
      return;
    }

    if (!formData.role) {
      setError('اختر نوع المستخدم');
      return;
    }

    const users = loadUsers();
    const user = users.find(u => u.name === formData.name.trim() && u.role === formData.role);

    if (!user) {
      setError('المستخدم غير موجود');
      return;
    }

    setStep('reset');
  };

  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.newPassword) {
      setError('أدخل كلمة المرور الجديدة');
      return;
    }

    if (formData.newPassword.length < 4) {
      setError('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
      return;
    }

    if (formData.newPassword !== formData.confirmPassword) {
      setError('كلمة المرور غير متطابقة');
      return;
    }

    setLoading(true);

    try {
      const users = loadUsers();
      const userIndex = users.findIndex(u => u.name === formData.name.trim() && u.role === formData.role);

      if (userIndex === -1) {
        setError('المستخدم غير موجود');
        return;
      }

      users[userIndex].password = formData.newPassword;
      saveUsers(users);

      onSuccess();
      onClose();
      setFormData({
        name: '',
        role: null,
        newPassword: '',
        confirmPassword: '',
      });
      setStep('verify');
    } catch (err) {
      setError('حدث خطأ أثناء تحديث كلمة المرور');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    onClose();
    setFormData({
      name: '',
      role: null,
      newPassword: '',
      confirmPassword: '',
    });
    setStep('verify');
    setError('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900">نسيت كلمة السر</h2>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={step === 'verify' ? handleVerify : handleReset} className="p-6 space-y-4">
          {step === 'verify' ? (
            <>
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

              {/* Role Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Shield size={16} className="inline ml-1" />
                  نوع المستخدم *
                </label>
                <div className="space-y-2">
                  {roles.map((role) => (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, role: role.id })}
                      className={`w-full p-3 border-2 rounded-lg text-right transition-all flex items-center gap-3 ${
                        formData.role === role.id
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {role.icon}
                      <span className="text-sm font-medium">{role.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
              >
                التحقق
              </button>
            </>
          ) : (
            <>
              {/* New Password */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  <Lock size={16} className="inline ml-1" />
                  كلمة المرور الجديدة *
                </label>
                <input
                  type="password"
                  value={formData.newPassword}
                  onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="أدخل كلمة مرور جديدة"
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

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
              </button>
            </>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2 text-red-700 text-sm">
              {error}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
