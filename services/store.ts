import { useState, useEffect } from 'react';
import { Product, Order, OrderStatus, Category, SystemConfig } from '../types';
import { INITIAL_PRODUCTS, INITIAL_CATEGORIES, DEFAULT_CONFIG, FIREBASE_CONFIG } from '../constants';
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, onValue, push, update, query, limitToLast, orderByChild } from 'firebase/database';

const STORAGE_KEYS = {
  PRODUCTS: 'app_products',
  ORDERS: 'app_orders',
  CATEGORIES: 'app_categories',
  CONFIG: 'app_config',
};

// Custom Event for Offline Real-time Simulation
const APP_UPDATE_EVENT = 'app_data_update';

// Initialize Firebase if Config is Present
let db: any = null;
if (FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.databaseURL) {
  try {
    const app = initializeApp(FIREBASE_CONFIG);
    db = getDatabase(app);
    console.log("🔥 Firebase initialized. Mode: ONLINE");
  } catch (e) {
    console.error("Firebase init failed:", e);
  }
} else {
  console.log("⚠️ No Firebase Config. Mode: OFFLINE (LocalStorage only)");
}

export const useStore = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [config, setConfig] = useState<SystemConfig>(DEFAULT_CONFIG);
  const [isOnline, setIsOnline] = useState(!!db);

  // --- DATA LOADING & SYNC ---
  useEffect(() => {
    if (db) {
      // --- ONLINE MODE (FIREBASE) ---
      
      // 1. Products
      const productsRef = ref(db, 'products');
      const unsubProducts = onValue(productsRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          setProducts(Object.values(data));
        } else {
          // Initialize DB with Defaults if empty
          set(ref(db, 'products'), INITIAL_PRODUCTS.reduce((acc: any, p) => { acc[p.id] = p; return acc; }, {}));
        }
      });

      // 2. Orders - OPTIMIZED: Only load last 100 orders to prevent client lag
      const ordersRef = ref(db, 'orders');
      const recentOrdersQuery = query(ordersRef, orderByChild('createdAt'), limitToLast(100));
      
      const unsubOrders = onValue(recentOrdersQuery, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          // Convert object to array and sort by time descending
          const ordersArray = Object.values(data) as Order[];
          setOrders(ordersArray.sort((a, b) => b.createdAt - a.createdAt));
        } else {
          setOrders([]);
        }
      });

      // 3. Categories
      const categoriesRef = ref(db, 'categories');
      const unsubCategories = onValue(categoriesRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          setCategories(Object.values(data));
        } else {
          set(ref(db, 'categories'), INITIAL_CATEGORIES.reduce((acc: any, c) => { acc[c.id] = c; return acc; }, {}));
        }
      });

      // 4. Config
      const configRef = ref(db, 'config');
      const unsubConfig = onValue(configRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          setConfig(data);
        } else {
           set(ref(db, 'config'), DEFAULT_CONFIG);
        }
      });

      return () => {
        unsubProducts();
        unsubOrders();
        unsubCategories();
        unsubConfig();
      };

    } else {
      // --- OFFLINE MODE (LOCALSTORAGE) ---
      const loadData = () => {
        const storedProducts = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
        const storedOrders = localStorage.getItem(STORAGE_KEYS.ORDERS);
        const storedCategories = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
        const storedConfig = localStorage.getItem(STORAGE_KEYS.CONFIG);

        setProducts(storedProducts ? JSON.parse(storedProducts) : INITIAL_PRODUCTS);
        setOrders(storedOrders ? JSON.parse(storedOrders) : []);
        setCategories(storedCategories ? JSON.parse(storedCategories) : INITIAL_CATEGORIES);
        setConfig(storedConfig ? JSON.parse(storedConfig) : DEFAULT_CONFIG);

        // First run initialization
        if (!storedProducts) localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));
        if (!storedCategories) localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(INITIAL_CATEGORIES));
        if (!storedConfig) localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(DEFAULT_CONFIG));
      };

      loadData();
      const handleStorageChange = () => loadData();
      window.addEventListener(APP_UPDATE_EVENT, handleStorageChange);
      window.addEventListener('storage', handleStorageChange);
      const intervalId = setInterval(handleStorageChange, 2000);
      
      return () => {
        window.removeEventListener(APP_UPDATE_EVENT, handleStorageChange);
        window.removeEventListener('storage', handleStorageChange);
        clearInterval(intervalId);
      };
    }
  }, []);

  const dispatchUpdate = () => {
    if (!db) window.dispatchEvent(new Event(APP_UPDATE_EVENT));
  };

  // --- ACTIONS (Dual Mode) ---

  // ORDERS
  // Changed to async to support UI Loading state
  const addOrder = async (order: Order) => {
    if (db) {
      // SOLUTION 1: ID COLLISION PREVENTION
      // Use push() to generate a unique key server-side based on timestamp
      const newOrderRef = push(ref(db, 'orders'));
      const generatedId = newOrderRef.key;
      
      // Update the order object with the Server ID
      const finalOrder = { ...order, id: generatedId as string };
      
      await set(newOrderRef, finalOrder);
      return finalOrder; // Return for UI to use
    } else {
      const newOrders = [order, ...orders];
      setOrders(newOrders);
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(newOrders));
      dispatchUpdate();
      return order;
    }
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus) => {
    if (db) {
      update(ref(db, `orders/${orderId}`), { status });
    } else {
      const newOrders = orders.map(o => o.id === orderId ? { ...o, status } : o);
      setOrders(newOrders);
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(newOrders));
      dispatchUpdate();
    }
  };

  const updateOrder = (updatedOrder: Order) => {
    if (db) {
      set(ref(db, `orders/${updatedOrder.id}`), updatedOrder);
    } else {
      const newOrders = orders.map(o => o.id === updatedOrder.id ? updatedOrder : o);
      setOrders(newOrders);
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(newOrders));
      dispatchUpdate();
    }
  };

  const cancelOrder = (orderId: string, reason: string) => {
    if (db) {
      update(ref(db, `orders/${orderId}`), { status: OrderStatus.CANCELLED, cancelReason: reason });
    } else {
      const newOrders = orders.map(o => o.id === orderId ? { ...o, status: OrderStatus.CANCELLED, cancelReason: reason } : o);
      setOrders(newOrders);
      localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(newOrders));
      dispatchUpdate();
    }
  };

  // PRODUCTS
  const addProduct = (product: Product) => {
    if (db) {
      // Use ID from product or generate new if needed, but products usually have managed IDs
      const safeId = product.id || push(ref(db, 'products')).key as string;
      set(ref(db, `products/${safeId}`), { ...product, id: safeId });
    } else {
      const newProducts = [...products, product];
      setProducts(newProducts);
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(newProducts));
      dispatchUpdate();
    }
  };

  const updateProduct = (product: Product) => {
    if (db) {
      set(ref(db, `products/${product.id}`), product);
    } else {
      const newProducts = products.map(p => p.id === product.id ? product : p);
      setProducts(newProducts);
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(newProducts));
      dispatchUpdate();
    }
  };

  const deleteProduct = (id: string) => {
    if (db) {
      set(ref(db, `products/${id}`), null);
    } else {
      const newProducts = products.filter(p => p.id !== id);
      setProducts(newProducts);
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(newProducts));
      dispatchUpdate();
    }
  };

  // CATEGORIES
  const addCategory = (name: string) => {
    if (db) {
       const newRef = push(ref(db, 'categories'));
       const newCategory = { id: newRef.key as string, name };
       set(newRef, newCategory);
    } else {
      const newId = Math.random().toString(36).substr(2, 9);
      const newCategory = { id: newId, name };
      const newCategories = [...categories, newCategory];
      setCategories(newCategories);
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(newCategories));
      dispatchUpdate();
    }
  };

  const updateCategory = (id: string, name: string) => {
    if (db) {
      update(ref(db, `categories/${id}`), { name });
    } else {
      const newCategories = categories.map(c => c.id === id ? { ...c, name } : c);
      setCategories(newCategories);
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(newCategories));
      dispatchUpdate();
    }
  };

  const deleteCategory = (id: string) => {
    if (db) {
      set(ref(db, `categories/${id}`), null);
    } else {
      const newCategories = categories.filter(c => c.id !== id);
      setCategories(newCategories);
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(newCategories));
      dispatchUpdate();
    }
  };

  // CONFIG
  const updateConfig = (newConfig: SystemConfig) => {
    if (db) {
      set(ref(db, 'config'), newConfig);
    } else {
      setConfig(newConfig);
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(newConfig));
      dispatchUpdate();
    }
  };

  const formatPrice = (usdPrice: number) => {
    const khr = Math.round(usdPrice * config.exchangeRateKHR / 100) * 100;
    const vnd = Math.round(usdPrice * config.exchangeRateVND / 1000) * 1000;
    return {
      usd: `$${usdPrice.toFixed(2)}`,
      khr: `${khr.toLocaleString()}៛`,
      vnd: `${vnd.toLocaleString()}₫`,
      full: `$${usdPrice.toFixed(2)} / ${khr.toLocaleString()}៛ / ${vnd.toLocaleString()}₫`
    };
  };

  return {
    isOnline,
    products,
    orders,
    categories,
    config,
    addOrder,
    updateOrderStatus,
    updateOrder,
    cancelOrder,
    addProduct,
    updateProduct,
    deleteProduct,
    addCategory,
    updateCategory,
    deleteCategory,
    updateConfig,
    formatPrice
  };
};