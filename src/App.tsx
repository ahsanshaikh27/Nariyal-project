import React, { useState, useEffect, createContext, useContext } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Link, 
  useNavigate, 
  useLocation,
  Navigate
} from 'react-router-dom';
import { 
  auth, 
  db, 
  signIn, 
  signOut, 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  addDoc, 
  updateDoc, 
  getDoc,
  setDoc,
  limit,
  doc, 
  serverTimestamp,
  Timestamp
} from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { 
  LayoutDashboard, 
  Store, 
  Truck, 
  Package, 
  BarChart3, 
  Plus, 
  MapPin, 
  Phone, 
  MessageCircle, 
  Navigation,
  LogOut,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Menu,
  X,
  Search,
  Filter
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { format } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ErrorBoundary } from './components/ErrorBoundary';
import { handleFirestoreError, OperationType } from './utils/firestoreErrorHandler';

// --- Utilities ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Contexts ---
const AuthContext = createContext<{
  user: User | null;
  loading: boolean;
} | null>(null);

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

// --- Types ---
interface Shop {
  id: string;
  name: string;
  phone: string;
  address: string;
  latitude: number;
  longitude: number;
  createdAt: Timestamp | null;
}

interface Order {
  id: string;
  shopId: string;
  shopName: string;
  quantity: number;
  price: number;
  status: 'pending' | 'assigned' | 'out_for_delivery' | 'delivered';
  paymentStatus: 'paid' | 'pending' | 'partial';
  paymentMethod?: 'cash' | 'upi';
  deliveryBoy?: string;
  deliveryBoyPhone?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

interface Inventory {
  totalStock: number;
  lowStockThreshold: number;
  lastUpdated: Timestamp | null;
}

interface StockLog {
  id: string;
  change: number;
  reason: string;
  timestamp: Timestamp | null;
}

// --- Components ---

const Navbar = ({ toggleSidebar }: { toggleSidebar: () => void }) => {
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b bg-white/80 px-4 backdrop-blur-md md:px-6">
      <div className="flex items-center gap-4">
        <button onClick={toggleSidebar} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg md:hidden">
          <Menu className="h-6 w-6" />
        </button>
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-600 text-white shadow-lg shadow-green-200">
            <Package className="h-6 w-6" />
          </div>
          <span className="text-xl font-bold tracking-tight text-gray-900">Nariyal<span className="text-green-600">Track</span></span>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="hidden md:flex flex-col items-end">
          <span className="text-sm font-semibold text-gray-900">{user?.displayName}</span>
          <span className="text-xs text-gray-500">{user?.email}</span>
        </div>
        <button 
          onClick={() => signOut()}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
};

const Sidebar = ({ isOpen, close }: { isOpen: boolean; close: () => void }) => {
  const location = useLocation();
  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Shops', path: '/shops', icon: Store },
    { name: 'Orders', path: '/orders', icon: Truck },
    { name: 'Inventory', path: '/inventory', icon: Package },
    { name: 'Reports', path: '/reports', icon: BarChart3 },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm md:hidden" 
          onClick={close}
        />
      )}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 transform border-r bg-white transition-transform duration-300 ease-in-out md:relative md:translate-x-0",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex h-16 items-center justify-between border-b px-6 md:hidden">
          <span className="text-xl font-bold text-gray-900">NariyalTrack</span>
          <button onClick={close} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg">
            <X className="h-6 w-6" />
          </button>
        </div>
        <nav className="flex flex-col gap-1 p-4">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={close}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200",
                  isActive 
                    ? "bg-green-50 text-green-700 shadow-sm shadow-green-100/50" 
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                )}
              >
                <item.icon className={cn("h-5 w-5", isActive ? "text-green-600" : "text-gray-400")} />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
};

// --- Pages ---

