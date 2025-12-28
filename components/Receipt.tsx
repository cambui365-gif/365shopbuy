import React from 'react';
import { Order } from '../types';
import { useStore } from '../services/store';

interface ReceiptProps {
  order: Order | null;
  mode?: 'print' | 'view'; 
}

const Receipt: React.FC<ReceiptProps> = ({ order, mode = 'print' }) => {
  const { formatPrice, config } = useStore();

  if (!order) return null;

  const prices = formatPrice(order.totalAmount);

  // CSS Logic:
  // - mode='print': Ẩn trên màn hình (dùng style display:none), nhưng @media print sẽ hiện lại (nhờ visibility:visible trong index.html)
  // - mode='view': Hiện bình thường
  
  // Quan trọng: Dùng inline style cho display để tránh xung đột class Tailwind
  const containerStyle: React.CSSProperties = mode === 'print' 
    ? { display: 'none' } // React sẽ ẩn nó khỏi DOM flow, nhưng @media print override visibility
    : {};

  // Tuy nhiên, để in được thì phần tử phải có trong DOM. 
  // Cách tốt nhất: Dùng class Tailwind để ẩn visual nhưng vẫn giữ trong DOM, 
  // hoặc dùng fixed positioning ném nó ra ngoài màn hình.
  
  const wrapperClass = mode === 'print'
    ? "fixed top-0 left-0 opacity-0 pointer-events-none z-[-1]" // Giữ trong DOM nhưng ẩn đi, @media print sẽ lo phần hiển thị
    : "block bg-white border border-gray-300 shadow-sm mx-auto p-4 rounded-lg my-2 max-w-[320px] text-gray-900";

  return (
    <div id={mode === 'print' ? "printable-receipt" : undefined} className={wrapperClass}>
      <div className={`mx-auto font-mono text-xs leading-tight text-black ${mode === 'view' ? 'w-full' : 'w-[78mm]'}`}>
        
        {/* Header */}
        <div className="text-center mb-4">
          <h2 className="text-xl font-bold uppercase text-black leading-none mb-1">{config.storeName}</h2>
          <p className="whitespace-pre-wrap px-2 text-black font-medium">{config.storeAddress}</p>
          <p className="mt-1 font-bold text-black">Hotline: {config.storePhone}</p>
          <div className="border-b-2 border-dashed border-black my-2"></div>
        </div>

        {/* Order Info */}
        <div className="mb-4 text-black">
          <p className="text-sm font-bold mb-2 uppercase text-center border-b border-black pb-1">HÓA ĐƠN THANH TOÁN</p>
          <div className="flex justify-between mb-1 font-bold">
             <span>Mã ĐH:</span>
             <span className="text-lg">#{order.id.slice(-4).toUpperCase()}</span>
          </div>
          <div className="flex justify-between mb-1">
             <span>Ngày:</span>
             <span>{new Date(order.createdAt).toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit'})} {new Date(order.createdAt).toLocaleDateString('vi-VN', {day:'2-digit', month:'2-digit'})}</span>
          </div>
          
          <div className="mt-2 border border-black p-2 text-[11px] bg-white text-black">
             {order.customerName && <p className="mb-1"><strong>Khách:</strong> {order.customerName}</p>}
             {order.contactValue && <p className="mb-1"><strong>LH:</strong> {order.contactValue}</p>}
             {order.deliveryAddress && (
               <p className="mt-1 border-t border-dashed border-black pt-1">
                 <strong>Đ/C:</strong> {order.deliveryAddress}
               </p>
             )}
              {order.tableNumber && order.tableNumber !== 'Online' && (
               <p className="mt-1 font-bold text-sm">Bàn: {order.tableNumber}</p>
             )}
          </div>
        </div>

        <div className="border-b-2 border-dashed border-black my-2"></div>

        {/* Items */}
        <table className="w-full text-left mb-4 text-black">
          <thead>
            <tr className="border-b border-black">
              <th className="pb-1 w-[55%]">Món</th>
              <th className="pb-1 text-center w-[15%]">SL</th>
              <th className="pb-1 text-right w-[30%]">Tiền</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item, idx) => (
              <tr key={idx} className="align-top border-b border-dashed border-gray-400 last:border-0">
                <td className="py-2 pr-1">
                  <div className="font-bold text-sm text-black">{item.name}</div>
                  {item.selectedToppings.length > 0 && (
                    <div className="text-[10px] text-black mt-0.5 font-medium">
                      + {item.selectedToppings.map(t => t.name).join(', ')}
                    </div>
                  )}
                  {item.note && <div className="text-[10px] italic text-black">({item.note})</div>}
                </td>
                <td className="py-2 text-center align-top font-bold text-black">{item.quantity}</td>
                <td className="py-2 text-right align-top font-bold text-black">
                  ${(item.price * item.quantity + item.selectedToppings.reduce((acc, t) => acc + t.price, 0) * item.quantity).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="border-b-2 border-dashed border-black my-2"></div>

        {/* Totals */}
        <div className="flex justify-between font-bold text-xl text-black items-center">
          <span>TỔNG CỘNG:</span>
          <span>{prices.usd}</span>
        </div>
        <div className="flex justify-between text-xs mt-1 text-black font-bold">
          <span>{prices.vnd}</span>
          <span>{prices.khr}</span>
        </div>

        <div className="text-center text-[10px] mt-8 italic pb-4 text-black font-medium">
          <p>Cảm ơn quý khách đã ủng hộ!</p>
          <p>Mật khẩu Wifi: 12345678</p>
        </div>
      </div>
    </div>
  );
};

export default Receipt;