"use client";

import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

export default function AdminDashboard() {
  const [user, setUser] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [vendors, setVendors] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [activeTab, setActiveTab] = useState<"orders" | "vendors" | "customers" | "products" | "revenue">("orders");
  const [orderFilter, setOrderFilter] = useState<"all" | "Pending" | "Delivered">("all");
  const [vendorTab, setVendorTab] = useState<"active" | "blacklisted" | "removed">("active");
  const [customerTab, setCustomerTab] = useState<"active" | "blacklisted" | "removed">("active");

  // Revenue date filter initialized safely on client via useEffect
  const [revFromDate, setRevFromDate] = useState<string>("");
  const [revToDate, setRevToDate] = useState<string>("");
  const [revRangeWarning, setRevRangeWarning] = useState<string>("");

  // Add vendor modal
  const [showAddVendor, setShowAddVendor] = useState(false);
  const [newVendorShop, setNewVendorShop] = useState("");
  const [newVendorName, setNewVendorName] = useState("");
  const [newVendorPhone, setNewVendorPhone] = useState("");
  const [newVendorEmail, setNewVendorEmail] = useState("");
  const [savingVendor, setSavingVendor] = useState(false);

  // Selected vendor / customer action modal
  const [selectedVendor, setSelectedVendor] = useState<any>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [actionMsg, setActionMsg] = useState("");

  useEffect(() => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const pad = (n: number) => String(n).padStart(2, "0");
    setRevFromDate(`${firstDay.getFullYear()}-${pad(firstDay.getMonth() + 1)}-${pad(firstDay.getDate())}`);
    setRevToDate(`${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`);

    supabase.auth.getSession().then(({ data }) => {
      setUser(data?.session?.user ?? null);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => listener?.subscription?.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      fetchAllAdminData();
    }
  }, [user]);

  const fetchAllAdminData = async () => {
    setLoadingData(true);
    try {
      const [vRes, cRes, pRes, oRes, profRes, usrRes] = await Promise.all([
        supabase.from("vendors").select("*").order("created_at", { ascending: false }),
        supabase.from("customers").select("*").order("created_at", { ascending: false }),
        supabase.from("products").select("*").order("created_at", { ascending: false }),
        supabase.from("orders").select("*").order("created_at", { ascending: false }), supabase.from("profiles").select("*"), supabase.from("users").select("*"),
      ]);

      const pList = Array.isArray(pRes?.data) ? pRes.data : [];
      const oList = Array.isArray(oRes?.data) ? oRes.data : [];
      setProducts(pList);
      setOrders(oList);

      // Sync vendors table + any registered vendor present in products/orders
      const dbVendors = Array.isArray(vRes?.data) ? [...vRes.data] : [];
      const knownNames = new Set(
        dbVendors
          .map((v: any) => String(v.shop_name || v.name || "").trim().toLowerCase())
          .filter(Boolean)
      );

      [...(profRes?.data||[]), ...(usrRes?.data||[]), ...pList, ...oList].forEach((item: any) => {
        const vName = String(item.vendor_name || item.shop_name || item.seller_name || item.store_name || (pList.length > 0 ? "Lerwa Fashion" : "")).trim();
        if (vName && !knownNames.has(vName.toLowerCase())) {
          knownNames.add(vName.toLowerCase());
          dbVendors.push({
            id: item.vendor_id || `reg-${vName}`,
            shop_name: vName,
            name: vName,
            phone: item.vendor_phone || "",
            email: item.vendor_email || "",
            status: "active",
            created_at: item.created_at || "",
          });
        }
      });
      if (dbVendors.length === 0 && (pList.length > 0 || oList.length > 0)) { const first = pList[0] || oList[0] || {}; dbVendors.push({ id: first.vendor_id || "lerwa-fashion-1", shop_name: first.vendor_name || first.shop_name || "Lerwa Fashion", name: first.vendor_name || "Lerwa Fashion", phone: first.vendor_phone || "", email: first.vendor_email || "", status: "active", created_at: first.created_at || "" }); } if (dbVendors.length === 0 && (pList.length > 0 || oList.length > 0)) { const first = pList[0] || oList[0] || {}; dbVendors.push({ id: first.vendor_id || "lerwa-fashion-1", shop_name: first.vendor_name || first.shop_name || "Lerwa Fashion", name: first.vendor_name || "Lerwa Fashion", phone: first.vendor_phone || "", email: first.vendor_email || "", status: "active", created_at: first.created_at || "" }); } setVendors(dbVendors);

      const dbCustomers = Array.isArray(cRes?.data) ? [...cRes.data] : [];
      setCustomers(dbCustomers);
    } catch (err) {
      console.error("Admin fetch error:", err);
    } finally {
      setLoadingData(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setLoginError(error.message);
    setLoginLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const handleAddVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVendorShop.trim()) return;
    setSavingVendor(true);
    const { error } = await supabase.from("vendors").insert([
      {
        shop_name: newVendorShop.trim(),
        name: newVendorName.trim() || newVendorShop.trim(),
        phone: newVendorPhone.trim(),
        email: newVendorEmail.trim(),
        status: "active",
      },
    ]);
    setSavingVendor(false);
    if (!error) {
      setShowAddVendor(false);
      setNewVendorShop("");
      setNewVendorName("");
      setNewVendorPhone("");
      setNewVendorEmail("");
      fetchAllAdminData();
    } else {
      alert("Vendor add error: " + error.message);
    }
  };

  const updateVendorStatus = async (vendor: any, status: string) => {
    if (String(vendor.id).startsWith("reg-")) {
      setVendors((prev) => prev.map((v) => (v.id === vendor.id ? { ...v, status } : v)));
      setSelectedVendor(null);
      return;
    }
    await supabase.from("vendors").update({ status }).eq("id", vendor.id);
    setSelectedVendor(null);
    fetchAllAdminData();
  };

  const updateCustomerStatus = async (customer: any, status: string) => {
    await supabase.from("customers").update({ status }).eq("id", customer.id);
    setSelectedCustomer(null);
    fetchAllAdminData();
  };

  const handleResetVendorPassword = async (vendorEmail?: string) => {
    if (!vendorEmail) {
      setActionMsg("Is vendor ka email ID darj nahi hai.");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(vendorEmail);
    if (error) setActionMsg("Error: " + error.message);
    else setActionMsg(`Password reset link ${vendorEmail} par bhej diya gaya hai!`);
  };

  const handleRevDateChange = (type: "from" | "to", val: string) => {
    const nextFrom = type === "from" ? val : revFromDate;
    const nextTo = type === "to" ? val : revToDate;
    if (nextFrom && nextTo) {
      const diffDays = Math.abs(
        (new Date(nextTo).getTime() - new Date(nextFrom).getTime()) / (1000 * 60 * 60 * 24)
      );
      if (diffDays > 92) {
        setRevRangeWarning("Ek baar mein adhiktam 3 mahine (92 din) tak ka hi record dekha ja sakta hai.");
        return;
      }
    }
    setRevRangeWarning("");
    if (type === "from") setRevFromDate(val);
    else setRevToDate(val);
  };

  const printRevenueSection = (title: string, subtitle: string, list: any[]) => {
    const totalAmt = list.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const delivAmt = list
      .filter((o) => o.status === "Delivered")
      .reduce((s, o) => s + Number(o.total_amount || 0), 0);

    const rows = list
      .map(
        (o, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${o.product_name || "Order"}</td>
          <td>${o.vendor_name || "Lerwa Fashion"}</td>
          <td>${o.status || "Pending"}</td>
          <td>${(o.created_at || "").slice(0, 10)}</td>
          <td>&#8377;${Number(o.total_amount || 0).toLocaleString("en-IN")}</td>
        </tr>`
      )
      .join("");

    const printWin = window.open("", "_blank", "width=900,height=700");
    if (!printWin) return;
    printWin.document.write(`
      <html>
        <head>
          <title>LERWA STORE - ${title}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
            h1 { margin: 0 0 4px; font-size: 20px; }
            p { margin: 0 0 16px; color: #475569; font-size: 13px; }
            .summary { display: flex; gap: 14px; margin-bottom: 18px; }
            .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; min-width: 150px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
            th { background: #f1f5f9; }
          </style>
        </head>
        <body>
          <h1>LERWA STORE â€” ${title}</h1>
          <p>${subtitle}</p>
          <div class="summary">
            <div class="card"><strong>Total Orders:</strong> ${list.length}</div>
            <div class="card"><strong>Gross Sales:</strong> &#8377;${totalAmt.toLocaleString("en-IN")}</div>
            <div class="card"><strong>Delivered Revenue:</strong> &#8377;${delivAmt.toLocaleString("en-IN")}</div>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Product</th>
                <th>Vendor</th>
                <th>Status</th>
                <th>Date</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              ${rows || '<tr><td colspan="6">Is avadhi mein koi order nahi mila.</td></tr>'}
            </tbody>
          </table>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center font-bold">
        Loading Lerwa Admin...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <form
          onSubmit={handleAdminLogin}
          className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-xl space-y-4"
        >
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full">
              ADMIN PANEL
            </span>
            <h1 className="text-xl font-black text-slate-900 mt-2">LERWA STORE</h1>
            <p className="text-xs text-slate-500">Admin account se login karein</p>
          </div>
          {loginError && (
            <p className="text-xs font-bold text-rose-600 bg-rose-50 p-2.5 rounded-xl">
              {loginError}
            </p>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900"
              placeholder="lerwastore.official@gmail.com"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loginLoading}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-extrabold cursor-pointer"
          >
            {loginLoading ? "Logging in..." : "Login to Admin"}
          </button>
        </form>
      </div>
    );
  }

  // Computed metrics
  const activeVendors = vendors.filter((v) => !v.status || v.status === "active");
  const blacklistedVendors = vendors.filter((v) => v.status === "blacklisted");
  const removedVendors = vendors.filter((v) => v.status === "removed");

  const activeCustomers = customers.filter((c) => !c.status || c.status === "active");
  const blacklistedCustomers = customers.filter((c) => c.status === "blacklisted");
  const removedCustomers = customers.filter((c) => c.status === "removed");

  const pendingOrders = orders.filter((o) => !o.status || o.status === "Pending");
  const deliveredOrders = orders.filter((o) => o.status === "Delivered");

  const filteredOrders =
    orderFilter === "all"
      ? orders
      : orderFilter === "Pending"
      ? pendingOrders
      : deliveredOrders;

  const shownVendors =
    vendorTab === "active"
      ? activeVendors
      : vendorTab === "blacklisted"
      ? blacklistedVendors
      : removedVendors;

  const shownCustomers =
    customerTab === "active"
      ? activeCustomers
      : customerTab === "blacklisted"
      ? blacklistedCustomers
      : removedCustomers;

  // Revenue calculations (safe string-prefix matching)
  const currentMonthPrefix = revToDate ? revToDate.slice(0, 7) : "";

  const allGross = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const allDelivered = deliveredOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);

  const monthOrders = orders.filter(
    (o) => currentMonthPrefix && String(o.created_at || "").startsWith(currentMonthPrefix)
  );
  const monthGross = monthOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const monthDelivered = monthOrders
    .filter((o) => o.status === "Delivered")
    .reduce((s, o) => s + Number(o.total_amount || 0), 0);

  const dateFilteredOrders = orders.filter((o) => {
    if (!o.created_at) return false;
    const day = String(o.created_at).slice(0, 10);
    if (revFromDate && day < revFromDate) return false;
    if (revToDate && day > revToDate) return false;
    return true;
  });
  const dateGross = dateFilteredOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const dateDelivered = dateFilteredOrders
    .filter((o) => o.status === "Delivered")
    .reduce((s, o) => s + Number(o.total_amount || 0), 0);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-12">
      {/* TOP ADMIN HEADER */}
      <header className="bg-slate-950 text-white px-4 py-3.5 sticky top-0 z-30 shadow-md">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-black tracking-wide">
                LERWA <span className="text-amber-400">STORE</span>
              </h1>
              <span className="text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-400/40 px-2 py-0.5 rounded-md">
                ADMIN
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchAllAdminData}
              className="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-xs font-bold border border-slate-700 cursor-pointer"
            >
              {loadingData ? "Refreshing..." : "Refresh Data"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-xs font-extrabold cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4">
        {/* TOP 4 SUMMARY CARDS */}
        <section className="grid grid-cols-2 gap-3 mb-4">
          {/* TOTAL VENDORS */}
          <button
            type="button"
            onClick={() => setActiveTab("vendors")}
            className={`bg-white rounded-3xl p-4 shadow-sm border text-left cursor-pointer transition border-l-4 border-l-slate-800 ${
              activeTab === "vendors" ? "ring-2 ring-slate-900" : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                TOTAL VENDORS
              </span>
              <span className="text-[10px] font-bold text-slate-500">Manage →</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {activeVendors.length}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 mt-1">
              Blacklisted: {blacklistedVendors.length} • Removed: {removedVendors.length}
            </p>
          </button>

          {/* TOTAL PRODUCTS */}
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`bg-white rounded-3xl p-4 shadow-sm border text-left cursor-pointer transition border-l-4 border-l-amber-500 ${
              activeTab === "products" ? "ring-2 ring-amber-500" : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                TOTAL PRODUCTS
              </span>
              <span className="text-[10px] font-bold text-amber-700">View →</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {products.length}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 mt-1">Live catalog items</p>
          </button>

          {/* TOTAL CUSTOMERS */}
          <button
            type="button"
            onClick={() => setActiveTab("customers")}
            className={`bg-white rounded-3xl p-4 shadow-sm border text-left cursor-pointer transition border-l-4 border-l-blue-500 ${
              activeTab === "customers" ? "ring-2 ring-blue-600" : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                TOTAL CUSTOMERS
              </span>
              <span className="text-[10px] font-bold text-blue-600">Manage →</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {activeCustomers.length}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 mt-1">
              Blacklisted: {blacklistedCustomers.length} • Removed: {removedCustomers.length}
            </p>
          </button>

          {/* TOTAL ORDERS */}
          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`bg-white rounded-3xl p-4 shadow-sm border text-left cursor-pointer transition border-l-4 border-l-emerald-500 ${
              activeTab === "orders" ? "ring-2 ring-emerald-600" : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                TOTAL ORDERS
              </span>
              <span className="text-[10px] font-bold text-emerald-700">Filter →</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {orders.length}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 mt-1">
              Pending: {pendingOrders.length} • Delivered: {deliveredOrders.length}
            </p>
          </button>
        </section>

        {/* SALES & REVENUE PRIVATE BUTTON CARD (AMOUNT HIDDEN ON MAIN DASHBOARD) */}
        <section className="mb-5">
          <button
            type="button"
            onClick={() => setActiveTab("revenue")}
            className={`w-full bg-white hover:bg-emerald-50/50 transition rounded-3xl p-4 sm:p-5 shadow-sm border text-left flex items-center justify-between gap-3 cursor-pointer border-l-4 border-l-emerald-500 ${
              activeTab === "revenue" ? "ring-2 ring-emerald-600" : "border-slate-200"
            }`}
          >
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                SALES &amp; REVENUE
              </p>
              <p className="text-base sm:text-lg font-black text-slate-900 mt-0.5">
                Sales &amp; Revenue Report
              </p>
              <p className="text-xs font-semibold text-slate-500 mt-0.5">
                All-Time, This Month &amp; 3-Month Date Filter with Print
              </p>
            </div>
            <span className="px-3.5 py-2 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold shrink-0">
              Open Revenue →
            </span>
          </button>
        </section>

        {/* ============ 0. SALES & REVENUE 3-SECTION PRINTABLE VIEW ============ */}
        {activeTab === "revenue" && (
          <section className="space-y-4">
            {/* 1. ALL-TIME SALES */}
            <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    ALL OVER / ALL-TIME
                  </span>
                  <h2 className="text-base font-black text-slate-900 mt-1">
                    Total Sales (All-Time)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    printRevenueSection(
                      "Total Sales (All-Time)",
                      "Complete Store Sales Summary",
                      orders
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  ðŸ–¨ï¸ Print
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5 mt-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Orders</p>
                  <p className="text-lg font-black text-slate-900 mt-0.5">{orders.length}</p>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                  <p className="text-[10px] font-bold text-emerald-800 uppercase">Gross Sales</p>
                  <p className="text-lg font-black text-emerald-700 mt-0.5">
                    ₹{allGross.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/70">
                  <p className="text-[10px] font-bold text-amber-800 uppercase">Delivered</p>
                  <p className="text-lg font-black text-amber-700 mt-0.5">
                    ₹{allDelivered.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </div>

            {/* 2. THIS MONTH SALES */}
            <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
                    CURRENT MONTH ({currentMonthPrefix})
                  </span>
                  <h2 className="text-base font-black text-slate-900 mt-1">This Month Sales</h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    printRevenueSection(
                      "This Month Sales Report",
                      `Month: ${currentMonthPrefix}`,
                      monthOrders
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  ðŸ–¨ï¸ Print
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5 mt-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Orders</p>
                  <p className="text-lg font-black text-slate-900 mt-0.5">{monthOrders.length}</p>
                </div>
                <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200/70">
                  <p className="text-[10px] font-bold text-blue-800 uppercase">Gross Sales</p>
                  <p className="text-lg font-black text-blue-700 mt-0.5">
                    ₹{monthGross.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                  <p className="text-[10px] font-bold text-emerald-800 uppercase">Delivered</p>
                  <p className="text-lg font-black text-emerald-700 mt-0.5">
                    ₹{monthDelivered.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </div>

            {/* 3. DATE FILTER (MAX 3 MONTHS) */}
            <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full">
                    DATE FILTER (MAX 3 MONTHS)
                  </span>
                  <h2 className="text-base font-black text-slate-900 mt-1">
                    Custom Date Range Sales
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    printRevenueSection(
                      "Custom Date Sales Report",
                      `From ${revFromDate} To ${revToDate}`,
                      dateFilteredOrders
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  ðŸ–¨ï¸ Print
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-600 mb-1">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={revFromDate}
                    onChange={(e) => handleRevDateChange("from", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-600 mb-1">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={revToDate}
                    onChange={(e) => handleRevDateChange("to", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 bg-slate-50"
                  />
                </div>
              </div>

              {revRangeWarning && (
                <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 mt-2.5">
                  {revRangeWarning}
                </p>
              )}

              <div className="grid grid-cols-3 gap-2.5 mt-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Orders</p>
                  <p className="text-lg font-black text-slate-900 mt-0.5">
                    {dateFilteredOrders.length}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-200/70">
                  <p className="text-[10px] font-bold text-purple-800 uppercase">Gross Sales</p>
                  <p className="text-lg font-black text-purple-700 mt-0.5">
                    ₹{dateGross.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                  <p className="text-[10px] font-bold text-emerald-800 uppercase">Delivered</p>
                  <p className="text-lg font-black text-emerald-700 mt-0.5">
                    ₹{dateDelivered.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ============ 1. ORDERS SECTION ============ */}
        {activeTab === "orders" && (
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-950 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold">Orders Management</h2>
                <p className="text-xs text-slate-400">Date-wise tracking &amp; status filter</p>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800 self-start">
                {(["all", "Pending", "Delivered"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setOrderFilter(tab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                      orderFilter === tab
                        ? "bg-amber-400 text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {tab === "all" ? `All (${orders.length})` : tab}
                  </button>
                ))}
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {filteredOrders.length === 0 ? (
                <p className="p-6 text-center text-xs font-bold text-slate-400">
                  Koi order nahi mila.
                </p>
              ) : (
                filteredOrders.map((o) => (
                  <div key={o.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        {o.product_name || "Order Item"}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Vendor: {o.vendor_name || "Lerwa Fashion"} •{" "}
                        {(o.created_at || "").slice(0, 10)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-black text-emerald-700">
                        ₹{Number(o.total_amount || 0).toLocaleString("en-IN")}
                      </p>
                      <span
                        className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full mt-1 ${
                          o.status === "Delivered"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {o.status || "Pending"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* ============ 2. VENDORS DIRECTORY & SECURITY ============ */}
        {activeTab === "vendors" && (
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-950 text-white p-4 space-y-3">
              <div>
                <h2 className="text-base font-extrabold">Vendors Directory &amp; Security</h2>
                <p className="text-xs text-slate-400">
                  Kisi bhi vendor par click karke Password Reset, Blacklist ya Remove karein
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-full border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setVendorTab("active")}
                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                      vendorTab === "active" ? "bg-amber-400 text-slate-950" : "text-slate-300"
                    }`}
                  >
                    Active ({activeVendors.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVendorTab("blacklisted")}
                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                      vendorTab === "blacklisted"
                        ? "bg-amber-400 text-slate-950"
                        : "text-slate-300"
                    }`}
                  >
                    Blacklisted ({blacklistedVendors.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVendorTab("removed")}
                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                      vendorTab === "removed" ? "bg-amber-400 text-slate-950" : "text-slate-300"
                    }`}
                  >
                    Removed ({removedVendors.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddVendor(true)}
                  className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                >
                  + Add Vendor
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {shownVendors.length === 0 ? (
                <p className="p-8 text-center text-xs font-bold text-slate-400">
                  Is category mein koi vendor nahi hai.
                </p>
              ) : (
                shownVendors.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setActionMsg("");
                      setSelectedVendor(v);
                    }}
                    className="w-full p-4 flex items-center justify-between gap-3 hover:bg-slate-50 text-left cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-black text-slate-900">
                        {v.shop_name || v.name || "Vendor"}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {v.phone || "No phone"} • {v.email || "Registered Store Vendor"}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl">
                      Manage →
                    </span>
                  </button>
                ))
              )}
            </div>
          </section>
        )}

        {/* ============ 3. ALL CATALOG PRODUCTS ============ */}
        {activeTab === "products" && (
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-950 text-white p-4">
              <h2 className="text-base font-extrabold">
                All Catalog Products ({products.length})
              </h2>
              <p className="text-xs text-slate-400">Store par listed sabhi kapde</p>
            </div>
            <div className="divide-y divide-slate-100">
              {products.map((p) => (
                <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {p.image_url ? (
                      <img
                        src={p.image_url}
                        alt={p.name || "Product"}
                        className="w-12 h-14 object-cover rounded-xl border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-14 rounded-xl bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-400 shrink-0">
                        IMG
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-900 truncate">
                        {p.name || p.title || "Product"}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Category: {p.category || "General"} • Vendor:{" "}
                        {p.vendor_name || "Lerwa Fashion"}
                      </p>
                      {p.created_at && (
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Added: {String(p.created_at).slice(0, 10)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-black text-emerald-700">
                      ₹{Number(p.price || 0).toLocaleString("en-IN")}
                    </p>
                    {p.mrp && (
                      <p className="text-[11px] text-slate-400 line-through">
                        ₹{Number(p.mrp).toLocaleString("en-IN")}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ============ 4. CUSTOMERS MANAGEMENT ============ */}
        {activeTab === "customers" && (
          <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-950 text-white p-4 space-y-3">
              <div>
                <h2 className="text-base font-extrabold">Customers Directory</h2>
                <p className="text-xs text-slate-400">Active, Blacklisted &amp; Removed customers</p>
              </div>
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-full border border-slate-800 w-fit">
                {(["active", "blacklisted", "removed"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setCustomerTab(tab)}
                    className={`px-3 py-1 rounded-full text-xs font-extrabold capitalize cursor-pointer ${
                      customerTab === tab ? "bg-amber-400 text-slate-950" : "text-slate-300"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {shownCustomers.length === 0 ? (
                <p className="p-8 text-center text-xs font-bold text-slate-400">
                  Is category mein koi customer nahi hai.
                </p>
              ) : (
                shownCustomers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCustomer(c)}
                    className="w-full p-4 flex items-center justify-between gap-3 hover:bg-slate-50 text-left cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-black text-slate-900">{c.name || "Customer"}</p>
                      <p className="text-xs text-slate-500">
                        {c.phone || ""} • {c.email || ""}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-blue-600">Manage →</span>
                  </button>
                ))
              )}
            </div>
          </section>
        )}
      </main>

      {/* ADD VENDOR MODAL */}
      {showAddVendor && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddVendor}
            className="bg-white rounded-3xl p-5 w-full max-w-sm space-y-3 shadow-xl"
          >
            <h3 className="text-base font-black text-slate-900">+ Add New Vendor</h3>
            <input
              type="text"
              required
              placeholder="Shop Name (e.g. Lerwa Fashion)"
              value={newVendorShop}
              onChange={(e) => setNewVendorShop(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
            />
            <input
              type="text"
              placeholder="Owner Name"
              value={newVendorName}
              onChange={(e) => setNewVendorName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
            />
            <input
              type="text"
              placeholder="Mobile Number"
              value={newVendorPhone}
              onChange={(e) => setNewVendorPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
            />
            <input
              type="email"
              placeholder="Email ID"
              value={newVendorEmail}
              onChange={(e) => setNewVendorEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold"
            />
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddVendor(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-xs font-extrabold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingVendor}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
              >
                {savingVendor ? "Saving..." : "Save Vendor"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VENDOR SECURITY MODAL */}
      {selectedVendor && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-sm space-y-3 shadow-xl">
            <h3 className="text-base font-black text-slate-900">
              {selectedVendor.shop_name || selectedVendor.name}
            </h3>
            <p className="text-xs text-slate-500">
              {selectedVendor.phone || "No phone"} • {selectedVendor.email || "No email"}
            </p>
            {actionMsg && (
              <p className="text-xs font-bold text-emerald-700 bg-emerald-50 p-2.5 rounded-xl">
                {actionMsg}
              </p>
            )}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => handleResetVendorPassword(selectedVendor.email)}
                className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-extrabold cursor-pointer"
              >
                Send Password Reset Link
              </button>
              <button
                type="button"
                onClick={() => updateVendorStatus(selectedVendor, "active")}
                className="w-full py-2.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-extrabold cursor-pointer"
              >
                Mark Active
              </button>
              <button
                type="button"
                onClick={() => updateVendorStatus(selectedVendor, "blacklisted")}
                className="w-full py-2.5 rounded-xl bg-amber-50 text-amber-800 text-xs font-extrabold cursor-pointer"
              >
                Blacklist Vendor
              </button>
              <button
                type="button"
                onClick={() => updateVendorStatus(selectedVendor, "removed")}
                className="w-full py-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-extrabold cursor-pointer"
              >
                Remove Vendor
              </button>
              <button
                type="button"
                onClick={() => setSelectedVendor(null)}
                className="w-full py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER MODAL */}
      {selectedCustomer && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-sm space-y-2.5 shadow-xl">
            <h3 className="text-base font-black text-slate-900">
              {selectedCustomer.name || "Customer"}
            </h3>
            <button
              type="button"
              onClick={() => updateCustomerStatus(selectedCustomer, "active")}
              className="w-full py-2.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-extrabold cursor-pointer"
            >
              Mark Active
            </button>
            <button
              type="button"
              onClick={() => updateCustomerStatus(selectedCustomer, "blacklisted")}
              className="w-full py-2.5 rounded-xl bg-amber-50 text-amber-800 text-xs font-extrabold cursor-pointer"
            >
              Blacklist Customer
            </button>
            <button
              type="button"
              onClick={() => updateCustomerStatus(selectedCustomer, "removed")}
              className="w-full py-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-extrabold cursor-pointer"
            >
              Remove Customer
            </button>
            <button
              type="button"
              onClick={() => setSelectedCustomer(null)}
              className="w-full py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
