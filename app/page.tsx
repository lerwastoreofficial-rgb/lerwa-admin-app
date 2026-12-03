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

  const [activeTab, setActiveTab] = useState<"orders" | "vendors" | "products" | "customers" | "sales">("orders");
  const [orderFilter, setOrderFilter] = useState<"all" | "pending" | "delivered">("all");
  const [vendorFilter, setVendorFilter] = useState<"active" | "blacklisted" | "removed">("active");
  const [customerFilter, setCustomerFilter] = useState<"active" | "blacklisted" | "removed">("active");

  const [vendors, setVendors] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Selected entity modals
  const [selectedVendor, setSelectedVendor] = useState<any>(null);
  const [tempPasswordInput, setTempPasswordInput] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);

  // Add Vendor modal
  const [showAddVendor, setShowAddVendor] = useState(false);
  const [newVendorName, setNewVendorName] = useState("");
  const [newVendorShop, setNewVendorShop] = useState("");
  const [newVendorPhone, setNewVendorPhone] = useState("");
  const [newVendorPass, setNewVendorPass] = useState("");
  const [savingVendor, setSavingVendor] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user?.email?.toLowerCase() === ALLOWED_ADMIN_EMAIL) {
        setSession(session);
      }
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user?.email?.toLowerCase() === ALLOWED_ADMIN_EMAIL) {
        setSession(session);
      } else {
        setSession(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) fetchAllData();
  }, [session]);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    if (email.trim().toLowerCase() !== ALLOWED_ADMIN_EMAIL) {
      setLoginError("Sirf authorized Admin email hi login kar sakta hai.");
      return;
    }
    setLoggingIn(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoggingIn(false);
    if (error) setLoginError(error.message);
  }

  async function handleAdminLogout() {
    await supabase.auth.signOut();
    setSession(null);
  }

  async function fetchAllData() {
    setLoading(true);
    const [vRes, pRes, oRes, cRes] = await Promise.all([
      supabase.from("vendors").select("*").order("created_at", { ascending: false }),
      supabase.from("products").select("*, vendors(shop_name, owner_name)").order("created_at", { ascending: false }),
      supabase.from("orders").select("*, products(name, image_url), vendors(shop_name)").order("created_at", { ascending: false }),
      supabase.from("customers").select("*").order("created_at", { ascending: false }),
    ]);

    if (vRes.data) setVendors(vRes.data);
    if (pRes.data) setProducts(pRes.data);
    if (oRes.data) setOrders(oRes.data);
    if (cRes.data) setCustomers(cRes.data);
    setLoading(false);
  }

  function formatDateTime(dt: string | null | undefined) {
    if (!dt) return "-";
    return new Date(dt).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function generateRandomTempPassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let res = "LS-";
    for (let i = 0; i < 6; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setTempPasswordInput(res);
  }

  async function handleSetVendorTempPassword() {
    if (!selectedVendor) return;
    const cleanPass = tempPasswordInput.trim();
    if (cleanPass.length < 4) {
      alert("Kam se kam 4 akshar ka temporary password likhein ya Generate dabayein.");
      return;
    }
    const { error } = await supabase
      .from("vendors")
      .update({ password: cleanPass, must_reset_password: true })
      .eq("id", selectedVendor.id);

    if (error) {
      alert("Password update nahi ho saka: " + error.message);
    } else {
      alert(
        `Temporary Password set ho gaya: ${cleanPass}\nJab vendor is password se login karega, uske samne naya password set karne ka popup aayega.`
      );
      setSelectedVendor({ ...selectedVendor, password: cleanPass, must_reset_password: true });
      fetchAllData();
    }
  }

  async function handleUpdateVendorStatus(vendor: any, newStatus: "active" | "blacklisted" | "removed") {
    const msgMap = {
      active: `Kya aap ${vendor.shop_name || vendor.owner_name} ko wapas ACTIVE (Unblock) karna chahte hain?`,
      blacklisted: `Kya aap ${vendor.shop_name || vendor.owner_name} ko BLACKLIST karna chahte hain? Blacklisted vendor login nahi kar payega.`,
      removed: `Kya aap ${vendor.shop_name || vendor.owner_name} ko PERMANENTLY REMOVE karna chahte hain? Unka record Removed Vendors list mein surakshit rahega.`,
    };
    if (!confirm(msgMap[newStatus])) return;

    const { error } = await supabase
      .from("vendors")
      .update({ status: newStatus })
      .eq("id", vendor.id);

    if (error) {
      alert("Status update nahi ho saka: " + error.message);
    } else {
      setSelectedVendor(null);
      fetchAllData();
    }
  }

  async function handleAddVendor(e: React.FormEvent) {
    e.preventDefault();
    if (!newVendorShop.trim() || !newVendorPhone.trim() || !newVendorPass.trim()) {
      alert("Shop Name, Mobile Number aur Password zaroori hai.");
      return;
    }
    setSavingVendor(true);
    const { error } = await supabase.from("vendors").insert([
      {
        owner_name: newVendorName.trim() || newVendorShop.trim(),
        shop_name: newVendorShop.trim(),
        phone: newVendorPhone.trim(),
        password: newVendorPass.trim(),
        status: "active",
        must_reset_password: true,
      },
    ]);
    setSavingVendor(false);
    if (error) {
      alert("Vendor add nahi ho saka: " + error.message);
    } else {
      setShowAddVendor(false);
      setNewVendorName("");
      setNewVendorShop("");
      setNewVendorPhone("");
      setNewVendorPass("");
      fetchAllData();
    }
  }

  async function handleResetCustomerPin(customer: any) {
    const label = customer.name ? `${customer.name} (${customer.phone})` : customer.phone;
    if (!confirm(`Kya aap pakka ${label} ka 4-digit PIN reset karna chahte hain? Agle login par customer apna naya PIN khud set kar sakega.`)) {
      return;
    }
    const { error } = await supabase
      .from("customers")
      .update({ pin_hash: null })
      .eq("id", customer.id);

    if (error) {
      alert("PIN reset nahi ho saka: " + error.message);
    } else {
      alert("Customer ka PIN reset ho gaya hai.");
      setSelectedCustomer({ ...customer, pin_hash: null });
      fetchAllData();
    }
  }

  async function handleUpdateCustomerStatus(customer: any, newStatus: "active" | "blacklisted" | "removed") {
    const label = customer.name || customer.phone;
    const msgMap = {
      active: `Kya aap ${label} ko UNBLOCK karke wapas Active karna chahte hain?`,
      blacklisted: `Kya aap ${label} ko BLACKLIST karna chahte hain? Blacklisted customer order ya login nahi kar payega.`,
      removed: `Kya aap ${label} ko PERMANENTLY REMOVE karna chahte hain? Unka data Removed Customers section mein surakshit rahega.`,
    };
    if (!confirm(msgMap[newStatus])) return;

    const { error } = await supabase
      .from("customers")
      .update({ status: newStatus })
      .eq("id", customer.id);

    if (error) {
      alert("Customer status update nahi ho saka: " + error.message);
    } else {
      setSelectedCustomer(null);
      fetchAllData();
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center font-bold">
        Loading Lerwa Admin...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <form
          onSubmit={handleAdminLogin}
          className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-2xl"
        >
          <div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-400 text-slate-950 uppercase">
              Admin Control
            </span>
            <h1 className="text-xl font-extrabold text-white mt-2">LERWA STORE ADMIN</h1>
            <p className="text-xs text-slate-400">Authorized Login Only</p>
          </div>
          {loginError && (
            <div className="p-2.5 rounded-xl bg-red-950/70 border border-red-700 text-xs text-red-200 font-semibold">
              {loginError}
            </div>
          )}
          <div>
            <label className="text-xs font-bold text-slate-300">Admin Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="lerwastore.official@gmail.com"
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-300">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="????????"
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm outline-none focus:border-amber-400"
            />
          </div>
          <button
            type="submit"
            disabled={loggingIn}
            className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
          >
            {loggingIn ? "Signing In..." : "Login to Dashboard"}
          </button>
        </form>
      </div>
    );
  }

  // Computed metrics & filtered lists
  const activeVendors = vendors.filter((v) => (v.status || "active") === "active");
  const blacklistedVendors = vendors.filter((v) => v.status === "blacklisted");
  const removedVendors = vendors.filter((v) => v.status === "removed");

  const activeCustomers = customers.filter((c) => (c.status || "active") === "active");
  const blacklistedCustomers = customers.filter((c) => c.status === "blacklisted");
  const removedCustomers = customers.filter((c) => c.status === "removed");

  const validOrders = orders.filter((o) => !(o.status || "").toLowerCase().includes("cancel"));
  const totalSales = validOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  const deliveredOrders = orders.filter((o) => (o.status || "").toLowerCase().includes("deliver"));
  const pendingOrders = orders.filter((o) => {
    const st = (o.status || "").toLowerCase();
    return !st.includes("deliver") && !st.includes("cancel");
  });

  const displayedOrders =
    orderFilter === "pending"
      ? pendingOrders
      : orderFilter === "delivered"
      ? deliveredOrders
      : orders;

  const displayedVendors =
    vendorFilter === "blacklisted"
      ? blacklistedVendors
      : vendorFilter === "removed"
      ? removedVendors
      : activeVendors;

  const displayedCustomers =
    customerFilter === "blacklisted"
      ? blacklistedCustomers
      : customerFilter === "removed"
      ? removedCustomers
      : activeCustomers;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-14">
      {/* TOP ADMIN HEADER */}
      <header className="bg-slate-950 text-white px-4 py-4 shadow-md sticky top-0 z-30">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight">
                LERWA <span className="text-amber-400">STORE</span>
              </h1>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-400/20 text-amber-300 border border-amber-400/40">
                ADMIN
              </span>
            </div>
            <p className="text-[11px] text-slate-400">{ALLOWED_ADMIN_EMAIL}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchAllData}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 cursor-pointer"
            >
              {loading ? "Refreshing..." : "Refresh Data"}
            </button>
            <button
              onClick={handleAdminLogout}
              className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-extrabold text-white cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-6">
        {/* TOP 5 INTERACTIVE ENTERPRISE KPI BOXES ONLY */}
        <section className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {/* TOTAL VENDORS */}
          <button
            type="button"
            onClick={() => setActiveTab("vendors")}
            className={`text-left p-4 rounded-2xl bg-white border-l-4 transition shadow-xs cursor-pointer ${
              activeTab === "vendors"
                ? "border-slate-950 ring-2 ring-slate-900/15 bg-slate-50"
                : "border-slate-800 hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                TOTAL VENDORS
              </span>
              <span className="text-[10px] font-bold text-slate-400">Manage ?</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {activeVendors.length}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Blacklisted: {blacklistedVendors.length} ? Removed: {removedVendors.length}
            </p>
          </button>

          {/* TOTAL PRODUCTS */}
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`text-left p-4 rounded-2xl bg-white border-l-4 transition shadow-xs cursor-pointer ${
              activeTab === "products"
                ? "border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/30"
                : "border-amber-400 hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                TOTAL PRODUCTS
              </span>
              <span className="text-[10px] font-bold text-amber-700">View ?</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {products.length}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Live catalog items</p>
          </button>

          {/* TOTAL CUSTOMERS */}
          <button
            type="button"
            onClick={() => setActiveTab("customers")}
            className={`text-left p-4 rounded-2xl bg-white border-l-4 transition shadow-xs cursor-pointer ${
              activeTab === "customers"
                ? "border-blue-600 ring-2 ring-blue-600/20 bg-blue-50/30"
                : "border-blue-500 hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                TOTAL CUSTOMERS
              </span>
              <span className="text-[10px] font-bold text-blue-600">Manage ?</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {activeCustomers.length}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Blacklisted: {blacklistedCustomers.length} ? Removed: {removedCustomers.length}
            </p>
          </button>

          {/* TOTAL ORDERS */}
          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`text-left p-4 rounded-2xl bg-white border-l-4 transition shadow-xs cursor-pointer ${
              activeTab === "orders"
                ? "border-emerald-600 ring-2 ring-emerald-600/20 bg-emerald-50/30"
                : "border-emerald-500 hover:shadow-md"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                TOTAL ORDERS
              </span>
              <span className="text-[10px] font-bold text-emerald-700">Filter ?</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {orders.length}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Pending: {pendingOrders.length} ? Delivered: {deliveredOrders.length}
            </p>
          </button>

          {/* TOTAL SALES */}
          <button
            type="button"
            onClick={() => {
              setActiveTab("orders");
              setOrderFilter("delivered");
            }}
            className="col-span-2 sm:col-span-2 text-left p-4 rounded-2xl bg-white border-l-4 border-amber-500 hover:shadow-md transition shadow-xs cursor-pointer flex items-center justify-between"
          >
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                TOTAL SALES (REVENUE)
              </span>
              <p className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1">
                ?{totalSales.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Delivered Revenue: ?
                {deliveredOrders
                  .reduce((s, o) => s + Number(o.total_amount || 0), 0)
                  .toLocaleString("en-IN")}
              </p>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 font-extrabold text-xs border border-emerald-200">
              Delivered Orders ?
            </span>
          </button>
        </section>

        {/* ==================== 1. ORDERS SECTION ==================== */}
        {activeTab === "orders" && (
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-950 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold">Orders Management</h2>
                <p className="text-xs text-slate-400">
                  Date-wise tracking & status filter
                </p>
              </div>
              <div className="flex items-center gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
                <button
                  onClick={() => setOrderFilter("all")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    orderFilter === "all"
                      ? "bg-amber-400 text-slate-950"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  All ({orders.length})
                </button>
                <button
                  onClick={() => setOrderFilter("pending")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    orderFilter === "pending"
                      ? "bg-amber-400 text-slate-950"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Pending ({pendingOrders.length})
                </button>
                <button
                  onClick={() => setOrderFilter("delivered")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    orderFilter === "delivered"
                      ? "bg-emerald-500 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Delivered ({deliveredOrders.length})
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {displayedOrders.length === 0 ? (
                <p className="p-8 text-center text-sm font-bold text-slate-400">
                  Is filter mein koi order nahi hai.
                </p>
              ) : (
                displayedOrders.map((ord) => {
                  const shortId = `LS-${String(ord.id).slice(0, 6).toUpperCase()}`;
                  const isDeliv = (ord.status || "").toLowerCase().includes("deliver");
                  return (
                    <div
                      key={ord.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={ord.selected_image || ord.products?.image_url || "/logo.jpeg"}
                          alt="Product"
                          className="w-14 h-16 rounded-xl object-contain bg-white border border-slate-200 flex-shrink-0"
                        />
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-black text-slate-950 bg-slate-200 px-2 py-0.5 rounded-md">
                              #{shortId}
                            </span>
                            <span className="text-xs font-extrabold text-slate-900">
                              {ord.product_name || ord.products?.name || "Lerwa Product"}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            Customer: <strong>{ord.customer_name}</strong> ({ord.customer_phone})
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Vendor: <strong>{ord.vendors?.shop_name || "Lerwa Store"}</strong> ? Qty:{" "}
                            {ord.quantity} ? {ord.payment_method}
                          </p>
                          <div className="flex flex-wrap gap-3 pt-1 text-[11px] font-semibold text-slate-600">
                            <span>Order Date: {formatDateTime(ord.created_at)}</span>
                            {isDeliv && (
                              <span className="text-emerald-700 font-bold">
                                Delivered Date: {formatDateTime(ord.updated_at || ord.created_at)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                        <span className="text-base font-black text-slate-900">
                          ?{ord.total_amount}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                            isDeliv
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {ord.status}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* ==================== 2. VENDORS SECTION ==================== */}
        {activeTab === "vendors" && (
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-950 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold">Vendors Directory & Security</h2>
                <p className="text-xs text-slate-400">
                  Kisi bhi vendor par click karke Password Reset, Blacklist ya Remove karein
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                  <button
                    onClick={() => setVendorFilter("active")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                      vendorFilter === "active"
                        ? "bg-amber-400 text-slate-950"
                        : "text-slate-300"
                    }`}
                  >
                    Active ({activeVendors.length})
                  </button>
                  <button
                    onClick={() => setVendorFilter("blacklisted")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                      vendorFilter === "blacklisted"
                        ? "bg-red-600 text-white"
                        : "text-slate-300"
                    }`}
                  >
                    Blacklisted ({blacklistedVendors.length})
                  </button>
                  <button
                    onClick={() => setVendorFilter("removed")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                      vendorFilter === "removed"
                        ? "bg-slate-600 text-white"
                        : "text-slate-300"
                    }`}
                  >
                    Removed ({removedVendors.length})
                  </button>
                </div>

                <button
                  onClick={() => setShowAddVendor(true)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  + Add Vendor
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {displayedVendors.length === 0 ? (
                <p className="p-8 text-center text-sm font-bold text-slate-400">
                  Is category mein koi vendor nahi hai.
                </p>
              ) : (
                displayedVendors.map((v) => (
                  <div
                    key={v.id}
                    onClick={() => {
                      setSelectedVendor(v);
                      setTempPasswordInput("");
                    }}
                    className="p-4 flex items-center justify-between gap-3 hover:bg-amber-50/50 cursor-pointer transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-extrabold text-slate-950">
                          {v.shop_name || "Unnamed Shop"}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            (v.status || "active") === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : v.status === "blacklisted"
                              ? "bg-red-100 text-red-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {v.status || "active"}
                        </span>
                        {v.must_reset_password && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900">
                            Temp Password Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        Owner: <strong>{v.owner_name || "-"}</strong> ? Mobile:{" "}
                        <strong>{v.phone}</strong>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Joined: {formatDateTime(v.created_at)}
                      </p>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-slate-900 text-amber-400 text-xs font-extrabold">
                      Manage ?
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* ==================== 3. CUSTOMERS SECTION ==================== */}
        {activeTab === "customers" && (
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-950 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold">Customers Management</h2>
                <p className="text-xs text-slate-400">
                  Customer par click karke PIN Reset, Blacklist, Unblock ya Remove karein
                </p>
              </div>
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                <button
                  onClick={() => setCustomerFilter("active")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    customerFilter === "active"
                      ? "bg-amber-400 text-slate-950"
                      : "text-slate-300"
                  }`}
                >
                  Active ({activeCustomers.length})
                </button>
                <button
                  onClick={() => setCustomerFilter("blacklisted")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    customerFilter === "blacklisted"
                      ? "bg-red-600 text-white"
                      : "text-slate-300"
                  }`}
                >
                  Blacklisted ({blacklistedCustomers.length})
                </button>
                <button
                  onClick={() => setCustomerFilter("removed")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    customerFilter === "removed"
                      ? "bg-slate-600 text-white"
                      : "text-slate-300"
                  }`}
                >
                  Removed ({removedCustomers.length})
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {displayedCustomers.length === 0 ? (
                <p className="p-8 text-center text-sm font-bold text-slate-400">
                  Is filter mein koi customer nahi hai.
                </p>
              ) : (
                displayedCustomers.map((cust) => (
                  <div
                    key={cust.id}
                    onClick={() => setSelectedCustomer(cust)}
                    className="p-4 flex items-center justify-between gap-3 hover:bg-blue-50/40 cursor-pointer transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-extrabold text-slate-950">
                          {cust.name || "Customer"}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            (cust.status || "active") === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : cust.status === "blacklisted"
                              ? "bg-red-100 text-red-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {cust.status || "active"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 font-semibold">
                        Mobile: +91 {cust.phone}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Joined: {formatDateTime(cust.created_at)} ? PIN:{" "}
                        {cust.pin_hash ? "Set" : "Reset / Not Set"}
                      </p>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-slate-900 text-amber-400 text-xs font-extrabold">
                      Manage ?
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* ==================== 4. PRODUCTS SECTION ==================== */}
        {activeTab === "products" && (
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-950 text-white p-4">
              <h2 className="text-base font-extrabold">All Catalog Products ({products.length})</h2>
              <p className="text-xs text-slate-400">Store par listed sabhi kapde</p>
            </div>
            <div className="divide-y divide-slate-200">
              {products.map((prod) => (
                <div key={prod.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={prod.image_url || "/logo.jpeg"}
                      alt={prod.name}
                      className="w-14 h-16 rounded-xl object-contain border border-slate-200 bg-white"
                    />
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">{prod.name}</h3>
                      <p className="text-xs text-slate-500">
                        Category: {prod.category} ? Vendor:{" "}
                        <strong>{prod.vendors?.shop_name || "Lerwa"}</strong>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Added: {formatDateTime(prod.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black text-emerald-700">?{prod.price}</p>
                    {prod.mrp && (
                      <p className="text-[11px] line-through text-slate-400">?{prod.mrp}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* ==================== VENDOR MANAGE MODAL ==================== */}
      {selectedVendor && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 space-y-4 shadow-2xl border-2 border-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-amber-700">
                  Vendor Control Panel
                </span>
                <h3 className="text-base font-black text-slate-950">
                  {selectedVendor.shop_name}
                </h3>
                <p className="text-xs text-slate-600">
                  Owner: {selectedVendor.owner_name} ? Mobile: {selectedVendor.phone}
                </p>
              </div>
              <button
                onClick={() => setSelectedVendor(null)}
                className="w-8 h-8 rounded-full bg-slate-100 font-extrabold cursor-pointer"
              >
                ?
              </button>
            </div>

            {/* Password Reset & Temporary Password */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900">
                  Change / Reset Vendor Password
                </span>
                <span className="text-[11px] font-mono bg-slate-200 px-2 py-0.5 rounded">
                  Current: {selectedVendor.password || "-"}
                </span>
              </div>
              <p className="text-[11px] text-slate-600">
                Yahan random temporary password banayein. Jab vendor isse login karega, uske app mein naya password set karne ka popup aayega.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tempPasswordInput}
                  onChange={(e) => setTempPasswordInput(e.target.value)}
                  placeholder="Enter or Generate Temp Password"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold outline-none focus:border-slate-900"
                />
                <button
                  type="button"
                  onClick={generateRandomTempPassword}
                  className="px-3 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Random
                </button>
              </div>
              <button
                type="button"
                onClick={handleSetVendorTempPassword}
                className="w-full py-2.5 rounded-xl bg-slate-950 text-amber-400 text-xs font-extrabold cursor-pointer"
              >
                Save Temporary Password
              </button>
            </div>

            {/* Blacklist / Unblock / Remove Actions */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {(selectedVendor.status || "active") === "blacklisted" ? (
                <button
                  type="button"
                  onClick={() => handleUpdateVendorStatus(selectedVendor, "active")}
                  className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Unblock Vendor
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleUpdateVendorStatus(selectedVendor, "blacklisted")}
                  className="py-2.5 rounded-xl bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Blacklist Vendor
                </button>
              )}

              {(selectedVendor.status || "active") !== "removed" ? (
                <button
                  type="button"
                  onClick={() => handleUpdateVendorStatus(selectedVendor, "removed")}
                  className="py-2.5 rounded-xl bg-red-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Remove Vendor
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleUpdateVendorStatus(selectedVendor, "active")}
                  className="py-2.5 rounded-xl bg-slate-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Restore Vendor
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CUSTOMER MANAGE MODAL ==================== */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 space-y-4 shadow-2xl border-2 border-blue-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase text-blue-700">
                  Customer Control Panel
                </span>
                <h3 className="text-base font-black text-slate-950">
                  {selectedCustomer.name || "Customer Account"}
                </h3>
                <p className="text-xs text-slate-600">Mobile: +91 {selectedCustomer.phone}</p>
              </div>
              <button
                onClick={() => setSelectedCustomer(null)}
                className="w-8 h-8 rounded-full bg-slate-100 font-extrabold cursor-pointer"
              >
                ?
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="text-xs text-slate-700">
                Status:{" "}
                <strong className="uppercase">{selectedCustomer.status || "active"}</strong>
              </p>
              <p className="text-xs text-slate-700">
                4-Digit PIN:{" "}
                <strong>{selectedCustomer.pin_hash ? "Active / Set" : "Reset Required"}</strong>
              </p>
              <button
                type="button"
                onClick={() => handleResetCustomerPin(selectedCustomer)}
                className="w-full py-2.5 rounded-xl bg-slate-950 text-amber-400 text-xs font-extrabold cursor-pointer mt-1"
              >
                Reset Customer PIN
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(selectedCustomer.status || "active") === "blacklisted" ? (
                <button
                  type="button"
                  onClick={() => handleUpdateCustomerStatus(selectedCustomer, "active")}
                  className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Unblock Customer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleUpdateCustomerStatus(selectedCustomer, "blacklisted")}
                  className="py-2.5 rounded-xl bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Blacklist Customer
                </button>
              )}

              {(selectedCustomer.status || "active") !== "removed" ? (
                <button
                  type="button"
                  onClick={() => handleUpdateCustomerStatus(selectedCustomer, "removed")}
                  className="py-2.5 rounded-xl bg-red-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Remove Customer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleUpdateCustomerStatus(selectedCustomer, "active")}
                  className="py-2.5 rounded-xl bg-slate-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Restore Customer
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== ADD VENDOR MODAL ==================== */}
      {showAddVendor && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddVendor}
            className="bg-white w-full max-w-md rounded-3xl p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-2.5">
              <h3 className="text-base font-extrabold">Add New Vendor</h3>
              <button
                type="button"
                onClick={() => setShowAddVendor(false)}
                className="w-8 h-8 rounded-full bg-slate-100 font-bold cursor-pointer"
              >
                ?
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Shop Name (e.g. Lovely Fashion)"
              value={newVendorShop}
              onChange={(e) => setNewVendorShop(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="text"
              placeholder="Owner Name"
              value={newVendorName}
              onChange={(e) => setNewVendorName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="tel"
              required
              placeholder="10-Digit Mobile Number"
              value={newVendorPhone}
              onChange={(e) => setNewVendorPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Initial Temporary Password"
              value={newVendorPass}
              onChange={(e) => setNewVendorPass(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              disabled={savingVendor}
              className="w-full py-3 rounded-xl bg-slate-950 text-amber-400 font-extrabold text-sm cursor-pointer"
            >
              {savingVendor ? "Saving..." : "Create Vendor Account"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
