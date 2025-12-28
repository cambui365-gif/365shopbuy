import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../services/store';
import { Product, OrderStatus, Category, Topping, SystemConfig, ContactLink, Order, CartItem, ContactMethod } from '../types';
import { CONTACT_OPTIONS } from '../constants';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Plus, Trash2, Edit2, Save, X, DollarSign, ShoppingBag, Layers, Coffee, Settings, Image as ImageIcon, Bell, Globe, Facebook, MessageCircle, Phone, Send, Search, FileText, ChefHat, Printer, MinusCircle, PlusCircle, Store, MapPin, Volume2, VolumeX } from 'lucide-react';
import Receipt from '../components/Receipt';

// VALID DING SOUND
const NOTIFICATION_SOUND = "data:audio/mp3;base64,//uQRAAAAWMSLwUIYAAsYkXgoQwAEaYLWfkWgAI0wWs/ItAAAGDgYtAgAyN+QWaAAihwMWm4G8QQRDiMcCBcH3Cc+CDv/7c1/0z83ghO3scTuRZkS5Ea07Fhdh1U/MJAAAGkAVjlfL+aLEjPO6CtDQLYLsNBWKyGhVidHWyumFHQWOk8JCLCsKMBkIiIKLfvoVOporK6kX/scFCwQCA1HY0IABnLPBj6QDlKK5C8kSQaC4yFK2At3Rn+b/gK7rzLxfp50IfQAAmUbz/0lckHe/rgSVKBApYaJoirr/9R2fvmfus9+k/vn/t3/3//7/6/7/+7/+9/4b99/9///+5/9//+/3//9/7//9////";

