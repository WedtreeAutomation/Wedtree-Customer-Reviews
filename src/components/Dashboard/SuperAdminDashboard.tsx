import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  Store, MessageSquare, AlertTriangle, Star, RefreshCw,
  ThumbsUp, ThumbsDown, Download, Star as GoogleStar,
  ShoppingBag, FileText,
} from 'lucide-react';
import axios from 'axios';

// ─── types ───────────────────────────────────────────────────────────────────

interface StoreData {
  store: string;
  total_reviews: number;
  negative_reviews: number;
  avg_rating: number;
  csat_score: number;
  unique_customers: number;
  google_rating?: number;
  google_total_reviews?: number;
}

interface MonthlyData {
  month: string;
  month_key: string;
  orders: number;
  reviews: number;
}

// ─── scoped styles (unique attribute prevents bleed) ─────────────────────────

const DASHBOARD_STYLES = `
  [data-sad] { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
  [data-sad] * { box-sizing: border-box; }

  [data-sad] .store-list {
    display: flex; flex-direction: column; gap: 16px;
    max-height: 540px; overflow-y: auto; padding: 2px 4px 2px 2px;
  }
  [data-sad] .store-list::-webkit-scrollbar { width: 5px; }
  [data-sad] .store-list::-webkit-scrollbar-track { background: #f1f1f1; border-radius: 10px; }
  [data-sad] .store-list::-webkit-scrollbar-thumb { background: #c084fc; border-radius: 10px; }

  [data-sad] .scard {
    background: white; border-radius: 18px; padding: 18px;
    box-shadow: 0 2px 6px rgba(0,0,0,0.04); border: 1px solid #e9eef3;
    transition: box-shadow 0.2s, transform 0.2s;
  }
  [data-sad] .scard:hover {
    box-shadow: 0 8px 24px rgba(0,0,0,0.08);
    border-color: #c7d2fe; transform: translateY(-2px);
  }
  [data-sad] .scard-header {
    display: flex; justify-content: space-between;
    align-items: flex-start; gap: 12px; margin-bottom: 16px; flex-wrap: wrap;
  }
  [data-sad] .scard-name {
    font-size: 1rem; font-weight: 700; color: #1a1f36;
    line-height: 1.4; flex: 1; word-break: break-word;
  }
  [data-sad] .rbadge {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 5px 12px; border-radius: 40px;
    font-size: 0.85rem; font-weight: 700; white-space: nowrap;
  }
  [data-sad] .rbadge.hi  { background:#ecfdf5; color:#065f46; }
  [data-sad] .rbadge.mid { background:#fffbeb; color:#b45309; }
  [data-sad] .rbadge.lo  { background:#fef2f2; color:#991b1b; }

  [data-sad] .stat-grid {
    display: grid; grid-template-columns: repeat(2,1fr); gap: 12px; margin-bottom: 16px;
  }
  @media (min-width: 480px) {
    [data-sad] .stat-grid { grid-template-columns: repeat(3,1fr); }
  }
  [data-sad] .stat-item {
    background: #fafcff; border-radius: 12px;
    padding: 10px 8px; text-align: center; border: 1px solid #f0f2f5;
  }
  [data-sad] .stat-lbl {
    font-size: 0.65rem; font-weight: 600; text-transform: uppercase;
    letter-spacing: 0.5px; color: #6b7280; margin-bottom: 5px;
  }
  [data-sad] .stat-val { font-size: 1.2rem; font-weight: 800; color: #1f2937; line-height: 1.2; }
  [data-sad] .stat-val.csat  { color: #8b5cf6; }
  [data-sad] .stat-val.google{ color: #ea4335; }

  [data-sad] .prog-bg   { background:#e5e7eb; border-radius:20px; height:7px; overflow:hidden; }
  [data-sad] .prog-fill {
    background: linear-gradient(90deg,#10b981,#34d399);
    height:100%; border-radius:20px; transition: width 0.4s ease;
  }

  @keyframes sad-spin { to { transform: rotate(360deg); } }
  @keyframes monthlyPulse {
    0%   { transform: translateX(-100%); }
    50%  { transform: translateX(180%); }
    100% { transform: translateX(180%); }
  }

  /* responsive grid overrides */
  @media (max-width: 640px) {
    [data-sad] .summary-grid { grid-template-columns: repeat(2,1fr) !important; }
    [data-sad] .chart-grid   { grid-template-columns: 1fr !important; }
    [data-sad] .secondary-grid { grid-template-columns: 1fr !important; }
    [data-sad] .header-row { flex-direction: column !important; align-items: flex-start !important; }
    [data-sad] .header-actions { width: 100%; justify-content: flex-start !important; flex-wrap: wrap; }
    [data-sad] .monthly-stats-grid { grid-template-columns: 1fr !important; }
  }
  @media (max-width: 400px) {
    [data-sad] .summary-grid { grid-template-columns: 1fr !important; }
  }
`;

