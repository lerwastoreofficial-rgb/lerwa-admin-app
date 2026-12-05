"use client";

import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

const VIOLATION_NOTICE_BLACKLIST =
  "आपको नियमों और शर्तों के उल्लंघन के वजह से ब्लैकलिस्ट किया गया है।";
const VIOLATION_NOTICE_REMOVED =
  "आपको नियमों और शर्तों के उल्लंघन के वजह से रिमूव किया गया है।";

export default function LerwaAdminDashboard() {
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
  const [debugBanner, setDebugBanner] = useState("");

  const [activeModal, setActiveModal] = useState<
    "vendors" | "orders" | "customers" | "products" | null
  >(null);

  const [vendorTab, setVendorTab] = useState<"active" | "blacklisted" | "removed">("active");
  const [orderTab, setOrderTab] = useState<
    "Recent" | "Packed" | "Dispatched" | "Delivered" | "Return" | "Exchange"
  >("Recent");
  const [customerTab, setCustomerTab] = useState<"active" | "blacklisted" | "removed">("active");
  const [productTab, setProductTab] = useState<"active" | "removed">("active");

  const [showAddVendor, setShowAddVendor] = useState(false);
  const [newVendorShop, setNewVendorShop] = useState("");
  const [newVendorName, setNewVendorName] = useState("");
  const [newVendorPhone, setNewVendorPhone] = useState("");
  const [newVendorEmail, setNewVendorEmail] = useState("");
  const [savingVendor, setSavingVendor] = useState(false);

  const [managedVendor, setManagedVendor] = useState<any>(null);
  const [managedCustomer, setManagedCustomer] = useState<any>(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<any>(null);
  const [actionFeedback, setActionFeedback] = useState("");

  const [notifMessage, setNotifMessage] = useState("");
  const [notifTarget, setNotifTarget] = useState<"all_customers" | "all_vendors" | "both">(
    "all_customers"
  );
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifStatus, setNotifStatus] = useState("");

  useEffect(() => {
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
    setDebugBanner("");
    try {
      const [vRes, cRes, pRes, oRes] = await Promise.all([
        supabase.from("vendors").select("*"),
        supabase.from("customers").select("*"),
        supabase.from("products").select("*"),
        supabase.from("orders").select("*"),
      ]);

      const pList = Array.isArray(pRes?.data) ? pRes.data : [];
      const oList = Array.isArray(oRes?.data) ? oRes.data : [];
      const vList = Array.isArray(vRes?.data) ? [...vRes.data] : [];
      const cList = Array.isArray(cRes?.data) ? [...cRes.data] : [];

      const errs: string[] = [];
      if (vRes?.error) errs.push(`Vendors Error: ${vRes.error.message}`);
      if (pRes?.error) errs.push(`Products Error: ${pRes.error.message}`);

      vList.forEach((v) => {
        if (!v.status || v.status === "approved") v.status = "active";
        if (!v.shop_name) v.shop_name = v.name || "Lovely Fashion";
      });

      const seenIds = new Set(
        vList.flatMap((v) => [
          String(v.id || "").trim(),
          String(v.email || "").trim().toLowerCase(),
          String(v.shop_name || "").trim().toLowerCase(),
        ]).filter(Boolean)
      );

      for (const item of [...pList, ...oList]) {
        const rawId = String(
          item.vendor_id || item.user_id || item.seller_id || item.created_by || item.vendor_email || item.shop_name || ""
        ).trim();
        const shopLabel = String(item.shop_name || item.vendor_name || "Lovely Fashion").trim();
        const emailLabel = String(item.vendor_email || item.email || "").trim();
        const checkKeys = [rawId, emailLabel.toLowerCase(), shopLabel.toLowerCase()].filter(Boolean);

        if (checkKeys.length > 0 && !checkKeys.some((k) => seenIds.has(k))) {
          checkKeys.forEach((k) => seenIds.add(k));
          const derivedVendor = {
            id: rawId || `vendor-${Date.now()}`,
            shop_name: shopLabel,
            name: String(item.vendor_name || shopLabel).trim(),
            phone: String(item.vendor_phone || item.phone || "").trim(),
            email: emailLabel,
            status: "active",
            status_notice: "",
          };
          vList.push(derivedVendor);
          supabase.from("vendors").upsert([{
            shop_name: derivedVendor.shop_name,
            name: derivedVendor.name,
            phone: derivedVendor.phone,
            email: derivedVendor.email,
            status: "active",
            status_notice: "",
          }]).then(() => {});
        }
      }

      if (vList.length === 0) {
        const sampleKeys = pList[0] ? Object.keys(pList[0]).join(", ") : "none";
        errs.push(
          `DB Status -> vendors rows: ${vRes?.data?.length ?? 0}, products rows: ${pList.length}, product columns: [${sampleKeys}]`
        );
      }

      if (errs.length > 0) {
        setDebugBanner(errs.join(" | "));
      }

      setVendors(vList);
      setCustomers(cList);
      setProducts(pList);
      setOrders(oList);
    } catch (err: any) {
      setDebugBanner("Fetch Crash: " + (err?.message || String(err)));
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
        status_notice: "",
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

  const handleVendorStatusChange = async (
    vendor: any,
    nextStatus: "active" | "blacklisted" | "removed"
  ) => {
    const noticeText =
      nextStatus === "blacklisted"
        ? VIOLATION_NOTICE_BLACKLIST
        : nextStatus === "removed"
        ? VIOLATION_NOTICE_REMOVED
        : "";

    const { error } = await supabase
      .from("vendors")
      .update({ status: nextStatus, status_notice: noticeText })
      .eq("id", vendor.id);

    if (error) {
      await supabase.from("vendors").update({ status: nextStatus }).eq("id", vendor.id);
    }
    setManagedVendor(null);
    fetchAllAdminData();
  };

  const handleResetVendorPassword = async (vendorEmail?: string) => {
    if (!vendorEmail) {
      setActionFeedback("Is vendor ka email ID darj nahi hai.");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(vendorEmail);
    if (error) setActionFeedback("Error: " + error.message);
    else setActionFeedback(`Password reset link ${vendorEmail} par bhej diya gaya hai!`);
  };

  const handleCustomerStatusChange = async (
    customer: any,
    nextStatus: "active" | "blacklisted" | "removed"
  ) => {
    await supabase.from("customers").update({ status: nextStatus }).eq("id", customer.id);
    setManagedCustomer(null);
    fetchAllAdminData();
  };

  const handleRemoveProduct = async (product: any) => {
    const ok = window.confirm(
      `Kya aap "${product.name || product.title || "Product"}" ko store se remove karna chahte hain?`
    );
    if (!ok) return;

    const { error } = await supabase
      .from("products")
      .update({ status: "removed" })
      .eq("id", product.id);

    if (error) {
      await supabase.from("products").delete().eq("id", product.id);
    }
    fetchAllAdminData();
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifMessage.trim()) return;
    setSendingNotif(true);
    setNotifStatus("");

    const { error } = await supabase.from("notifications").insert([
      {
        title: "Lerwa Store Official Update",
        message: notifMessage.trim(),
        target_audience: notifTarget,
        created_by: user.email,
      },
    ]);

    setSendingNotif(false);
    if (error) {
      setNotifStatus("Alert: " + error.message);
    } else {
      setNotifMessage("");
      setNotifStatus(
        notifTarget === "all_vendors"
          ? "Message sabhi Vendors ki notification bell par bhej diya gaya hai!"
          : notifTarget === "all_customers"
          ? "Message sabhi Customers ki notification bell par bhej diya gaya hai!"
          : "Message sabhi Vendors aur Customers ko bhej diya gaya hai!"
      );
    }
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
              ADMIN CONTROL PANEL
            </span>
            <h1 className="text-xl font-black text-slate-900 mt-2">LERWA STORE</h1>
            <p className="text-xs text-slate-500">Admin credentials se login karein</p>
          </div>
          {loginError && (
            <p className="text-xs font-bold text-rose-600 bg-rose-50 p-2.5 rounded-xl">
              {loginError}
            </p>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Admin Email</label>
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

  const activeVendors = vendors.filter((v) => !v.status || v.status === "active");
  const blacklistedVendors = vendors.filter((v) => v.status === "blacklisted");
  const removedVendors = vendors.filter((v) => v.status === "removed");

  const activeCustomers = customers.filter((c) => !c.status || c.status === "active");
  const blacklistedCustomers = customers.filter((c) => c.status === "blacklisted");
  const removedCustomers = customers.filter((c) => c.status === "removed");

  const activeProducts = products.filter((p) => !p.status || p.status === "active");
  const removedProducts = products.filter((p) => p.status === "removed");

  const getOrdersByStage = (stage: typeof orderTab) => {
    return orders.filter((o) => {
      const st = String(o.status || "Pending").toLowerCase();
      if (stage === "Recent") return st === "pending" || st === "recent" || st === "new" || !o.status;
      if (stage === "Packed") return st === "packed";
      if (stage === "Dispatched") return st === "dispatched" || st === "shipped";
      if (stage === "Delivered") return st === "delivered";
      if (stage === "Return") return st === "return" || st === "returned";
      if (stage === "Exchange") return st === "exchange" || st === "exchanged";
      return false;
    });
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-12">
      <header className="bg-slate-950 text-white px-4 py-3.5 sticky top-0 z-30 shadow-md">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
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
              {loadingData ? "Refreshing..." : "Refresh"}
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

      <main className="max-w-3xl mx-auto p-4 space-y-4">
        {debugBanner && (
          <div className="bg-rose-50 border border-rose-300 text-rose-800 rounded-2xl p-3 text-xs font-bold break-words">
            {debugBanner}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setVendorTab("active");
            setActiveModal("vendors");
          }}
          className="w-full bg-slate-950 hover:bg-slate-900 text-white rounded-3xl p-5 shadow-md border border-slate-800 text-left flex items-center justify-between gap-3 cursor-pointer transition"
        >
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
              VENDORS DIRECTORY
            </span>
            <h2 className="text-base font-extrabold text-slate-200 mt-0.5">
              Total Active Vendors
            </h2>
            <p className="text-3xl sm:text-4xl font-black text-white mt-1">
              {activeVendors.length}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Blacklisted: {blacklistedVendors.length} • Removed: {removedVendors.length}
            </p>
          </div>
          <span className="px-4 py-2.5 rounded-2xl bg-amber-400 text-slate-950 text-xs font-black shrink-0">
            Open Vendors →
          </span>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setOrderTab("Recent");
              setActiveModal("orders");
            }}
            className="bg-white hover:bg-emerald-50/40 rounded-3xl p-4 shadow-sm border border-slate-200 border-l-4 border-l-emerald-500 text-left cursor-pointer transition"
          >
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              TOTAL SOLD ORDERS
            </span>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {orders.length}
            </p>
            <p className="text-[11px] font-semibold text-emerald-700 mt-1">
              Recent, Packed, Return →
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setCustomerTab("active");
              setActiveModal("customers");
            }}
            className="bg-white hover:bg-blue-50/40 rounded-3xl p-4 shadow-sm border border-slate-200 border-l-4 border-l-blue-500 text-left cursor-pointer transition"
          >
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              TOTAL CUSTOMERS
            </span>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {activeCustomers.length}
            </p>
            <p className="text-[11px] font-semibold text-blue-700 mt-1">
              Active &amp; Visited →
            </p>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setProductTab("active");
              setActiveModal("products");
            }}
            className="bg-white hover:bg-amber-50/40 rounded-3xl p-4 shadow-sm border border-slate-200 border-l-4 border-l-amber-500 text-left cursor-pointer transition"
          >
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              TOTAL LIVE PRODUCTS
            </span>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
              {activeProducts.length}
            </p>
            <p className="text-[11px] font-semibold text-amber-700 mt-1">
              Manage Catalog →
            </p>
          </button>

          <div
            aria-disabled="true"
            className="bg-slate-200/70 rounded-3xl p-4 border border-slate-300 border-l-4 border-l-slate-400 text-left select-none opacity-80 cursor-not-allowed"
          >
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              REVENUE &amp; SALES
            </span>
            <p className="text-base font-black text-slate-600 mt-2">Coming Soon</p>
            <p className="text-[11px] font-semibold text-slate-500 mt-1">
              Module abhi locked hai
            </p>
          </div>
        </div>

        <section className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full">
              NOTIFICATION BELL BROADCAST
            </span>
            <h2 className="text-base font-black text-slate-900 mt-1">
              Send Offer, Update or Terms Notice
            </h2>
            <p className="text-xs text-slate-500">
              Ek hi baar mein sabhi Customers ya Vendors ki notification bell par message bhejein
            </p>
          </div>

          <form onSubmit={handleSendNotification} className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "all_customers", label: "All Customers" },
                { id: "all_vendors", label: "All Vendors" },
                { id: "both", label: "Both (Customers + Vendors)" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setNotifTarget(opt.id as any)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border cursor-pointer ${
                    notifTarget === opt.id
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-50 text-slate-700 border-slate-300"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              required
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              placeholder="Naya offer, app update ya niyam-sharton ka message yahan type karein..."
              className="w-full p-3.5 rounded-2xl border border-slate-300 text-xs font-semibold text-slate-900 bg-slate-50 focus:bg-white outline-none"
            />

            {notifStatus && (
              <p className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl">
                {notifStatus}
              </p>
            )}

            <button
              type="submit"
              disabled={sendingNotif}
              className="w-full py-3 rounded-2xl bg-purple-700 hover:bg-purple-600 text-white text-xs font-black tracking-wide cursor-pointer"
            >
              {sendingNotif ? "Sending Notification..." : "Send Notification to Bell"}
            </button>
          </form>
        </section>
      </main>

      {activeModal === "vendors" && (
        <div className="fixed inset-0 bg-black/70 z-40 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-slate-950 text-white p-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">Vendors Directory</h3>
                <p className="text-[11px] text-slate-400">
                  Active, Blacklisted aur Removed vendors ka poora niyantran
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-extrabold cursor-pointer"
              >
                Close ✕
              </button>
            </div>

            <div className="p-4 border-b border-slate-200 space-y-3 bg-slate-50">
              <button
                type="button"
                onClick={() => setShowAddVendor(true)}
                className="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
              >
                + Add New Vendor
              </button>

              <div className="grid grid-cols-3 gap-1.5 bg-slate-200 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setVendorTab("active")}
                  className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                    vendorTab === "active" ? "bg-white text-slate-950 shadow-sm" : "text-slate-600"
                  }`}
                >
                  Active ({activeVendors.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVendorTab("blacklisted")}
                  className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                    vendorTab === "blacklisted"
                      ? "bg-white text-amber-800 shadow-sm"
                      : "text-slate-600"
                  }`}
                >
                  Blacklisted ({blacklistedVendors.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVendorTab("removed")}
                  className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                    vendorTab === "removed" ? "bg-white text-rose-700 shadow-sm" : "text-slate-600"
                  }`}
                >
                  Removed ({removedVendors.length})
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto divide-y divide-slate-100 space-y-2">
              {(vendorTab === "active"
                ? activeVendors
                : vendorTab === "blacklisted"
                ? blacklistedVendors
                : removedVendors
              ).length === 0 ? (
                <p className="py-10 text-center text-xs font-bold text-slate-400">
                  Is category mein koi vendor nahi hai.
                </p>
              ) : (
                (vendorTab === "active"
                  ? activeVendors
                  : vendorTab === "blacklisted"
                  ? blacklistedVendors
                  : removedVendors
                ).map((v) => (
                  <div
                    key={v.id}
                    className="py-3 flex items-center justify-between gap-3 first:pt-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-900">
                        {v.shop_name || v.name || "Vendor"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {v.phone || "No phone"} • {v.email || "Registered Store Vendor"}
                      </p>
                      {v.status === "blacklisted" && (
                        <p className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg mt-1.5">
                          {v.status_notice || VIOLATION_NOTICE_BLACKLIST}
                        </p>
                      )}
                      {v.status === "removed" && (
                        <p className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg mt-1.5">
                          {v.status_notice || VIOLATION_NOTICE_REMOVED}
                        </p>
                      )}
                    </div>

                    {vendorTab !== "removed" && (
                      <button
                        type="button"
                        onClick={() => {
                          setActionFeedback("");
                          setManagedVendor(v);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold shrink-0 cursor-pointer"
                      >
                        Manage
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {activeModal === "orders" && (
        <div className="fixed inset-0 bg-black/70 z-40 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-slate-950 text-white p-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">Total Sold Orders ({orders.length})</h3>
                <p className="text-[11px] text-slate-400">
                  Kisi bhi order par click karke poora address aur date details dekhein
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-extrabold cursor-pointer"
              >
                Close ✕
              </button>
            </div>

            <div className="p-3 bg-slate-50 border-b border-slate-200 flex gap-1.5 overflow-x-auto">
              {(
                ["Recent", "Packed", "Dispatched", "Delivered", "Return", "Exchange"] as const
              ).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setOrderTab(tab)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                    orderTab === tab
                      ? "bg-emerald-600 text-white"
                      : "bg-white text-slate-700 border border-slate-200"
                  }`}
                >
                  {tab} ({getOrdersByStage(tab).length})
                </button>
              ))}
            </div>

            <div className="p-4 overflow-y-auto divide-y divide-slate-100">
              {getOrdersByStage(orderTab).length === 0 ? (
                <p className="py-10 text-center text-xs font-bold text-slate-400">
                  {orderTab} category mein abhi koi order nahi hai.
                </p>
              ) : (
                getOrdersByStage(orderTab).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setSelectedOrderDetail(o)}
                    className="w-full py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-black text-emerald-700">
                        Order ID: #{String(o.id).slice(0, 8)}
                      </p>
                      <p className="text-sm font-black text-slate-900 truncate mt-0.5">
                        {o.product_name || "Ordered Product"}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Customer: {o.customer_name || o.buyer_name || "Customer"} •{" "}
                        {String(o.created_at || "").slice(0, 10)}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-xl shrink-0">
                      Details →
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {activeModal === "customers" && (
        <div className="fixed inset-0 bg-black/70 z-40 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-slate-950 text-white p-4 flex items-center justify-between">
              <h3 className="text-base font-black">Customers Directory</h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-extrabold cursor-pointer"
              >
                Close ✕
              </button>
            </div>

            <div className="p-3 bg-slate-50 border-b border-slate-200 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setCustomerTab("active")}
                className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  customerTab === "active"
                    ? "bg-blue-600 text-white"
                    : "bg-white text-slate-700 border border-slate-200"
                }`}
              >
                Active ({activeCustomers.length})
              </button>
              <button
                type="button"
                onClick={() => setCustomerTab("blacklisted")}
                className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  customerTab === "blacklisted"
                    ? "bg-amber-600 text-white"
                    : "bg-white text-slate-700 border border-slate-200"
                }`}
              >
                Blacklisted ({blacklistedCustomers.length})
              </button>
              <button
                type="button"
                onClick={() => setCustomerTab("removed")}
                className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  customerTab === "removed"
                    ? "bg-rose-600 text-white"
                    : "bg-white text-slate-700 border border-slate-200"
                }`}
              >
                Removed ({removedCustomers.length})
              </button>
            </div>

            <div className="p-4 overflow-y-auto divide-y divide-slate-100">
              {(customerTab === "active"
                ? activeCustomers
                : customerTab === "blacklisted"
                ? blacklistedCustomers
                : removedCustomers
              ).length === 0 ? (
                <p className="py-10 text-center text-xs font-bold text-slate-400">
                  Is category mein koi customer nahi hai.
                </p>
              ) : (
                (customerTab === "active"
                  ? activeCustomers
                  : customerTab === "blacklisted"
                  ? blacklistedCustomers
                  : removedCustomers
                ).map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-black text-slate-900">{c.name || "Customer"}</p>
                      <p className="text-xs text-slate-500">
                        {c.phone || "No phone"} • {c.email || ""}
                      </p>
                    </div>
                    {customerTab !== "removed" && (
                      <button
                        type="button"
                        onClick={() => setManagedCustomer(c)}
                        className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Manage
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {activeModal === "products" && (
        <div className="fixed inset-0 bg-black/70 z-40 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-slate-950 text-white p-4 flex items-center justify-between">
              <h3 className="text-base font-black">Catalog Quality Control</h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-extrabold cursor-pointer"
              >
                Close ✕
              </button>
            </div>

            <div className="p-3 bg-slate-50 border-b border-slate-200 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setProductTab("active")}
                className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  productTab === "active"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-white text-slate-700 border border-slate-200"
                }`}
              >
                Active Products ({activeProducts.length})
              </button>
              <button
                type="button"
                onClick={() => setProductTab("removed")}
                className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  productTab === "removed"
                    ? "bg-rose-600 text-white"
                    : "bg-white text-slate-700 border border-slate-200"
                }`}
              >
                Removed Products ({removedProducts.length})
              </button>
            </div>

            <div className="p-4 overflow-y-auto divide-y divide-slate-100">
              {(productTab === "active" ? activeProducts : removedProducts).length === 0 ? (
                <p className="py-10 text-center text-xs font-bold text-slate-400">
                  Is category mein koi product nahi hai.
                </p>
              ) : (
                (productTab === "active" ? activeProducts : removedProducts).map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {p.image_url ? (
                        <img
                          src={p.image_url}
                          alt={p.name || "Product"}
                          className="w-12 h-14 object-cover rounded-xl border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-14 rounded-xl bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-400 shrink-0">
                          IMG
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-black text-slate-900 truncate">
                          {p.name || p.title || "Product"}
                        </p>
                        <p className="text-xs text-slate-500">
                          Vendor: {p.vendor_name || "Lerwa Fashion"} • ₹
                          {Number(p.price || 0).toLocaleString("en-IN")}
                        </p>
                      </div>
                    </div>

                    {productTab === "active" && (
                      <button
                        type="button"
                        onClick={() => handleRemoveProduct(p)}
                        className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold shrink-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {selectedOrderDetail && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-md space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h4 className="text-base font-black text-slate-900">
                Order #{String(selectedOrderDetail.id).slice(0, 8)}
              </h4>
              <span className="text-xs font-black px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                {selectedOrderDetail.status || "Recent"}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <p>
                <strong className="text-slate-600">Product:</strong>{" "}
                {selectedOrderDetail.product_name || "Item"}
              </p>
              <p>
                <strong className="text-slate-600">Customer Name:</strong>{" "}
                {selectedOrderDetail.customer_name || selectedOrderDetail.buyer_name || "N/A"}
              </p>
              <p>
                <strong className="text-slate-600">Delivery Address:</strong>{" "}
                {selectedOrderDetail.shipping_address ||
                  selectedOrderDetail.address ||
                  "Address recorded in order"}
              </p>
              <p>
                <strong className="text-slate-600">Purchase Date:</strong>{" "}
                {String(selectedOrderDetail.created_at || "").slice(0, 10) || "N/A"}
              </p>
              {selectedOrderDetail.returned_at && (
                <p className="text-amber-800">
                  <strong>Return Date:</strong> {String(selectedOrderDetail.returned_at).slice(0, 10)}
                </p>
              )}
              {selectedOrderDetail.cancelled_at && (
                <p className="text-rose-700">
                  <strong>Cancel Date:</strong>{" "}
                  {String(selectedOrderDetail.cancelled_at).slice(0, 10)}
                </p>
              )}
              {(selectedOrderDetail.cancel_reason || selectedOrderDetail.return_reason) && (
                <p className="bg-rose-50 border border-rose-200 p-2.5 rounded-xl text-rose-800 font-bold">
                  Reason: {selectedOrderDetail.cancel_reason || selectedOrderDetail.return_reason}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedOrderDetail(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
            >
              Close Details
            </button>
          </div>
        </div>
      )}

      {managedVendor && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-sm space-y-3 shadow-2xl">
            <h4 className="text-base font-black text-slate-900">
              {managedVendor.shop_name || managedVendor.name}
            </h4>
            <p className="text-xs text-slate-500">
              {managedVendor.phone || "No phone"} • {managedVendor.email || "No email"}
            </p>
            {actionFeedback && (
              <p className="text-xs font-bold text-emerald-700 bg-emerald-50 p-2.5 rounded-xl">
                {actionFeedback}
              </p>
            )}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => handleResetVendorPassword(managedVendor.email)}
                className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-extrabold cursor-pointer"
              >
                Send Password Reset Link
              </button>

              {managedVendor.status === "blacklisted" && (
                <button
                  type="button"
                  onClick={() => handleVendorStatusChange(managedVendor, "active")}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Re-Activate Vendor
                </button>
              )}

              {(!managedVendor.status || managedVendor.status === "active") && (
                <button
                  type="button"
                  onClick={() => handleVendorStatusChange(managedVendor, "blacklisted")}
                  className="w-full py-2.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold cursor-pointer"
                >
                  Blacklist Vendor (With Violation Notice)
                </button>
              )}

              <button
                type="button"
                onClick={() => handleVendorStatusChange(managedVendor, "removed")}
                className="w-full py-2.5 rounded-xl bg-rose-100 text-rose-800 text-xs font-extrabold cursor-pointer"
              >
                Remove Vendor Permanently
              </button>

              <button
                type="button"
                onClick={() => setManagedVendor(null)}
                className="w-full py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {managedCustomer && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 w-full max-w-sm space-y-2.5 shadow-2xl">
            <h4 className="text-base font-black text-slate-900">
              {managedCustomer.name || "Customer"}
            </h4>
            {managedCustomer.status === "blacklisted" && (
              <button
                type="button"
                onClick={() => handleCustomerStatusChange(managedCustomer, "active")}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
              >
                Re-Activate Customer
              </button>
            )}
            {(!managedCustomer.status || managedCustomer.status === "active") && (
              <button
                type="button"
                onClick={() => handleCustomerStatusChange(managedCustomer, "blacklisted")}
                className="w-full py-2.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold cursor-pointer"
              >
                Blacklist Customer
              </button>
            )}
            <button
              type="button"
              onClick={() => handleCustomerStatusChange(managedCustomer, "removed")}
              className="w-full py-2.5 rounded-xl bg-rose-100 text-rose-800 text-xs font-extrabold cursor-pointer"
            >
              Remove Customer
            </button>
            <button
              type="button"
              onClick={() => setManagedCustomer(null)}
              className="w-full py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showAddVendor && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddVendor}
            className="bg-white rounded-3xl p-5 w-full max-w-sm space-y-3 shadow-2xl"
          >
            <h4 className="text-base font-black text-slate-900">+ Add New Vendor</h4>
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
    </div>
  );
}