const Dashboard = () => {
  const [shops, setShops] = useState<Shop[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [inventory, setInventory] = useState<Inventory | null>(null);

  useEffect(() => {
    const unsubShops = onSnapshot(collection(db, 'shops'), (snap) => {
      setShops(snap.docs.map(d => ({ id: d.id, ...d.data() } as Shop)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'shops'));

    const unsubOrders = onSnapshot(collection(db, 'orders'), (snap) => {
      setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'orders'));

    const unsubInv = onSnapshot(doc(db, 'inventory', 'current'), (snap) => {
      if (snap.exists()) setInventory(snap.data() as Inventory);
    }, (err) => handleFirestoreError(err, OperationType.GET, 'inventory/current'));

    return () => { unsubShops(); unsubOrders(); unsubInv(); };
  }, []);

  const stats = [
    { name: 'Total Orders', value: orders.length, icon: Truck, color: 'bg-blue-500' },
    { name: 'Revenue', value: `₹${orders.reduce((acc, o) => acc + o.price, 0).toLocaleString()}`, icon: BarChart3, color: 'bg-green-500' },
    { name: 'Pending', value: orders.filter(o => o.status === 'pending').length, icon: Clock, color: 'bg-amber-500' },
    { name: 'Stock', value: inventory?.totalStock || 0, icon: Package, color: 'bg-purple-500' },
  ];

  const recentOrders = [...orders].sort((a, b) => {
    const timeA = a.createdAt?.toMillis() || 0;
    const timeB = b.createdAt?.toMillis() || 0;
    return timeB - timeA;
  }).slice(0, 5);

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Dashboard</h1>
        <p className="text-gray-500">Overview of your coconut distribution business.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.name} className="flex flex-col gap-2 rounded-2xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
            <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl text-white", stat.color)}>
              <stat.icon className="h-6 w-6" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">{stat.name}</span>
              <span className="text-xl font-bold text-gray-900">{stat.value}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900">Recent Orders</h2>
            <Link to="/orders" className="text-sm font-medium text-green-600 hover:underline">View all</Link>
          </div>
          <div className="flex flex-col gap-4">
            {recentOrders.length === 0 ? (
              <p className="text-center py-8 text-gray-500">No orders yet.</p>
            ) : (
              recentOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                  <div className="flex flex-col">
                    <span className="font-semibold text-gray-900">{order.shopName}</span>
                    <span className="text-xs text-gray-500">{order.quantity} coconuts • ₹{order.price}</span>
                  </div>
                  <div className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-medium",
                    order.status === 'delivered' ? "bg-green-100 text-green-700" :
                    order.status === 'pending' ? "bg-amber-100 text-amber-700" :
                    "bg-blue-100 text-blue-700"
                  )}>
                    {order.status.replace(/_/g, ' ')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Inventory Status</h2>
          <div className="flex flex-col items-center gap-4">
            <div className="relative flex h-40 w-40 items-center justify-center">
              <svg className="h-full w-full transform -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r="70"
                  fill="transparent"
                  stroke="#f3f4f6"
                  strokeWidth="12"
                />
                <circle
                  cx="80"
                  cy="80"
                  r="70"
                  fill="transparent"
                  stroke={inventory && inventory.totalStock < inventory.lowStockThreshold ? "#ef4444" : "#10b981"}
                  strokeWidth="12"
                  strokeDasharray={440}
                  strokeDashoffset={440 - (440 * Math.min(inventory?.totalStock || 0, 1000)) / 1000}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-3xl font-bold text-gray-900">{inventory?.totalStock || 0}</span>
                <span className="text-xs text-gray-500">In Stock</span>
              </div>
            </div>
            {inventory && inventory.totalStock < inventory.lowStockThreshold && (
              <div className="flex items-center gap-2 rounded-lg bg-red-50 px-4 py-2 text-red-700">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm font-medium">Low stock warning!</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const ShopList = () => {
  const [shops, setShops] = useState<Shop[]>([]);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const q = query(collection(db, 'shops'), orderBy('name'));
    return onSnapshot(q, (snap) => {
      setShops(snap.docs.map(d => ({ id: d.id, ...d.data() } as Shop)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'shops'));
  }, []);

  const filteredShops = shops.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.phone.includes(search)
  );

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Shops</h1>
          <p className="text-gray-500">Manage your coconut distribution network.</p>
        </div>
        <button 
          onClick={() => navigate('/shops/new')}
          className="flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-green-200 hover:bg-green-700 transition-all"
        >
          <Plus className="h-5 w-5" />
          Add Shop
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search by name or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border-gray-200 bg-white pl-10 pr-4 py-3 focus:border-green-500 focus:ring-green-500 shadow-sm"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredShops.map((shop) => (
          <div key={shop.id} className="group relative rounded-2xl border bg-white p-5 shadow-sm transition-all hover:shadow-md">
            <div className="flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <h3 className="font-bold text-gray-900 text-lg">{shop.name}</h3>
                <div className="flex gap-2">
                  <a href={`tel:${shop.phone}`} className="p-2 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors">
                    <Phone className="h-4 w-4" />
                  </a>
                  <a 
                    href={`https://www.google.com/maps/search/?api=1&query=${shop.latitude},${shop.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 text-green-600 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
                  >
                    <MapPin className="h-4 w-4" />
                  </a>
                </div>
              </div>
              <p className="text-sm text-gray-500 line-clamp-2">{shop.address}</p>
              <div className="flex items-center gap-2 text-xs font-medium text-gray-400">
                <Navigation className="h-3 w-3" />
                {shop.latitude.toFixed(4)}, {shop.longitude.toFixed(4)}
              </div>
              <button 
                onClick={() => navigate(`/orders/new?shopId=${shop.id}`)}
                className="mt-2 w-full rounded-xl bg-gray-50 py-2.5 text-sm font-semibold text-gray-700 hover:bg-green-600 hover:text-white transition-all"
              >
                Create Order
              </button>
            </div>
          </div>
        ))}
        {filteredShops.length === 0 && (
          <div className="col-span-full py-12 text-center text-gray-500">
            No shops found matching your search.
          </div>
        )}
      </div>
    </div>
  );
};

const ShopForm = () => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const navigate = useNavigate();

  const getCurrentLocation = () => {
    setLocating(true);
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      setLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        setLocating(false);
      },
      (err) => {
        alert("Unable to retrieve your location: " + err.message);
        setLocating(false);
      }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lat || !lng) return alert("Please get shop location first");
    setLoading(true);
    try {
      await addDoc(collection(db, 'shops'), {
        name,
        phone,
        address,
        latitude: lat,
        longitude: lng,
        createdAt: serverTimestamp()
      });
      navigate('/shops');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'shops');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8 max-w-2xl mx-auto w-full">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Add New Shop</h1>
        <p className="text-gray-500">Register a new coconut distribution point.</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6 rounded-2xl border bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-gray-700">Shop Name</label>
          <input
            required
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ganesh Puja Bhandar"
            className="rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-gray-700">Phone Number</label>
          <input
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 919876543210"
            className="rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-gray-700">Address</label>
          <div className="flex gap-2">
            <textarea
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Full shop address..."
              rows={3}
              className="flex-1 rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
            />
            <button
              type="button"
              onClick={() => {
                if (lat && lng) {
                  setAddress(`Simulated Address at ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
                } else {
                  alert("Get location first to simulate reverse geocoding");
                }
              }}
              className="px-3 rounded-xl bg-gray-100 text-gray-600 hover:bg-gray-200 text-xs font-bold transition-colors"
              title="Reverse Geocode (Simulated)"
            >
              Auto Fill
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-4 p-4 rounded-xl bg-gray-50 border border-dashed border-gray-300">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-700">GPS Location</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const input = prompt("Enter coordinates (lat, lng):");
                  if (input) {
                    const [plat, plng] = input.split(',').map(s => parseFloat(s.trim()));
                    if (!isNaN(plat) && !isNaN(plng)) {
                      setLat(plat);
                      setLng(plng);
                    }
                  }
                }}
                className="text-xs font-bold text-gray-500 hover:text-gray-700"
              >
                Manual
              </button>
              <button
                type="button"
                onClick={getCurrentLocation}
                disabled={locating}
                className="flex items-center gap-2 text-sm font-bold text-green-600 hover:text-green-700 disabled:opacity-50"
              >
                {locating ? <Clock className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
                {locating ? "Locating..." : "Get Current Location"}
              </button>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase">Latitude</label>
              <input 
                type="number" 
                step="any"
                value={lat === null || isNaN(lat) ? '' : lat} 
                onChange={(e) => setLat(e.target.value === '' ? null : parseFloat(e.target.value))}
                className="text-sm rounded-lg border-gray-200 bg-white"
                placeholder="0.0000"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase">Longitude</label>
              <input 
                type="number" 
                step="any"
                value={lng === null || isNaN(lng) ? '' : lng} 
                onChange={(e) => setLng(e.target.value === '' ? null : parseFloat(e.target.value))}
                className="text-sm rounded-lg border-gray-200 bg-white"
                placeholder="0.0000"
              />
            </div>
          </div>

          {lat && lng && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 p-2 rounded-lg">
                <CheckCircle2 className="h-4 w-4" />
                <span>Location Captured</span>
              </div>
              <a 
                href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl bg-blue-50 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 transition-colors"
              >
                <MapPin className="h-3 w-3" />
                Preview on Map
              </a>
            </div>
          )}
          {!lat && (
            <div className="flex items-center gap-2 text-sm text-amber-700 bg-amber-50 p-2 rounded-lg">
              <AlertCircle className="h-4 w-4" />
              <span>Location required for delivery tracking</span>
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => navigate('/shops')}
            className="flex-1 rounded-xl border border-gray-200 py-3 font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !lat}
            className="flex-1 rounded-xl bg-green-600 py-3 font-semibold text-white shadow-lg shadow-green-200 hover:bg-green-700 transition-all disabled:opacity-50"
          >
            {loading ? "Saving..." : "Save Shop"}
          </button>
        </div>
      </form>
    </div>
  );
};

