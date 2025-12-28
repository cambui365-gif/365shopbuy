import React, { useState, useEffect } from 'react';
import { Role } from './types';
// Explicitly adding .tsx extension helps bundlers on Case-Sensitive File Systems (Linux/Vercel)
import CustomerView from './views/Customer.tsx';
import StaffView from './views/Staff.tsx';
import AdminView from './views/Admin.tsx';
import { Lock } from 'lucide-react';

const App: React.FC = () => {
  const [currentRole, setCurrentRole] = useState<Role>(Role.CUSTOMER);
  const [isAuthRequired, setIsAuthRequired] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    
    // Logic điều hướng dựa trên URL
    if (mode === 'staff') {
      setCurrentRole(Role.STAFF);
      setIsAuthRequired(true); // Yêu cầu nhập PIN
      document.title = "Bếp - Staff Only";
    } else if (mode === 'admin') {
      setCurrentRole(Role.ADMIN);
      setIsAuthRequired(true); // Yêu cầu nhập PIN
      document.title = "Admin - Management";
    } else {
      setCurrentRole(Role.CUSTOMER);
      setIsAuthRequired(false);
      setIsAuthenticated(true); // Khách hàng không cần nhập PIN
      document.title = "FoodExpress - Menu";
    }
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    // MÃ PIN MẶC ĐỊNH LÀ 1234
    // Trong thực tế nên lưu vào env hoặc database
    if (pin === '1234') {
      setIsAuthenticated(true);
      setError('');
    } else {
      setError('Mã PIN không đúng (Mặc định: 1234)');
      setPin('');
    }
  };

  // Màn hình nhập mã PIN (Chặn truy cập trái phép)
  if (isAuthRequired && !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4 font-sans">
        <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-sm text-center border border-gray-200">
          <div className="bg-blue-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 text-blue-600">
            <Lock size={40} />
          </div>
          <h2 className="text-2xl font-bold mb-2 text-gray-800">
            {currentRole === Role.ADMIN ? 'Quản Trị Viên' : 'Khu Vực Bếp'}
          </h2>
          <p className="text-gray-500 mb-8 text-sm">Khu vực hạn chế. Vui lòng nhập mã PIN để tiếp tục.</p>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <input 
                type="password" 
                value={pin}
                onChange={(e) => { setPin(e.target.value); setError(''); }}
                className="w-full text-center text-3xl tracking-[0.5em] font-bold border-2 border-gray-200 rounded-xl p-4 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 transition-all placeholder:tracking-normal text-gray-800"
                placeholder="••••"
                autoFocus
                maxLength={4}
                inputMode="numeric"
              />
            </div>
            {error && <div className="text-red-500 text-sm font-medium animate-pulse">{error}</div>}
            
            <button type="submit" className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-blue-700 transition-transform active:scale-95 shadow-lg shadow-blue-200">
              Truy cập hệ thống
            </button>
            
            <button 
              type="button" 
              onClick={() => { window.location.href = window.location.pathname; }}
              className="block w-full text-center text-gray-400 text-sm hover:text-gray-600 mt-4 transition-colors"
            >
              ← Quay lại menu khách hàng
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Render giao diện chính khi đã xác thực
  const renderView = () => {
    switch (currentRole) {
      case Role.CUSTOMER:
        return <CustomerView />;
      case Role.STAFF:
        return <StaffView />;
      case Role.ADMIN:
        return <AdminView />;
      default:
        return <CustomerView />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-gray-900">
      {renderView()}
    </div>
  );
};

export default App;