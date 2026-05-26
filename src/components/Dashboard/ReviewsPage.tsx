import React, { useState, useEffect, useMemo } from 'react';
import { Star, Filter, Search, Calendar, Store, Download, MessageSquare, ChevronDown, AlertCircle, CheckCircle, XCircle, Star as GoogleStar, Shield, Lock } from 'lucide-react';

interface FabricReview {
  ReviewId: number;
  CustomerName: string;
  CustomerEmail: string;
  CustomerPhone: string;
  Rating: number;
  Date: string;
  StoreName: string;
  Question: string;
  Answer: string;
  Ques_rating?: number;
  Sentiment?: string;
  Status?: string;
  Status_Timestamp?: string;
  Approved_Person?: string;
  Status_Comments?: string;
}

interface QAPair {
  Question: string;
  Answer: string;
  Ques_rating?: number;
}

interface ReviewGroup {
  ReviewId: number;
  CustomerName: string;
  CustomerEmail: string;
  CustomerPhone: string;
  Rating: number;
  Date: string;
  OriginalDate: string;
  StoreName: string;
  Sentiment: string;
  Status: string;
  Status_Timestamp?: string;
  Approved_Person?: string;
  Status_Comments?: string;
  Questions: QAPair[];
}

interface GoogleStoreData {
  store_location: string;
  average_rating: number;
  total_reviews: number;
}