const OrderList = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [shops, setShops] = useState<Record<string, Shop>>({});
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterShop, setFilterShop] = useState<string>('all');
  const [assigningOrder, setAssigningOrder] = useState<Order | null>(null);
  const [dbName, setDbName] = useState('');
  const [dbPhone, setDbPhone] = useState('91');
  const [assignLoading, setAssignLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubShops = onSnapshot(collection(db, 'shops'), (snap) => {
      const shopMap: Record<string, Shop> = {};
      snap.docs.forEach(d => { shopMap[d.id] = { id: d.id, ...d.data() } as Shop; });
      setShops(shopMap);
    });

    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const unsubOrders = onSnapshot(q, (snap) => {
      setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'orders'));

    return () => { unsubShops(); unsubOrders(); };
  }, []);

  const updateStatus = async (id: string, status: Order['status'], extraData: Partial<Order> = {}) => {
    try {
      await updateDoc(doc(db, 'orders', id), { 
        status,
        ...extraData,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${id}`);
    }
  };

  const sendWhatsApp = (order: Order) => {
    const shop = shops[order.shopId];
    if (!shop) return;
    
    const message = `New Delivery Order 🚚\n\nShop: ${shop.name}\nPhone: ${shop.phone}\nQuantity: ${order.quantity} coconuts\nPayment: ${(order.paymentStatus || 'pending').toUpperCase()}\n\nLocation:\nhttps://www.google.com/maps/search/?api=1&query=${shop.latitude},${shop.longitude}`;
    const url = `https://wa.me/${shop.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const assignDelivery = (order: Order) => {
    setAssigningOrder(order);
    setDbName('');
    setDbPhone('91');
  };

  const confirmAssignment = async () => {
    if (!assigningOrder) return;
    
    const shop = shops[assigningOrder.shopId];
    if (!shop) return;

    const cleanPhone = dbPhone.replace(/\D/g, '');
    const phoneRegex = /^91\d{10}$/;
    if (!phoneRegex.test(cleanPhone)) {
      alert("Invalid phone number format. Please use 91XXXXXXXXXX (12 digits starting with 91).");
      return;
    }

    if (!dbName.trim()) {
      alert("Please enter delivery boy name");
      return;
    }

    setAssignLoading(true);
    try {
      await updateStatus(assigningOrder.id, 'assigned', { 
        deliveryBoy: dbName,
        deliveryBoyPhone: cleanPhone
      });

      const message = `Delivery Task 🚚\n\nYou have a new delivery assigned.\n\nShop: ${shop.name}\nPhone: ${shop.phone}\nQuantity: ${assigningOrder.quantity} coconuts\n\nDelivery Location:\nhttps://www.google.com/maps/search/?api=1&query=${shop.latitude},${shop.longitude}\n\nPlease deliver as soon as possible.`;
      
      const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
      window.open(url, '_blank');
      setAssigningOrder(null);
    } catch (err) {
      console.error("Failed to assign delivery:", err);
    } finally {
      setAssignLoading(false);
    }
  };

  const filteredOrders = orders.filter(o => {
    const matchStatus = filterStatus === 'all' || o.status === filterStatus;
    const matchShop = filterShop === 'all' || o.shopId === filterShop;
    return matchStatus && matchShop;
  });

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Orders</h1>
          <p className="text-gray-500">Track and manage coconut deliveries.</p>
        </div>
        <button 
          onClick={() => navigate('/orders/new')}
          className="flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-green-200 hover:bg-green-700 transition-all"
        >
          <Plus className="h-5 w-5" />
          New Order
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex-1 min-w-[150px]">
          <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Status</label>
          <select 
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="w-full rounded-xl border-gray-200 text-sm"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="assigned">Assigned</option>
            <option value="out_for_delivery">Out for Delivery</option>
            <option value="delivered">Delivered</option>
          </select>
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Shop</label>
          <select 
            value={filterShop}
            onChange={(e) => setFilterShop(e.target.value)}
            className="w-full rounded-xl border-gray-200 text-sm"
          >
            <option value="all">All Shops</option>
            {Object.values(shops as Record<string, Shop>).map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4">
        {filteredOrders.map((order) => {
          const shop = shops[order.shopId];
          return (
            <div key={order.id} className="flex flex-col gap-4 rounded-2xl border bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div className="flex flex-col">
                  <h3 className="font-bold text-gray-900">{order.shopName}</h3>
                  <span className="text-xs text-gray-500">
                    {order.createdAt ? format(order.createdAt.toDate(), 'PPp') : 'Just now'}
                  </span>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <div className={cn(
                    "rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider",
                    order.status === 'delivered' ? "bg-green-100 text-green-700" :
                    order.status === 'pending' ? "bg-amber-100 text-amber-700" :
                    order.status === 'out_for_delivery' ? "bg-purple-100 text-purple-700" :
                    "bg-blue-100 text-blue-700"
                  )}>
                    {order.status.replace(/_/g, ' ')}
                  </div>
                  <div className={cn(
                    "text-[10px] font-bold uppercase px-2 py-0.5 rounded border",
                    (order.paymentStatus || 'pending') === 'paid' ? "border-green-200 text-green-600 bg-green-50" :
                    (order.paymentStatus || 'pending') === 'partial' ? "border-amber-200 text-amber-600 bg-amber-50" :
                    "border-red-200 text-red-600 bg-red-50"
                  )}>
                    {order.paymentStatus || 'pending'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-y py-4">
                <div className="flex flex-col">
                  <span className="text-xs text-gray-400 uppercase font-bold">Quantity</span>
                  <span className="font-semibold text-gray-900">{order.quantity} Coconuts</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs text-gray-400 uppercase font-bold">Total Price</span>
                  <span className="font-semibold text-gray-900">₹{order.price}</span>
                </div>
              </div>

              {order.deliveryBoy && (
                <div className="flex flex-col gap-1 bg-gray-50 p-3 rounded-xl border border-gray-100">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Truck className="h-4 w-4 text-green-600" />
                    <span>Assigned to: <span className="font-bold text-gray-900">{order.deliveryBoy}</span></span>
                  </div>
                  {order.deliveryBoyPhone && (
                    <div className="flex items-center gap-2 text-xs text-gray-500 ml-6">
                      <Phone className="h-3 w-3" />
                      <span>+{order.deliveryBoyPhone}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {order.status === 'pending' && (
                  <button 
                    onClick={() => assignDelivery(order)}
                    className="flex-1 rounded-xl bg-blue-600 py-2 text-sm font-bold text-white hover:bg-blue-700 transition-colors"
                  >
                    Assign Delivery
                  </button>
                )}
                {order.status === 'assigned' && (
                  <button 
                    onClick={() => updateStatus(order.id, 'out_for_delivery')}
                    className="flex-1 rounded-xl bg-purple-600 py-2 text-sm font-bold text-white hover:bg-purple-700 transition-colors"
                  >
                    Out for Delivery
                  </button>
                )}
                {order.status === 'out_for_delivery' && (
                  <button 
                    onClick={() => updateStatus(order.id, 'delivered')}
                    className="flex-1 rounded-xl bg-green-600 py-2 text-sm font-bold text-white hover:bg-green-700 transition-colors"
                  >
                    Mark Delivered
                  </button>
                )}
                
                <button 
                  onClick={() => sendWhatsApp(order)}
                  className="flex items-center justify-center gap-2 rounded-xl bg-green-50 px-4 py-2 text-sm font-bold text-green-700 hover:bg-green-100 transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </button>
                
                {shop && (
                  <a 
                    href={`https://www.google.com/maps/search/?api=1&query=${shop.latitude},${shop.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 rounded-xl bg-gray-50 px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-100 transition-colors"
                  >
                    <MapPin className="h-4 w-4" />
                    Map
                  </a>
                )}
              </div>
            </div>
          );
        })}
        {filteredOrders.length === 0 && (
          <div className="py-12 text-center text-gray-500">
            No orders found matching filters.
          </div>
        )}
      </div>

      {assigningOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-900">Assign Delivery</h3>
              <button onClick={() => setAssigningOrder(null)} className="text-gray-400 hover:text-gray-600">
                <X className="h-6 w-6" />
              </button>
            </div>
            
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-gray-400 uppercase">Delivery Boy Name</label>
                <input 
                  type="text"
                  value={dbName}
                  onChange={(e) => setDbName(e.target.value)}
                  placeholder="Enter name..."
                  className="rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
                />
              </div>
              
              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-gray-400 uppercase">WhatsApp Number</label>
                <input 
                  type="text"
                  value={dbPhone}
                  onChange={(e) => setDbPhone(e.target.value)}
                  placeholder="91XXXXXXXXXX"
                  className="rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
                />
                <p className="text-[10px] text-gray-500">Must start with 91 followed by 10 digits</p>
              </div>

              <div className="mt-4 flex gap-3">
                <button 
                  onClick={() => setAssigningOrder(null)}
                  className="flex-1 rounded-xl border border-gray-200 py-3 font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmAssignment}
                  disabled={assignLoading || !dbName || dbPhone.length < 12}
                  className="flex-1 rounded-xl bg-green-600 py-3 font-semibold text-white shadow-lg shadow-green-200 hover:bg-green-700 transition-all disabled:opacity-50"
                >
                  {assignLoading ? "Assigning..." : "Confirm & Send"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const OrderForm = () => {
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShopId, setSelectedShopId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [pricePerUnit, setPricePerUnit] = useState(45);
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'pending' | 'partial'>('pending');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi'>('cash');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'shops'), (snap) => {
      setShops(snap.docs.map(d => ({ id: d.id, ...d.data() } as Shop)));
    });

    const params = new URLSearchParams(location.search);
    const shopId = params.get('shopId');
    if (shopId) setSelectedShopId(shopId);

    return unsub;
  }, [location]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShopId) return alert("Please select a shop");
    if (isNaN(quantity) || quantity <= 0) return alert("Please enter a valid quantity");
    if (isNaN(pricePerUnit) || pricePerUnit <= 0) return alert("Please enter a valid price");
    
    setLoading(true);
    try {
      const shop = shops.find(s => s.id === selectedShopId);
      if (!shop) throw new Error("Shop not found");

      // Check inventory first
      const invRef = doc(db, 'inventory', 'current');
      const invSnap = await getDoc(invRef);
      if (!invSnap.exists()) throw new Error("Inventory not initialized");
      
      const currentStock = invSnap.data().totalStock;
      if (currentStock < quantity) {
        alert("Insufficient stock!");
        setLoading(false);
        return;
      }

      // Create order
      await addDoc(collection(db, 'orders'), {
        shopId: selectedShopId,
        shopName: shop.name,
        quantity,
        price: quantity * pricePerUnit,
        status: 'pending',
        paymentStatus,
        paymentMethod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Update inventory
      await updateDoc(invRef, {
        totalStock: currentStock - quantity,
        lastUpdated: serverTimestamp()
      });

      // Log stock change
      await addDoc(collection(db, 'stock_logs'), {
        change: -quantity,
        reason: `Order for ${shop.name}`,
        timestamp: serverTimestamp()
      });

      navigate('/orders');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'orders');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8 max-w-2xl mx-auto w-full">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">New Order</h1>
        <p className="text-gray-500">Create a delivery request for a shop.</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6 rounded-2xl border bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-gray-700">Select Shop</label>
          <select
            required
            value={selectedShopId}
            onChange={(e) => setSelectedShopId(e.target.value)}
            className="rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
          >
            <option value="">Choose a shop...</option>
            {shops.map(shop => (
              <option key={shop.id} value={shop.id}>{shop.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-gray-700">Quantity (Coconuts)</label>
            <input
              required
              type="number"
              min="1"
              value={isNaN(quantity) ? '' : quantity}
              onChange={(e) => setQuantity(e.target.value === '' ? NaN : parseInt(e.target.value))}
              className="rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-gray-700">Price per Unit (₹)</label>
            <input
              required
              type="number"
              min="1"
              value={isNaN(pricePerUnit) ? '' : pricePerUnit}
              onChange={(e) => setPricePerUnit(e.target.value === '' ? NaN : parseInt(e.target.value))}
              className="rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-gray-700">Payment Status</label>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as any)}
              className="rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
            >
              <option value="pending">Pending</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-gray-700">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as any)}
              className="rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-xl bg-green-50 p-4">
          <div className="flex justify-between text-sm">
            <span className="text-green-700">Total Amount:</span>
            <span className="font-bold text-green-900">₹{quantity * pricePerUnit}</span>
          </div>
        </div>

        <div className="rounded-xl bg-green-50 p-4 border border-green-100">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-green-700">Total Order Value</span>
            <span className="text-xl font-bold text-green-800">₹{quantity * pricePerUnit}</span>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="flex-1 rounded-xl border border-gray-200 py-3 font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 rounded-xl bg-green-600 py-3 font-semibold text-white shadow-lg shadow-green-200 hover:bg-green-700 transition-all disabled:opacity-50"
          >
            {loading ? "Creating..." : "Create Order"}
          </button>
        </div>
      </form>
    </div>
  );
};

const InventoryPage = () => {
  const [inventory, setInventory] = useState<Inventory | null>(null);
  const [logs, setLogs] = useState<StockLog[]>([]);
  const [addAmount, setAddAmount] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const unsubInv = onSnapshot(doc(db, 'inventory', 'current'), (snap) => {
      if (snap.exists()) setInventory(snap.data() as Inventory);
    });

    const q = query(collection(db, 'stock_logs'), orderBy('timestamp', 'desc'), limit(20));
    const unsubLogs = onSnapshot(q, (snap) => {
      setLogs(snap.docs.map(d => ({ id: d.id, ...d.data() } as StockLog)));
    });

    return () => { unsubInv(); unsubLogs(); };
  }, []);

  const handleAddStock = async () => {
    if (!addAmount || isNaN(addAmount) || addAmount <= 0) return;
    setLoading(true);
    try {
      const invRef = doc(db, 'inventory', 'current');
      const currentStock = inventory?.totalStock || 0;
      
      if (!inventory) {
        await setDoc(invRef, {
          totalStock: addAmount,
          lowStockThreshold: 100,
          lastUpdated: serverTimestamp()
        });
      } else {
        await updateDoc(invRef, {
          totalStock: currentStock + addAmount,
          lastUpdated: serverTimestamp()
        });
      }

      await addDoc(collection(db, 'stock_logs'), {
        change: addAmount,
        reason: 'Manual Stock Addition',
        timestamp: serverTimestamp()
      });

      setAddAmount(0);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'inventory/current');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Inventory</h1>
        <p className="text-gray-500">Track and manage your coconut stock levels.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-1 flex flex-col gap-6">
          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Current Stock</h2>
            <div className="flex flex-col items-center gap-2">
              <span className="text-5xl font-black text-green-600">{inventory?.totalStock || 0}</span>
              <span className="text-sm font-medium text-gray-500 uppercase tracking-widest">Coconuts</span>
            </div>
          </div>

          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Add Stock</h2>
            <div className="flex flex-col gap-4">
              <input
                type="number"
                value={isNaN(addAmount) ? '' : addAmount}
                onChange={(e) => setAddAmount(e.target.value === '' ? NaN : parseInt(e.target.value))}
                placeholder="Amount to add..."
                className="rounded-xl border-gray-200 focus:border-green-500 focus:ring-green-500"
              />
              <button
                onClick={handleAddStock}
                disabled={loading || addAmount <= 0}
                className="w-full rounded-xl bg-green-600 py-3 font-semibold text-white shadow-lg shadow-green-200 hover:bg-green-700 transition-all disabled:opacity-50"
              >
                {loading ? "Updating..." : "Add to Inventory"}
              </button>
            </div>
          </div>
        </div>

        <div className="md:col-span-2 rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Stock History</h2>
          <div className="flex flex-col gap-4">
            {logs.map((log) => (
              <div key={log.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full",
                    log.change > 0 ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600"
                  )}>
                    {log.change > 0 ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
                  </div>
                  <div className="flex flex-col">
                    <span className="font-semibold text-gray-900">{log.reason}</span>
                    <span className="text-xs text-gray-500">
                      {log.timestamp ? format(log.timestamp.toDate(), 'PPp') : 'Just now'}
                    </span>
                  </div>
                </div>
                <span className={cn(
                  "font-bold",
                  log.change > 0 ? "text-green-600" : "text-red-600"
                )}>
                  {log.change > 0 ? '+' : ''}{log.change}
                </span>
              </div>
            ))}
            {logs.length === 0 && (
              <p className="text-center py-12 text-gray-500">No stock history available.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const ReportsPage = () => {
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'orders'), (snap) => {
      setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() } as Order)));
    });
    return unsub;
  }, []);

  const salesByDay = orders.reduce((acc: any, order) => {
    if (!order.createdAt) return acc;
    const date = format(order.createdAt.toDate(), 'MMM dd');
    acc[date] = (acc[date] || 0) + order.price;
    return acc;
  }, {});

  const chartData = Object.entries(salesByDay).map(([name, value]) => ({ name, value })).slice(-7);

  const topShops = orders.reduce((acc: any, order) => {
    acc[order.shopName] = (acc[order.shopName] || 0) + 1;
    return acc;
  }, {});

  const topShopsData = Object.entries(topShops)
    .map(([name, count]) => ({ name, count: count as number }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return (
    <div className="flex flex-col gap-6 p-4 md:p-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Reports & Analytics</h1>
        <p className="text-gray-500">Analyze your business performance.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900 mb-6">Sales Revenue (Last 7 Days)</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  cursor={{ fill: '#f9fafb' }}
                />
                <Bar dataKey="value" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900 mb-6">Top Shops by Order Count</h2>
          <div className="flex flex-col gap-4">
            {topShopsData.map((shop, i) => (
              <div key={shop.name} className="flex items-center gap-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-100 text-sm font-bold text-gray-600">
                  {i + 1}
                </div>
                <div className="flex flex-1 flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-gray-900">{shop.name}</span>
                    <span className="text-xs font-bold text-gray-500">{shop.count} orders</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-gray-100">
                    <div 
                      className="h-full rounded-full bg-green-500 transition-all duration-500" 
                      style={{ width: `${(shop.count / topShopsData[0].count) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
            {topShopsData.length === 0 && (
              <p className="text-center py-12 text-gray-500">No data available yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const LoginPage = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-green-50 p-4">
      <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-md w-full border border-green-100 flex flex-col items-center text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-green-600 text-white shadow-xl shadow-green-200 mb-6">
          <Package className="h-12 w-12" />
        </div>
        <h1 className="text-3xl font-black text-gray-900 mb-2">NariyalTrack</h1>
        <p className="text-gray-500 mb-8">Professional Coconut Distribution Management System</p>
        
        <div className="w-full space-y-4">
          <button 
            onClick={() => signIn()}
            className="w-full flex items-center justify-center gap-3 bg-white border-2 border-gray-100 py-4 rounded-2xl font-bold text-gray-700 hover:bg-gray-50 hover:border-green-200 transition-all shadow-sm"
          >
            <img src="https://www.google.com/favicon.ico" className="h-5 w-5" alt="Google" />
            Sign in with Google
          </button>
        </div>
        
        <div className="mt-12 grid grid-cols-3 gap-4 w-full opacity-40 grayscale">
          <img src="https://picsum.photos/seed/coconut1/200/200" className="rounded-xl aspect-square object-cover" alt="Coconut" referrerPolicy="no-referrer" />
          <img src="https://picsum.photos/seed/coconut2/200/200" className="rounded-xl aspect-square object-cover" alt="Coconut" referrerPolicy="no-referrer" />
          <img src="https://picsum.photos/seed/coconut3/200/200" className="rounded-xl aspect-square object-cover" alt="Coconut" referrerPolicy="no-referrer" />
        </div>
      </div>
    </div>
  );
};

const AppLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className="flex min-h-screen bg-gray-50/50">
      <Sidebar isOpen={sidebarOpen} close={() => setSidebarOpen(false)} />
      <div className="flex flex-1 flex-col">
        <Navbar toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
        <main className="flex-1 overflow-y-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/shops" element={<ShopList />} />
            <Route path="/shops/new" element={<ShopForm />} />
            <Route path="/orders" element={<OrderList />} />
            <Route path="/orders/new" element={<OrderForm />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/reports" element={<ReportsPage />} />
          </Routes>
        </main>
      </div>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (user) {
      const invRef = doc(db, 'inventory', 'current');
      getDoc(invRef).then(snap => {
        if (!snap.exists()) {
          setDoc(invRef, {
            totalStock: 500,
            lowStockThreshold: 100,
            lastUpdated: serverTimestamp()
          }).catch(err => handleFirestoreError(err, OperationType.WRITE, 'inventory/current'));
        }
      });
    }
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-green-50">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 border-4 border-green-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-green-700 font-bold tracking-widest uppercase text-xs">Loading NariyalTrack...</span>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, loading }}>
      <ErrorBoundary>
        <Router>
          {!user ? <LoginPage /> : <AppLayout />}
        </Router>
      </ErrorBoundary>
    </AuthContext.Provider>
  );
}
