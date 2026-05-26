import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Edit2, Trash2, Plus, X, Check, Power, PowerOff,
  Tag, Users, UserPlus, RefreshCw, Search,
  ChevronDown, Star, AlignLeft, ToggleLeft,
  AlertCircle, Repeat2, Loader2
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────
interface FabricQuestion {
  ques_no: number;
  question: string;
  answertype: 'Text' | 'Rating' | 'YesNo';
  is_active: boolean;
  store_tags?: string;
  customer_type?: 'all' | 'new' | 'existing';
}

type StatusFilter   = 'all' | 'active' | 'inactive';
type CustTypeValue  = 'all' | 'new' | 'existing';
type AnswerTypeValue = 'Text' | 'Rating' | 'YesNo';

// ─── Static config ─────────────────────────────────────────────────────────────
const ANSWER_TYPES: { value: AnswerTypeValue; label: string; colorKey: string }[] = [
  { value: 'Rating', label: 'Rating 1–5', colorKey: 'amber' },
  { value: 'Text',   label: 'Text',        colorKey: 'blue'  },
  { value: 'YesNo',  label: 'Yes / No',    colorKey: 'green' },
];

const CUST_TYPES: { value: CustTypeValue; label: string }[] = [
  { value: 'all',      label: 'All Customers'   },
  { value: 'new',      label: 'New Only'         },
  { value: 'existing', label: 'Existing Only'    },
];

// ─── customer_type helpers ─────────────────────────────────────────────────────
const typeToSet = (s?: string): Set<CustTypeValue> => {
  const t = new Set<CustTypeValue>();
  if (!s || s === 'all') { t.add('all'); return t; }
  if (s === 'new')       { t.add('new'); return t; }
  t.add('existing');
  return t;
};

const setToType = (s: Set<CustTypeValue>): string => {
  if (s.has('all') || (s.has('new') && s.has('existing'))) return 'all';
  if (s.has('new'))      return 'new';
  if (s.has('existing')) return 'existing';
  return 'all';
};

const toggleCustType = (prev: Set<CustTypeValue>, type: CustTypeValue): Set<CustTypeValue> => {
  const s = new Set(prev);
  if (type === 'all') { s.clear(); s.add('all'); return s; }
  s.delete('all');
  s.has(type) ? s.delete(type) : s.add(type);
  if (s.has('new') && s.has('existing')) { s.clear(); s.add('all'); return s; }
  if (s.size === 0) s.add('all');
  return s;
};

// ─── CSS ──────────────────────────────────────────────────────────────────────
const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400&display=swap');

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

:root {
  --bg:         #f0f2f5;
  --surface:    #ffffff;
  --surface2:   #f8fafc;
  --border:     #e2e8f0;
  --border-s:   #cbd5e1;
  --text-1:     #0f172a;
  --text-2:     #475569;
  --text-3:     #94a3b8;
  --accent:     #4f46e5;
  --accent-2:   #6366f1;
  --accent-bg:  #eef2ff;
  --accent-bd:  #c7d2fe;
  --green:      #059669;
  --green-bg:   #ecfdf5;
  --green-bd:   #a7f3d0;
  --amber:      #d97706;
  --amber-bg:   #fffbeb;
  --amber-bd:   #fde68a;
  --blue:       #2563eb;
  --blue-bg:    #eff6ff;
  --blue-bd:    #bfdbfe;
  --red:        #dc2626;
  --red-bg:     #fef2f2;
  --red-bd:     #fecaca;
  --purple:     #7c3aed;
  --purple-bg:  #fdf4ff;
  --purple-bd:  #e9d5ff;
  --slate:      #64748b;
  --slate-bg:   #f1f5f9;
  --r:          10px;
  --r-lg:       14px;
  --r-xl:       18px;
  --sh-sm:      0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04);
  --sh:         0 4px 16px rgba(0,0,0,.07), 0 2px 6px rgba(0,0,0,.04);
  --sh-lg:      0 12px 32px rgba(0,0,0,.1), 0 4px 10px rgba(0,0,0,.05);
  --font:       'Plus Jakarta Sans', sans-serif;
}

/* ─── Root ─── */
.qm {
  font-family: var(--font);
  background: var(--bg);
  min-height: 100vh;
  padding: 28px 20px 64px;
  -webkit-font-smoothing: antialiased;
}
@media (max-width: 640px) { .qm { padding: 16px 12px 48px; } }

/* ─── Card ─── */
.qm-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-xl);
  box-shadow: var(--sh);
  overflow: visible;
  max-width: 920px;
  margin: 0 auto;
}

