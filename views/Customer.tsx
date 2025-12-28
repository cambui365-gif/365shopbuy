import React, { useState, useEffect } from 'react';
import { ShoppingCart, Plus, Minus, Search, X, Send, CheckCircle, Bell, Facebook, Phone, MessageCircle, FileText, MapPin, ArrowUp, Cloud, CloudOff, Loader2, UtensilsCrossed, Clock, PackageCheck, ChefHat } from 'lucide-react';
import { Product, CartItem, Topping, Order, OrderStatus, ContactMethod } from '../types';
import { CONTACT_OPTIONS } from '../constants';
import { useStore } from '../services/store';
import Receipt from '../components/Receipt';

const CustomerView: React.FC = () => {
  const { products, categories, config, addOrder, formatPrice, orders, isOnline } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [tempToppings, setTempToppings] = useState<Topping[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isOrderLookupOpen, setIsOrderLookupOpen] = useState(false);
  const [orderLookupId, setOrderLookupId] = useState('');
  const [foundOrder, setFoundOrder] = useState<Order | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  
  // Customer Info State
  const [customerName, setCustomerName] = useState('');
  const [contactMethod, setContactMethod] = useState<ContactMethod>(ContactMethod.PHONE);
  const [contactValue, setContactValue] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');

  const [successOrder, setSuccessOrder] = useState<Order | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const savedCart = localStorage.getItem('customer_cart');
    if (savedCart) setCart(JSON.parse(savedCart));
  }, []);

  useEffect(() => {
    localStorage.setItem('customer_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 300);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const filteredProducts = products.filter(p => 
    p.isAvailable &&
    (selectedCategory === 'all' || p.category === selectedCategory) &&
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleAddToCart = () => {
    if (!selectedProduct) return;
    const newItem: CartItem = {
      ...selectedProduct,
      cartId: Math.random().toString(36).substr(2, 9),
      quantity,
      selectedToppings: tempToppings,
      note
    };
    setCart([...cart, newItem]);
    setSelectedProduct(null);
    setTempToppings([]);
    setQuantity(1);
    setNote('');
  };

  const removeFromCart = (cartId: string) => setCart(cart.filter(item => item.cartId !== cartId));

  const cartTotalUSD = cart.reduce((sum, item) => {
    const toppingTotal = item.selectedToppings.reduce((tSum, t) => tSum + t.price, 0);
    return sum + (item.price + toppingTotal) * item.quantity;
  }, 0);

  const generateTelegramUrl = (order: Order) => {
    const formatUSD = (val: number) => `$${val.toFixed(2)}`;
    const orderDetails = order.items.map((item, idx) => 
      `${idx + 1}. ${item.name} (x${item.quantity}) - ${formatUSD(item.price * item.quantity)}\n` +
      `${item.selectedToppings.length ? `   + ${item.selectedToppings.map(t => t.name).join(', ')}\n` : ''}` +
      `${item.note ? `   Note: ${item.note}\n` : ''}`
    ).join('');

    const message = 
      `🔥 ĐƠN HÀNG MỚI #${order.id.slice(-4).toUpperCase()}\n` +
      `--------------------------------\n` +
      `👤 Khách: ${order.customerName}\n` +
      `📞 LH: ${order.contactMethod} - ${order.contactValue}\n` +
      `${order.deliveryAddress ? `📍 Đ/C: ${order.deliveryAddress}\n` : ''}` +
      `--------------------------------\n` +
      orderDetails +
      `--------------------------------\n` +
      `💰 TỔNG CỘNG: ${formatUSD(order.totalAmount)}\n` +
      `⏰ Thời gian: ${new Date(order.createdAt).toLocaleString('vi-VN')}`;

    return `https://t.me/${config.telegramUsername}?text=${encodeURIComponent(message)}`;
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (!customerName.trim() || !contactValue.trim()) {
      alert("Vui lòng nhập tên và thông tin liên hệ!");
      return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const tempId = Math.random().toString(36).substr(2, 9);
      const newOrder: Order = {
        id: tempId,
        items: cart,
        totalAmount: cartTotalUSD,
        status: OrderStatus.PENDING,
        createdAt: Date.now(),
        customerName: customerName,
        contactMethod: contactMethod,
        contactValue: contactValue,
        deliveryAddress: deliveryAddress,
        tableNumber: 'Online'
      };
      const finalOrder = await addOrder(newOrder);
      setCart([]);
      setIsCartOpen(false);
      setSuccessOrder(finalOrder);
    } catch (error) {
      console.error("Order failed", error);
      alert("Có lỗi xảy ra khi đặt hàng. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOrderLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderLookupId.trim()) return;
    const found = orders.find(o => o.id.toLowerCase().endsWith(orderLookupId.toLowerCase()));
    setFoundOrder(found || null);
    if (!found) alert('Không tìm thấy đơn hàng với mã này!');
  };

  const closeLookupModal = () => {
    setIsOrderLookupOpen(false);
    setFoundOrder(null);
    setOrderLookupId('');
  };

  const getStatusStep = (status: OrderStatus) => {
    switch(status) {
        case OrderStatus.PENDING: return 1;
        case OrderStatus.CONFIRMED: return 2;
        case OrderStatus.PREPARING: return 3;
        case OrderStatus.COMPLETED: return 4;
        case OrderStatus.CANCELLED: return -1;
        default: return 0;
    }
  }

  // --- Success Screen (Full Page) ---
  if (successOrder) {
    const telegramLink = generateTelegramUrl(successOrder);
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center animate-fade-in z-[100]">
        <div className="bg-green-100 p-6 rounded-full mb-6">
          <CheckCircle size={64} className="text-green-600" />
        </div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Đặt hàng thành công!</h1>
        <p className="text-gray-500 mb-8 max-w-xs">Đơn hàng <strong>#{successOrder.id.slice(-4).toUpperCase()}</strong> đã được ghi nhận.</p>
        <a href={telegramLink} target="_blank" rel="noopener noreferrer" className="bg-blue-500 hover:bg-blue-600 text-white w-full max-w-sm py-4 rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 mb-4">
          <Send size={24} /> Gửi CSKH (Telegram)
        </a>
        <button onClick={() => { setSuccessOrder(null); setCustomerName(''); setContactValue(''); setDeliveryAddress(''); }} className="text-gray-500 hover:text-gray-800 underline">Quay lại trang chủ</button>
      </div>
    );
  }

  const currentItemTotal = selectedProduct ? formatPrice( (selectedProduct.price + tempToppings.reduce((a,b) => a+b.price, 0)) * quantity ) : null;
  const totalPrice = formatPrice(cartTotalUSD);

  return (
    <div className="pb-32 bg-gray-50 min-h-screen flex flex-col relative font-sans">
      
      {/* 1. Marquee */}
      {config.notificationText && (
        <div className="sticky top-0 z-40 bg-green-50 text-green-800 text-sm py-2 overflow-hidden whitespace-nowrap border-b border-green-100 shadow-sm h-9">
           <div className="animate-marquee inline-block px-4 font-medium">
             <Bell size={14} className="inline mr-2 mb-0.5" />
             {config.notificationText}
           </div>
        </div>
      )}

      {/* 2. Banner */}
      {config.bannerUrl && (
        <div className="w-full h-48 relative overflow-hidden">
          <img src={config.bannerUrl} alt="Banner" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent flex items-end">
            <div className="p-4 text-white w-full">
              <h1 className="text-3xl font-bold drop-shadow-md">{config.storeName}</h1>
              <p className="opacity-90 drop-shadow-sm flex items-center gap-1 text-sm mt-1">
                 <MapPin size={14} /> {config.storeAddress}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Header & Search */}
      <div className="sticky top-9 z-30 bg-white shadow-sm border-b">
        <div className="p-3 flex gap-2 items-center">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
            <input 
              type="text" 
              placeholder="Tìm món ngon..." 
              className="w-full pl-9 pr-4 py-2 bg-gray-100 rounded-lg outline-none focus:ring-2 focus:ring-green-500 transition-all text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button 
            onClick={() => setIsOrderLookupOpen(true)}
            className="flex flex-col items-center justify-center px-3 py-1 text-gray-500 hover:text-green-600 transition-colors"
          >
            <FileText size={20} />
            <span className="text-[10px] font-medium">Đơn hàng</span>
          </button>
        </div>
        
        <div className="flex overflow-x-auto pb-0 px-3 gap-4 no-scrollbar border-b border-gray-100">
          <button className={`whitespace-nowrap pb-2 text-sm font-bold transition-colors border-b-2 ${selectedCategory === 'all' ? 'text-green-600 border-green-600' : 'text-gray-500 border-transparent hover:text-gray-800'}`} onClick={() => setSelectedCategory('all')}>Tất cả</button>
          {categories.map(c => (
            <button key={c.id} className={`whitespace-nowrap pb-2 text-sm font-bold transition-colors border-b-2 ${selectedCategory === c.name ? 'text-green-600 border-green-600' : 'text-gray-500 border-transparent hover:text-gray-800'}`} onClick={() => setSelectedCategory(c.name)}>{c.name}</button>
          ))}
        </div>
      </div>

      {/* 4. Product List */}
      <div className="p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filteredProducts.map(product => (
          <div key={product.id} className="bg-white rounded-xl shadow-sm overflow-hidden flex flex-col active:scale-[0.98] transition-transform duration-200 border border-gray-100" onClick={() => { setSelectedProduct(product); setQuantity(1); setTempToppings([]); setNote(''); }}>
            <div className="aspect-square w-full relative overflow-hidden bg-gray-100">
              <img src={product.image} alt={product.name} className="w-full h-full object-cover" loading="lazy" />
              {!product.isAvailable && (<div className="absolute inset-0 bg-black/50 flex items-center justify-center"><span className="bg-black text-white px-3 py-1 text-xs font-bold rounded uppercase">Hết hàng</span></div>)}
            </div>
            <div className="p-3 flex-1 flex flex-col">
              <h3 className="font-bold text-gray-800 text-sm line-clamp-2 leading-tight mb-1">{product.name}</h3>
              <p className="text-xs text-gray-500 line-clamp-2 mb-2 flex-1">{product.description}</p>
              <div className="flex justify-between items-end mt-auto"><div className="flex flex-col"><span className="font-bold text-lg text-gray-900">${product.price.toFixed(2)}</span></div><div className="bg-green-600 text-white p-1.5 rounded-full shadow-md shadow-green-200"><Plus size={16} /></div></div>
            </div>
          </div>
        ))}
      </div>
      {filteredProducts.length === 0 && (<div className="text-center py-10 text-gray-400"><UtensilsCrossed size={48} className="mx-auto mb-2 opacity-30"/><p>Không tìm thấy món ăn nào</p></div>)}

      {/* 5. Product Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-end md:items-center justify-center animate-fade-in backdrop-blur-sm">
          <div className="bg-white w-full md:max-w-md md:rounded-2xl rounded-t-2xl max-h-[90vh] overflow-y-auto animate-slide-up flex flex-col shadow-2xl">
            <div className="relative">
              <img src={selectedProduct.image} alt={selectedProduct.name} className="w-full h-64 object-cover" />
              <button onClick={() => setSelectedProduct(null)} className="absolute top-4 right-4 bg-white/90 p-2 rounded-full shadow-lg text-gray-800 hover:bg-white"><X size={20} /></button>
            </div>
            <div className="p-5 space-y-5">
              <div><h2 className="text-2xl font-bold text-gray-900">{selectedProduct.name}</h2><p className="text-gray-500 text-sm mt-1">{selectedProduct.description}</p><div className="mt-2 text-xl font-bold text-green-600">${selectedProduct.price.toFixed(2)}</div></div>
              {selectedProduct.toppings && selectedProduct.toppings.length > 0 && (
                <div>
                   <h3 className="font-bold text-gray-800 mb-2 text-sm uppercase tracking-wide">Thêm Topping</h3>
                   <div className="space-y-2">{selectedProduct.toppings.map(t => { const isSelected = tempToppings.some(item => item.id === t.id); return (<div key={t.id} className={`flex justify-between items-center p-3 rounded-lg border cursor-pointer transition-all ${isSelected ? 'border-green-500 bg-green-50' : 'border-gray-200'}`} onClick={() => { if (isSelected) setTempToppings(tempToppings.filter(item => item.id !== t.id)); else setTempToppings([...tempToppings, t]); }}><span className="text-sm font-medium">{t.name}</span><div className="flex items-center gap-2"><span className="text-sm text-gray-600">+${t.price}</span>{isSelected && <CheckCircle size={16} className="text-green-600"/>}</div></div>); })}</div>
                </div>
              )}
              <div><h3 className="font-bold text-gray-800 mb-2 text-sm uppercase tracking-wide">Ghi chú cho quán</h3><input type="text" placeholder="VD: Không hành, ít đường..." className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-green-500 bg-gray-50" value={note} onChange={(e) => setNote(e.target.value)}/></div>
              <div className="flex items-center justify-between border-t pt-4">
                 <div className="flex items-center gap-4"><button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="w-9 h-9 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-100"><Minus size={18} /></button><span className="font-bold text-xl w-6 text-center">{quantity}</span><button onClick={() => setQuantity(quantity + 1)} className="w-9 h-9 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-100"><Plus size={18} /></button></div>
                 <div className="text-right"><div className="text-xs text-gray-500">Tạm tính</div><div className="font-bold text-xl text-green-600">{currentItemTotal?.usd}</div></div>
              </div>
              <button onClick={handleAddToCart} className="w-full bg-green-600 text-white py-3.5 rounded-xl font-bold shadow-lg shadow-green-200 hover:bg-green-700 active:scale-[0.98] transition-all">Thêm vào giỏ hàng</button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Cart Modal */}
      {isCartOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setIsCartOpen(false)}></div>
          <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-left">
            <div className="p-4 border-b flex justify-between items-center bg-gray-50">
               <h2 className="font-bold text-lg flex items-center gap-2"><ShoppingCart /> Giỏ hàng ({cart.length})</h2><button onClick={() => setIsCartOpen(false)} className="p-2 hover:bg-gray-200 rounded-full"><X size={20}/></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-24">
              {cart.length === 0 ? (<div className="text-center py-20 text-gray-400 flex flex-col items-center"><ShoppingCart size={64} className="mb-4 opacity-20"/><p>Giỏ hàng đang trống</p><button onClick={() => setIsCartOpen(false)} className="mt-4 text-green-600 font-bold hover:underline">Quay lại chọn món</button></div>) : (cart.map(item => (<div key={item.cartId} className="flex gap-3 border-b pb-4 last:border-0 animate-fade-in"><img src={item.image} className="w-16 h-16 rounded-lg object-cover border" alt="" /><div className="flex-1"><div className="flex justify-between items-start"><h4 className="font-bold text-gray-800 text-sm line-clamp-1">{item.name}</h4><button onClick={() => removeFromCart(item.cartId)} className="text-gray-400 hover:text-red-500"><X size={16}/></button></div>{item.selectedToppings.length > 0 && (<p className="text-xs text-gray-500 line-clamp-1">+ {item.selectedToppings.map(t => t.name).join(', ')}</p>)}{item.note && <p className="text-xs text-green-600 italic">"{item.note}"</p>}<div className="flex justify-between items-end mt-2"><span className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-600 font-bold">x{item.quantity}</span><span className="font-bold text-sm text-gray-900">${((item.price + item.selectedToppings.reduce((a,b)=>a+b.price, 0)) * item.quantity).toFixed(2)}</span></div></div></div>)))}
              {cart.length > 0 && (<div className="bg-gray-50 p-4 rounded-xl border space-y-3 mt-4"><h3 className="font-bold text-sm text-gray-700 flex items-center gap-2"><MapPin size={16}/> Thông tin giao hàng</h3><input type="text" placeholder="Tên của bạn (*)" className="w-full border border-gray-300 rounded-lg p-2 text-sm outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 bg-white" value={customerName} onChange={(e) => setCustomerName(e.target.value)}/><div className="flex gap-2"><select className="border border-gray-300 rounded-lg p-2 text-sm outline-none bg-white w-1/3" value={contactMethod} onChange={(e) => setContactMethod(e.target.value as ContactMethod)}>{CONTACT_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}</select><input type="text" placeholder="Số ĐT / Username (*)" className="flex-1 border border-gray-300 rounded-lg p-2 text-sm outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 bg-white" value={contactValue} onChange={(e) => setContactValue(e.target.value)}/></div><input type="text" placeholder="Địa chỉ / Số bàn (Tùy chọn)" className="w-full border border-gray-300 rounded-lg p-2 text-sm outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500 bg-white" value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)}/></div>)}
            </div>
            {cart.length > 0 && (<div className="p-4 bg-white border-t shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] z-10"><div className="flex justify-between items-center mb-3"><span className="text-gray-500">Tổng thanh toán</span><span className="text-2xl font-bold text-green-600">{totalPrice.usd}</span></div><div className="flex justify-between text-xs text-gray-400 mb-3"><span>{totalPrice.khr}</span><span>{totalPrice.vnd}</span></div><button onClick={handleCheckout} disabled={isSubmitting} className="w-full bg-green-600 text-white py-3.5 rounded-xl font-bold shadow-lg shadow-green-200 hover:bg-green-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:bg-gray-400">{isSubmitting ? <Loader2 className="animate-spin" /> : <CheckCircle />}{isSubmitting ? 'Đang xử lý...' : 'Xác nhận đặt hàng'}</button></div>)}
          </div>
        </div>
      )}

      {/* 7. Sticky Bottom Bar */}
      {!isCartOpen && cart.length > 0 && (<div className="fixed bottom-0 left-0 w-full bg-white border-t shadow-[0_-5px_15px_rgba(0,0,0,0.1)] p-4 z-40 animate-slide-up flex items-center justify-between pb-8 md:pb-4"><div className="flex flex-col cursor-pointer" onClick={() => setIsCartOpen(true)}><div className="text-xs text-gray-500 flex items-center gap-1"><div className="w-5 h-5 bg-green-100 text-green-600 rounded-full flex items-center justify-center font-bold text-[10px]">{cart.length}</div>món trong giỏ</div><div className="text-xl font-bold text-gray-900">{totalPrice.usd}</div></div><button onClick={() => setIsCartOpen(true)} className="bg-green-600 text-white px-8 py-3 rounded-lg font-bold shadow-lg shadow-green-200 hover:bg-green-700 active:scale-95 transition-all">Giao hàng</button></div>)}

      {/* 8. Floating Action Buttons */}
      <div className="fixed bottom-24 right-4 flex flex-col gap-3 z-30 pointer-events-none">
        <div className="pointer-events-auto flex flex-col gap-3">
            {showScrollTop && (<button onClick={scrollToTop} className="w-10 h-10 bg-white text-gray-600 rounded-full shadow-lg flex items-center justify-center border border-gray-200"><ArrowUp size={20} /></button>)}
            <button onClick={() => setIsContactOpen(true)} className="w-12 h-12 bg-white text-green-600 rounded-full shadow-lg flex items-center justify-center border border-gray-100 active:scale-90"><Phone size={24} /></button>
        </div>
      </div>

      {/* 9. Contact Modal */}
      {isContactOpen && (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4" onClick={() => setIsContactOpen(false)}>
           <div className="bg-white rounded-2xl w-full max-w-sm p-6 animate-scale-up shadow-2xl" onClick={e => e.stopPropagation()}>
              <div className="text-center mb-6"><h3 className="text-xl font-bold text-gray-800">Liên hệ hỗ trợ</h3><p className="text-gray-500 text-sm mt-1">Chúng tôi luôn sẵn sàng hỗ trợ bạn</p></div>
              <div className="space-y-3">{config.contactLinks.filter(l => l.isActive).map(link => (<a key={link.id} href={link.value} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 p-3 rounded-xl border hover:bg-gray-50 transition-colors"><div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center shrink-0">{link.platform === 'Facebook' && <Facebook size={20} className="text-blue-600"/>}{link.platform === 'Zalo' && <MessageCircle size={20} className="text-blue-500"/>}{link.platform === 'Telegram' && <Send size={20} className="text-sky-500"/>}{link.platform === 'Hotline' && <Phone size={20} className="text-red-500"/>}{link.platform === 'WeChat' && <MessageCircle size={20} className="text-green-600"/>}</div><div><div className="font-bold text-gray-800">{link.label}</div><div className="text-xs text-gray-500">{link.value.replace('https://', '').replace('tel:', '')}</div></div></a>))}</div>
              <button onClick={() => setIsContactOpen(false)} className="mt-6 w-full py-2 text-gray-500 hover:bg-gray-100 rounded-lg">Đóng</button>
           </div>
        </div>
      )}

      {/* 10. Order Lookup Modal (IMPROVED Z-INDEX 100) */}
      {isOrderLookupOpen && (
        <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4" onClick={closeLookupModal}>
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 animate-scale-up shadow-2xl my-8 relative" onClick={e => e.stopPropagation()}>
             <button onClick={closeLookupModal} className="absolute top-4 right-4 text-gray-500 hover:text-black p-2 bg-gray-100 rounded-full"><X size={20}/></button>
             <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-gray-900"><FileText size={20}/> Tra cứu đơn hàng</h3>
             <form onSubmit={handleOrderLookup} className="relative mb-6">
               <input type="text" placeholder="Nhập 4 số cuối mã đơn" className="w-full border border-gray-300 rounded-lg p-3 pr-10 outline-none focus:ring-2 focus:ring-green-500 uppercase font-mono text-black" value={orderLookupId} onChange={(e) => setOrderLookupId(e.target.value)} autoFocus />
               <button type="submit" className="absolute right-2 top-2 p-1 bg-green-100 text-green-600 rounded hover:bg-green-200"><Search size={20} /></button>
             </form>

             {foundOrder && (
               <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                 {/* Visual Status Timeline */}
                 <div className="flex justify-between items-center px-2 relative mb-6">
                    <div className="absolute top-1/2 left-0 w-full h-1 bg-gray-200 -z-10 -translate-y-1/2 rounded"></div>
                    <div className="absolute top-1/2 left-0 h-1 bg-green-500 -z-10 -translate-y-1/2 rounded transition-all duration-500" style={{ width: `${((getStatusStep(foundOrder.status) - 1) / 3) * 100}%` }}></div>
                    {[OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.COMPLETED].map((step, idx) => {
                       const currentStep = getStatusStep(foundOrder.status);
                       const isActive = (idx + 1) <= currentStep;
                       let Icon = Clock;
                       if (step === OrderStatus.CONFIRMED) Icon = CheckCircle;
                       if (step === OrderStatus.PREPARING) Icon = ChefHat;
                       if (step === OrderStatus.COMPLETED) Icon = PackageCheck;
                       return (
                         <div key={step} className={`flex flex-col items-center gap-1 ${isActive ? 'text-green-600' : 'text-gray-300'}`}>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 bg-white transition-all ${isActive ? 'border-green-500 text-green-600 scale-110' : 'border-gray-200'}`}><Icon size={14} /></div>
                         </div>
                       );
                    })}
                 </div>
                 
                 <div className="text-center font-bold text-green-600 text-sm animate-pulse mb-2">
                   {foundOrder.status === OrderStatus.PENDING && "Đang chờ nhà hàng xác nhận..."}
                   {foundOrder.status === OrderStatus.CONFIRMED && "Đơn hàng đã được xác nhận!"}
                   {foundOrder.status === OrderStatus.PREPARING && "Bếp đang chế biến món ăn..."}
                   {foundOrder.status === OrderStatus.COMPLETED && "Đơn hàng đã hoàn tất!"}
                   {foundOrder.status === OrderStatus.CANCELLED && "Đơn hàng đã bị hủy"}
                 </div>

                 {/* Receipt View Mode */}
                 <div className="bg-gray-100 p-2 rounded-lg border border-gray-200">
                    <Receipt order={foundOrder} mode="view" />
                 </div>
               </div>
             )}
             
             <button onClick={closeLookupModal} className="w-full py-3 mt-4 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg font-bold transition-colors">Đóng cửa sổ</button>
          </div>
        </div>
      )}
      
      {/* 11. Status Bar */}
      <div className={`fixed bottom-0 left-0 w-full bg-white border-t py-1 px-4 text-[10px] text-gray-400 flex justify-between items-center z-20 ${cart.length > 0 ? 'mb-[80px] md:mb-[72px] border-none bg-transparent' : ''}`}><span>v1.0.6</span><span className={`flex items-center gap-1 ${isOnline ? 'text-green-500' : 'text-orange-500'}`}>{isOnline ? <Cloud size={10} /> : <CloudOff size={10} />}{isOnline ? 'Online' : 'Offline'}</span></div>
    </div>
  );
};

export default CustomerView;