const AdminView: React.FC = () => {
  const { 
    products, orders, categories, config,
    addProduct, updateProduct, deleteProduct,
    addCategory, updateCategory, deleteCategory,
    updateConfig, formatPrice, updateOrder
  } = useStore();

  const [activeTab, setActiveTab] = useState<'products' | 'stats' | 'categories' | 'settings' | 'orders'>('stats');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productToppings, setProductToppings] = useState<Topping[]>([]);
  const [newToppingName, setNewToppingName] = useState('');
  const [newToppingPrice, setNewToppingPrice] = useState('');
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [catNameInput, setCatNameInput] = useState('');
  const [tempConfig, setTempConfig] = useState<SystemConfig>(config);
  const [orderSearchTerm, setOrderSearchTerm] = useState('');
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [productToAddId, setProductToAddId] = useState('');
  const [printingOrder, setPrintingOrder] = useState<Order | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const prevOrdersLength = useRef(orders.length);

  useEffect(() => {
    audioRef.current = new Audio(NOTIFICATION_SOUND);
  }, []);

  // Sound Logic
  useEffect(() => {
    if (orders.length > prevOrdersLength.current) {
      if (orders[0]?.status === OrderStatus.PENDING && soundEnabled && audioRef.current) {
         audioRef.current.play().catch(e => console.log("Blocked", e));
      }
    }
    prevOrdersLength.current = orders.length;
  }, [orders, soundEnabled]);

  const toggleSound = () => {
    const newState = !soundEnabled;
    setSoundEnabled(newState);
    if (newState && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(console.error);
    }
  };

  useEffect(() => { setTempConfig(config); }, [config]);
  
  useEffect(() => {
    if (editingProduct) setProductToppings(editingProduct.toppings || []);
    else setProductToppings([]);
  }, [editingProduct, isProductModalOpen]);

  // Calculations
  const totalRevenue = orders.filter(o => o.status !== OrderStatus.CANCELLED).reduce((sum, o) => sum + o.totalAmount, 0);
  const completedOrders = orders.filter(o => o.status === OrderStatus.COMPLETED).length;
  const revenueByDate = orders.reduce((acc: any[], order) => {
    const date = new Date(order.createdAt).toLocaleDateString('vi-VN');
    const existing = acc.find(item => item.date === date);
    if (existing) existing.amount += order.totalAmount;
    else acc.push({ date, amount: order.totalAmount });
    return acc;
  }, []).slice(-7);

  const filteredOrders = orders.filter(o => 
    o.id.toLowerCase().includes(orderSearchTerm.toLowerCase()) ||
    o.customerName?.toLowerCase().includes(orderSearchTerm.toLowerCase()) ||
    o.contactValue.includes(orderSearchTerm)
  );

  // Print Handler
  const handlePrintOrder = (order: Order) => {
    setPrintingOrder(order);
    setTimeout(() => {
      window.print();
    }, 500);
  };

  // Handlers (Product, Category, Config)
  const handleAddTopping = () => {
    if (!newToppingName.trim() || !newToppingPrice) return;
    setProductToppings([...productToppings, { id: Math.random().toString(36).substr(2, 9), name: newToppingName, price: Number(newToppingPrice) }]);
    setNewToppingName(''); setNewToppingPrice('');
  };
  const removeTopping = (id: string) => setProductToppings(productToppings.filter(t => t.id !== id));
  
  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    const newProduct: Product = {
      id: editingProduct?.id || Math.random().toString(36).substr(2, 9),
      name: formData.get('name') as string,
      description: formData.get('description') as string,
      price: Number(formData.get('price')),
      category: formData.get('category') as string,
      image: formData.get('image') as string || `https://picsum.photos/300/300?random=${Math.random()}`,
      isAvailable: formData.get('isAvailable') === 'on',
      toppings: productToppings
    };
    if (editingProduct) updateProduct(newProduct); else addProduct(newProduct);
    setIsProductModalOpen(false); setEditingProduct(null);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catNameInput.trim()) return;
    if (editingCategory) updateCategory(editingCategory.id, catNameInput); else addCategory(catNameInput);
    setIsCategoryModalOpen(false); setEditingCategory(null); setCatNameInput('');
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    updateConfig(tempConfig);
    alert("Đã lưu cấu hình!");
  };

  const handleContactChange = (idx: number, field: keyof ContactLink, value: any) => {
    const newLinks = [...tempConfig.contactLinks];
    newLinks[idx] = { ...newLinks[idx], [field]: value };
    setTempConfig({ ...tempConfig, contactLinks: newLinks });
  };

  const handleOpenOrderEdit = (order: Order) => {
    setEditingOrder(JSON.parse(JSON.stringify({ ...order, items: order.items || [] })));
    setIsOrderModalOpen(true);
  };

  const handleSaveOrder = () => {
    if (editingOrder) {
      const total = editingOrder.items.reduce((sum, item) => {
         const toppingTotal = (item.selectedToppings || []).reduce((tSum, t) => tSum + t.price, 0);
         return sum + (item.price + toppingTotal) * item.quantity;
      }, 0);
      updateOrder({ ...editingOrder, totalAmount: total });
      setIsOrderModalOpen(false); setEditingOrder(null);
    }
  };

  const handleUpdateItemQuantity = (idx: number, newQty: number) => {
    if (!editingOrder) return;
    const newItems = [...editingOrder.items];
    if (newQty <= 0) newItems.splice(idx, 1); else newItems[idx].quantity = newQty;
    setEditingOrder({ ...editingOrder, items: newItems });
  };

  const handleAddProductToOrder = () => {
    if (!editingOrder || !productToAddId) return;
    const product = products.find(p => p.id === productToAddId);
    if (!product) return;
    setEditingOrder({ ...editingOrder, items: [...editingOrder.items, { ...product, cartId: Math.random().toString(), quantity: 1, selectedToppings: [], note: 'Admin add' }] });
    setProductToAddId('');
  };

  const getStatusColor = (status: OrderStatus) => {
      switch (status) {
        case OrderStatus.PENDING: return 'text-yellow-600 bg-yellow-100';
        case OrderStatus.CONFIRMED: return 'text-blue-600 bg-blue-100';
        case OrderStatus.PREPARING: return 'text-orange-600 bg-orange-100';
        case OrderStatus.COMPLETED: return 'text-green-600 bg-green-100';
        case OrderStatus.CANCELLED: return 'text-red-600 bg-red-100';
        default: return 'text-gray-600 bg-gray-100';
      }
  };

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-screen text-gray-900">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div className="flex items-center gap-4">
           <h1 className="text-3xl font-bold text-gray-800">Quản trị hệ thống</h1>
           <button onClick={toggleSound} className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-bold shadow-sm transition-all ${soundEnabled ? 'bg-green-100 text-green-700 border border-green-300' : 'bg-gray-200 text-gray-500'}`}>
              {soundEnabled ? <Volume2 size={16}/> : <VolumeX size={16}/>}
              {soundEnabled ? 'Chuông: BẬT' : 'Chuông: TẮT'}
           </button>
        </div>
       
        <div className="flex bg-white rounded-lg shadow p-1 w-full md:w-auto overflow-x-auto">
          {['stats', 'orders', 'categories', 'products', 'settings'].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab as any)} className={`flex-1 md:flex-none px-4 py-2 rounded-md transition-colors capitalize ${activeTab === tab ? 'bg-blue-500 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
              {tab === 'stats' ? 'Thống kê' : tab === 'orders' ? 'Đơn hàng' : tab === 'categories' ? 'Danh mục' : tab === 'products' ? 'Sản phẩm' : 'Cấu hình'}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'stats' && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border-l-4 border-green-500">
               <p className="text-gray-500 mb-1">Doanh thu tổng ($)</p>
               <h3 className="text-2xl font-bold">${totalRevenue.toLocaleString()}</h3>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border-l-4 border-blue-500">
               <p className="text-gray-500 mb-1">Đơn hoàn thành</p>
               <h3 className="text-2xl font-bold">{completedOrders}</h3>
            </div>
             <div className="bg-white p-6 rounded-xl shadow-sm border-l-4 border-orange-500">
               <p className="text-gray-500 mb-1">Danh mục món</p>
               <h3 className="text-2xl font-bold">{categories.length}</h3>
            </div>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm h-80">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueByDate}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="date"/><YAxis/><Tooltip/><Bar dataKey="amount" fill="#3b82f6"/></BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="animate-fade-in space-y-4">
          <div className="bg-white p-4 rounded-xl shadow-sm flex items-center gap-2">
            <Search className="text-gray-400" />
            <input type="text" placeholder="Tìm kiếm..." className="flex-1 outline-none" value={orderSearchTerm} onChange={(e) => setOrderSearchTerm(e.target.value)}/>
          </div>
          <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-200">
            <table className="w-full text-left">
              <thead className="bg-gray-100 border-b"><tr><th className="p-4">Mã</th><th className="p-4">Ngày</th><th className="p-4">Khách</th><th className="p-4">Trạng thái</th><th className="p-4 text-right">Tổng</th><th className="p-4"></th></tr></thead>
              <tbody>
                {filteredOrders.map(order => (
                  <tr key={order.id} className="border-b hover:bg-gray-50">
                    <td className="p-4 font-mono">#{order.id.slice(-4).toUpperCase()}</td>
                    <td className="p-4 text-sm">{new Date(order.createdAt).toLocaleString('vi-VN')}</td>
                    <td className="p-4 font-medium">{order.customerName}<div className="text-xs font-normal text-gray-500">{order.contactValue}</div></td>
                    <td className="p-4"><span className={`px-2 py-1 rounded text-xs font-bold ${getStatusColor(order.status)}`}>{order.status}</span></td>
                    <td className="p-4 text-right font-bold">{formatPrice(order.totalAmount).usd}</td>
                    <td className="p-4 text-right"><button onClick={() => handleOpenOrderEdit(order)} className="text-blue-600 hover:bg-blue-100 p-2 rounded"><Edit2 size={18}/></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'categories' && (
        <div className="animate-fade-in">
           <button onClick={() => { setEditingCategory(null); setCatNameInput(''); setIsCategoryModalOpen(true); }} className="mb-4 bg-orange-500 text-white px-4 py-2 rounded-lg flex gap-2"><Plus size={20}/> Thêm danh mục</button>
           <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden max-w-2xl">
              <table className="w-full text-left">
                <thead className="bg-gray-100 border-b"><tr><th className="p-4">Tên</th><th className="p-4 text-center">Số lượng</th><th className="p-4 text-right"></th></tr></thead>
                <tbody>
                  {categories.map(c => (
                    <tr key={c.id} className="border-b hover:bg-gray-50"><td className="p-4 font-medium">{c.name}</td><td className="p-4 text-center">{products.filter(p=>p.category===c.name).length}</td><td className="p-4 text-right"><div className="flex justify-end gap-2"><button onClick={() => {setEditingCategory(c); setCatNameInput(c.name); setIsCategoryModalOpen(true)}} className="text-blue-600 p-2"><Edit2 size={18}/></button><button onClick={() => {if(confirm('Xóa?')) deleteCategory(c.id)}} className="text-red-600 p-2"><Trash2 size={18}/></button></div></td></tr>
                  ))}
                </tbody>
              </table>
           </div>
        </div>
      )}

      {activeTab === 'products' && (
        <div className="animate-fade-in">
          <button onClick={() => { setEditingProduct(null); setIsProductModalOpen(true); }} className="mb-4 bg-green-500 text-white px-4 py-2 rounded-lg flex gap-2"><Plus size={20}/> Thêm món mới</button>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
             <table className="w-full text-left">
               <thead className="bg-gray-100 border-b"><tr><th className="p-4">Hình</th><th className="p-4">Tên</th><th className="p-4">Giá</th><th className="p-4">Danh mục</th><th className="p-4">TT</th><th className="p-4 text-right"></th></tr></thead>
               <tbody>
                 {products.map(p => (
                   <tr key={p.id} className="border-b hover:bg-gray-50">
                     <td className="p-4"><img src={p.image} className="w-10 h-10 rounded object-cover border"/></td>
                     <td className="p-4 font-medium">{p.name}</td>
                     <td className="p-4">${p.price}</td>
                     <td className="p-4"><span className="bg-gray-100 px-2 py-1 rounded text-sm border">{p.category}</span></td>
                     <td className="p-4"><span className={`text-xs font-bold px-2 py-1 rounded ${p.isAvailable?'bg-green-100 text-green-700':'bg-red-100 text-red-700'}`}>{p.isAvailable?'Bán':'Hết'}</span></td>
                     <td className="p-4 text-right"><div className="flex justify-end gap-2"><button onClick={() => {setEditingProduct(p); setIsProductModalOpen(true)}} className="text-blue-600 p-2"><Edit2 size={18}/></button><button onClick={() => {if(confirm('Xóa?')) deleteProduct(p.id)}} className="text-red-600 p-2"><Trash2 size={18}/></button></div></td>
                   </tr>
                 ))}
               </tbody>
             </table>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="animate-fade-in grid grid-cols-1 md:grid-cols-2 gap-6">
           <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
             <h2 className="font-bold text-xl mb-4 flex gap-2 items-center"><Settings/> Cấu hình Hệ thống</h2>
             <form onSubmit={handleSaveConfig} className="space-y-4">
                <div className="bg-blue-50 p-4 rounded-lg space-y-3">
                  <input value={tempConfig.storeName} onChange={e=>setTempConfig({...tempConfig, storeName: e.target.value})} className="w-full border p-2 rounded" placeholder="Tên quán" />
                  <input value={tempConfig.storeAddress} onChange={e=>setTempConfig({...tempConfig, storeAddress: e.target.value})} className="w-full border p-2 rounded" placeholder="Địa chỉ" />
                  <input value={tempConfig.storePhone} onChange={e=>setTempConfig({...tempConfig, storePhone: e.target.value})} className="w-full border p-2 rounded" placeholder="Hotline" />
                </div>
                <div className="flex gap-4">
                  <input type="number" value={tempConfig.exchangeRateKHR} onChange={e=>setTempConfig({...tempConfig, exchangeRateKHR: Number(e.target.value)})} className="w-full border p-2 rounded" placeholder="Tỷ giá KHR" />
                  <input type="number" value={tempConfig.exchangeRateVND} onChange={e=>setTempConfig({...tempConfig, exchangeRateVND: Number(e.target.value)})} className="w-full border p-2 rounded" placeholder="Tỷ giá VND" />
                </div>
                <textarea value={tempConfig.notificationText} onChange={e=>setTempConfig({...tempConfig, notificationText: e.target.value})} className="w-full border p-2 rounded h-20" placeholder="Thông báo khách..." />
                <button className="w-full bg-blue-600 text-white py-2 rounded font-bold">Lưu Cấu Hình</button>
             </form>
           </div>
           <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-200">
             <h2 className="font-bold text-xl mb-4 flex gap-2 items-center"><Globe/> Liên hệ Footer</h2>
             <div className="space-y-3">
               {tempConfig.contactLinks.map((l, idx) => (
                 <div key={l.id} className="flex gap-2 items-center bg-gray-50 p-2 rounded border">
                    <span className="font-bold text-sm w-20">{l.platform}</span>
                    <input value={l.label} onChange={e=>handleContactChange(idx,'label',e.target.value)} className="w-1/3 border p-1 rounded text-sm"/>
                    <input value={l.value} onChange={e=>handleContactChange(idx,'value',e.target.value)} className="flex-1 border p-1 rounded text-sm"/>
                    <input type="checkbox" checked={l.isActive} onChange={e=>handleContactChange(idx,'isActive',e.target.checked)}/>
                 </div>
               ))}
             </div>
           </div>
        </div>
      )}

      {/* MODALS */}
      {isProductModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
              <h3 className="font-bold text-lg mb-4">{editingProduct?'Sửa':'Thêm'} Món</h3>
              <form onSubmit={handleSaveProduct} className="space-y-3">
                 <input name="name" defaultValue={editingProduct?.name} className="w-full border p-2 rounded" placeholder="Tên món" required/>
                 <div className="flex gap-2"><input name="price" type="number" step="0.01" defaultValue={editingProduct?.price} className="w-full border p-2 rounded" placeholder="Giá $"/><select name="category" defaultValue={editingProduct?.category} className="w-full border p-2 rounded">{categories.map(c=><option key={c.id} value={c.name}>{c.name}</option>)}</select></div>
                 <textarea name="description" defaultValue={editingProduct?.description} className="w-full border p-2 rounded" placeholder="Mô tả"/>
                 <input name="image" defaultValue={editingProduct?.image} className="w-full border p-2 rounded" placeholder="URL Ảnh"/>
                 
                 <div className="border-t pt-2">
                    <div className="text-sm font-bold mb-2">Topping:</div>
                    <div className="flex gap-2 mb-2"><input value={newToppingName} onChange={e=>setNewToppingName(e.target.value)} className="flex-1 border p-1 rounded" placeholder="Tên"/><input value={newToppingPrice} onChange={e=>setNewToppingPrice(e.target.value)} type="number" className="w-20 border p-1 rounded" placeholder="$"/><button type="button" onClick={handleAddTopping} className="bg-gray-800 text-white px-2 rounded">+</button></div>
                    <div className="flex flex-wrap gap-2">{productToppings.map(t=><span key={t.id} onClick={()=>removeTopping(t.id)} className="bg-gray-100 border px-2 py-1 rounded text-xs cursor-pointer hover:bg-red-50">{t.name} (+${t.price}) ✕</span>)}</div>
                 </div>
                 <div className="flex gap-2 items-center"><input type="checkbox" name="isAvailable" defaultChecked={editingProduct?.isAvailable??true} id="av"/><label htmlFor="av">Đang bán</label></div>
                 <div className="flex gap-2 pt-2"><button type="button" onClick={()=>setIsProductModalOpen(false)} className="flex-1 bg-gray-200 py-2 rounded">Hủy</button><button className="flex-1 bg-blue-600 text-white py-2 rounded">Lưu</button></div>
              </form>
           </div>
        </div>
      )}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
           <form onSubmit={handleSaveCategory} className="bg-white rounded-xl w-full max-w-sm p-6 space-y-4">
              <h3 className="font-bold text-lg">Danh mục</h3>
              <input value={catNameInput} onChange={e=>setCatNameInput(e.target.value)} className="w-full border p-2 rounded" autoFocus required/>
              <div className="flex gap-2"><button type="button" onClick={()=>setIsCategoryModalOpen(false)} className="flex-1 bg-gray-200 py-2 rounded">Hủy</button><button className="flex-1 bg-orange-600 text-white py-2 rounded">Lưu</button></div>
           </form>
        </div>
      )}
      {isOrderModalOpen && editingOrder && (
         <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-xl w-full max-w-3xl p-6 max-h-[90vh] overflow-y-auto">
             <div className="flex justify-between mb-4"><h3 className="font-bold text-lg">Sửa Đơn #{editingOrder.id.slice(-4)}</h3><div className="flex gap-2"><button onClick={()=>handlePrintOrder(editingOrder)} className="bg-gray-200 px-3 rounded"><Printer size={16}/></button><button onClick={()=>setIsOrderModalOpen(false)}><X/></button></div></div>
             <div className="space-y-4">
               <div className="grid grid-cols-2 gap-4 bg-blue-50 p-4 rounded">
                 <input value={editingOrder.customerName} onChange={e=>setEditingOrder({...editingOrder, customerName:e.target.value})} className="border p-2 rounded" placeholder="Tên khách"/>
                 <input value={editingOrder.contactValue} onChange={e=>setEditingOrder({...editingOrder, contactValue:e.target.value})} className="border p-2 rounded" placeholder="Liên hệ"/>
                 <textarea value={editingOrder.deliveryAddress||''} onChange={e=>setEditingOrder({...editingOrder, deliveryAddress:e.target.value})} className="col-span-2 border p-2 rounded" placeholder="Địa chỉ"/>
               </div>
               <table className="w-full text-sm">
                 <thead className="bg-gray-100"><tr><th className="p-2">Món</th><th className="p-2">SL</th><th className="p-2">Giá</th><th className="p-2"></th></tr></thead>
                 <tbody>
                   {editingOrder.items.map((it, idx)=>(
                     <tr key={idx} className="border-b"><td className="p-2">{it.name} <span className="text-xs text-gray-500">{it.selectedToppings.map(t=>t.name).join(', ')}</span></td><td className="p-2"><input type="number" value={it.quantity} onChange={e=>handleUpdateItemQuantity(idx, Number(e.target.value))} className="w-12 border text-center"/></td><td className="p-2">${it.price}</td><td className="p-2 text-red-500 cursor-pointer" onClick={()=>handleUpdateItemQuantity(idx,0)}>✕</td></tr>
                   ))}
                 </tbody>
               </table>
               <div className="flex gap-2 pt-2 border-t">
                  <select className="flex-1 border p-2 rounded" onChange={e=>setProductToAddId(e.target.value)} value={productToAddId}><option value="">-- Thêm món --</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
                  <button type="button" onClick={handleAddProductToOrder} className="bg-green-600 text-white px-4 rounded">Thêm</button>
               </div>
               <button onClick={handleSaveOrder} className="w-full bg-blue-600 text-white py-3 rounded font-bold mt-4">Lưu Thay Đổi</button>
             </div>
           </div>
         </div>
      )}

      {/* RECEIPT COMPONENT */}
      <Receipt order={printingOrder} mode="print" />
    </div>
  );
};

export default AdminView;