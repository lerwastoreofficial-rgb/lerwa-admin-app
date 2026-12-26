"use client";

import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

const VIOLATION_NOTICE_BLACKLIST =
  "गंभीर नीतिगत उल्लंघन के वजह से ब्लैकलिस्ट किया गया है।";
const VIOLATION_NOTICE_REMOVED =
  "गंभीर नीतिगत उल्लंघन के वजह से रिमूव किया गया है।";

function formatOrderDisplayCode(order: any): string {
  const rawCode =
    typeof order?.order_code === "string" ? order.order_code.trim() : "";
  if (rawCode) return rawCode;
  return `#LS-${String(order?.id || "").slice(0, 6).toUpperCase()}`;
}

function matchesAdminOrderQuery(order: any, query: string): boolean {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;

  const fullCode = String(order?.order_code || "").toLowerCase();
  const fullCodeNoDash = fullCode.replace(/[^a-z0-9]/g, "");
  const shortUuid = `ls-${String(order?.id || "").slice(0, 6).toLowerCase()}`;
  const shortUuidNoDash = shortUuid.replace(/[^a-z0-9]/g, "");
  const rawId = String(order?.id || "").toLowerCase();
  const custName = String(order?.customer_name || "").toLowerCase();
  const custPhone = String(order?.customer_phone || "").toLowerCase();
  const prodName = String(order?.product_name || "").toLowerCase();
  const qNoDash = q.replace(/[^a-z0-9]/g, "");

  return (
    fullCode.includes(q) ||
    (qNoDash.length > 0 && fullCodeNoDash.includes(qNoDash)) ||
    shortUuid.includes(q) ||
    (qNoDash.length > 0 && shortUuidNoDash.includes(qNoDash)) ||
    rawId.includes(q) ||
    custName.includes(q) ||
    custPhone.includes(q) ||
    prodName.includes(q)
  );
}