interface ReviewsPageProps {
  userRole: string;
  userStore?: string;
  currentAdminName?: string;
  currentAdminPhone?: string;
}

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=DM+Serif+Display:ital@0;1&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg: #f4f3ef;
    --bg2: #eeede8;
    --surface: #ffffff;
    --surface2: #fafaf7;
    --border: #e2e0d8;
    --border-strong: #ccc9be;
    --text-1: #18170f;
    --text-2: #5a5849;
    --text-3: #9c9886;
    --accent: #1f5c3e;
    --accent-2: #2a7a52;
    --accent-bg: #e6f2ec;
    --accent-border: #b3d9c5;
    --warn: #92400e;
    --warn-bg: #fffbeb;
    --warn-border: #fcd34d;
    --danger: #991b1b;
    --danger-bg: #fff1f2;
    --danger-border: #fca5a5;
    --ok: #14532d;
    --ok-bg: #f0fdf4;
    --ok-border: #86efac;
    --info: #1e3a8a;
    --info-bg: #eff6ff;
    --info-border: #93c5fd;
    --google: #b91c1c;
    --google-bg: #fff5f5;
    --r: 10px;
    --r-lg: 16px;
    --r-xl: 22px;
    --sh-sm: 0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04);
    --sh-md: 0 4px 16px rgba(0,0,0,.07), 0 2px 6px rgba(0,0,0,.04);
    --sh-lg: 0 12px 32px rgba(0,0,0,.1), 0 4px 10px rgba(0,0,0,.05);
    --font: 'Sora', sans-serif;
    --font-display: 'DM Serif Display', serif;
  }

  .rp { font-family: var(--font); background: var(--bg); min-height: 100vh; color: var(--text-1); -webkit-font-smoothing: antialiased; }

  /* ─── Shell ─── */
  .rp-shell { max-width: 1080px; margin: 0 auto; padding: 36px 24px 80px; }
  @media (max-width: 768px) { .rp-shell { padding: 24px 16px 60px; } }
  @media (max-width: 480px) { .rp-shell { padding: 16px 12px 48px; } }

  /* ─── Verify ─── */
  .verify-outer { display: flex; align-items: center; justify-content: center; min-height: 80vh; padding: 24px 16px; }
  .verify-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--r-xl);
    box-shadow: var(--sh-lg);
    padding: 48px 40px 44px;
    width: 100%; max-width: 400px;
  }
  @media (max-width: 480px) { .verify-card { padding: 32px 24px 28px; border-radius: var(--r-lg); } }
  .verify-icon {
    width: 60px; height: 60px; border-radius: 50%;
    background: var(--accent-bg); border: 2px solid var(--accent-border);
    display: flex; align-items: center; justify-content: center;
    margin: 0 auto 24px;
  }
  .verify-h { font-family: var(--font-display); font-size: 26px; text-align: center; color: var(--text-1); margin-bottom: 6px; }
  .verify-p { font-size: 13.5px; color: var(--text-2); text-align: center; margin-bottom: 32px; line-height: 1.65; }
  .f-label { font-size: 12.5px; font-weight: 600; color: var(--text-2); display: block; margin-bottom: 7px; letter-spacing: .03em; text-transform: uppercase; }
  .f-input {
    width: 100%; padding: 12px 16px;
    border: 1.5px solid var(--border-strong); border-radius: var(--r);
    font-family: var(--font); font-size: 15px; color: var(--text-1);
    background: var(--bg); outline: none;
    transition: border-color .18s, box-shadow .18s;
  }
  .f-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(31,92,62,.12); }
  .f-error { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--danger); margin-top: 9px; }
  .btn-verify {
    width: 100%; margin-top: 24px; padding: 13px 20px;
    background: var(--accent); color: #fff; border: none; border-radius: var(--r);
    font-family: var(--font); font-size: 14.5px; font-weight: 600;
    display: flex; align-items: center; justify-content: center; gap: 8px;
    cursor: pointer; transition: background .18s, transform .12s, box-shadow .18s;
    box-shadow: 0 2px 8px rgba(31,92,62,.25);
  }
  .btn-verify:hover:not(:disabled) { background: var(--accent-2); transform: translateY(-1px); box-shadow: 0 4px 14px rgba(31,92,62,.3); }
  .btn-verify:disabled { opacity: .5; cursor: not-allowed; }
  .verify-note { font-size: 11.5px; color: var(--text-3); text-align: center; margin-top: 18px; line-height: 1.6; }

  /* ─── Page Header ─── */
  .ph { margin-bottom: 28px; }
  .ph-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
  .ph-title { font-family: var(--font-display); font-size: 34px; color: var(--text-1); line-height: 1.1; }
  @media (max-width: 640px) { .ph-title { font-size: 26px; } }
  @media (max-width: 360px) { .ph-title { font-size: 22px; } }
  .ph-sub { font-size: 13px; color: var(--text-2); margin-top: 6px; line-height: 1.5; }
  .store-tag {
    display: inline-flex; align-items: center; gap: 6px;
    background: var(--accent-bg); color: var(--accent);
    border: 1px solid var(--accent-border);
    padding: 4px 12px; border-radius: 999px;
    font-size: 12px; font-weight: 600; margin-top: 10px;
  }
  .btn-export {
    display: flex; align-items: center; gap: 7px;
    background: var(--accent); color: #fff;
    border: none; border-radius: var(--r);
    padding: 10px 18px;
    font-family: var(--font); font-size: 13px; font-weight: 600;
    cursor: pointer; white-space: nowrap; flex-shrink: 0;
    transition: background .18s, transform .12s;
    box-shadow: 0 2px 8px rgba(31,92,62,.22);
  }
  .btn-export:hover:not(:disabled) { background: var(--accent-2); transform: translateY(-1px); }
  .btn-export:disabled { opacity: .4; cursor: not-allowed; }
  @media (max-width: 420px) { .btn-export .btn-lbl { display: none; } .btn-export { padding: 10px 14px; } }

  /* ─── Stats ─── */
  .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
  @media (max-width: 800px) { .stats { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 400px) { .stats { grid-template-columns: 1fr 1fr; gap: 8px; } }
  .sc {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: var(--r-lg); padding: 18px 16px;
    box-shadow: var(--sh-sm);
    transition: box-shadow .18s, transform .18s;
  }
  .sc:hover { box-shadow: var(--sh-md); transform: translateY(-1px); }
  .sc-google { background: var(--google-bg); border-color: #fca5a5; }
  .sc-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
  .sc-lbl { font-size: 11px; font-weight: 700; color: var(--text-3); text-transform: uppercase; letter-spacing: .08em; }
  .sc-icon { width: 34px; height: 34px; border-radius: 8px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .sc-val { font-family: var(--font-display); font-size: 30px; color: var(--text-1); line-height: 1; }
  @media (max-width: 480px) { .sc-val { font-size: 24px; } .sc { padding: 14px 12px; } }
  .sc-pending-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--warn); margin-left: 6px; animation: pulse 2s infinite; }
  @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: .4; } }

  /* ─── Filters ─── */
  .fp {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: var(--r-lg); box-shadow: var(--sh-sm);
    margin-bottom: 20px; overflow: hidden;
  }
  .fp-top { padding: 14px 18px; display: flex; gap: 10px; align-items: center; }
  @media (max-width: 480px) { .fp-top { padding: 12px 14px; } }
  .fp-search { flex: 1; position: relative; }
  .fp-search-ic { position: absolute; left: 13px; top: 50%; transform: translateY(-50%); color: var(--text-3); pointer-events: none; }
  .fp-sinput {
    width: 100%; padding: 10px 14px 10px 40px;
    border: 1.5px solid var(--border-strong); border-radius: var(--r);
    font-family: var(--font); font-size: 13.5px; color: var(--text-1);
    background: var(--bg); outline: none;
    transition: border-color .18s, box-shadow .18s;
  }
  .fp-sinput:focus { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(31,92,62,.1); }
  .fp-sinput::placeholder { color: var(--text-3); }
  .fp-toggle {
    display: flex; align-items: center; gap: 6px;
    padding: 10px 14px;
    border: 1.5px solid var(--border-strong); border-radius: var(--r);
    background: var(--bg); font-family: var(--font); font-size: 13px; font-weight: 600;
    color: var(--text-2); cursor: pointer; position: relative; white-space: nowrap; flex-shrink: 0;
    transition: border-color .18s, background .18s;
  }
  .fp-toggle:hover { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); }
  .fp-toggle.active { border-color: var(--accent); background: var(--accent-bg); color: var(--accent); }
  .fp-badge {
    position: absolute; top: -7px; right: -7px;
    background: var(--accent); color: #fff;
    width: 18px; height: 18px; border-radius: 999px;
    font-size: 10px; font-weight: 700;
    display: flex; align-items: center; justify-content: center;
  }
  .fp-body { border-top: 1px solid var(--border); padding: 16px 18px; display: none; }
  .fp-body.open { display: block; }
  @media (max-width: 480px) { .fp-body { padding: 14px; } }
  .fp-row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .fp-row + .fp-row { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); }
  .fp-select {
    flex: 1; min-width: 140px; padding: 10px 32px 10px 13px;
    border: 1.5px solid var(--border-strong); border-radius: var(--r);
    font-family: var(--font); font-size: 13px; background: var(--bg);
    color: var(--text-1); cursor: pointer; outline: none;
    appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%235a5849' stroke-width='2.5'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right 11px center;
    transition: border-color .18s;
  }
  .fp-select:focus { border-color: var(--accent); }
  @media (max-width: 480px) { .fp-select { min-width: 0; flex: 1 1 calc(50% - 5px); font-size: 12.5px; } }
  .fp-dlbl { font-size: 12.5px; font-weight: 600; color: var(--text-2); white-space: nowrap; flex-shrink: 0; }
  .fp-date {
    flex: 1; min-width: 120px; padding: 10px 13px;
    border: 1.5px solid var(--border-strong); border-radius: var(--r);
    font-family: var(--font); font-size: 13px; background: var(--bg);
    color: var(--text-1); outline: none;
    transition: border-color .18s;
  }
  .fp-date:focus { border-color: var(--accent); }
  @media (max-width: 480px) { .fp-date { min-width: 0; flex: 1 1 calc(50% - 5px); font-size: 12px; } }
  .fp-dsep { color: var(--text-3); font-size: 15px; flex-shrink: 0; }
  .fp-clrdates { font-size: 12px; font-weight: 600; color: var(--danger); background: none; border: none; cursor: pointer; padding: 2px 4px; flex-shrink: 0; }
  .fp-clrall { margin-left: auto; font-size: 12px; font-weight: 600; color: var(--text-3); background: none; border: none; cursor: pointer; text-decoration: underline; flex-shrink: 0; }

  /* ─── Loading ─── */
  .loading { display: flex; align-items: center; justify-content: center; min-height: 340px; }
  .spinner { width: 42px; height: 42px; border: 3px solid var(--border); border-top-color: var(--accent); border-radius: 50%; animation: spin .75s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .loading-txt { font-size: 13.5px; color: var(--text-2); margin-top: 14px; }

  /* ─── Empty ─── */
  .empty { display: flex; align-items: center; justify-content: center; min-height: 300px; }
  .empty-box { text-align: center; }
  .empty-ic { width: 56px; height: 56px; background: var(--bg2); border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 14px; }
  .empty-h { font-size: 15px; font-weight: 600; color: var(--text-2); margin-bottom: 5px; }
  .empty-p { font-size: 13px; color: var(--text-3); }

  /* ─── Review cards ─── */
  .rv-list { display: flex; flex-direction: column; gap: 14px; }
  .rv-card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: var(--r-lg); box-shadow: var(--sh-sm);
    overflow: hidden;
    transition: box-shadow .18s, border-color .18s;
  }
  .rv-card:hover { box-shadow: var(--sh-md); border-color: var(--border-strong); }
  .rv-head {
    padding: 18px 22px; cursor: pointer;
    transition: background .14s;
    position: relative;
  }
  .rv-head:hover { background: var(--surface2); }
  @media (max-width: 640px) { .rv-head { padding: 15px 16px; } }
  .rv-head-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; }
  .rv-left { flex: 1; min-width: 0; }
  .rv-name { font-size: 15.5px; font-weight: 700; color: var(--text-1); margin-bottom: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  @media (max-width: 480px) { .rv-name { font-size: 14.5px; } }
  .rv-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 10px; }
  .rv-meta { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
  .rv-meta-i { display: flex; align-items: center; gap: 5px; font-size: 12px; color: var(--text-2); max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rv-expand { display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--accent); font-weight: 600; }
  .rv-chevron { transition: transform .2s; flex-shrink: 0; }
  .rv-chevron.open { transform: rotate(180deg); }

  /* rating badge */
  .rb { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px 3px 7px; border-radius: 999px; font-size: 11.5px; font-weight: 600; }
  .rb-hi { background: #dcfce7; color: #14532d; }
  .rb-mid { background: #fef9c3; color: #713f12; }
  .rb-lo { background: #fee2e2; color: #7f1d1d; }

  /* pill badges */
  .badge { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 600; }
  .b-pos { background: #dcfce7; color: #14532d; }
  .b-neg { background: #fee2e2; color: #7f1d1d; }
  .b-neu { background: #f3f4f6; color: #374151; }
  .b-pend { background: #fef9c3; color: #713f12; }
  .b-appr { background: #dcfce7; color: #14532d; }
  .b-rej { background: #fee2e2; color: #7f1d1d; }

  /* status select */
  .ss {
    padding: 7px 26px 7px 10px; border-radius: var(--r);
    font-family: var(--font); font-size: 12px; font-weight: 600;
    cursor: pointer; outline: none; appearance: none; border-width: 1.5px; border-style: solid;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%235a5849' stroke-width='2.5'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right 8px center;
    transition: border-color .18s, box-shadow .18s;
  }
  .ss:focus { box-shadow: 0 0 0 3px rgba(31,92,62,.12); }
  .ss-pending { border-color: var(--warn-border); background-color: var(--warn-bg); color: var(--warn); }
  .ss-approved { border-color: var(--ok-border); background-color: var(--ok-bg); color: var(--ok); }
  .ss-rejected { border-color: var(--danger-border); background-color: var(--danger-bg); color: var(--danger); }

  /* ─── Q&A ─── */
  .qa-wrap { border-top: 1px solid var(--border); }
  .qa-filt-note { padding: 8px 22px; background: var(--info-bg); border-bottom: 1px solid var(--info-border); font-size: 12px; color: var(--info); }
  @media (max-width: 640px) { .qa-filt-note { padding: 8px 16px; } }
  .qa-item { padding: 18px 22px; border-bottom: 1px solid var(--border); transition: background .14s; }
  .qa-item:last-child { border-bottom: none; }
  .qa-item:hover { background: var(--surface2); }
  @media (max-width: 640px) { .qa-item { padding: 14px 16px; } }
  .qa-row { display: flex; align-items: flex-start; gap: 12px; }
  .qa-row + .qa-row { margin-top: 11px; }
  .qa-lbl { width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 10.5px; font-weight: 800; flex-shrink: 0; margin-top: 1px; letter-spacing: .02em; }
  .qa-lbl-q { background: #f5f3ff; color: #5b21b6; }
  .qa-lbl-a { background: #dcfce7; color: #14532d; }
  .qa-q-inner { display: flex; align-items: flex-start; gap: 10px; flex: 1; min-width: 0; flex-wrap: wrap; }
  .qa-q-txt { font-size: 13.5px; font-weight: 600; color: var(--text-1); flex: 1; line-height: 1.55; }
  .qa-qr { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; flex-shrink: 0; }
  .qa-a-txt { font-size: 13.5px; color: var(--text-2); line-height: 1.7; flex: 1; }
  .qa-reason { color: var(--danger); font-weight: 700; }

  /* Decision meta */
  .dm { margin: 14px 22px; padding: 14px 18px; background: var(--bg); border: 1px solid var(--border); border-radius: var(--r); }
  @media (max-width: 640px) { .dm { margin: 12px 16px; padding: 12px 14px; } }
  .dm-title { display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; color: var(--text-3); text-transform: uppercase; letter-spacing: .09em; margin-bottom: 10px; }
  .dm-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  @media (max-width: 480px) { .dm-grid { grid-template-columns: 1fr; } }
  .dm-item { font-size: 12.5px; display: flex; gap: 6px; flex-wrap: wrap; }
  .dm-key { color: var(--text-3); flex-shrink: 0; }
  .dm-val { color: var(--text-1); font-weight: 500; }
  .dm-comment { grid-column: 1 / -1; font-style: italic; color: var(--text-2); }

  /* ─── Modal ─── */
  .modal-bg { position: fixed; inset: 0; background: rgba(0,0,0,.48); display: flex; align-items: flex-end; justify-content: center; z-index: 200; }
  @media (min-width: 600px) { .modal-bg { align-items: center; padding: 24px; } }
  .modal {
    background: var(--surface);
    border-radius: var(--r-xl) var(--r-xl) 0 0;
    box-shadow: var(--sh-lg);
    width: 100%; max-height: 92vh; overflow-y: auto;
    animation: slideUp .22s ease;
  }
  @media (min-width: 600px) { .modal { border-radius: var(--r-xl); max-width: 460px; animation: fadeScale .2s ease; } }
  @keyframes slideUp { from { transform: translateY(60px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
  @keyframes fadeScale { from { transform: scale(.96); opacity: 0; } to { transform: scale(1); opacity: 1; } }
  .modal-inner { padding: 28px 28px 32px; }
  @media (max-width: 480px) { .modal-inner { padding: 22px 20px 28px; } }
  .modal-h { font-family: var(--font-display); font-size: 22px; color: var(--text-1); margin-bottom: 18px; }
  .modal-cinfo { background: var(--bg); border-radius: var(--r); padding: 12px 16px; margin-bottom: 20px; border: 1px solid var(--border); font-size: 13px; color: var(--text-2); line-height: 1.8; }
  .modal-cinfo strong { color: var(--text-1); font-weight: 600; }
  .modal-field { margin-bottom: 18px; }
  .modal-ta {
    width: 100%; padding: 11px 14px;
    border: 1.5px solid var(--border-strong); border-radius: var(--r);
    font-family: var(--font); font-size: 13.5px; background: var(--bg);
    color: var(--text-1); resize: vertical; outline: none;
    transition: border-color .18s, box-shadow .18s;
  }
  .modal-ta:focus { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(31,92,62,.1); }
  .modal-ta::placeholder { color: var(--text-3); }
  .modal-actions { display: flex; gap: 10px; }
  .btn-cancel {
    flex: 1; padding: 12px;
    background: var(--bg); border: 1.5px solid var(--border-strong);
    border-radius: var(--r); font-family: var(--font); font-size: 14px; font-weight: 600;
    color: var(--text-2); cursor: pointer; transition: background .18s;
  }
  .btn-cancel:hover { background: var(--bg2); }
  .btn-confirm {
    flex: 1; padding: 12px;
    background: var(--accent); border: none; border-radius: var(--r);
    font-family: var(--font); font-size: 14px; font-weight: 600;
    color: #fff; cursor: pointer;
    transition: background .18s, transform .12s;
    box-shadow: 0 2px 8px rgba(31,92,62,.22);
  }
  .btn-confirm:hover { background: var(--accent-2); transform: translateY(-1px); }

  /* ─── Scrollbar ─── */
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 3px; }
`;

const ReviewsPage: React.FC<ReviewsPageProps> = ({
  userRole,
  userStore,
  currentAdminName = 'Admin',
  currentAdminPhone = ''
}) => {
  const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

  const [isVerified, setIsVerified] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [verificationError, setVerificationError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [reviews, setReviews] = useState<ReviewGroup[]>([]);
  const [filteredReviews, setFilteredReviews] = useState<ReviewGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [overallRatingFilter, setOverallRatingFilter] = useState('all');
  const [questionRatingFilter, setQuestionRatingFilter] = useState('all');
  const [storeFilter, setStoreFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedReviews, setExpandedReviews] = useState<Set<number>>(new Set());
  const [updatingStatus, setUpdatingStatus] = useState<number | null>(null);
  const [googleReviews, setGoogleReviews] = useState<GoogleStoreData[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [selectedReview, setSelectedReview] = useState<ReviewGroup | null>(null);
  const [statusComments, setStatusComments] = useState('');
  const [newStatus, setNewStatus] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const formatTimestamp = (ts?: string) => {
    if (!ts) return 'N/A';
    try { return new Date(ts).toLocaleString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch { return ts; }
  };

  const handleVerification = () => {
    if (userRole === 'Super Admin') { setIsVerified(true); loadReviews(); loadGoogleReviews(); return; }
    if (!phoneNumber.trim()) { setVerificationError('Please enter your phone number'); return; }
    setIsVerifying(true); setVerificationError('');
    const norm = (s: string) => s.trim().replace(/[\s\-\(\)\+]/g, '');
    const inputLast10 = norm(phoneNumber).slice(-10);
    const storedLast10 = norm(currentAdminPhone || '').slice(-10);
    if (inputLast10 === storedLast10 && storedLast10.length === 10) {
      setIsVerified(true); loadReviews(); loadGoogleReviews();
    } else {
      setVerificationError('Verification failed. Phone number does not match your registered number.');
    }
    setIsVerifying(false);
  };

  useEffect(() => {
    if (userRole === 'Super Admin') { setIsVerified(true); loadReviews(); loadGoogleReviews(); }
  }, [userRole]);

  useEffect(() => { if (isVerified) { loadReviews(); loadGoogleReviews(); } }, [isVerified]);

  const loadReviews = async () => {
    if (!isVerified) return;
    setLoading(true);
    try {
      const storeParam = userRole === 'Admin' && userStore ? `?store=${encodeURIComponent(userStore)}` : '';
      const res = await fetch(`${VITE_API_BASE_URL}/customer-reviews${storeParam}`);
      if (!res.ok) throw new Error('Failed');
      const data: FabricReview[] = await res.json();
      const grouped = groupReviews(data);
      setReviews(grouped); setFilteredReviews(grouped);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadGoogleReviews = async () => {
    if (!isVerified) return;
    try {
      const res = await fetch(`${VITE_API_BASE_URL}/google-reviews`);
      if (res.ok) setGoogleReviews(await res.json());
    } catch (e) { console.error(e); }
  };

  const groupReviews = (data: FabricReview[]): ReviewGroup[] => {
    const map = new Map<string, ReviewGroup>();
    data.forEach(r => {
      const dk = r.Date.split('T')[0].substring(0, 10);
      const key = `${r.CustomerName}|${dk}|${r.Rating}|${r.StoreName}`;
      if (!map.has(key)) {
        map.set(key, {
          ReviewId: r.ReviewId, CustomerName: r.CustomerName,
          CustomerEmail: r.CustomerEmail, CustomerPhone: r.CustomerPhone || '',
          Rating: r.Rating,
          Date: new Date(r.Date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
          OriginalDate: r.Date, StoreName: r.StoreName,
          Sentiment: r.Sentiment || 'Unknown', Status: r.Status || 'pending',
          Status_Timestamp: r.Status_Timestamp, Approved_Person: r.Approved_Person, Status_Comments: r.Status_Comments,
          Questions: []
        });
      }
      map.get(key)!.Questions.push({ Question: r.Question, Answer: r.Answer || 'No answer provided', Ques_rating: r.Ques_rating });
    });
    return Array.from(map.values()).sort((a, b) => new Date(b.OriginalDate).getTime() - new Date(a.OriginalDate).getTime());
  };

  const updateReviewStatus = async (review: ReviewGroup, sv: string, comments = '') => {
    setUpdatingStatus(review.ReviewId);
    try {
      let dateForApi = '';
      if (review.OriginalDate?.match(/^\d{4}-\d{2}-\d{2}/)) dateForApi = review.OriginalDate.substring(0, 10);
      else { const p = new Date(review.OriginalDate || review.Date); if (!isNaN(p.getTime())) dateForApi = p.toISOString().split('T')[0]; }
      const res = await fetch(`${VITE_API_BASE_URL}/customer-reviews/status`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: sv, customerName: review.CustomerName, storeName: review.StoreName, date: dateForApi, rating: review.Rating, approvedPerson: currentAdminName, statusComments: comments })
      });
      if (res.ok) {
        const result = await res.json();
        setReviews(prev => prev.map(r =>
          r.CustomerName === review.CustomerName && r.StoreName === review.StoreName && r.OriginalDate === review.OriginalDate && r.Rating === review.Rating
            ? { ...r, Status: sv, Status_Timestamp: result.timestamp, Approved_Person: currentAdminName, Status_Comments: comments }
            : r
        ));
      }
    } catch (e) { console.error(e); }
    finally { setUpdatingStatus(null); }
  };

  const openStatusModal = (review: ReviewGroup, status: string) => {
    setSelectedReview(review); setNewStatus(status); setStatusComments(''); setShowStatusModal(true);
  };

  const handleStatusUpdate = () => {
    if (selectedReview) { updateReviewStatus(selectedReview, newStatus, statusComments); setShowStatusModal(false); setSelectedReview(null); setStatusComments(''); }
  };

  useEffect(() => {
    const filterQA = (rv: ReviewGroup): ReviewGroup => {
      let qs = [...rv.Questions];
      if (questionRatingFilter !== 'all') { const r = parseInt(questionRatingFilter); qs = qs.filter(q => q.Ques_rating && Math.floor(q.Ques_rating) === r); }
      if (searchTerm.trim()) qs = qs.filter(q => q.Question.toLowerCase().includes(searchTerm.toLowerCase()) || q.Answer.toLowerCase().includes(searchTerm.toLowerCase()));
      return { ...rv, Questions: qs };
    };
    let filtered = [...reviews];
    if (overallRatingFilter !== 'all') { const r = parseInt(overallRatingFilter); filtered = filtered.filter(rv => Math.floor(rv.Rating) === r); }
    if (statusFilter !== 'all') filtered = filtered.filter(rv => rv.Sentiment === 'Negative' && rv.Status === statusFilter);
    if (startDate) filtered = filtered.filter(rv => new Date(rv.OriginalDate).toISOString().split('T')[0] >= startDate);
    if (endDate) filtered = filtered.filter(rv => new Date(rv.OriginalDate).toISOString().split('T')[0] <= endDate);
    if (userRole !== 'Admin' && storeFilter !== 'all') filtered = filtered.filter(rv => rv.StoreName === storeFilter);
    const hasQA = questionRatingFilter !== 'all' || searchTerm.trim() !== '';
    if (hasQA) {
      filtered = filtered.map(rv => filterQA(rv)).filter(rv => rv.Questions.length > 0);
      setExpandedReviews(new Set(filtered.map(rv => rv.ReviewId)));
    } else if (searchTerm) {
      filtered = filtered.filter(rv =>
        rv.CustomerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        rv.CustomerEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
        rv.CustomerPhone.toLowerCase().includes(searchTerm.toLowerCase()) ||
        rv.Questions.some(q => q.Question.toLowerCase().includes(searchTerm.toLowerCase()) || q.Answer.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }
    setFilteredReviews(filtered);
  }, [searchTerm, overallRatingFilter, questionRatingFilter, storeFilter, statusFilter, startDate, endDate, reviews, userRole]);

  const clearDateFilters = () => { setStartDate(''); setEndDate(''); };
  const clearAllFilters = () => {
    setSearchTerm(''); setOverallRatingFilter('all'); setQuestionRatingFilter('all');
    setStatusFilter('all'); setStartDate(''); setEndDate('');
    if (userRole !== 'Admin') setStoreFilter('all');
  };
  const toggleExpand = (id: number) => {
    const s = new Set(expandedReviews);
    s.has(id) ? s.delete(id) : s.add(id);
    setExpandedReviews(s);
  };

  const rcls = (r: number) => r >= 4 ? 'rb-hi' : r >= 3 ? 'rb-mid' : 'rb-lo';

  const Stars = ({ rating, size = 12 }: { rating: number; size?: number }) => (
    <span style={{ display: 'inline-flex', gap: '1px', alignItems: 'center' }}>
      {[1,2,3,4,5].map(s => {
        const full = s <= Math.floor(rating);
        const half = !full && s === Math.floor(rating) + 1 && rating % 1 >= .5;
        return <Star key={s} size={size} style={{ fill: full ? '#f59e0b' : half ? '#f59e0b' : '#e5e7eb', color: full ? '#f59e0b' : half ? '#f59e0b' : '#e5e7eb', opacity: half ? .55 : 1 }} />;
      })}
      <span style={{ marginLeft: '4px', fontSize: '11px', color: 'var(--text-3)' }}>{rating.toFixed(1)}</span>
    </span>
  );

  const SentimentBadge = ({ s }: { s: string }) => {
    const cls = s === 'Positive' ? 'b-pos' : s === 'Negative' ? 'b-neg' : 'b-neu';
    return <span className={`badge ${cls}`}>{s}</span>;
  };

  const StatusBadge = ({ s }: { s: string }) => {
    const cls = s === 'approved' ? 'b-appr' : s === 'rejected' ? 'b-rej' : 'b-pend';
    const icon = s === 'approved' ? <CheckCircle size={11}/> : s === 'rejected' ? <XCircle size={11}/> : <AlertCircle size={11}/>;
    return <span className={`badge ${cls}`}>{icon}{s.charAt(0).toUpperCase() + s.slice(1)}</span>;
  };

  const exportToCSV = () => {
    const data = filteredReviews.map(r => ({
      'Customer Name': r.CustomerName, 'Email': r.CustomerEmail, 'Phone': r.CustomerPhone || 'N/A',
      'Rating': r.Rating, 'Sentiment': r.Sentiment, 'Status': r.Status,
      'Status Timestamp': r.Status_Timestamp || 'N/A', 'Processed By': r.Approved_Person || 'N/A',
      'Comments': r.Status_Comments || 'N/A', 'Store': r.StoreName, 'Date': r.Date,
      'Q&A': r.Questions.map(q => `Q: ${q.Question} | A: ${q.Answer}${q.Ques_rating ? ` | ${q.Ques_rating}/5` : ''}`).join('; ')
    }));
    const headers = Object.keys(data[0] || {});
    const csv = [headers.join(','), ...data.map(row => headers.map(h => { const v = String(row[h as keyof typeof row] || ''); const e = v.replace(/"/g, '""'); return /[",\n\r]/.test(e) ? `"${e}"` : e; }).join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `reviews_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const stats = useMemo(() => {
    const stores = new Set(filteredReviews.map(r => r.StoreName));
    let totalGR = 0, grCount = 0;
    googleReviews.forEach(g => { if (stores.has(g.store_location)) { totalGR += g.average_rating; grCount++; } });
    return {
      total: filteredReviews.length,
      avg: filteredReviews.length > 0 ? (filteredReviews.reduce((s, r) => s + r.Rating, 0) / filteredReviews.length).toFixed(1) : '0.0',
      stores: stores.size,
      pending: filteredReviews.filter(r => r.Status === 'pending' && r.Sentiment === 'Negative').length,
      avgGoogle: grCount > 0 ? (totalGR / grCount).toFixed(2) : 'N/A'
    };
  }, [filteredReviews, googleReviews]);

  const hasQAFilters = questionRatingFilter !== 'all' || searchTerm.trim() !== '';
  const activeFilterCount = [
    overallRatingFilter !== 'all', questionRatingFilter !== 'all', statusFilter !== 'all',
    storeFilter !== 'all' && userRole !== 'Admin', !!startDate, !!endDate
  ].filter(Boolean).length;

  return (
    <div className="rp">
      <style>{styles}</style>

      {/* Modal */}
      {showStatusModal && selectedReview && (
        <div className="modal-bg" onClick={() => setShowStatusModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-inner">
              <h3 className="modal-h">Update Review Status</h3>
              <div className="modal-cinfo">
                <p><strong>Customer:</strong> {selectedReview.CustomerName}</p>
                <p><strong>Store:</strong> {selectedReview.StoreName}</p>
              </div>
              <div className="modal-field">
                <label className="f-label">Status</label>
                <select value={newStatus} onChange={e => setNewStatus(e.target.value)}
                  className={`fp-select ss ss-${newStatus}`} style={{ width: '100%', marginTop: 4 }}>
                  <option value="pending">⏳ Pending</option>
                  <option value="approved">✅ Approved</option>
                  <option value="rejected">❌ Rejected</option>
                </select>
              </div>
              <div className="modal-field">
                <label className="f-label">Comments / Notes</label>
                <textarea value={statusComments} onChange={e => setStatusComments(e.target.value)}
                  rows={3} className="modal-ta" placeholder="Add any notes about this decision…" />
              </div>
              <div className="modal-actions">
                <button className="btn-cancel" onClick={() => setShowStatusModal(false)}>Cancel</button>
                <button className="btn-confirm" onClick={handleStatusUpdate}>Update Status</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="rp-shell">

        {/* ── Verify ── */}
        {!isVerified && (
          <div className="verify-outer">
            <div className="verify-card">
              <div className="verify-icon"><Shield size={26} color="var(--accent)" /></div>
              <h2 className="verify-h">Security Verification</h2>
              <p className="verify-p">Confirm your registered phone number to access customer reviews.</p>
              <label className="f-label">Registered phone number</label>
              <input type="tel" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleVerification()}
                placeholder="e.g. 98765 43210" className="f-input" autoFocus />
              {verificationError && (
                <p className="f-error"><AlertCircle size={14} />{verificationError}</p>
              )}
              <button onClick={handleVerification} disabled={isVerifying} className="btn-verify">
                {isVerifying
                  ? <><div className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> Verifying…</>
                  : <><Lock size={15} /> Verify &amp; Access</>}
              </button>
              <p className="verify-note">Only authorised admins can access this page.</p>
            </div>
          </div>
        )}

        {/* ── Loading ── */}
        {isVerified && loading && (
          <div className="loading">
            <div style={{ textAlign: 'center' }}>
              <div className="spinner" style={{ margin: '0 auto' }} />
              <p className="loading-txt" style={{ marginTop: 14 }}>Loading reviews…</p>
            </div>
          </div>
        )}

        {/* ── Main ── */}
        {isVerified && !loading && (
          <>
            {/* Header */}
            <div className="ph">
              <div className="ph-row">
                <div>
                  <h1 className="ph-title">Customer Reviews</h1>
                  <p className="ph-sub">{stats.total} review{stats.total !== 1 ? 's' : ''} · {stats.stores} store{stats.stores !== 1 ? 's' : ''} · Avg {stats.avg} / 5</p>
                  {userStore && <div className="store-tag"><Store size={12} />{userStore}</div>}
                </div>
                <button onClick={exportToCSV} disabled={filteredReviews.length === 0} className="btn-export">
                  <Download size={15} />
                  <span className="btn-lbl">Export CSV ({filteredReviews.length})</span>
                </button>
              </div>
            </div>

            {/* Stats */}
            <div className="stats">
              {[
                { lbl: 'Total Reviews', val: stats.total, ibg: '#dbeafe', icon: <MessageSquare size={16} color="#2563eb" /> },
                { lbl: 'Avg Rating', val: stats.avg, ibg: '#fef3c7', icon: <Star size={16} color="#d97706" /> },
                { lbl: 'Active Stores', val: stats.stores, ibg: '#f3e8ff', icon: <Store size={16} color="#7c3aed" /> },
              ].map(c => (
                <div key={c.lbl} className="sc">
                  <div className="sc-top">
                    <span className="sc-lbl">{c.lbl}</span>
                    <div className="sc-icon" style={{ background: c.ibg }}>{c.icon}</div>
                  </div>
                  <div className="sc-val">{c.val}</div>
                </div>
              ))}
              <div className="sc sc-google">
                <div className="sc-top">
                  <span className="sc-lbl">Google Rating</span>
                  <div className="sc-icon" style={{ background: '#fee2e2' }}><GoogleStar size={16} color="#ef4444" /></div>
                </div>
                <div className="sc-val" style={{ color: '#ef4444' }}>
                  {stats.avgGoogle === 'N/A' ? 'N/A' : `${stats.avgGoogle} ★`}
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="fp">
              <div className="fp-top">
                <div className="fp-search">
                  <Search size={15} className="fp-search-ic" />
                  <input type="text" placeholder="Search by name, email, phone, or Q&A…"
                    value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="fp-sinput" />
                </div>
                <button onClick={() => setShowFilters(v => !v)} className={`fp-toggle ${showFilters ? 'active' : ''}`}>
                  <Filter size={14} /> Filters
                  {activeFilterCount > 0 && <span className="fp-badge">{activeFilterCount}</span>}
                </button>
              </div>

              <div className={`fp-body ${showFilters ? 'open' : ''}`}>
                <div className="fp-row">
                  {userRole !== 'Admin' && (
                    <select value={storeFilter} onChange={e => setStoreFilter(e.target.value)} className="fp-select">
                      <option value="all">All Stores</option>
                      {Array.from(new Set(reviews.map(r => r.StoreName))).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  )}
                  <select value={overallRatingFilter} onChange={e => setOverallRatingFilter(e.target.value)} className="fp-select">
                    <option value="all">Overall Rating</option>
                    {[5,4,3,2,1].map(n => <option key={n} value={n}>{n} Star{n > 1 ? 's' : ''}</option>)}
                  </select>
                  <select value={questionRatingFilter} onChange={e => setQuestionRatingFilter(e.target.value)} className="fp-select">
                    <option value="all">Question Rating</option>
                    {[5,4,3,2,1].map(n => <option key={n} value={n}>{n} Star{n > 1 ? 's' : ''}</option>)}
                  </select>
                </div>
                <div className="fp-row">
                  <span className="fp-dlbl">Date range</span>
                  <input type="date" value={startDate}
                    onChange={e => { setStartDate(e.target.value); if (!endDate && e.target.value) setEndDate(e.target.value); }}
                    className="fp-date" />
                  <span className="fp-dsep">→</span>
                  <input type="date" value={endDate}
                    onChange={e => { setEndDate(e.target.value); if (!startDate && e.target.value) setStartDate(e.target.value); }}
                    className="fp-date" />
                  {(startDate || endDate) && <button onClick={clearDateFilters} className="fp-clrdates">Clear</button>}
                  {activeFilterCount > 0 && <button onClick={clearAllFilters} className="fp-clrall">Clear all</button>}
                </div>
              </div>
            </div>

            {/* Reviews List */}
            {filteredReviews.length === 0 ? (
              <div className="empty">
                <div className="empty-box">
                  <div className="empty-ic"><MessageSquare size={24} color="var(--text-3)" /></div>
                  <p className="empty-h">No reviews found</p>
                  <p className="empty-p">Try adjusting your filters or search term</p>
                </div>
              </div>
            ) : (
              <div className="rv-list">
                {filteredReviews.map(review => {
                  const isExp = expandedReviews.has(review.ReviewId);
                  const orig = reviews.find(r => r.ReviewId === review.ReviewId);
                  const origCount = orig?.Questions.length || review.Questions.length;
                  const filteredQs = hasQAFilters && origCount !== review.Questions.length;

                  return (
                    <div key={review.ReviewId} className="rv-card">
                      <div className="rv-head" onClick={() => !hasQAFilters && toggleExpand(review.ReviewId)}>
                        <div className="rv-head-row">
                          <div className="rv-left">
                            <div className="rv-name">{review.CustomerName}</div>
                            <div className="rv-badges">
                              <span className={`rb ${rcls(review.Rating)}`}><Stars rating={review.Rating} size={11} /></span>
                              <SentimentBadge s={review.Sentiment} />
                              {review.Sentiment === 'Negative' && <StatusBadge s={review.Status} />}
                            </div>
                            <div className="rv-meta">
                              <span className="rv-meta-i"><Calendar size={12} />{review.Date}</span>
                              <span className="rv-meta-i"><Store size={12} />{review.StoreName}</span>
                              {!hasQAFilters && (
                                <span className="rv-expand">
                                  <ChevronDown size={13} className={`rv-chevron ${isExp ? 'open' : ''}`} />
                                  {isExp ? 'Collapse' : `${review.Questions.length} Q&A`}
                                </span>
                              )}
                            </div>
                          </div>

                          {userRole === 'Admin' && review.Sentiment === 'Negative' && (
                            <div onClick={e => e.stopPropagation()} style={{ flexShrink: 0, paddingTop: 2 }}>
                              <select
                                value={review.Status}
                                onChange={e => openStatusModal(review, e.target.value)}
                                disabled={updatingStatus === review.ReviewId}
                                className={`ss ss-${review.Status}`}
                              >
                                <option value="pending">Pending</option>
                                <option value="approved">Approved</option>
                                <option value="rejected">Rejected</option>
                              </select>
                            </div>
                          )}
                        </div>
                      </div>

                      {(hasQAFilters || isExp) && (
                        <div className="qa-wrap">
                          {filteredQs && (
                            <div className="qa-filt-note">
                              Showing {review.Questions.length} of {origCount} question{origCount !== 1 ? 's' : ''}
                            </div>
                          )}

                          {review.Sentiment === 'Negative' && (review.Approved_Person || review.Status_Timestamp || review.Status_Comments) && (
                            <div className="dm">
                              <div className="dm-title"><Shield size={11} />Decision Details</div>
                              <div className="dm-grid">
                                {review.Approved_Person && (
                                  <div className="dm-item"><span className="dm-key">Processed by</span><span className="dm-val">{review.Approved_Person}</span></div>
                                )}
                                {review.Status_Timestamp && (
                                  <div className="dm-item"><span className="dm-key">Timestamp</span><span className="dm-val">{formatTimestamp(review.Status_Timestamp)}</span></div>
                                )}
                                {review.Status_Comments && (
                                  <div className="dm-item dm-comment"><span className="dm-key">Notes</span><span>"{review.Status_Comments}"</span></div>
                                )}
                              </div>
                            </div>
                          )}

                          {review.Questions.map((qa, idx) => (
                            <div key={`${review.ReviewId}-${idx}`} className="qa-item">
                              <div className="qa-row">
                                <span className="qa-lbl qa-lbl-q">Q</span>
                                <div className="qa-q-inner">
                                  <span className="qa-q-txt">{qa.Question}</span>
                                  {qa.Ques_rating && (
                                    <span className={`qa-qr ${rcls(qa.Ques_rating)}`}>{qa.Ques_rating}/5</span>
                                  )}
                                </div>
                              </div>
                              <div className="qa-row">
                                <span className="qa-lbl qa-lbl-a">A</span>
                                <p className="qa-a-txt">
                                  {qa.Ques_rating && qa.Ques_rating <= 3 && <span className="qa-reason">Reason: </span>}
                                  {qa.Answer}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ReviewsPage;