// ─── component ───────────────────────────────────────────────────────────────

const SuperAdminDashboard: React.FC = () => {
  const [storesData,    setStoresData]    = useState<StoreData[]>([]);
  const [monthlyData,   setMonthlyData]   = useState<MonthlyData[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [loadingMonthly,setLoadingMonthly]= useState(false);
  const [error,         setError]         = useState<string | null>(null);
  const [lastUpdated,   setLastUpdated]   = useState<Date>(new Date());

  const BASE = import.meta.env.VITE_API_BASE_URL as string;

  // inject scoped styles once
  useEffect(() => {
    const tag = document.createElement('style');
    tag.textContent = DASHBOARD_STYLES;
    document.head.appendChild(tag);
    return () => { document.head.removeChild(tag); };
  }, []);

  // ── data fetchers ──────────────────────────────────────────────────────────

  const fetchGoogleReviews = useCallback(async (): Promise<Map<string, { rating: number; count: number }>> => {
    try {
      const resp = await fetch(`${BASE}/google-reviews`);
      if (!resp.ok) throw new Error('Google reviews failed');
      const stores: any[] = await resp.json();
      const map = new Map<string, { rating: number; count: number }>();
      stores.forEach(s => map.set(s.store_location, { rating: s.average_rating, count: s.total_reviews }));
      return map;
    } catch {
      return new Map();
    }
  }, [BASE]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('token') || sessionStorage.getItem('token');

      // analytics + Google reviews fire in parallel
      const [analyticsResp, googleMap] = await Promise.all([
        axios.get(`${BASE}/analytics/stores`, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        }),
        fetchGoogleReviews(),
      ]);

      // build location → google data lookup
      const locMap = new Map<string, { rating: number; count: number }>();
      googleMap.forEach((data, googleStore) => {
        const m = googleStore.match(/- (.+)$/);
        locMap.set(m ? m[1].trim() : googleStore, data);
      });

      const merged: StoreData[] = (analyticsResp.data as StoreData[]).map(store => {
        const m   = store.store.match(/- (.+)$/);
        const loc = m ? m[1].trim() : store.store;
        const gd  = locMap.get(loc) ?? googleMap.get(store.store);
        return {
          ...store,
          google_rating:         gd ? parseFloat(gd.rating.toFixed(2)) : undefined,
          google_total_reviews:  gd ? gd.count : 0,
        };
      });

      setStoresData(merged);
      setLastUpdated(new Date());
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [BASE, fetchGoogleReviews]);

  const fetchMonthly = useCallback(async () => {
    setLoadingMonthly(true);
    try {
      const resp = await axios.get(`${BASE}/analytics/monthly-comparison`, {
        withCredentials: true,
        timeout: 20000,  // backend caps at 15 s; give 5 s of network headroom
      });
      setMonthlyData(Array.isArray(resp.data) ? resp.data : []);
    } catch (err: any) {
      if (err.code === 'ECONNABORTED') {
        console.warn('Monthly fetch timed out after 25s — orders will show 0');
      }
      setMonthlyData([]);
    } finally {
      setLoadingMonthly(false);
    }
  }, [BASE]);

  // initial load — both in parallel
  useEffect(() => {
    loadData();
    fetchMonthly();
  }, [loadData, fetchMonthly]);

  // ── refresh: bust server cache first, then reload ─────────────────────────
  const handleRefresh = useCallback(async () => {
    try {
      await fetch(`${BASE}/analytics/invalidate-cache`, { method: 'POST', credentials: 'include' });
    } catch { /* non-fatal */ }
    loadData();
    fetchMonthly();
  }, [BASE, loadData, fetchMonthly]);

  // ── derived totals ─────────────────────────────────────────────────────────
  const totalNegative    = storesData.reduce((s, x) => s + x.negative_reviews, 0);
  const totalCustomers   = storesData.reduce((s, x) => s + x.unique_customers, 0);
  const avgAllRating     = storesData.length
    ? (storesData.reduce((s, x) => s + x.avg_rating, 0) / storesData.length).toFixed(1)
    : '0';
  const avgCSAT          = storesData.length
    ? Math.round(storesData.reduce((s, x) => s + x.csat_score, 0) / storesData.length)
    : 0;
  const googleStores     = storesData.filter(s => s.google_rating);
  const avgGoogleRating  = googleStores.length
    ? (googleStores.reduce((s, x) => s + (x.google_rating ?? 0), 0) / googleStores.length).toFixed(2)
    : 'N/A';
  const totalOrders        = monthlyData.reduce((s, m) => s + m.orders,  0);
  const totalReviewsMonthly= monthlyData.reduce((s, m) => s + m.reviews, 0);
  const avgReviewRate      = totalOrders > 0
    ? ((totalReviewsMonthly / totalOrders) * 100).toFixed(1)
    : '0';

  const ratingClass = (r: number) => r >= 4 ? 'hi' : r >= 3 ? 'mid' : 'lo';

  const renderStars = (rating: number) => {
    const full = Math.floor(rating);
    const half = rating % 1 >= 0.5;
    return (
      <div style={{ display:'flex', alignItems:'center', gap: 2 }}>
        {[1,2,3,4,5].map(s => (
          <GoogleStar key={s} size={13} className={
            s <= full ? 'fill-red-500 text-red-500'
            : s === full+1 && half ? 'fill-red-500 text-red-500 opacity-50'
            : 'fill-gray-200 text-gray-200'
          }/>
        ))}
      </div>
    );
  };

  // ── CSV export ─────────────────────────────────────────────────────────────
  const exportCSV = () => {
    const rows: string[][] = [
      ['SUPER ADMIN DASHBOARD EXPORT'],
      [`Export Date: ${new Date().toLocaleString()}`],
      [],
      ['SUMMARY'],
      ['Metric', 'Value'],
      ['Stores', String(storesData.length)],
      ['Total Reviews', String(totalCustomers)],
      ['Negative Reviews', String(totalNegative)],
      ['Avg Rating', avgAllRating],
      ['Avg CSAT', `${avgCSAT}%`],
      ['Avg Google Rating', avgGoogleRating],
      [],
      ['STORE DETAILS'],
      ['Store', 'Reviews', 'Negative', 'Avg Rating', 'CSAT%', 'Google Rating', 'Google Reviews'],
      ...storesData.map(s => [
        `"${s.store}"`,
        String(s.unique_customers),
        String(s.negative_reviews),
        s.avg_rating.toFixed(2),
        String(s.csat_score),
        s.google_rating ? s.google_rating.toFixed(1) : 'N/A',
        String(s.google_total_reviews ?? 0),
      ]),
      [],
      ['MONTHLY BREAKDOWN'],
      ['Month', 'Orders', 'Reviews', 'Review Rate%'],
      ...monthlyData.map(m => [
        m.month,
        String(m.orders),
        String(m.reviews),
        m.orders > 0 ? ((m.reviews / m.orders) * 100).toFixed(1) : '0',
      ]),
    ];

    const csv = rows.map(r => r.join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a   = document.createElement('a');
    a.href = url;
    a.download = `super_admin_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // ── loading state ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ display:'flex', alignItems:'center', justifyContent:'center', minHeight:'100vh' }}>
        <style>{`@keyframes sad-spin { to { transform: rotate(360deg); } }`}</style>
        <div style={{ textAlign:'center' }}>
          <div style={{
            width:'44px', height:'44px', margin:'0 auto 20px',
            border:'4px solid #e9eef3', borderTop:'4px solid #8b5cf6',
            borderRadius:'50%', animation:'sad-spin 0.8s linear infinite',
          }}/>
          <p style={{ fontSize:'1rem', color:'#4b5563' }}>Loading dashboard…</p>
        </div>
      </div>
    );
  }

  // ── shared button styles ───────────────────────────────────────────────────
  const btnBase: React.CSSProperties = {
    display:'flex', alignItems:'center', gap:'7px',
    border:'none', padding:'8px 18px', borderRadius:'40px',
    fontWeight:600, fontSize:'13px', cursor:'pointer', transition:'background 0.2s',
    color:'white', whiteSpace:'nowrap',
  };

  // ── render ─────────────────────────────────────────────────────────────────
  return (
    <div data-sad style={{
      minHeight:'100vh',
      background:'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
      padding:'20px',
    }}>
      <div style={{ maxWidth:'1400px', margin:'0 auto' }}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="header-row" style={{
          marginBottom:'24px', paddingBottom:'18px',
          borderBottom:'1px solid #e2e8f0',
          display:'flex', justifyContent:'space-between',
          alignItems:'flex-start', flexWrap:'wrap', gap:'14px',
        }}>
          <div>
            <h1 style={{
              fontSize:'1.8rem', fontWeight:800,
              background:'linear-gradient(135deg, #7c3aed, #4f46e5)',
              WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent',
              marginBottom:'4px',
            }}>
              Super Admin Dashboard
            </h1>
            <p style={{ color:'#475569', fontSize:'13px' }}>
              {totalCustomers} reviews across {storesData.length} stores
            </p>
          </div>

          <div className="header-actions" style={{ display:'flex', alignItems:'center', gap:'12px' }}>
            <div style={{ textAlign:'right' }}>
              <p style={{ fontSize:'10px', color:'#94a3b8' }}>Last updated</p>
              <p style={{ fontSize:'12px', fontWeight:600, color:'#1e293b' }}>
                {lastUpdated.toLocaleTimeString()}
              </p>
            </div>
            <button onClick={handleRefresh} style={{ ...btnBase, background:'#7c3aed' }}
              onMouseEnter={e => e.currentTarget.style.background='#6d28d9'}
              onMouseLeave={e => e.currentTarget.style.background='#7c3aed'}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button onClick={exportCSV} style={{ ...btnBase, background:'#059669' }}
              onMouseEnter={e => e.currentTarget.style.background='#047857'}
              onMouseLeave={e => e.currentTarget.style.background='#059669'}>
              <Download size={14} /> Export
            </button>
          </div>
        </div>

        {/* ── Error banner ───────────────────────────────────────────────── */}
        {error && (
          <div style={{
            background:'#fef9c3', borderLeft:'4px solid #eab308',
            padding:'10px 14px', borderRadius:'10px', marginBottom:'18px',
            display:'flex', alignItems:'center', gap:'8px',
          }}>
            <AlertTriangle size={14} color="#854d0e" />
            <p style={{ color:'#854d0e', fontSize:'13px', margin:0 }}>
              {error} — showing cached data if available
            </p>
          </div>
        )}

        {/* ── Summary cards ──────────────────────────────────────────────── */}
        <div className="summary-grid" style={{
          display:'grid',
          gridTemplateColumns:'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
          gap:'16px', marginBottom:'20px',
        }}>
          {[
            {
              icon:<Store size={20} color="#7c3aed"/>, bg:'#f3e8ff',
              value: storesData.length, label:'Reviewed Stores', sub:'Locations with reviews',
            },
            {
              icon:<MessageSquare size={20} color="#2563eb"/>, bg:'#dbeafe',
              value: totalCustomers, label:'Total Reviews', sub:'All-time feedback',
            },
            {
              icon:<Star size={20} color="#d97706"/>, bg:'#fef3c7',
              value: avgAllRating, label:'Avg Rating', sub:'Across all stores',
            },
            {
              icon:<GoogleStar size={20} color="#ea4335"/>, bg:'#fee2e2',
              value: avgGoogleRating === 'N/A' ? 'N/A' : avgGoogleRating,
              label:'Avg Google Rating', sub:'Reviewed stores',
              valueColor:'#ea4335',
            },
          ].map((card, i) => (
            <div key={i} style={{
              background:'white', borderRadius:'18px', padding:'18px',
              boxShadow:'0 1px 3px rgba(0,0,0,0.05)', border:'1px solid #edf2f7',
            }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'10px' }}>
                <div style={{ background: card.bg, padding:'9px', borderRadius:'14px' }}>
                  {card.icon}
                </div>
                <span style={{ fontSize:'1.8rem', fontWeight:800, color: card.valueColor ?? '#0f172a' }}>
                  {card.value}
                </span>
              </div>
              <h3 style={{ fontWeight:600, color:'#334155', fontSize:'14px', marginBottom:'2px' }}>{card.label}</h3>
              <p style={{ fontSize:'11px', color:'#94a3b8' }}>{card.sub}</p>
            </div>
          ))}
        </div>

        {/* ── Secondary stats ────────────────────────────────────────────── */}
        <div className="secondary-grid" style={{
          display:'grid',
          gridTemplateColumns:'repeat(auto-fit, minmax(min(100%,260px),1fr))',
          gap:'16px', marginBottom:'20px',
        }}>
          <div style={{
            background:'white', borderRadius:'18px', padding:'18px',
            borderLeft:'4px solid #ef4444', boxShadow:'0 1px 3px rgba(0,0,0,0.05)',
          }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <p style={{ color:'#dc2626', fontSize:'12px', fontWeight:600, marginBottom:'4px' }}>Negative Reviews</p>
                <p style={{ fontSize:'1.8rem', fontWeight:800, color:'#991b1b' }}>{totalNegative}</p>
                <p style={{ fontSize:'11px', color:'#ef4444' }}>
                  {((totalNegative / (totalCustomers || 1)) * 100).toFixed(1)}% of total
                </p>
              </div>
              <div style={{ background:'#fee2e2', padding:'12px', borderRadius:'50%' }}>
                <ThumbsDown size={22} color="#dc2626"/>
              </div>
            </div>
          </div>

          <div style={{
            background:'linear-gradient(105deg,#ecfdf5,#d1fae5)',
            borderRadius:'18px', padding:'18px',
            borderLeft:'4px solid #10b981', boxShadow:'0 1px 3px rgba(0,0,0,0.05)',
          }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <p style={{ color:'#059669', fontSize:'12px', fontWeight:600, marginBottom:'4px' }}>Avg CSAT Score</p>
                <p style={{ fontSize:'1.8rem', fontWeight:800, color:'#065f46' }}>{avgCSAT}%</p>
                <p style={{ fontSize:'11px', color:'#059669' }}>Customer satisfaction</p>
              </div>
              <div style={{ background:'#a7f3d0', padding:'12px', borderRadius:'50%' }}>
                <ThumbsUp size={22} color="#059669"/>
              </div>
            </div>
          </div>
        </div>

        {/* ── Monthly chart ──────────────────────────────────────────────── */}
        <div style={{
          background:'white', borderRadius:'22px', padding:'20px',
          border:'1px solid #edf2f7', boxShadow:'0 1px 3px rgba(0,0,0,0.04)',
          marginBottom:'20px',
        }}>
          <div style={{
            display:'flex', justifyContent:'space-between',
            alignItems:'flex-start', marginBottom:'20px',
            flexWrap:'wrap', gap:'12px',
          }}>
            <div>
              <h2 style={{ fontSize:'1.1rem', fontWeight:700, color:'#1e293b' }}>Monthly Orders vs Reviews</h2>
              <p style={{ fontSize:'12px', color:'#64748b', marginTop:'3px' }}>
                Shopify orders vs Fabric customer reviews
              </p>
            </div>
            <div style={{ display:'flex', gap:'16px', flexWrap:'wrap' }}>
              {[
                { icon:<ShoppingBag size={14} color="#3b82f6"/>, label:'Orders', value: totalOrders },
                { icon:<FileText     size={14} color="#10b981"/>, label:'Reviews', value: totalReviewsMonthly },
                { icon:<span style={{ fontSize:'13px' }}>📊</span>, label:'Rate', value: `${avgReviewRate}%` },
              ].map((s,i) => (
                <div key={i} style={{ display:'flex', alignItems:'center', gap:'6px' }}>
                  {s.icon}
                  <span style={{ fontSize:'12px', color:'#475569' }}>
                    {s.label}: <strong>{s.value}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Slim progress bar — shown while loading, never blocks the chart area */}
          {loadingMonthly && (
            <div style={{ marginBottom: '12px' }}>
              <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'6px' }}>
                <div style={{
                  width:'14px', height:'14px', flexShrink:0,
                  border:'2px solid #e2e8f0', borderTop:'2px solid #8b5cf6',
                  borderRadius:'50%', animation:'sad-spin 0.8s linear infinite',
                }}/>
                <p style={{ fontSize:'12px', color:'#64748b', margin:0 }}>
                  Fetching Shopify orders… <span style={{ color:'#94a3b8' }}>(may take up to 25 s on first load)</span>
                </p>
              </div>
              <div style={{ height:'3px', background:'#e5e7eb', borderRadius:'99px', overflow:'hidden' }}>
                <div style={{
                  height:'100%', width:'40%', borderRadius:'99px',
                  background:'linear-gradient(90deg,#8b5cf6,#c084fc)',
                  animation:'monthlyPulse 1.6s ease-in-out infinite',
                }}/>
              </div>
            </div>
          )}
          {!loadingMonthly && monthlyData.length === 0 ? (
            <div style={{ display:'flex', justifyContent:'center', alignItems:'center', height:'260px' }}>
              <p style={{ color:'#94a3b8', fontSize:'13px' }}>No monthly data available — check Shopify credentials</p>
            </div>
          ) : monthlyData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={360}>
                <BarChart data={monthlyData} margin={{ top:10, right:20, left:10, bottom:60 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb"/>
                  <XAxis dataKey="month" fontSize={10} tickLine={false} angle={-25} textAnchor="end" height={60} interval={0}/>
                  <YAxis fontSize={10} tickLine={false}
                    label={{ value:'Count', angle:-90, position:'insideLeft', style:{ fontSize:'10px', fill:'#64748b' }}}/>
                  <Tooltip
                    formatter={(v, n) => n === 'orders' ? [`${v} orders`, 'Shopify orders'] : [`${v} reviews`, 'Fabric reviews']}
                    labelFormatter={l => `Month: ${l}`}
                    contentStyle={{ borderRadius:'8px', border:'1px solid #e2e8f0', fontSize:'12px' }}/>
                  <Legend verticalAlign="top" height={30}
                    formatter={v => v === 'orders' ? 'Orders (Shopify)' : 'Reviews (Fabric)'}/>
                  <Bar dataKey="orders"  fill="#3b82f6" radius={[4,4,0,0]} barSize={30}/>
                  <Bar dataKey="reviews" fill="#10b981" radius={[4,4,0,0]} barSize={30}/>
                </BarChart>
              </ResponsiveContainer>

              {/* Monthly summary row */}
              <div className="monthly-stats-grid" style={{
                marginTop:'18px', paddingTop:'16px', borderTop:'1px solid #e5e7eb',
                display:'grid',
                gridTemplateColumns:'repeat(auto-fit, minmax(min(100%,180px),1fr))',
                gap:'12px',
              }}>
                {[
                  {
                    label:'Best month (orders)',
                    color:'#3b82f6',
                    name: monthlyData.reduce((b,c) => c.orders > b.orders ? c : b, monthlyData[0])?.month,
                    sub:  `${Math.max(...monthlyData.map(m => m.orders))} orders`,
                  },
                  {
                    label:'Best month (reviews)',
                    color:'#10b981',
                    name: monthlyData.reduce((b,c) => c.reviews > b.reviews ? c : b, monthlyData[0])?.month,
                    sub:  `${Math.max(...monthlyData.map(m => m.reviews))} reviews`,
                  },
                  {
                    label:'Highest review rate',
                    color:'#8b5cf6',
                    name: monthlyData.reduce((b,c) => {
                      const cr = c.orders > 0 ? c.reviews/c.orders : 0;
                      const br = b.orders > 0 ? b.reviews/b.orders : 0;
                      return cr > br ? c : b;
                    }, monthlyData[0])?.month,
                    sub: `${Math.max(...monthlyData.map(m => m.orders > 0 ? (m.reviews/m.orders)*100 : 0)).toFixed(1)}% rate`,
                  },
                ].map((s,i) => (
                  <div key={i} style={{ textAlign:'center', padding:'10px', background:'#f8fafc', borderRadius:'10px' }}>
                    <p style={{ fontSize:'10px', color:'#64748b', textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:'6px' }}>
                      {s.label}
                    </p>
                    <p style={{ fontSize:'16px', fontWeight:700, color:s.color }}>{s.name}</p>
                    <p style={{ fontSize:'12px', fontWeight:600 }}>{s.sub}</p>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </div>

        {/* ── Charts + store cards ───────────────────────────────────────── */}
        <div className="chart-grid" style={{
          display:'grid',
          gridTemplateColumns:'repeat(auto-fit, minmax(min(100%,480px),1fr))',
          gap:'20px',
        }}>
          {/* Bar chart */}
          <div style={{
            background:'white', borderRadius:'22px', padding:'18px',
            border:'1px solid #edf2f7', boxShadow:'0 1px 3px rgba(0,0,0,0.04)',
          }}>
            <h2 style={{ fontSize:'1.05rem', fontWeight:700, marginBottom:'16px', color:'#1e293b' }}>
              Store Performance
            </h2>
            <ResponsiveContainer width="100%" height={360}>
              <BarChart data={storesData} margin={{ top:10, right:20, left:10, bottom:80 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb"/>
                <XAxis dataKey="store"
                  tickFormatter={s => {
                    const part = s.includes('-') ? s.split('-').slice(1).join('-').trim() : s;
                    return part.length > 18 ? part.substring(0,16)+'…' : part;
                  }}
                  angle={-35} textAnchor="end" height={80} fontSize={10} tickLine={false} interval={0}/>
                <YAxis yAxisId="left"  domain={[0,5]}   tickCount={6} fontSize={10}
                  label={{ value:'Rating', angle:-90, position:'insideLeft', style:{ fontSize:'10px' }}}/>
                <YAxis yAxisId="right" orientation="right" domain={[0,100]} tickCount={6} fontSize={10}
                  label={{ value:'CSAT %', angle:90, position:'insideRight', style:{ fontSize:'10px' }}}/>
                <Tooltip
                  formatter={(v,n) =>
                    n==='Avg Rating'   ? [`${v} ★`, n] :
                    n==='CSAT Score'   ? [`${v}%`, n] :
                    n==='Google Rating'? [`${v} ★`, n] : [v,n]}
                  labelFormatter={l => storesData.find(s => s.store===l)?.store ?? l}
                  contentStyle={{ fontSize:'12px', borderRadius:'8px' }}/>
                <Legend/>
                <Bar yAxisId="left"  dataKey="avg_rating"    fill="#8b5cf6" name="Avg Rating"    radius={[4,4,0,0]} barSize={28}/>
                <Bar yAxisId="right" dataKey="csat_score"    fill="#10b981" name="CSAT Score"    radius={[4,4,0,0]} barSize={28}/>
                <Bar yAxisId="left"  dataKey="google_rating" fill="#ea4335" name="Google Rating" radius={[4,4,0,0]} barSize={28}/>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Store cards */}
          <div style={{
            background:'white', borderRadius:'22px', padding:'18px',
            border:'1px solid #edf2f7', boxShadow:'0 1px 3px rgba(0,0,0,0.04)',
          }}>
            <h2 style={{ fontSize:'1.05rem', fontWeight:700, marginBottom:'16px', color:'#1e293b' }}>
              Store Details
            </h2>
            <div className="store-list">
              {storesData.map((store, i) => {
                const posRate = store.total_reviews > 0
                  ? ((store.total_reviews - store.negative_reviews) / store.total_reviews * 100).toFixed(1)
                  : '0';
                return (
                  <div key={i} className="scard">
                    <div className="scard-header">
                      <span className="scard-name">{store.store}</span>
                      <span className={`rbadge ${ratingClass(store.avg_rating)}`}>
                        <Star size={12} fill="currentColor"/> {store.avg_rating.toFixed(1)} ★
                      </span>
                    </div>

                    <div className="stat-grid">
                      <div className="stat-item">
                        <div className="stat-lbl">Reviews</div>
                        <div className="stat-val">{store.unique_customers}</div>
                      </div>
                      <div className="stat-item">
                        <div className="stat-lbl">CSAT</div>
                        <div className="stat-val csat">{store.csat_score}%</div>
                      </div>
                      {store.google_rating && (
                        <div className="stat-item">
                          <div className="stat-lbl">Google</div>
                          <div className="stat-val google" style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:4 }}>
                            {renderStars(store.google_rating)}
                            <span style={{ fontSize:'0.85rem' }}>{store.google_rating.toFixed(1)}</span>
                          </div>
                          <div className="stat-lbl" style={{ fontSize:'0.58rem', marginTop:3 }}>
                            ({store.google_total_reviews})
                          </div>
                        </div>
                      )}
                    </div>

                    <div>
                      <div style={{ display:'flex', justifyContent:'space-between', fontSize:'11px', color:'#4b5563', marginBottom:'6px' }}>
                        <span>Positive reviews</span><span>{posRate}%</span>
                      </div>
                      <div className="prog-bg">
                        <div className="prog-fill" style={{ width:`${posRate}%` }}/>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Footer ─────────────────────────────────────────────────────── */}
        <div style={{ marginTop:'28px', paddingTop:'20px', borderTop:'1px solid #e2e8f0', textAlign:'center' }}>
          <p style={{ fontSize:'11px', color:'#94a3b8' }}>
            Data from Wedtree_CustomerReviews · Shopify POS · Google Reviews · refreshes every 5 min
          </p>
        </div>

      </div>
    </div>
  );
};

export default SuperAdminDashboard;