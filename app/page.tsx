"use client";
import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

const ALLOWED_ADMIN_EMAIL = "lerwastore.official@gmail.com";

export default function AdminDashboard() {
  const [session, setSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<"orders" | "vendors" | "products" | "customers">("orders");
  const [vendors, setVendors] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [loading, setLoading] = useState(false);

  // Add Vendor Form States
  const [showAddVendor, setShowAddVendor] = useState(false);
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [vendorPhone, setVendorPhone] = useState("");
  const [vendorPassword, setVendorPassword] = useState("");
  const [savingVendor, setSavingVendor] = useState(false);

  useEffect(() => {
    checkUserSession();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      if (currentSession?.user?.email?.toLowerCase() === ALLOWED_ADMIN_EMAIL) {
        setSession(currentSession);
        fetchAllData();
      } else {
        setSession(null);
      }
      setAuthLoading(false);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function checkUserSession() {
    setAuthLoading(true);
    const { data } = await supabase.auth.getSession();
    const currentSession = data?.session;

    if (currentSession?.user?.email?.toLowerCase() === ALLOWED_ADMIN_EMAIL) {
      setSession(currentSession);
      await fetchAllData();
    } else {
      if (currentSession) {
        await supabase.auth.signOut();
      }
      setSession(null);
    }
    setAuthLoading(false);
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);

    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail !== ALLOWED_ADMIN_EMAIL) {
      setLoginError("Anadhikrit Email! Sirf Lerwa Store Admin hi login kar sakte hain.");
      setLoggingIn(false);
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      setLoginError("Email ya Password galat hai. Kripya dobara jaanchein.");
    } else if (data?.session?.user?.email?.toLowerCase() === ALLOWED_ADMIN_EMAIL) {
      setSession(data.session);
      await fetchAllData();
    }
    setLoggingIn(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setSession(null);
    setVendors([]);
    setProducts([]);
    setOrders([]);
    setCustomers([]);
  }

  async function fetchAllData() {
    setLoading(true);
    const [vRes, pRes, oRes, cRes] = await Promise.all([
      supabase.from("vendors").select("*").order("id", { ascending: false }),
      supabase.from("products").select("*, vendors(shop_name)").order("created_at", { ascending: false }),
      supabase.from("orders").select("*, products(name, price), vendors(shop_name)").order("created_at", { ascending: false }),
      supabase.from("customers").select("*").order("created_at", { ascending: false }),
    ]);

    if (vRes.data) setVendors(vRes.data);
    if (pRes.data) setProducts(pRes.data);
    if (oRes.data) setOrders(oRes.data);
    if (cRes.data) setCustomers(cRes.data);
    setLoading(false);
  }

  async function handleResetCustomerPin(customer: any) {
    const label = customer.name ? `${customer.name} (${customer.phone})` : customer.phone;
    if (!confirm(`Kya aap pakka ${label} ka 4-digit PIN reset karna chahte hain? Reset hone ke baad customer agle login par apna naya PIN khud set kar sakega.`)) {
      return;
    }

    const { error } = await supabase
      .from("customers")
      .update({ pin_hash: null })
      .eq("id", customer.id);

    if (error) {
      alert("PIN reset nahi ho saka: " + error.message);
    } else {
      alert(`${label} ka PIN safaltapoorvak reset ho gaya! Ab customer apne mobile number se login karke naya PIN bana sakta hai.`);
      fetchAllData();
    }
  }

  async function handleCreateVendor(e: React.FormEvent) {
    e.preventDefault();
    setSavingVendor(true);

    const cleanPhone = vendorPhone.trim();
    const alreadyExists = vendors.some((v) => v.phone === cleanPhone);
    if (alreadyExists) {
      alert("Is mobile number se pehle hi ek vendor bana hua hai!");
      setSavingVendor(false);
      return;
    }

    const { error } = await supabase.from("vendors").insert([
      {
        shop_name: shopName.trim(),
        owner_name: ownerName.trim(),
        phone: cleanPhone,
        password: vendorPassword.trim(),
      },
    ]);

    if (error) {
      alert("Vendor add nahi ho saka: " + error.message);
    } else {
      alert("Naya Vendor safaltapoorvak create ho gaya!");
      setShopName("");
      setOwnerName("");
      setVendorPhone("");
      setVendorPassword("");
      setShowAddVendor(false);
      fetchAllData();
    }
    setSavingVendor(false);
  }

  async function updateOrderStatus(orderId: string, newStatus: string) {
    const { error } = await supabase.from("orders").update({ status: newStatus }).eq("id", orderId);
    if (!error) fetchAllData();
    else alert("Order status update nahi ho saka: " + error.message);
  }

  async function toggleProductStock(productId: string, currentStock: boolean) {
    const { error } = await supabase.from("products").update({ in_stock: !currentStock }).eq("id", productId);
    if (!error) fetchAllData();
    else alert("Stock update nahi ho saka: " + error.message);
  }

  async function deleteRecord(table: "vendors" | "products" | "orders", id: string) {
    if (!confirm("Kya aap pakka is record ko hamesha ke liye delete karna chahte hain?")) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (!error) fetchAllData();
    else alert("Delete nahi ho saka (pehle isse jude orders/products hatayein): " + error.message);
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B192C] flex items-center justify-center text-[#D4AF37] font-semibold text-lg">
        Lerwa Store Admin Suraksha Jaanch...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#071120] via-[#0B192C] to-[#13294B] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border-2 border-[#D4AF37] overflow-hidden">
          <div className="bg-[#0B192C] p-6 text-center border-b border-[#D4AF37]/40">
            <div className="inline-block px-3 py-1 rounded-full bg-[#D4AF37]/20 text-[#D4AF37] text-xs font-bold tracking-wider uppercase mb-2">
              Admin Control Room
            </div>
            <h1 className="text-2xl font-extrabold text-white tracking-wide">
              LERWA <span className="text-[#D4AF37]">STORE</span>
            </h1>
            <p className="text-slate-300 text-xs mt-1">Keval Adhikrit Admin Login ke liye Surakshit</p>
          </div>

          <form onSubmit={handleAdminLogin} className="p-6 space-y-4">
            {loginError && (
              <div className="bg-red-50 border border-red-300 text-red-700 text-sm p-3 rounded-lg font-medium">
                {loginError}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#0B192C] uppercase mb-1">Admin Email ID</label>
              <input
                type="email"
                required
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter Admin Email"
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:border-[#0B192C] focus:ring-2 focus:ring-[#D4AF37]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B192C] uppercase mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter Password"
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-slate-900 focus:outline-none focus:border-[#0B192C] focus:ring-2 focus:ring-[#D4AF37]/40"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3 rounded-lg bg-[#0B192C] hover:bg-[#13294B] text-[#D4AF37] font-bold tracking-wide border border-[#D4AF37] transition cursor-pointer disabled:opacity-60"
            >
              {loggingIn ? "Login ho raha hai..." : "Surakshit Login Karein"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const totalRevenue = orders
    .filter((o) => o.status !== "Cancelled")
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  const filteredCustomers = customers.filter((c) => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(c.name || "").toLowerCase().includes(q) ||
      String(c.phone || "").toLowerCase().includes(q) ||
      String(c.city || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Navbar */}
      <header className="bg-[#0B192C] text-white border-b-2 border-[#D4AF37] sticky top-0 z-20 shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold tracking-wide">
              LERWA <span className="text-[#D4AF37]">STORE</span>{" "}
              <span className="text-xs font-normal bg-[#D4AF37]/20 text-[#D4AF37] px-2 py-0.5 rounded ml-1">
                ADMIN
              </span>
            </h1>
            <p className="text-xs text-slate-300">{session.user.email}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchAllData}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white border border-white/20 cursor-pointer"
            >
              {loading ? "Refreshing..." : "Refresh Data"}
            </button>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-bold text-white cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-[#0B192C]">
            <p className="text-xs font-semibold text-slate-500 uppercase">Kul Vendors</p>
            <p className="text-2xl font-extrabold text-[#0B192C] mt-1">{vendors.length}</p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-[#D4AF37]">
            <p className="text-xs font-semibold text-slate-500 uppercase">Kul Products</p>
            <p className="text-2xl font-extrabold text-[#0B192C] mt-1">{products.length}</p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-blue-600">
            <p className="text-xs font-semibold text-slate-500 uppercase">Kul Customers</p>
            <p className="text-2xl font-extrabold text-[#0B192C] mt-1">{customers.length}</p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-emerald-600">
            <p className="text-xs font-semibold text-slate-500 uppercase">Kul Orders</p>
            <p className="text-2xl font-extrabold text-[#0B192C] mt-1">{orders.length}</p>
          </div>
          <div className="bg-white p-4 rounded-xl shadow-sm border-l-4 border-amber-500 col-span-2 md:col-span-1">
            <p className="text-xs font-semibold text-slate-500 uppercase">Kul Bikri (Sales)</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">₹{totalRevenue.toLocaleString("en-IN")}</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-2">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab("orders")}
              className={`px-4 py-2 rounded-lg text-sm font-bold cursor-pointer transition ${
                activeTab === "orders"
                  ? "bg-[#0B192C] text-[#D4AF37] border border-[#D4AF37]"
                  : "bg-white text-slate-700 hover:bg-slate-200"
              }`}
            >
              Orders ({orders.length})
            </button>
            <button
              onClick={() => setActiveTab("customers")}
              className={`px-4 py-2 rounded-lg text-sm font-bold cursor-pointer transition ${
                activeTab === "customers"
                  ? "bg-[#0B192C] text-[#D4AF37] border border-[#D4AF37]"
                  : "bg-white text-slate-700 hover:bg-slate-200"
              }`}
            >
              Customers & PIN ({customers.length})
            </button>
            <button
              onClick={() => setActiveTab("vendors")}
              className={`px-4 py-2 rounded-lg text-sm font-bold cursor-pointer transition ${
                activeTab === "vendors"
                  ? "bg-[#0B192C] text-[#D4AF37] border border-[#D4AF37]"
                  : "bg-white text-slate-700 hover:bg-slate-200"
              }`}
            >
              Vendors ({vendors.length})
            </button>
            <button
              onClick={() => setActiveTab("products")}
              className={`px-4 py-2 rounded-lg text-sm font-bold cursor-pointer transition ${
                activeTab === "products"
                  ? "bg-[#0B192C] text-[#D4AF37] border border-[#D4AF37]"
                  : "bg-white text-slate-700 hover:bg-slate-200"
              }`}
            >
              Products ({products.length})
            </button>
          </div>

          <button
            onClick={() => {
              setActiveTab("vendors");
              setShowAddVendor(!showAddVendor);
            }}
            className="px-4 py-2 rounded-lg bg-[#0B192C] hover:bg-[#13294B] text-[#D4AF37] border border-[#D4AF37] text-sm font-bold shadow cursor-pointer"
          >
            {showAddVendor ? "Close Form" : "+ Add Vendor"}
          </button>
        </div>

        {/* ADD VENDOR FORM MODAL/CARD */}
        {showAddVendor && (
          <div className="bg-white rounded-xl shadow-md border-2 border-[#D4AF37] overflow-hidden">
            <div className="bg-[#0B192C] px-4 py-3 text-[#D4AF37] font-bold text-sm">
              Naya Vendor Create Karein (Sirf Admin ke liye)
            </div>
            <form onSubmit={handleCreateVendor} className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Shop ka Naam *</label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="Jaise: Lovely Fashion"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Vendor ka Naam *</label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Jaise: Ajay Kumar"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Vendor Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={vendorPhone}
                  onChange={(e) => setVendorPhone(e.target.value)}
                  placeholder="10 digit mobile number"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Vendor Login Password *</label>
                <input
                  type="text"
                  required
                  value={vendorPassword}
                  onChange={(e) => setVendorPassword(e.target.value)}
                  placeholder="Vendor ke liye password banayein"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#0B192C]"
                />
              </div>

              <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddVendor(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingVendor}
                  className="px-6 py-2 rounded-lg bg-[#0B192C] text-[#D4AF37] border border-[#D4AF37] text-sm font-bold hover:bg-[#13294B] cursor-pointer disabled:opacity-60"
                >
                  {savingVendor ? "Saving..." : "Create Vendor"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ORDERS TAB */}
        {activeTab === "orders" && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 bg-[#0B192C] text-white font-bold text-sm">Live Customer Orders</div>
            {orders.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                Abhi tak koi order nahi aaya hai. Naya order aate hi yahan dikhega.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100 text-slate-700 text-xs uppercase">
                    <tr>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Product & Vendor</th>
                      <th className="p-3">Amount</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {orders.map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50">
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{order.customer_name}</div>
                          <div className="text-xs text-slate-600">{order.customer_phone}</div>
                          <div className="text-xs text-slate-500">
                            {order.customer_address} ({order.pincode})
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold">{order.products?.name || "Product"} (x{order.quantity})</div>
                          <div className="text-xs text-amber-700 font-medium">
                            Dukaan: {order.vendors?.shop_name || "N/A"}
                          </div>
                        </td>
                        <td className="p-3 font-bold text-emerald-700">
                          ₹{order.total_amount}
                          <div className="text-[11px] text-slate-500 font-normal">{order.payment_method || "COD"}</div>
                        </td>
                        <td className="p-3">
                          <select
                            value={order.status || "Pending"}
                            onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                            className="border border-slate-300 rounded px-2 py-1 text-xs font-semibold bg-white"
                          >
                            <option value="Pending">Pending</option>
                            <option value="Confirmed">Confirmed</option>
                            <option value="Shipped">Shipped</option>
                            <option value="Delivered">Delivered</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => deleteRecord("orders", order.id)}
                            className="text-xs text-red-600 hover:underline font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* CUSTOMERS & PIN RESET TAB */}
        {activeTab === "customers" && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 bg-[#0B192C] text-white flex flex-wrap items-center justify-between gap-3">
              <span className="font-bold text-sm">Registered Customers & PIN Control</span>
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Naam ya Mobile se khojein..."
                className="px-3 py-1.5 rounded-lg text-xs text-slate-900 bg-white w-60 focus:outline-none"
              />
            </div>
            {filteredCustomers.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                Koi customer nahi mila.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100 text-slate-700 text-xs uppercase">
                    <tr>
                      <th className="p-3">Customer Name</th>
                      <th className="p-3">Mobile Number</th>
                      <th className="p-3">Address</th>
                      <th className="p-3">PIN Status</th>
                      <th className="p-3">PIN Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredCustomers.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{c.name || "—"}</td>
                        <td className="p-3 font-semibold text-[#0B192C]">{c.phone}</td>
                        <td className="p-3 text-xs text-slate-600">
                          {[c.address, c.city, c.pincode].filter(Boolean).join(", ") || "—"}
                        </td>
                        <td className="p-3">
                          {c.pin_hash ? (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                              PIN Set (Active)
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                              Reset / Not Set
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => handleResetCustomerPin(c)}
                            disabled={!c.pin_hash}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                              c.pin_hash
                                ? "bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                                : "bg-slate-200 text-slate-400 cursor-not-allowed"
                            }`}
                          >
                            Reset PIN
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* VENDORS TAB */}
        {activeTab === "vendors" && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 bg-[#0B192C] text-white font-bold text-sm">Registered Vendors (Dukaandar)</div>
            {vendors.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                Abhi koi vendor registered nahi hai. Upar "+ Add Vendor" par click karke pehla vendor banayein.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100 text-slate-700 text-xs uppercase">
                    <tr>
                      <th className="p-3">Shop ka Naam</th>
                      <th className="p-3">Vendor ka Naam</th>
                      <th className="p-3">Mobile Number</th>
                      <th className="p-3">Password</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {vendors.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-[#0B192C]">{v.shop_name}</td>
                        <td className="p-3">{v.owner_name}</td>
                        <td className="p-3 font-medium">{v.phone}</td>
                        <td className="p-3 text-xs font-mono bg-slate-100 rounded px-2 py-1">{v.password || "—"}</td>
                        <td className="p-3">
                          <button
                            onClick={() => deleteRecord("vendors", v.id)}
                            className="text-xs text-red-600 hover:underline font-semibold cursor-pointer"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* PRODUCTS TAB */}
        {activeTab === "products" && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 bg-[#0B192C] text-white font-bold text-sm">All Store Products</div>
            {products.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                Abhi store par koi kapda ya product upload nahi hua hai.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100 text-slate-700 text-xs uppercase">
                    <tr>
                      <th className="p-3">Product</th>
                      <th className="p-3">Vendor</th>
                      <th className="p-3">Price / MRP</th>
                      <th className="p-3">Stock</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {products.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-500">
                            {p.category} | Sizes: {p.sizes || "Free Size"}
                          </div>
                        </td>
                        <td className="p-3 text-xs font-semibold text-amber-800">
                          {p.vendors?.shop_name || "N/A"}
                        </td>
                        <td className="p-3">
                          <span className="font-bold text-emerald-700">₹{p.price}</span>{" "}
                          {p.mrp && <span className="text-xs line-through text-slate-400">₹{p.mrp}</span>}
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => toggleProductStock(p.id, p.in_stock)}
                            className={`px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer ${
                              p.in_stock ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
                            }`}
                          >
                            {p.in_stock ? "In Stock" : "Out of Stock"}
                          </button>
                        </td>
                        <td className="p-3">
                          <button
                            onClick={() => deleteRecord("products", p.id)}
                            className="text-xs text-red-600 hover:underline font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}