/* ─── Header ─── */
.qm-hdr {
  padding: 22px 28px 18px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
@media (max-width: 600px) { .qm-hdr { padding: 16px; } }
.qm-hdr-left h2 {
  font-size: 20px;
  font-weight: 800;
  color: var(--text-1);
  letter-spacing: -.025em;
}
.qm-hdr-left p {
  font-size: 13px;
  color: var(--text-3);
  margin-top: 2px;
}
.qm-hdr-right { display: flex; align-items: center; gap: 8px; }

/* ─── Filters ─── */
.qm-filters {
  padding: 14px 28px;
  border-bottom: 1px solid var(--border);
  background: var(--surface2);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
@media (max-width: 600px) { .qm-filters { padding: 12px 14px; } }

.qm-frow { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }

/* Search */
.qm-search { position: relative; flex: 1; min-width: 180px; }
.qm-search-ic { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--text-3); pointer-events: none; }
.qm-search-inp {
  width: 100%;
  padding: 8px 32px 8px 34px;
  border: 1.5px solid var(--border-s);
  border-radius: var(--r);
  font-family: var(--font);
  font-size: 13.5px;
  color: var(--text-1);
  background: var(--surface);
  outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.qm-search-inp:focus { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(79,70,229,.1); }
.qm-search-inp::placeholder { color: var(--text-3); }
.qm-search-clr {
  position: absolute; right: 9px; top: 50%; transform: translateY(-50%);
  background: none; border: none; cursor: pointer;
  color: var(--text-3); padding: 2px;
  display: flex; align-items: center;
  transition: color .12s;
}
.qm-search-clr:hover { color: var(--text-2); }

/* Pill row */
.pill-grp { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
.pill-sep {
  font-size: 11px; font-weight: 700; color: var(--text-3);
  text-transform: uppercase; letter-spacing: .07em;
  white-space: nowrap; padding: 0 2px;
}

.pill {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 6px 12px; border-radius: 999px;
  font-family: var(--font); font-size: 12.5px; font-weight: 600;
  border: 1.5px solid var(--border-s);
  background: var(--surface); color: var(--text-2);
  cursor: pointer; transition: all .13s; white-space: nowrap;
}
.pill:hover:not(:disabled) { background: var(--slate-bg); }
.pill:disabled { opacity: .5; cursor: not-allowed; }
/* active variants */
.pill-act-all      { background: var(--text-1)!important;   border-color: var(--text-1)!important;   color: #fff!important; }
.pill-act-active   { background: var(--green-bg)!important;  border-color: var(--green-bd)!important;  color: var(--green)!important; }
.pill-act-inactive { background: var(--slate-bg)!important;  border-color: var(--border-s)!important;  color: var(--slate)!important; }
.pill-act-cust-all { background: var(--accent-bg)!important; border-color: var(--accent-bd)!important; color: var(--accent)!important; }
.pill-act-cust-new { background: var(--green-bg)!important;  border-color: var(--green-bd)!important;  color: var(--green)!important; }
.pill-act-cust-ex  { background: var(--purple-bg)!important; border-color: var(--purple-bd)!important; color: var(--purple)!important; }

/* Store dropdown */
.qm-store-wrap { position: relative; }
.qm-store-btn {
  display: flex; align-items: center; gap: 7px;
  padding: 7px 12px;
  border: 1.5px solid var(--border-s);
  border-radius: var(--r);
  background: var(--surface);
  font-family: var(--font); font-size: 12.5px; font-weight: 600;
  color: var(--text-2); cursor: pointer;
  transition: all .13s; white-space: nowrap;
}
.qm-store-btn:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
.qm-store-btn.store-active { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); }
.qm-store-btn:disabled { opacity: .5; cursor: not-allowed; }
.qm-store-chevron { transition: transform .15s; }
.qm-store-chevron.open { transform: rotate(180deg); }

.qm-store-dd {
  position: absolute; top: calc(100% + 5px); left: 0;
  min-width: 240px; max-width: 320px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  box-shadow: var(--sh-lg);
  z-index: 60; overflow: hidden;
  animation: ddIn .12s ease;
}
@keyframes ddIn { from { opacity:0; transform:translateY(-4px); } to { opacity:1; transform:translateY(0); } }
.qm-store-dd-hdr {
  padding: 10px 14px 8px;
  font-size: 11px; font-weight: 700;
  color: var(--text-3); text-transform: uppercase; letter-spacing: .07em;
  border-bottom: 1px solid var(--border);
  background: var(--surface2);
}
.qm-store-dd-body { max-height: 220px; overflow-y: auto; padding: 5px; }
.qm-store-opt {
  width: 100%; text-align: left;
  padding: 8px 10px;
  border: none; background: none;
  font-family: var(--font); font-size: 13px;
  color: var(--text-2); cursor: pointer;
  border-radius: 7px;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  transition: background .1s;
}
.qm-store-opt:hover  { background: var(--accent-bg); color: var(--accent); }
.qm-store-opt.chosen { background: var(--accent-bg); color: var(--accent); font-weight: 600; }
.qm-store-cnt { font-size: 11.5px; color: var(--text-3); flex-shrink: 0; }

/* Active filter chips */
.qm-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.chip {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 4px 8px 4px 10px;
  border-radius: 999px;
  font-family: var(--font); font-size: 12px; font-weight: 600;
  background: var(--accent-bg); color: var(--accent);
  border: 1px solid var(--accent-bd);
  cursor: pointer; transition: background .12s;
  user-select: none;
}
.chip:hover { background: #e0e7ff; }
.chip-clr-all {
  font-family: var(--font); font-size: 12px; font-weight: 600;
  color: var(--text-3); background: none; border: none;
  cursor: pointer; text-decoration: underline; padding: 0 2px;
}
.chip-clr-all:hover { color: var(--text-2); }

/* ─── Buttons ─── */
.btn {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 9px 16px;
  border-radius: var(--r);
  font-family: var(--font); font-size: 13px; font-weight: 700;
  cursor: pointer; transition: all .14s; border: none;
  line-height: 1;
}
.btn-primary {
  background: var(--accent); color: #fff;
  box-shadow: 0 2px 8px rgba(79,70,229,.25);
}
.btn-primary:hover:not(:disabled) { background: var(--accent-2); transform: translateY(-1px); box-shadow: 0 4px 14px rgba(79,70,229,.3); }
.btn-primary:disabled { opacity: .5; cursor: not-allowed; transform: none; box-shadow: none; }

.btn-ghost {
  background: var(--surface); color: var(--text-2);
  border: 1.5px solid var(--border-s);
}
.btn-ghost:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); background: var(--accent-bg); }
.btn-ghost:disabled { opacity: .5; cursor: not-allowed; }

.btn-danger {
  background: var(--red-bg); color: var(--red);
  border: 1.5px solid var(--red-bd);
}
.btn-danger:hover:not(:disabled) { background: #fee2e2; }
.btn-danger:disabled { opacity: .5; cursor: not-allowed; }

.btn-sm { padding: 7px 13px; font-size: 12.5px; }
.btn-icon { padding: 7px; border-radius: 8px; }

/* ─── Add / Edit Form ─── */
.qm-add-wrap {
  padding: 20px 28px;
  background: linear-gradient(135deg, #f0f4ff 0%, #fafbff 100%);
  border-bottom: 1px solid var(--border);
}
@media (max-width: 600px) { .qm-add-wrap { padding: 16px; } }

.form-title {
  font-size: 14px; font-weight: 800; color: var(--text-1);
  display: flex; align-items: center; gap: 7px;
  margin-bottom: 16px;
}

.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
.form-full { grid-column: 1 / -1; }
@media (max-width: 520px) { .form-grid { grid-template-columns: 1fr; } .form-full { grid-column: 1; } }

.f-label {
  display: block;
  font-size: 11.5px; font-weight: 700; color: var(--text-2);
  text-transform: uppercase; letter-spacing: .05em;
  margin-bottom: 6px;
}
.f-input {
  width: 100%; padding: 9px 13px;
  border: 1.5px solid var(--border-s);
  border-radius: var(--r);
  font-family: var(--font); font-size: 14px; color: var(--text-1);
  background: var(--surface); outline: none;
  transition: border-color .15s, box-shadow .15s;
}
.f-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(79,70,229,.1); }
.f-select {
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2.5'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  padding-right: 34px;
  cursor: pointer;
}

/* Store multi-picker */
.sp-wrap { position: relative; }
.sp-trigger {
  width: 100%; padding: 9px 13px;
  border: 1.5px solid var(--border-s);
  border-radius: var(--r);
  font-family: var(--font); font-size: 13.5px;
  background: var(--surface); color: var(--text-2);
  cursor: pointer; outline: none;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  transition: border-color .15s;
}
.sp-trigger:focus, .sp-trigger:hover { border-color: var(--accent); }
.sp-trigger.has-sel { color: var(--text-1); font-weight: 600; }
.sp-chevron { transition: transform .15s; color: var(--text-3); flex-shrink: 0; }
.sp-chevron.open { transform: rotate(180deg); }
.sp-dd {
  position: absolute; top: calc(100% + 4px); left: 0; right: 0;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r);
  box-shadow: var(--sh-lg);
  z-index: 50;
  max-height: 200px; overflow-y: auto;
  animation: ddIn .12s ease;
}
.sp-item {
  display: flex; align-items: center; gap: 9px;
  padding: 9px 12px; cursor: pointer;
  font-size: 13.5px; color: var(--text-2);
  transition: background .1s; user-select: none;
}
.sp-item:hover { background: var(--accent-bg); color: var(--accent); }
.sp-item input[type="checkbox"] { width: 15px; height: 15px; accent-color: var(--accent); flex-shrink: 0; cursor: pointer; }

/* Customer type toggle */
.ct-pills { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; }
.ct-pill {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 7px 13px; border-radius: 999px;
  font-family: var(--font); font-size: 12.5px; font-weight: 600;
  border: 1.5px solid var(--border-s);
  background: var(--surface); color: var(--text-2);
  cursor: pointer; transition: all .13s;
}
.ct-pill:hover { border-color: var(--accent); color: var(--accent); }
.ct-on-all { background: var(--accent-bg)!important; border-color: var(--accent-bd)!important; color: var(--accent)!important; }
.ct-on-new { background: var(--green-bg)!important;  border-color: var(--green-bd)!important;  color: var(--green)!important;  }
.ct-on-ex  { background: var(--purple-bg)!important; border-color: var(--purple-bd)!important; color: var(--purple)!important; }
.ct-hint { font-size: 11.5px; color: var(--text-3); }

.form-actions {
  display: flex; gap: 8px; justify-content: flex-end;
  padding-top: 2px;
}
@media (max-width: 480px) { .form-actions { flex-direction: column-reverse; } .form-actions .btn { justify-content: center; } }

/* ─── Edit inline card ─── */
.qr-edit-card {
  background: linear-gradient(135deg, #f8f9ff 0%, #fff 100%);
  border: 1.5px solid var(--accent-bd);
  border-radius: var(--r-lg);
  padding: 18px;
  margin: -4px;
  animation: editIn .16s ease;
}
@keyframes editIn { from { opacity:0; transform:scale(.98); } to { opacity:1; transform:scale(1); } }

/* ─── Question list ─── */
.qm-list { overflow: hidden; border-radius: 0 0 var(--r-xl) var(--r-xl); }

.qm-empty {
  padding: 60px 24px;
  text-align: center;
}
.qm-empty-ic {
  width: 52px; height: 52px; border-radius: 50%;
  background: var(--slate-bg);
  display: flex; align-items: center; justify-content: center;
  margin: 0 auto 14px;
}
.qm-empty-h { font-size: 15px; font-weight: 700; color: var(--text-2); margin-bottom: 5px; }
.qm-empty-p { font-size: 13px; color: var(--text-3); }

/* ─── Question row ─── */
.qr {
  padding: 16px 28px;
  border-bottom: 1px solid var(--border);
  transition: background .12s;
  position: relative;
  animation: rowIn .2s ease both;
}
@keyframes rowIn { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }
.qr:last-child { border-bottom: none; }
.qr:hover { background: var(--surface2); }
.qr.qr-inactive { opacity: .58; }
@media (max-width: 600px) { .qr { padding: 14px 16px; } }

/* Left accent bar per answer type */
.qr::before {
  content: '';
  position: absolute; left: 0; top: 14px; bottom: 14px;
  width: 3px; border-radius: 0 3px 3px 0;
}
.qr.at-Rating::before { background: var(--amber); }
.qr.at-Text::before   { background: var(--blue);  }
.qr.at-YesNo::before  { background: var(--green); }

/* View layout */
.qr-view { display: flex; align-items: flex-start; gap: 14px; }
.qr-num {
  width: 32px; height: 32px; border-radius: 50%;
  background: var(--accent-bg); color: var(--accent);
  display: flex; align-items: center; justify-content: center;
  font-size: 12.5px; font-weight: 800; flex-shrink: 0;
}
.qr-body { flex: 1; min-width: 0; }
.qr-text {
  font-size: 14px; font-weight: 600; color: var(--text-1);
  margin-bottom: 8px; line-height: 1.55;
}
.qr-tags { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
.qr-actions { display: flex; gap: 3px; flex-shrink: 0; margin-left: 8px; }

/* Badges */
.badge {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 9px; border-radius: 999px;
  font-size: 11.5px; font-weight: 700;
}
.badge-amber  { background: var(--amber-bg);  color: var(--amber);  border: 1px solid var(--amber-bd);  }
.badge-blue   { background: var(--blue-bg);   color: var(--blue);   border: 1px solid var(--blue-bd);   }
.badge-green  { background: var(--green-bg);  color: var(--green);  border: 1px solid var(--green-bd);  }
.badge-accent { background: var(--accent-bg); color: var(--accent); border: 1px solid var(--accent-bd); }
.badge-purple { background: var(--purple-bg); color: var(--purple); border: 1px solid var(--purple-bd); }
.badge-slate  { background: var(--slate-bg);  color: var(--slate);  border: 1px solid var(--border);    }
.badge-active   { background: var(--green-bg); color: var(--green);  border: 1px solid var(--green-bd); }
.badge-inactive { background: var(--slate-bg); color: var(--slate);  border: 1px solid var(--border);   }

/* ─── Overlay loader ─── */
.qm-overlay {
  position: fixed; inset: 0;
  background: rgba(15,23,42,.3);
  backdrop-filter: blur(2px);
  z-index: 200;
  display: flex; align-items: center; justify-content: center;
}
.qm-overlay-card {
  background: var(--surface);
  border-radius: var(--r-lg);
  padding: 18px 28px;
  display: flex; align-items: center; gap: 12px;
  box-shadow: var(--sh-lg);
  font-size: 14px; font-weight: 600; color: var(--text-1);
}

/* ─── Spin ─── */
.spin { animation: spin .75s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* ─── Skeleton ─── */
.qm-skeleton { padding: 20px 28px; display: flex; flex-direction: column; gap: 14px; }
.skel {
  border-radius: 8px;
  background: linear-gradient(90deg, #f1f5f9 25%, #e8edf3 50%, #f1f5f9 75%);
  background-size: 200% 100%;
  animation: shimmer 1.4s ease infinite;
}
@keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
.skel-h { height: 64px; }

/* ─── Scrollbar ─── */
::-webkit-scrollbar { width: 5px; height: 5px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--border-s); border-radius: 3px; }
`;

// ─── Default new-form state factory ──────────────────────────────────────────
const defaultNewQ = () => ({
  question:   '',
  answertype: 'Rating' as AnswerTypeValue,
  store_tags: [] as string[],
  cust_types: new Set<CustTypeValue>(['all']),
});

// ─── Component ────────────────────────────────────────────────────────────────
const QuestionnaireManager: React.FC = () => {
  // Data
  const [questions, setQuestions] = useState<FabricQuestion[]>([]);
  const [storeList, setStoreList] = useState<string[]>([]);
  const [loading, setLoading]     = useState(true);

  // Action loading (CRUD ops)
  const [actionLoading, setActionLoading] = useState(false);

  // Add form
  const [showAdd, setShowAdd] = useState(false);
  const [newQ, setNewQ]       = useState(defaultNewQ);
  const [addStoreOpen, setAddStoreOpen] = useState(false);
  const addStoreRef = useRef<HTMLDivElement>(null);

  // Edit
  const [editId, setEditId]         = useState<number | null>(null);
  const [editText, setEditText]     = useState('');
  const [editType, setEditType]     = useState<AnswerTypeValue>('Rating');
  const [editTags, setEditTags]     = useState<string[]>([]);
  const [editCust, setEditCust]     = useState<Set<CustTypeValue>>(new Set(['all']));
  const [editStoreOpen, setEditStoreOpen] = useState(false);
  const [saving, setSaving]         = useState(false);
  const editStoreRef = useRef<HTMLDivElement>(null);

  // Filters
  const [search, setSearch]               = useState('');
  const [statusFilter, setStatusFilter]   = useState<StatusFilter>('all');
  const [custFilter, setCustFilter]       = useState<CustTypeValue>('all');
  const [storeFilter, setStoreFilter]     = useState('all');
  const [storeFilterOpen, setStoreFilterOpen] = useState(false);
  const storeFilterRef = useRef<HTMLDivElement>(null);

  const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

  // ── Close dropdowns on outside click ────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (storeFilterRef.current && !storeFilterRef.current.contains(e.target as Node)) setStoreFilterOpen(false);
      if (addStoreRef.current    && !addStoreRef.current.contains(e.target as Node))    setAddStoreOpen(false);
      if (editStoreRef.current   && !editStoreRef.current.contains(e.target as Node))   setEditStoreOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Data loaders ─────────────────────────────────────────────────────────────
  const loadStores = useCallback(async () => {
    try {
      const r = await fetch(`${VITE_API_BASE_URL}/stores`);
      if (r.ok) setStoreList(await r.json());
    } catch (e) { console.error('Stores load error', e); }
  }, [VITE_API_BASE_URL]);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${VITE_API_BASE_URL}/questionnaire`);
      if (r.ok) setQuestions(await r.json());
    } catch (e) { console.error('Questions load error', e); }
    finally { setLoading(false); }
  }, [VITE_API_BASE_URL]);

  useEffect(() => { loadQuestions(); loadStores(); }, [loadQuestions, loadStores]);

  // ── CRUD ─────────────────────────────────────────────────────────────────────
  const addQuestion = async () => {
    if (!newQ.question.trim()) return;
    setActionLoading(true);
    try {
      const r = await fetch(`${VITE_API_BASE_URL}/questionnaire`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question:      newQ.question.trim(),
          answertype:    newQ.answertype,
          store_tags:    newQ.store_tags.length ? newQ.store_tags.join(',') : null,
          customer_type: setToType(newQ.cust_types),
        }),
      });
      if (!r.ok) throw new Error('Add failed');
      setNewQ(defaultNewQ());
      setAddStoreOpen(false);
      setShowAdd(false);
      await loadQuestions();
    } catch (e) { console.error(e); }
    finally { setActionLoading(false); }
  };

  const saveEdit = async (ques_no: number) => {
    if (!editText.trim()) return;
    setSaving(true);
    setActionLoading(true);
    try {
      const r = await fetch(`${VITE_API_BASE_URL}/questionnaire/${ques_no}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question:      editText.trim(),
          answertype:    editType,
          is_active:     true,
          store_tags:    editTags.length ? editTags.join(',') : null,
          customer_type: setToType(editCust),
        }),
      });
      if (!r.ok) throw new Error('Update failed');
      setEditId(null);
      setEditStoreOpen(false);
      await loadQuestions();
    } catch (e) { console.error(e); }
    finally { setSaving(false); setActionLoading(false); }
  };

  const toggleStatus = async (ques_no: number) => {
    setActionLoading(true);
    try {
      const r = await fetch(`${VITE_API_BASE_URL}/questionnaire/${ques_no}/toggle`, { method: 'PATCH' });
      if (!r.ok) throw new Error('Toggle failed');
      // Optimistic update for snappier feel
      setQuestions(prev => prev.map(q => q.ques_no === ques_no ? { ...q, is_active: !q.is_active } : q));
    } catch (e) {
      console.error(e);
      await loadQuestions(); // revert on error
    }
    finally { setActionLoading(false); }
  };

  const deleteQuestion = async (ques_no: number) => {
    if (!window.confirm('Delete this question permanently?')) return;
    setActionLoading(true);
    try {
      const r = await fetch(`${VITE_API_BASE_URL}/questionnaire/${ques_no}`, { method: 'DELETE' });
      if (!r.ok) throw new Error('Delete failed');
      setQuestions(prev => prev.filter(q => q.ques_no !== ques_no));
    } catch (e) { console.error(e); await loadQuestions(); }
    finally { setActionLoading(false); }
  };

  const startEdit = (q: FabricQuestion) => {
    setEditId(q.ques_no);
    setEditText(q.question);
    setEditType(q.answertype);
    setEditTags(q.store_tags ? q.store_tags.split(',').map(t => t.trim()).filter(Boolean) : []);
    setEditCust(typeToSet(q.customer_type));
    setEditStoreOpen(false);
  };
  const cancelEdit = () => { setEditId(null); setEditStoreOpen(false); };

  // ── Filtering ─────────────────────────────────────────────────────────────────
  const filtered = questions.filter(q => {
    if (statusFilter === 'active'   && !q.is_active) return false;
    if (statusFilter === 'inactive' &&  q.is_active) return false;

    if (storeFilter !== 'all') {
      const tags = q.store_tags ? q.store_tags.split(',').map(t => t.trim()) : [];
      if (!tags.includes(storeFilter)) return false;
    }

    if (custFilter !== 'all') {
      const qt = q.customer_type ?? 'all';
      if (qt !== custFilter) return false;
    }

    if (search.trim()) {
      const s = search.toLowerCase();
      const inQuestion = q.question.toLowerCase().includes(s);
      const inTags     = (q.store_tags ?? '').toLowerCase().includes(s);
      if (!inQuestion && !inTags) return false;
    }

    return true;
  });

  // ── Derived counts ────────────────────────────────────────────────────────────
  const activeCount   = questions.filter(q => q.is_active).length;
  const inactiveCount = questions.filter(q => !q.is_active).length;

  const storeQCount = (store: string) =>
    questions.filter(q => (q.store_tags ?? '').split(',').map(t => t.trim()).includes(store)).length;

  const activeChips = [
    search.trim()       && { key: 'search',   label: `"${search.length > 18 ? search.slice(0,16)+'…' : search}"`, clear: () => setSearch('') },
    statusFilter !== 'all' && { key: 'status', label: statusFilter,              clear: () => setStatusFilter('all') },
    storeFilter !== 'all'  && { key: 'store',  label: storeFilter.length > 20 ? storeFilter.slice(0,18)+'…' : storeFilter, clear: () => setStoreFilter('all') },
    custFilter !== 'all'   && { key: 'cust',   label: custFilter === 'new' ? 'New customers' : 'Existing customers', clear: () => setCustFilter('all') },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  const clearAllFilters = () => { setSearch(''); setStatusFilter('all'); setStoreFilter('all'); setCustFilter('all'); };

  // ── Helpers ───────────────────────────────────────────────────────────────────
  const atBadge = (type: string) => {
    if (type === 'Rating') return <span className="badge badge-amber"><Star size={11} />Rating 1–5</span>;
    if (type === 'Text')   return <span className="badge badge-blue"><AlignLeft size={11} />Text</span>;
    return                        <span className="badge badge-green"><ToggleLeft size={11} />Yes / No</span>;
  };

  const ctBadge = (ct?: string) => {
    if (!ct || ct === 'all') return <span className="badge badge-accent"><Users size={11} />All Customers</span>;
    if (ct === 'new')        return <span className="badge badge-green"><UserPlus size={11} />New Only</span>;
    return                          <span className="badge badge-purple"><Repeat2 size={11} />Existing Only</span>;
  };

  const ctPillClass = (v: CustTypeValue, active: boolean) => {
    if (!active) return 'ct-pill';
    return `ct-pill ${v === 'all' ? 'ct-on-all' : v === 'new' ? 'ct-on-new' : 'ct-on-ex'}`;
  };

  const custHint = (types: Set<CustTypeValue>) => {
    if (types.has('all'))               return 'Shown to all customers';
    if (types.has('new'))               return 'Shown to new customers only';
    if (types.has('existing'))          return 'Shown to existing customers only';
    return 'Defaults to all customers';
  };

  // ── Reusable sub-components ───────────────────────────────────────────────────
  const StorePicker = ({
    tags, setTags, open, setOpen, ref: pRef,
  }: {
    tags: string[]; setTags: (t: string[]) => void;
    open: boolean;  setOpen: (b: boolean) => void;
    ref?: React.RefObject<HTMLDivElement>; // ✅ Fixed
  }) => (
    <div className="sp-wrap" ref={pRef}>
      <button
        type="button"
        className={`sp-trigger ${tags.length ? 'has-sel' : ''}`}
        onClick={() => setOpen(!open)}
      >
        <span style={{ flex: 1, textAlign: 'left', fontSize: 13.5 }}>
          {tags.length ? `${tags.length} store${tags.length > 1 ? 's' : ''} selected` : 'All stores (no restriction)'}
        </span>
        <ChevronDown size={14} className={`sp-chevron ${open ? 'open' : ''}`} />
      </button>
      {open && (
        <div className="sp-dd">
          <div className="sp-item" onClick={() => setTags([])}>
            <input type="checkbox" readOnly checked={tags.length === 0} className="sp-item-cb" />
            <span>All stores (no restriction)</span>
          </div>
          {storeList.map(s => (
            <div key={s} className="sp-item" onClick={() => setTags(tags.includes(s) ? tags.filter(x => x !== s) : [...tags, s])}>
              <input type="checkbox" readOnly checked={tags.includes(s)} />
              <span>{s}</span>
            </div>
          ))}
          {storeList.length === 0 && (
            <div style={{ padding: '10px 12px', fontSize: 13, color: 'var(--text-3)' }}>No stores found</div>
          )}
        </div>
      )}
    </div>
  );

  const CustTypePicker = ({
    types, onChange,
  }: { types: Set<CustTypeValue>; onChange: (t: CustTypeValue) => void }) => (
    <>
      <div className="ct-pills">
        {CUST_TYPES.map(c => (
          <button
            key={c.value}
            type="button"
            className={ctPillClass(c.value, types.has(c.value))}
            onClick={() => onChange(c.value)}
          >
            {c.value === 'all'      && <Users size={12} />}
            {c.value === 'new'      && <UserPlus size={12} />}
            {c.value === 'existing' && <Repeat2 size={12} />}
            {c.label}
            {types.has(c.value) && <Check size={11} />}
          </button>
        ))}
      </div>
      <p className="ct-hint">{custHint(types)}</p>
    </>
  );

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="qm">
      <style>{STYLES}</style>

      {/* Overlay loader */}
      {actionLoading && (
        <div className="qm-overlay">
          <div className="qm-overlay-card">
            <Loader2 size={20} className="spin" style={{ color: 'var(--accent)' }} />
            Processing…
          </div>
        </div>
      )}

      <div className="qm-card">

        {/* ── Header ── */}
        <div className="qm-hdr">
          <div className="qm-hdr-left">
            <h2>Questionnaire</h2>
            <p>{questions.length} question{questions.length !== 1 ? 's' : ''} · {activeCount} active · {inactiveCount} inactive</p>
          </div>
          <div className="qm-hdr-right">
            <button
              className="btn btn-ghost btn-sm btn-icon"
              onClick={loadQuestions}
              disabled={loading || actionLoading}
              title="Refresh"
            >
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
            </button>
            {!showAdd && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => { setShowAdd(true); setEditId(null); }}
                disabled={actionLoading}
              >
                <Plus size={15} /> Add Question
              </button>
            )}
          </div>
        </div>

        {/* ── Filters ── */}
        <div className="qm-filters">

          {/* Row 1: Search + Store */}
          <div className="qm-frow">
            <div className="qm-search">
              <Search size={14} className="qm-search-ic" />
              <input
                className="qm-search-inp"
                placeholder="Search questions or store tags…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {search && (
                <button className="qm-search-clr" onClick={() => setSearch('')}>
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Store filter */}
            <div className="qm-store-wrap" ref={storeFilterRef}>
              <button
                className={`qm-store-btn ${storeFilter !== 'all' ? 'store-active' : ''}`}
                onClick={() => setStoreFilterOpen(v => !v)}
                disabled={actionLoading}
              >
                <Tag size={13} />
                {storeFilter === 'all'
                  ? 'All Stores'
                  : storeFilter.length > 22
                    ? storeFilter.slice(0, 20) + '…'
                    : storeFilter}
                <ChevronDown size={12} className={`qm-store-chevron ${storeFilterOpen ? 'open' : ''}`} />
              </button>
              {storeFilterOpen && (
                <div className="qm-store-dd">
                  <div className="qm-store-dd-hdr">Filter by Store</div>
                  <div className="qm-store-dd-body">
                    <button
                      className={`qm-store-opt ${storeFilter === 'all' ? 'chosen' : ''}`}
                      onClick={() => { setStoreFilter('all'); setStoreFilterOpen(false); }}
                    >
                      <span>All Stores</span>
                      <span className="qm-store-cnt">{questions.length}</span>
                    </button>
                    {storeList.map(s => (
                      <button
                        key={s}
                        className={`qm-store-opt ${storeFilter === s ? 'chosen' : ''}`}
                        onClick={() => { setStoreFilter(s); setStoreFilterOpen(false); }}
                      >
                        <span>{s}</span>
                        <span className="qm-store-cnt">{storeQCount(s)}</span>
                      </button>
                    ))}
                    {storeList.length === 0 && (
                      <div style={{ padding: '10px 12px', fontSize: 13, color: 'var(--text-3)' }}>No stores found</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Status + Audience pills */}
          <div className="qm-frow">
            <span className="pill-sep">Status</span>
            <div className="pill-grp">
              {(['all', 'active', 'inactive'] as StatusFilter[]).map(f => (
                <button
                  key={f}
                  disabled={actionLoading}
                  className={`pill ${
                    statusFilter === f
                      ? f === 'all'      ? 'pill-act-all'
                      : f === 'active'   ? 'pill-act-active'
                      :                   'pill-act-inactive'
                      : ''
                  }`}
                  onClick={() => setStatusFilter(f)}
                >
                  {f === 'active'   && <Power    size={11} />}
                  {f === 'inactive' && <PowerOff size={11} />}
                  {f === 'all'      ? `All (${questions.length})`
                  : f === 'active'  ? `Active (${activeCount})`
                  :                   `Inactive (${inactiveCount})`}
                </button>
              ))}
            </div>

            <span className="pill-sep" style={{ marginLeft: 6 }}>Audience</span>
            <div className="pill-grp">
              {CUST_TYPES.map(c => (
                <button
                  key={c.value}
                  disabled={actionLoading}
                  className={`pill ${
                    custFilter === c.value
                      ? c.value === 'all'      ? 'pill-act-cust-all'
                      : c.value === 'new'      ? 'pill-act-cust-new'
                      :                          'pill-act-cust-ex'
                      : ''
                  }`}
                  onClick={() => setCustFilter(c.value)}
                >
                  {c.value === 'all'      && <Users    size={11} />}
                  {c.value === 'new'      && <UserPlus size={11} />}
                  {c.value === 'existing' && <Repeat2  size={11} />}
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Active chips */}
          {activeChips.length > 0 && (
            <div className="qm-chips">
              {activeChips.map(chip => (
                <span key={chip.key} className="chip" onClick={chip.clear}>
                  {chip.label} <X size={10} />
                </span>
              ))}
              <button className="chip-clr-all" onClick={clearAllFilters}>Clear all</button>
            </div>
          )}
        </div>

        {/* ── Add Question Form ── */}
        {showAdd && (
          <div className="qm-add-wrap">
            <div className="form-title">
              <Plus size={16} style={{ color: 'var(--accent)' }} />
              Add New Question
            </div>
            <div className="form-grid">
              {/* Question text — full width */}
              <div className="form-full">
                <label className="f-label">Question Text *</label>
                <input
                  className="f-input"
                  placeholder="e.g. How would you rate your overall experience?"
                  value={newQ.question}
                  onChange={e => setNewQ(p => ({ ...p, question: e.target.value }))}
                  autoFocus
                />
              </div>

              {/* Answer type */}
              <div>
                <label className="f-label">Answer Type</label>
                <select
                  className="f-input f-select"
                  value={newQ.answertype}
                  onChange={e => setNewQ(p => ({ ...p, answertype: e.target.value as AnswerTypeValue }))}
                >
                  {ANSWER_TYPES.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
              </div>

              {/* Store restriction */}
              <div ref={addStoreRef}>
                <label className="f-label">Store Restriction</label>
                <StorePicker
                  tags={newQ.store_tags}
                  setTags={t => setNewQ(p => ({ ...p, store_tags: t }))}
                  open={addStoreOpen}
                  setOpen={setAddStoreOpen}
                />
              </div>

              {/* Customer type — full width */}
              <div className="form-full">
                <label className="f-label" style={{ marginBottom: 8 }}>
                  <Users size={11} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
                  Show To
                </label>
                <CustTypePicker
                  types={newQ.cust_types}
                  onChange={t => setNewQ(p => ({ ...p, cust_types: toggleCustType(p.cust_types, t) }))}
                />
              </div>
            </div>

            <div className="form-actions">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => { setShowAdd(false); setNewQ(defaultNewQ()); }}
                disabled={actionLoading}
              >
                <X size={14} /> Cancel
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={addQuestion}
                disabled={actionLoading || !newQ.question.trim()}
              >
                <Check size={14} /> Add Question
              </button>
            </div>
          </div>
        )}

        {/* ── Question List ── */}
        {loading ? (
          <div className="qm-skeleton">
            {[1, 2, 3, 4, 5].map(i => <div key={i} className="skel skel-h" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="qm-empty">
            <div className="qm-empty-ic"><AlertCircle size={22} color="var(--text-3)" /></div>
            <p className="qm-empty-h">No questions found</p>
            <p className="qm-empty-p">
              {activeChips.length > 0 ? 'Try adjusting your filters.' : 'Click "Add Question" to create your first one.'}
            </p>
          </div>
        ) : (
          <div className="qm-list">
            {filtered.map((q, idx) => (
              <div
                key={q.ques_no}
                className={`qr at-${q.answertype} ${!q.is_active ? 'qr-inactive' : ''}`}
                style={{ animationDelay: `${idx * 25}ms` }}
              >
                {editId === q.ques_no ? (
                  /* ── Edit Mode ── */
                  <div className="qr-edit-card">
                    <div className="form-grid">
                      <div className="form-full">
                        <label className="f-label">Question Text *</label>
                        <input
                          className="f-input"
                          value={editText}
                          onChange={e => setEditText(e.target.value)}
                          autoFocus
                        />
                      </div>

                      <div>
                        <label className="f-label">Answer Type</label>
                        <select
                          className="f-input f-select"
                          value={editType}
                          onChange={e => setEditType(e.target.value as AnswerTypeValue)}
                        >
                          {ANSWER_TYPES.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                        </select>
                      </div>

                      <div ref={editStoreRef}>
                        <label className="f-label">Store Restriction</label>
                        <StorePicker
                          tags={editTags}
                          setTags={setEditTags}
                          open={editStoreOpen}
                          setOpen={setEditStoreOpen}
                        />
                      </div>

                      <div className="form-full">
                        <label className="f-label" style={{ marginBottom: 8 }}>
                          <Users size={11} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
                          Show To
                        </label>
                        <CustTypePicker
                          types={editCust}
                          onChange={t => setEditCust(prev => toggleCustType(prev, t))}
                        />
                      </div>
                    </div>

                    <div className="form-actions">
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={cancelEdit}
                        disabled={saving}
                      >
                        <X size={14} /> Cancel
                      </button>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => saveEdit(q.ques_no)}
                        disabled={saving || !editText.trim()}
                      >
                        {saving
                          ? <><Loader2 size={13} className="spin" /> Saving…</>
                          : <><Check size={14} /> Save Changes</>
                        }
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ── View Mode ── */
                  <div className="qr-view">
                    <div className="qr-num">{q.ques_no}</div>
                    <div className="qr-body">
                      <p className="qr-text">{q.question}</p>
                      <div className="qr-tags">
                        {atBadge(q.answertype)}
                        {ctBadge(q.customer_type)}
                        {q.store_tags && q.store_tags
                          .split(',')
                          .map(t => t.trim())
                          .filter(Boolean)
                          .map(t => (
                            <span key={t} className="badge badge-slate">
                              <Tag size={10} />{t}
                            </span>
                          ))
                        }
                        <span className={`badge ${q.is_active ? 'badge-active' : 'badge-inactive'}`}>
                          {q.is_active
                            ? <><Power size={10} />Active</>
                            : <><PowerOff size={10} />Inactive</>
                          }
                        </span>
                      </div>
                    </div>
                    <div className="qr-actions">
                      <button
                        className="btn btn-ghost btn-icon btn-sm"
                        title={q.is_active ? 'Deactivate' : 'Activate'}
                        onClick={() => toggleStatus(q.ques_no)}
                        disabled={actionLoading}
                      >
                        {q.is_active
                          ? <PowerOff size={14} style={{ color: 'var(--amber)' }} />
                          : <Power    size={14} style={{ color: 'var(--green)' }} />
                        }
                      </button>
                      <button
                        className="btn btn-ghost btn-icon btn-sm"
                        title="Edit"
                        onClick={() => startEdit(q)}
                        disabled={actionLoading}
                      >
                        <Edit2 size={14} style={{ color: 'var(--blue)' }} />
                      </button>
                      <button
                        className="btn btn-danger btn-icon btn-sm"
                        title="Delete"
                        onClick={() => deleteQuestion(q.ques_no)}
                        disabled={actionLoading}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
};

export default QuestionnaireManager;