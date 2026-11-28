"use client";
import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

export default function AdminDashboard() {
  const [vendors, setVendors] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAllData();
  }, []);

  async function fetchAllData() {
    setLoading(true);
    const [vRes, pRes, oRes] = await Promise.all([
      supabase.from("vendors").select("*").order("created_at", { ascending: false }),
      supabase.from("products").select("*, vendors(shop_name)").order("created_at", { ascending: false }),
      supabase.from("orders").select("*, products(name), vendors(shop_name)").order("created_at", { ascending: false }),
    ]);

    if (vRes.data) setVendors(vRes.data);
    if (pRes.data) setProducts(pRes.data);
    if (oRes.data) setOrders(oRes.data);
    setLoading(false);
  }

  async function updateOrderStatus(orderId: string, newStatus: string) {
    const { error } = await supabase
      .from("orders")
      .update({ status: newStatus })
      .eq("id", orderId);

    if (error) {
      alert("अपडेट एरर: " + error.message);
    } else {
      fetchAllData();
    }
  }

  const totalRevenue = orders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        {/* एडमिन हेडर */}
        <div className="bg-slate-900 text-white p-6 rounded-2xl shadow-md flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold">LERWA STORE — एडमिन कंट्रोल पैनल</h1>
            <p className="text-slate-300 text-sm">सभी दुकानें, लाइव कपड़े और ग्राहक ऑर्डर का पूरा हिसाब</p>
          </div>
          <button
            onClick={fetchAllData}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-semibold transition"
          >
            डेटा रीफ्रेश करें
          </button>
        </div>

        {/* कुल आँकड़े (Summary Cards) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-4 rounded-2xl shadow-sm border">
            <p className="text-xs text-gray-500 font-semibold">कुल दुकानें (Vendors)</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{vendors.length}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl shadow-sm border">
            <p className="text-xs text-gray-500 font-semibold">कुल लाइव कपड़े</p>
            <p className="text-2xl font-extrabold text-indigo-700 mt-1">{products.length}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl shadow-sm border">
            <p className="text-xs text-gray-500 font-semibold">कुल ऑर्डर</p>
            <p className="text-2xl font-extrabold text-rose-700 mt-1">{orders.length}</p>
          </div>
          <div className="bg-white p-4 rounded-2xl shadow-sm border">
            <p className="text-xs text-gray-500 font-semibold">कुल बिक्री (Revenue)</p>
            <p className="text-2xl font-extrabold text-green-700 mt-1">₹{totalRevenue}</p>
          </div>
        </div>

        {loading ? (
          <p className="text-center text-gray-500 py-8">डेटा लोड हो रहा है...</p>
        ) : (
          <div className="space-y-6">
            {/* सभी ऑर्डर्स की सूची */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border">
              <h2 className="text-lg font-bold text-gray-900 mb-4">सभी ग्राहक ऑर्डर ({orders.length})</h2>
              {orders.length === 0 ? (
                <p className="text-gray-500 text-sm">अभी कोई ऑर्डर नहीं आया है।</p>
              ) : (
                <div className="space-y-3">
                  {orders.map((o) => (
                    <div
                      key={o.id}
                      className="border p-4 rounded-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-50"
                    >
                      <div>
                        <p className="font-bold text-gray-900">
                          {o.products?.name} (Qty: {o.quantity}) —{" "}
                          <span className="text-green-700">₹{o.total_amount}</span>
                        </p>
                        <p className="text-sm text-gray-700">
                          ग्राहक: <strong>{o.customer_name}</strong> ({o.customer_phone})
                        </p>
                        <p className="text-xs text-gray-600">
                          पता: {o.customer_address} - {o.pincode} | दुकान:{" "}
                          <strong>{o.vendors?.shop_name}</strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-gray-500">स्टेटस:</span>
                        <select
                          value={o.status}
                          onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                          className="border rounded-lg px-3 py-1.5 text-sm font-semibold bg-white text-gray-900"
                        >
                          <option value="pending">Pending (नया ऑर्डर)</option>
                          <option value="packed">Packed (पैक हो गया)</option>
                          <option value="delivered">Delivered (डिलीवर हो गया)</option>
                          <option value="cancelled">Cancelled (रद्द)</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* विक्रेता और कपड़े */}
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-2xl shadow-sm border">
                <h2 className="text-lg font-bold text-gray-900 mb-3">जुड़ी हुई दुकानें ({vendors.length})</h2>
                <div className="space-y-2">
                  {vendors.map((v) => (
                    <div key={v.id} className="border p-3 rounded-xl text-sm">
                      <p className="font-bold text-gray-900">{v.shop_name}</p>
                      <p className="text-gray-600 text-xs">
                        मालिक: {v.owner_name} • फ़ोन: {v.phone} • पता: {v.address}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm border">
                <h2 className="text-lg font-bold text-gray-900 mb-3">सभी लाइव कपड़े ({products.length})</h2>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {products.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 border p-2.5 rounded-xl text-sm">
                      <img src={p.image_url} alt={p.name} className="w-12 h-12 object-cover rounded" />
                      <div>
                        <p className="font-bold text-gray-900">{p.name}</p>
                        <p className="text-xs text-gray-500">
                          ₹{p.price} • दुकान: {p.vendors?.shop_name}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}