export default function LerwaAdminDashboard() {
  const [user, setUser] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const [vendors, setVendors] = useState<any[]>([]);
  const [deliveryBoys, setDeliveryBoys] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [orderSearchQuery, setOrderSearchQuery] = useState("");
  const [loadingData, setLoadingData] = useState(false);
  const [debugBanner, setDebugBanner] = useState("");

  const [activeSection, setActiveSection] = useState<
    "vendors" | "delivery" | "orders" | "customers" | "products" | null
  >("vendors");
  const [vendorTab, setVendorTab] = useState<"active" | "blacklisted" | "removed">("active");

  // Simple Add Vendor Form (4 fields only)
  const [showAddVendor, setShowAddVendor] = useState(false);
  const [newVendorShop, setNewVendorShop] = useState("");
  const [newVendorName, setNewVendorName] = useState("");
  const [newVendorPhone, setNewVendorPhone] = useState("");
  const [newVendorPassword, setNewVendorPassword] = useState("");
  const [savingVendor, setSavingVendor] = useState(false);
  const [managedVendor, setManagedVendor] = useState<any>(null);
  const [resetVendorPass, setResetVendorPass] = useState("");
  const [resettingPass, setResettingPass] = useState(false);

  // Customer Manage Popup State
  const [managedCustomer, setManagedCustomer] = useState<any>(null);
  const [customerActionLoading, setCustomerActionLoading] = useState(false);

  // Add Delivery Partner / Delivery Boy Form & Manage Popup State
  const [showAddDelivery, setShowAddDelivery] = useState(false);
  const [newDeliveryName, setNewDeliveryName] = useState("");
  const [newDeliveryPhone, setNewDeliveryPhone] = useState("");
  const [newDeliveryPassword, setNewDeliveryPassword] = useState("");
  const [savingDelivery, setSavingDelivery] = useState(false);
  const [managedDelivery, setManagedDelivery] = useState<any>(null);
  const [resetDeliveryPass, setResetDeliveryPass] = useState("");
  const [deliveryActionLoading, setDeliveryActionLoading] = useState(false);

  // Notifications
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMessage, setNotifMessage] = useState("");
  const [notifTarget, setNotifTarget] = useState<"all_customers" | "all_vendors" | "both">("both");
  const [sendingNotif, setSendingNotif] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) fetchAllAdminData();
  }, [user]);

  const fetchAllAdminData = async () => {
    setLoadingData(true);
    setDebugBanner("");
    try {
      const [vRes, cRes, pRes, oRes, dRes] = await Promise.all([
        supabase.from("vendors").select("*"),
        supabase.from("customers").select("*"),
        supabase.from("products").select("*"),
        supabase.from("orders").select("*"),
        supabase.from("delivery_partners").select("*"),
      ]);

      const pList = Array.isArray(pRes?.data) ? pRes.data : [];
      const oList = Array.isArray(oRes?.data) ? oRes.data : [];
      const vList = Array.isArray(vRes?.data) ? [...vRes.data] : [];
      const cList = Array.isArray(cRes?.data) ? [...cRes.data] : [];
      const dList = Array.isArray(dRes?.data) ? [...dRes.data] : [];

      const errs: string[] = [];
      if (vRes?.error) errs.push(`Vendors: ${vRes.error.message}`);
      if (pRes?.error) errs.push(`Products: ${pRes.error.message}`);

      vList.forEach((v) => {
        if (!v.status || v.status === "approved") v.status = "active";
        if (!v.shop_name) v.shop_name = v.name || "Lovely Fashion";
      });

      const seenKeys = new Set(
        vList
          .flatMap((v) => [
            String(v.id || "").trim(),
            String(v.phone || "").trim(),
            String(v.email || "").trim().toLowerCase(),
            String(v.shop_name || "").trim().toLowerCase(),
          ])
          .filter(Boolean)
      );

      for (const item of [...pList, ...oList]) {
        const rawId = String(
          item.vendor_id || item.user_id || item.seller_id || item.created_by || item.shop_name || ""
        ).trim();
        const shopLabel = String(item.shop_name || item.vendor_name || "Lovely Fashion").trim();
        const phoneLabel = String(item.vendor_phone || item.phone || "").trim();
        const emailLabel = String(item.vendor_email || "").trim();
        const keys = [rawId, phoneLabel, emailLabel.toLowerCase(), shopLabel.toLowerCase()].filter(Boolean);

        if (keys.length > 0 && !keys.some((k) => seenKeys.has(k))) {
          keys.forEach((k) => seenKeys.add(k));
          const syncedVendor = {
            id: rawId || `vendor-${Date.now()}`,
            shop_name: shopLabel,
            name: String(item.vendor_name || shopLabel).trim(),
            phone: phoneLabel,
            email: emailLabel,
            status: "active",
            status_notice: "",
            isAutoSynced: true,
          };
          vList.push(syncedVendor);
        }
      }

      if (errs.length > 0) setDebugBanner(errs.join(" | "));
      setVendors(vList);
      setDeliveryBoys(dList);
      setCustomers(cList);
      setProducts(pList);
      setOrders(oList);
    } catch (err: any) {
      setDebugBanner("Fetch Error: " + (err?.message || String(err)));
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
    if (!newVendorShop.trim() || !newVendorPhone.trim() || !newVendorPassword.trim()) {
      alert("कृपया Shop Name, Mobile Number और Password भरें।");
      return;
    }
    setSavingVendor(true);
    const cleanPhone = newVendorPhone.trim().replace(/\D/g, "");

    const { error } = await supabase.from("vendors").insert([
      {
        shop_name: newVendorShop.trim(),
        name: newVendorName.trim() || newVendorShop.trim(),
        phone: cleanPhone,
        password: newVendorPassword.trim(),
        status: "active",
        status_notice: "",
      },
    ]);

    setSavingVendor(false);
    if (!error) {
      setShowAddVendor(false);
      setNewVendorShop("");
      setNewVendorName("");
      setNewVendorPhone("");
      setNewVendorPassword("");
      fetchAllAdminData();
      alert("नया वेंडर सफलतापूर्वक जुड़ गया है!");
    } else {
      alert("Vendor add error: " + error.message);
    }
  };

  const handleAddDeliveryBoy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeliveryName.trim() || !newDeliveryPhone.trim() || !newDeliveryPassword.trim()) {
      alert("कृपया Delivery Boy Name, Mobile Number और Password भरें।");
      return;
    }
    setSavingDelivery(true);
    const cleanPhone = newDeliveryPhone.trim().replace(/\D/g, "");

    const { error } = await supabase.from("delivery_partners").insert([
      {
        name: newDeliveryName.trim(),
        phone: cleanPhone,
        password: newDeliveryPassword.trim(),
        status: "active",
      },
    ]);

    setSavingDelivery(false);
    if (!error) {
      setShowAddDelivery(false);
      setNewDeliveryName("");
      setNewDeliveryPhone("");
      setNewDeliveryPassword("");
      fetchAllAdminData();
      alert("डिलीवरी पार्टनर ID और पासवर्ड बन गया है!");
    } else {
      alert("Delivery Partner Error: " + error.message);
    }
  };

  const handleDeliveryStatusChange = async (
    boy: any,
    nextStatus: "active" | "blocked"
  ) => {
    if (!boy) return;
    setDeliveryActionLoading(true);
    try {
      const { error } = await supabase
        .from("delivery_partners")
        .update({ status: nextStatus })
        .eq("id", boy.id);
      if (error) throw error;
      alert(
        nextStatus === "blocked"
          ? "डिलीवरी पार्टनर ब्लॉक कर दिया गया है।"
          : "डिलीवरी पार्टनर अनब्लॉक कर दिया गया है।"
      );
      setManagedDelivery(null);
      setResetDeliveryPass("");
      await fetchAllAdminData();
    } catch (err: any) {
      alert("Delivery status error: " + (err?.message || String(err)));
    } finally {
      setDeliveryActionLoading(false);
    }
  };

  const handleResetDeliveryPassword = async () => {
    if (!managedDelivery || !resetDeliveryPass.trim()) {
      alert("कृपया नया पासवर्ड लिखें।");
      return;
    }
    if (resetDeliveryPass.trim().length < 4) {
      alert("नया पासवर्ड कम से कम 4 अक्षरों का रखें।");
      return;
    }
    setDeliveryActionLoading(true);
    try {
      const { error } = await supabase
        .from("delivery_partners")
        .update({ password: resetDeliveryPass.trim() })
        .eq("id", managedDelivery.id);
      if (error) throw error;
      setResetDeliveryPass("");
      alert("डिलीवरी पार्टनर का पासवर्ड सफलतापूर्वक रिसेट हो गया है!");
      await fetchAllAdminData();
    } catch (err: any) {
      alert("Password reset error: " + (err?.message || String(err)));
    } finally {
      setDeliveryActionLoading(false);
    }
  };

  const handleResetVendorPassword = async () => {
    if (!managedVendor || !resetVendorPass.trim()) {
      alert("कृपया नया पासवर्ड लिखें।");
      return;
    }
    setResettingPass(true);
    const { error } = await supabase
      .from("vendors")
      .update({ password: resetVendorPass.trim() })
      .eq("id", managedVendor.id);
    setResettingPass(false);
    if (!error) {
      setResetVendorPass("");
      alert("वेंडर का पासवर्ड सफलतापूर्वक रिसेट हो गया है!");
      fetchAllAdminData();
    } else {
      alert("Password reset error: " + error.message);
    }
  };

  const handleVendorStatusChange = async (
    vendor: any,
    nextStatus: "active" | "blacklisted" | "removed"
  ) => {
    const notice =
      nextStatus === "blacklisted"
        ? VIOLATION_NOTICE_BLACKLIST
        : nextStatus === "removed"
        ? VIOLATION_NOTICE_REMOVED
        : "";
    if (vendor.isAutoSynced) {
      await supabase.from("vendors").insert([
        {
          shop_name: vendor.shop_name || "Lovely Fashion",
          name: vendor.name || vendor.shop_name || "Lovely Fashion",
          phone: vendor.phone || "",
          email: vendor.email || "",
          status: nextStatus,
          status_notice: notice,
        },
      ]);
    } else {
      await supabase
        .from("vendors")
        .update({ status: nextStatus, status_notice: notice })
        .eq("id", vendor.id);
    }
    setManagedVendor(null);
    fetchAllAdminData();
  };

  const handleCustomerManageAction = async (
    customer: any,
    action: "reset_password" | "block" | "unblock"
  ) => {
    if (!customer) return;
    setCustomerActionLoading(true);
    try {
      let payload: Record<string, any> = {};
      let successMsg = "";

      if (action === "reset_password") {
        payload = { password_reset_allowed: true };
        successMsg =
          "पासवर्ड रीसेट ऑन हो गया है। अब कस्टमर मोबाइल नंबर डालते ही नया पासवर्ड बना पाएगा।";
      } else if (action === "block") {
        payload = { status: "blocked", password_reset_allowed: false };
        successMsg = "कस्टमर ब्लॉक कर दिया गया है।";
      } else {
        payload = { status: "active" };
        successMsg = "कस्टमर अनब्लॉक कर दिया गया है।";
      }

      const { error } = await supabase
        .from("customers")
        .update(payload)
        .eq("id", customer.id);

      if (error) throw error;

      alert(successMsg);
      setManagedCustomer(null);
      await fetchAllAdminData();
    } catch (err: any) {
      alert("Customer action error: " + (err?.message || String(err)));
    } finally {
      setCustomerActionLoading(false);
    }
  };

  const handleDeleteProduct = async (product: any) => {
    if (!confirm(`क्या आप "${product.name || product.title}" को डिलीट करना चाहते हैं?`)) return;
    await supabase.from("products").delete().eq("id", product.id);
    fetchAllAdminData();
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMessage.trim()) return;
    setSendingNotif(true);
    const { error } = await supabase.from("notifications").insert([
      {
        title: notifTitle.trim(),
        message: notifMessage.trim(),
        target: notifTarget,
      },
    ]);
    setSendingNotif(false);
    if (!error) {
      setNotifTitle("");
      setNotifMessage("");
      alert("नोटिफिकेशन भेज दिया गया!");
    } else {
      alert("Notification Error: " + error.message);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white font-bold">
        Loading Lerwa Admin...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
        <form
          onSubmit={handleAdminLogin}
          className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl"
        >
          <div className="text-center">
            <h1 className="text-2xl font-black text-amber-400 tracking-wide">LERWA ADMIN</h1>
            <p className="text-xs text-slate-400 mt-1">Central Ecosystem Control Panel</p>
          </div>
          {loginError && (
            <div className="bg-red-950/70 border border-red-700 text-red-200 text-xs p-2.5 rounded-lg">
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
              className="w-full mt-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
              placeholder="admin@lerwastore.in"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-300">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loginLoading}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
          >
            {loginLoading ? "Logging in..." : "Login to Admin Panel"}
          </button>
        </form>
      </div>
    );
  }

  const filteredVendors = vendors.filter((v) => (v.status || "active") === vendorTab);
  const filteredOrders = orders.filter((o) => matchesAdminOrderQuery(o, orderSearchQuery));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-amber-400 tracking-wide">LERWA STORE ADMIN</h1>
          <p className="text-[11px] text-slate-400">Vendors • Delivery Boys • Orders • Products</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchAllAdminData}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
          >
            {loadingData ? "Syncing..." : "↻ Refresh"}
          </button>
          <button
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-lg bg-red-600/20 border border-red-700 text-red-300 text-xs font-bold cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 space-y-5">
        {debugBanner && (
          <div className="bg-amber-950/60 border border-amber-700 text-amber-200 text-xs p-3 rounded-xl">
            {debugBanner}
          </div>
        )}

        {/* Top Navigation Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { key: "vendors", label: "Vendors", count: vendors.length, color: "border-amber-500/60" },
            { key: "delivery", label: "Delivery Boys", count: deliveryBoys.length, color: "border-emerald-500/60" },
            { key: "orders", label: "Orders", count: orders.length, color: "border-sky-500/60" },
            { key: "products", label: "Products", count: products.length, color: "border-purple-500/60" },
            { key: "customers", label: "Customers", count: customers.length, color: "border-pink-500/60" },
          ].map((card) => (
            <button
              key={card.key}
              onClick={() => setActiveSection(card.key as any)}
              className={`p-3.5 rounded-2xl bg-slate-900 border text-left transition cursor-pointer ${
                activeSection === card.key
                  ? `${card.color} ring-2 ring-amber-400/40 bg-slate-800/90`
                  : "border-slate-800 hover:border-slate-700"
              }`}
            >
              <div className="text-xs text-slate-400 font-semibold">{card.label}</div>
              <div className="text-2xl font-black text-white mt-1">{card.count}</div>
            </button>
          ))}
        </div>

        {/* SECTION 1: VENDORS */}
        {activeSection === "vendors" && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                {(["active", "blacklisted", "removed"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setVendorTab(tab)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                      vendorTab === tab
                        ? "bg-amber-500 text-slate-950"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {tab} ({vendors.filter((v) => (v.status || "active") === tab).length})
                  </button>
                ))}
              </div>
              <button
                onClick={() => setShowAddVendor(!showAddVendor)}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                + Add New Vendor
              </button>
            </div>

            {showAddVendor && (
              <form
                onSubmit={handleAddVendor}
                className="bg-slate-950 border border-amber-500/40 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <div className="sm:col-span-2 text-sm font-black text-amber-400">
                  नया वेंडर जोड़ें (Simple Setup)
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300">Shop Name *</label>
                  <input
                    type="text"
                    required
                    value={newVendorShop}
                    onChange={(e) => setNewVendorShop(e.target.value)}
                    placeholder="जैसे: Lovely Fashion"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300">Vendor Name *</label>
                  <input
                    type="text"
                    required
                    value={newVendorName}
                    onChange={(e) => setNewVendorName(e.target.value)}
                    placeholder="दुकानदार का नाम"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={newVendorPhone}
                    onChange={(e) => setNewVendorPhone(e.target.value)}
                    placeholder="10 अंकों का मोबाइल नंबर"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300">Create Password *</label>
                  <input
                    type="text"
                    required
                    value={newVendorPassword}
                    onChange={(e) => setNewVendorPassword(e.target.value)}
                    placeholder="वेंडर के लिए पासवर्ड बनाएं"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddVendor(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingVendor}
                    className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    {savingVendor ? "Saving..." : "Save Vendor"}
                  </button>
                </div>
              </form>
            )}

            {filteredVendors.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">
                इस टैब में कोई वेंडर नहीं है।
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredVendors.map((v, idx) => {
                  const vendorProductsCount = products.filter(
                    (p) =>
                      String(p.vendor_id || p.user_id || p.shop_name || "").trim() ===
                        String(v.id || "").trim() ||
                      String(p.shop_name || "").toLowerCase() ===
                        String(v.shop_name || "").toLowerCase()
                  ).length;

                  return (
                    <div
                      key={v.id || idx}
                      className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-base text-white">
                            {v.shop_name || "Lovely Fashion"}
                          </span>
                          {v.isAutoSynced && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                              Active Seller
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-amber-300 font-mono break-all">
                          Vendor ID: {v.id || "N/A"}
                        </div>
                        <div className="text-xs text-slate-300">Owner: {v.name || "-"}</div>
                        <div className="text-xs text-slate-400">
                          Mobile: {v.phone || "Not set"} • Password: ••••••••
                        </div>
                        <div className="text-[11px] text-emerald-400 font-bold">
                          Listed Products: {vendorProductsCount}
                        </div>
                      </div>
                      <button
                        onClick={() => setManagedVendor(v)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer flex-shrink-0"
                      >
                        Manage
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* SECTION 2: DELIVERY PARTNERS / DELIVERY BOYS */}
        {activeSection === "delivery" && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-emerald-400">
                  Delivery Partners / Delivery Boys
                </h2>
                <p className="text-xs text-slate-400">
                  यहाँ से डिलीवरी बॉय की ID (Mobile) और Password बनाएं
                </p>
              </div>
              <button
                onClick={() => setShowAddDelivery(!showAddDelivery)}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
              >
                + Add Delivery Boy
              </button>
            </div>

            {showAddDelivery && (
              <form
                onSubmit={handleAddDeliveryBoy}
                className="bg-slate-950 border border-emerald-500/40 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                <div>
                  <label className="text-[11px] font-bold text-slate-300">Delivery Boy Name *</label>
                  <input
                    type="text"
                    required
                    value={newDeliveryName}
                    onChange={(e) => setNewDeliveryName(e.target.value)}
                    placeholder="पूरा नाम"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300">Mobile Number (ID) *</label>
                  <input
                    type="tel"
                    required
                    value={newDeliveryPhone}
                    onChange={(e) => setNewDeliveryPhone(e.target.value)}
                    placeholder="10 अंकों का मोबाइल नंबर"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-300">Create Password *</label>
                  <input
                    type="text"
                    required
                    value={newDeliveryPassword}
                    onChange={(e) => setNewDeliveryPassword(e.target.value)}
                    placeholder="लॉगिन पासवर्ड बनाएं"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddDelivery(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingDelivery}
                    className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    {savingDelivery ? "Creating..." : "Create Delivery ID"}
                  </button>
                </div>
              </form>
            )}

            {deliveryBoys.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">
                अभी कोई डिलीवरी पार्टनर नहीं जुड़ा है। ऊपर "+ Add Delivery Boy" पर क्लिक करें।
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {deliveryBoys.map((boy) => (
                  <div
                    key={boy.id}
                    className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-white">{boy.name}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            boy.status === "blocked"
                              ? "bg-red-500/20 text-red-300 border border-red-600/50"
                              : "bg-emerald-500/20 text-emerald-300 border border-emerald-600/50"
                          }`}
                        >
                          {boy.status === "blocked" ? "Blocked" : "Active"}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300">Login ID (Mobile): {boy.phone}</div>
                      <div className="text-xs text-slate-400">Password: •••••••• (Hidden)</div>
                    </div>
                    <button
                      onClick={() => {
                        setManagedDelivery(boy);
                        setResetDeliveryPass("");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer flex-shrink-0"
                    >
                      Manage
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* SECTION 3: ORDERS */}
        {activeSection === "orders" && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-black text-sky-400">
                All Orders ({filteredOrders.length} / {orders.length})
              </h2>
            </div>

            <div className="relative">
              <input
                type="text"
                value={orderSearchQuery}
                onChange={(e) => setOrderSearchQuery(e.target.value)}
                placeholder="🔍 लास्ट 5 डिजिट (जैसे 00003), पूरा Order ID, कस्टमर का नाम या मोबाइल नंबर डालें..."
                className="w-full px-3.5 py-2.5 pr-9 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white font-semibold focus:outline-none focus:border-sky-400"
              />
              {orderSearchQuery && (
                <button
                  type="button"
                  onClick={() => setOrderSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs font-black cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {filteredOrders.length === 0 ? (
                <div className="p-6 text-center text-slate-400 text-xs rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <p>
                    {orderSearchQuery.trim()
                      ? `"${orderSearchQuery}" से मेल खाता कोई ऑर्डर नहीं मिला।`
                      : "अभी कोई ऑर्डर उपलब्ध नहीं है।"}
                  </p>
                  {orderSearchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setOrderSearchQuery("")}
                      className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-black cursor-pointer"
                    >
                      सर्च साफ़ करें
                    </button>
                  )}
                </div>
              ) : (
                filteredOrders.map((o) => (
                  <div
                    key={o.id}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-mono font-black text-amber-300">
                        Order ID: {formatOrderDisplayCode(o)}
                      </div>
                      <div className="font-bold text-white">
                        {o.product_name || "Order"} • ₹{o.total_amount || o.price || 0}
                      </div>
                      <div className="text-slate-400">
                        Customer: {o.customer_name || "-"} ({o.customer_phone || "-"})
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-300 font-bold">
                      {o.status || "Pending"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* SECTION 4: PRODUCTS */}
        {activeSection === "products" && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h2 className="text-base font-black text-purple-400">All Products ({products.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{p.name || p.title}</div>
                    <div className="text-slate-400">
                      ₹{p.price} • Shop: {p.shop_name || "Lovely Fashion"}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteProduct(p)}
                    className="px-2.5 py-1 rounded-lg bg-red-600/20 text-red-300 border border-red-700 font-bold cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* SECTION 5: CUSTOMERS */}
        {activeSection === "customers" && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <h2 className="text-base font-black text-pink-400">Customers ({customers.length})</h2>
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {customers.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white">{c.name || "Customer"}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.status === "blocked"
                            ? "bg-red-500/20 text-red-300"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {c.status === "blocked" ? "Blocked" : "Active"}
                      </span>
                      {c.password_reset_allowed && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300">
                          Reset Pending
                        </span>
                      )}
                    </div>
                    <div className="text-slate-400">{c.phone || c.email || "-"}</div>
                  </div>
                  <button
                    onClick={() => setManagedCustomer(c)}
                    className="px-3 py-1.5 rounded-lg bg-pink-500 hover:bg-pink-400 text-slate-950 font-black cursor-pointer flex-shrink-0"
                  >
                    Manage
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quick Broadcast Notification */}
        <form
          onSubmit={handleSendNotification}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
        >
          <div className="text-sm font-black text-amber-400">Send App Notification</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              placeholder="Title"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs"
            />
            <input
              type="text"
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              placeholder="Message"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs"
            />
            <div className="flex gap-2">
              <select
                value={notifTarget}
                onChange={(e) => setNotifTarget(e.target.value as any)}
                className="px-2 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs"
              >
                <option value="both">Both</option>
                <option value="all_customers">Customers</option>
                <option value="all_vendors">Vendors</option>
              </select>
              <button
                type="submit"
                disabled={sendingNotif}
                className="flex-1 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-black cursor-pointer"
              >
                Send
              </button>
            </div>
          </div>
        </form>
      </main>

      {/* Delivery Partner Manage Popup */}
      {managedDelivery && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 max-w-sm w-full space-y-3">
            <div>
              <h3 className="font-black text-white">
                Manage Delivery Partner: {managedDelivery.name}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Mobile (ID): {managedDelivery.phone || "-"}
              </p>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
              <label className="text-[11px] font-bold text-slate-300 block">
                Reset Password (गोपनीय)
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={resetDeliveryPass}
                  onChange={(e) => setResetDeliveryPass(e.target.value)}
                  placeholder="नया पासवर्ड दर्ज करें"
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleResetDeliveryPassword}
                  disabled={deliveryActionLoading}
                  className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  {deliveryActionLoading ? "..." : "Reset"}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                disabled={deliveryActionLoading}
                onClick={() => handleDeliveryStatusChange(managedDelivery, "blocked")}
                className="py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Block
              </button>
              <button
                disabled={deliveryActionLoading}
                onClick={() => handleDeliveryStatusChange(managedDelivery, "active")}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Unblock
              </button>
              <button
                disabled={deliveryActionLoading}
                onClick={() => {
                  setManagedDelivery(null);
                  setResetDeliveryPass("");
                }}
                className="py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Manage Popup */}
      {managedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 max-w-sm w-full space-y-3">
            <div>
              <h3 className="font-black text-white">
                Manage Customer: {managedCustomer.name || "Customer"}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {managedCustomer.phone || managedCustomer.email || "-"}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                disabled={customerActionLoading}
                onClick={() => handleCustomerManageAction(managedCustomer, "reset_password")}
                className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {customerActionLoading ? "Please wait..." : "Reset Password"}
              </button>
              <button
                disabled={customerActionLoading}
                onClick={() => handleCustomerManageAction(managedCustomer, "block")}
                className="py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Block
              </button>
              <button
                disabled={customerActionLoading}
                onClick={() => handleCustomerManageAction(managedCustomer, "unblock")}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Unblock
              </button>
              <button
                disabled={customerActionLoading}
                onClick={() => setManagedCustomer(null)}
                className="py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Vendor Status Modal */}
      {managedVendor && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 max-w-sm w-full space-y-3">
            <h3 className="font-black text-white">Manage: {managedVendor.shop_name}</h3>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
              <label className="text-[11px] font-bold text-slate-300 block">
                Reset Vendor Password (गोपनिय)
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={resetVendorPass}
                  onChange={(e) => setResetVendorPass(e.target.value)}
                  placeholder="नया पासवर्ड दर्ज करें"
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleResetVendorPassword}
                  disabled={resettingPass}
                  className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black cursor-pointer"
                >
                  {resettingPass ? "..." : "Reset"}
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => handleVendorStatusChange(managedVendor, "active")}
                className="py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                Mark Active
              </button>
              <button
                onClick={() => handleVendorStatusChange(managedVendor, "blacklisted")}
                className="py-2 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                Blacklist Vendor
              </button>
              <button
                onClick={() => handleVendorStatusChange(managedVendor, "removed")}
                className="py-2 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
              >
                Remove Vendor
              </button>
              <button
                onClick={() => {
                  setManagedVendor(null);
                  setResetVendorPass("");
                }}
                className="py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}