import React, { useState, useCallback, useRef } from 'react';
import { UserPlus, Loader2, ArrowLeft, MapPin, Hash, CheckCircle, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface CustomerFormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  anniversaryDate: string;
  pincode: string;
  area: string;
  city: string;
}

interface CustomerFormProps {
  onCustomerCreated: (customer: CustomerFormData) => void;
  onBack?: () => void;
}

type PincodeStatus = 'idle' | 'loading' | 'success' | 'error';

const CustomerForm: React.FC<CustomerFormProps> = ({ onCustomerCreated, onBack }) => {
  const [formData, setFormData] = useState<CustomerFormData>({
    firstName: '', lastName: '', email: '', phone: '',
    dateOfBirth: '', anniversaryDate: '', pincode: '', area: '', city: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pincodeStatus, setPincodeStatus] = useState<PincodeStatus>('idle');
  const [pincodeMsg, setPincodeMsg] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
  const navigate = useNavigate();

  const handleBack = () => (onBack ? onBack() : navigate('/reviews'));

  const fetchPincodeData = useCallback(async (pin: string) => {
    if (pin.length !== 6) return;
    setPincodeStatus('loading');
    setPincodeMsg('');
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
      const data = await res.json();
      if (data?.[0]?.Status === 'Success' && data[0].PostOffice?.length > 0) {
        const po = data[0].PostOffice[0];
        setFormData(prev => ({
          ...prev,
          area: po.Name || po.Taluk || '',
          city: po.District || po.Division || po.Block || '',
        }));
        setPincodeStatus('success');
        setPincodeMsg(`${po.District}, ${po.State}`);
      } else {
        setPincodeStatus('error');
        setPincodeMsg('Pincode not found. Please enter area and city manually.');
      }
    } catch {
      setPincodeStatus('error');
      setPincodeMsg('Could not fetch pincode data. Please enter manually.');
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    if (name === 'pincode') {
      const digits = value.replace(/\D/g, '').slice(0, 6);
      setFormData(prev => ({ ...prev, pincode: digits }));
      if (digits.length < 6) { setPincodeStatus('idle'); setPincodeMsg(''); }
      if (digits.length === 6) {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => fetchPincodeData(digits), 350);
      }
      return;
    }
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.firstName.trim()) { setError('First name is required'); return; }
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${VITE_API_BASE_URL}/customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Cust_FirstName: formData.firstName,
          Cust_LastName: formData.lastName || null,
          Cust_email: formData.email || null,
          Cust_phone: formData.phone || null,
          Cust_name: `${formData.firstName} ${formData.lastName}`.trim(),
          DateOfBirth: formData.dateOfBirth || null,
          AnniversaryDate: formData.anniversaryDate || null,
          Cust_area: formData.area || null,
          Cust_city: formData.city || null,
          Cust_pincode: formData.pincode || null,
        }),
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to save customer');
      }
      onCustomerCreated(formData);
    } catch (err: any) {
      setError(err.message || 'Failed to save customer');
    } finally {
      setLoading(false);
    }
  };

  const isFormValid = formData.firstName.trim();

  return (
    <div className="cf-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --brand: #7b3068;
          --brand-2: #9b4088;
          --brand-light: #fff0f9;
          --brand-border: #e8c0dc;
          --bg: #fdf6fb;
          --surface: #ffffff;
          --text-1: #1e1018;
          --text-2: #5e4a58;
          --text-3: #a08898;
          --border: #ecdde8;
          --border-s: #d9c2d2;
          --ok: #0d7a4e;
          --ok-bg: #edfaf4;
          --ok-border: #a3e4c8;
          --err: #b91c1c;
          --err-bg: #fff1f1;
          --err-border: #fca5a5;
          --r: 14px;
          --r-lg: 20px;
          --sh-md: 0 8px 28px rgba(123,48,104,.11), 0 3px 8px rgba(123,48,104,.06);
          --font: 'Nunito', sans-serif;
          --font-d: 'Playfair Display', serif;
        }

        .cf-root {
          font-family: var(--font);
          background: var(--bg);
          min-height: 100vh;
          display: flex; align-items: flex-start; justify-content: center;
          padding: 32px 16px 48px;
          -webkit-font-smoothing: antialiased;
        }
        @media (max-width: 480px) { .cf-root { padding: 16px 12px 40px; } }

        .cf-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 28px;
          box-shadow: var(--sh-md);
          padding: 44px 40px 40px;
          width: 100%; max-width: 640px;
          animation: fadeUp .28s ease;
        }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        @media (max-width: 640px) { .cf-card { padding: 30px 20px 26px; border-radius: 22px; } }
        @media (max-width: 420px) { .cf-card { padding: 22px 14px 20px; } }

        /* Header */
        .cf-head { text-align: center; margin-bottom: 30px; }
        .cf-icon { width: 62px; height: 62px; background: var(--brand-light); border: 2px solid var(--brand-border); border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: var(--brand); margin-bottom: 16px; }
        .cf-title { font-family: var(--font-d); font-size: 26px; color: var(--text-1); margin-bottom: 5px; }
        .cf-sub { font-size: 13.5px; color: var(--text-2); }
        @media (max-width: 420px) { .cf-title { font-size: 21px; } }

        /* Error */
        .cf-err { display: flex; align-items: center; gap: 10px; background: var(--err-bg); color: var(--err); border: 1px solid var(--err-border); border-left: 4px solid var(--err); padding: 12px 14px; border-radius: var(--r); margin-bottom: 20px; font-size: 13.5px; font-weight: 600; }

        /* Section divider */
        .cf-section { display: flex; align-items: center; gap: 10px; margin: 22px 0 16px; }
        .cf-section span { font-size: 11.5px; font-weight: 700; color: var(--text-3); text-transform: uppercase; letter-spacing: .07em; white-space: nowrap; }
        .cf-section::before, .cf-section::after { content: ''; flex: 1; height: 1px; background: var(--border); }

        /* Grid */
        .cf-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .cf-full { grid-column: 1 / -1; }
        @media (max-width: 540px) { .cf-grid { grid-template-columns: 1fr; } .cf-full { grid-column: 1; } }

        /* Field */
        .cf-field { display: flex; flex-direction: column; gap: 6px; }
        .cf-label {
          display: flex; align-items: center; gap: 7px;
          font-size: 12px; font-weight: 700; color: var(--text-2);
          text-transform: uppercase; letter-spacing: .05em;
        }
        .cf-req { color: var(--brand); font-size: 14px; line-height: 1; }
        .cf-opt { font-weight: 500; font-size: 11px; color: var(--text-3); text-transform: none; letter-spacing: 0; margin-left: auto; }

        .cf-input-wrap { position: relative; }
        .cf-input {
          width: 100%; padding: 11px 14px;
          border: 1.5px solid var(--border-s);
          border-radius: var(--r);
          font-family: var(--font); font-size: 14.5px;
          color: var(--text-1); background: #fdf8fc;
          outline: none;
          transition: border-color .18s, box-shadow .18s, background .18s;
        }
        .cf-input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px rgba(123,48,104,.1); background: #fff; }
        .cf-input:disabled { opacity: .55; cursor: not-allowed; background: #f5f0f4; }
        .cf-input.has-icon { padding-right: 40px; }
        .cf-input.err-border { border-color: var(--err) !important; }
        .cf-icon-right { position: absolute; right: 13px; top: 50%; transform: translateY(-50%); pointer-events: none; }

        /* Pincode status */
        .cf-pin-spinner { position: absolute; right: 13px; top: 50%; transform: translateY(-50%); color: var(--brand); animation: spin 1s linear infinite; }
        @keyframes spin { to { transform: translateY(-50%) rotate(360deg); } }
        .cf-pin-msg { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; padding: 7px 12px; border-radius: 9px; margin-top: 2px; }
        .cf-pin-msg.ok { background: var(--ok-bg); color: var(--ok); border: 1px solid var(--ok-border); }
        .cf-pin-msg.err { background: var(--err-bg); color: var(--err); border: 1px solid var(--err-border); }

        .cf-hint { font-size: 11.5px; color: var(--text-3); margin-top: 1px; }

        /* Buttons */
        .cf-btns { display: flex; gap: 12px; margin-top: 30px; }
        @media (max-width: 480px) { .cf-btns { flex-direction: column; gap: 10px; } }

        .cf-btn-back {
          display: flex; align-items: center; gap: 7px;
          padding: 13px 22px;
          background: #fff; color: var(--brand);
          border: 2px solid var(--brand-border);
          border-radius: 50px;
          font-family: var(--font); font-size: 14px; font-weight: 700;
          cursor: pointer; transition: all .18s; white-space: nowrap;
        }
        .cf-btn-back:hover:not(:disabled) { background: var(--brand-light); border-color: var(--brand); transform: translateX(-2px); }
        .cf-btn-back:disabled { opacity: .5; cursor: not-allowed; }

        .cf-btn-submit {
          flex: 1; padding: 13px 24px;
          background: var(--brand); color: #fff; border: none;
          border-radius: 50px;
          font-family: var(--font); font-size: 14px; font-weight: 700;
          display: flex; align-items: center; justify-content: center; gap: 8px;
          cursor: pointer;
          box-shadow: 0 4px 16px rgba(123,48,104,.3);
          transition: all .18s;
        }
        .cf-btn-submit:hover:not(:disabled) { background: var(--brand-2); transform: translateY(-1px); box-shadow: 0 6px 22px rgba(123,48,104,.36); }
        .cf-btn-submit:disabled { opacity: .55; cursor: not-allowed; box-shadow: none; }
        .cf-spin { animation: spin2 1s linear infinite; }
        @keyframes spin2 { to { transform: rotate(360deg); } }
      `}</style>

      <div className="cf-card">
        {/* Header */}
        <div className="cf-head">
          <div className="cf-icon"><UserPlus size={27} /></div>
          <h1 className="cf-title">Create New Customer</h1>
          <p className="cf-sub">Fill in the customer details below</p>
        </div>

        <form onSubmit={handleSubmit}>
          {error && <div className="cf-err"><AlertCircle size={16} />{error}</div>}

          {/* ── Personal Info ── */}
          <div className="cf-section"><span>Personal Info</span></div>
          <div className="cf-grid">
            <div className="cf-field">
              <label className="cf-label">First Name <span className="cf-req">*</span></label>
              <input name="firstName" type="text" value={formData.firstName}
                onChange={handleChange} placeholder="First name" disabled={loading}
                className={`cf-input${!formData.firstName.trim() && formData.firstName !== '' ? ' err-border' : ''}`} />
            </div>
            <div className="cf-field">
              <label className="cf-label">Last Name <span className="cf-opt">Optional</span></label>
              <input name="lastName" type="text" value={formData.lastName}
                onChange={handleChange} placeholder="Last name" disabled={loading}
                className="cf-input" />
            </div>
            <div className="cf-field">
              <label className="cf-label">Email Address</label>
              <input name="email" type="email" value={formData.email}
                onChange={handleChange} placeholder="customer@example.com" disabled={loading}
                className="cf-input" />
              <span className="cf-hint">Email or phone required</span>
            </div>
            <div className="cf-field">
              <label className="cf-label">Phone Number</label>
              <input name="phone" type="tel" value={formData.phone}
                onChange={handleChange} placeholder="Enter phone no." disabled={loading}
                className="cf-input" />
              <span className="cf-hint">Email or phone required</span>
            </div>
          </div>

          {/* ── Special Dates ── */}
          <div className="cf-section"><span>Special Dates</span></div>
          <div className="cf-grid">
            <div className="cf-field">
              <label className="cf-label">Date of Birth <span className="cf-opt">Optional</span></label>
              <input name="dateOfBirth" type="date" value={formData.dateOfBirth}
                onChange={handleChange} disabled={loading} className="cf-input" />
            </div>
            <div className="cf-field">
              <label className="cf-label">Anniversary <span className="cf-opt">Optional</span></label>
              <input name="anniversaryDate" type="date" value={formData.anniversaryDate}
                onChange={handleChange} disabled={loading} className="cf-input" />
            </div>
          </div>

          {/* ── Location ── */}
          <div className="cf-section"><span><MapPin size={11} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 3 }} />Location</span></div>

          {/* Pincode */}
          <div className="cf-field cf-full" style={{ marginBottom: 14 }}>
            <label className="cf-label"><Hash size={12} />PIN Code <span className="cf-opt">Auto-fills area &amp; city</span></label>
            <div className="cf-input-wrap">
              <input name="pincode" type="text" inputMode="numeric" maxLength={6}
                value={formData.pincode} onChange={handleChange} disabled={loading}
                placeholder="Enter 6-digit PIN code"
                className="cf-input has-icon" />
              {pincodeStatus === 'loading' && <Loader2 size={16} className="cf-pin-spinner" />}
              {pincodeStatus === 'success' && <CheckCircle size={16} className="cf-icon-right" style={{ color: 'var(--ok)' }} />}
              {pincodeStatus === 'error' && <AlertCircle size={16} className="cf-icon-right" style={{ color: 'var(--err)' }} />}
            </div>
            {pincodeMsg && (
              <div className={`cf-pin-msg ${pincodeStatus === 'success' ? 'ok' : 'err'}`}>
                {pincodeStatus === 'success' ? <CheckCircle size={13} /> : <AlertCircle size={13} />}
                {pincodeMsg}
              </div>
            )}
          </div>

          {/* Area + City */}
          <div className="cf-grid">
            <div className="cf-field">
              <label className="cf-label"><MapPin size={12} />Area / Locality <span className="cf-opt">Optional</span></label>
              <input name="area" type="text" value={formData.area}
                onChange={handleChange} placeholder="e.g. Anna Nagar" disabled={loading}
                className="cf-input" />
            </div>
            <div className="cf-field">
              <label className="cf-label"><MapPin size={12} />City <span className="cf-opt">Optional</span></label>
              <input name="city" type="text" value={formData.city}
                onChange={handleChange} placeholder="e.g. Chennai" disabled={loading}
                className="cf-input" list="city-opts" />
              <datalist id="city-opts">
                {['Mumbai','Delhi','Bangalore','Hyderabad','Chennai','Kolkata','Pune','Ahmedabad','Jaipur','Lucknow','Coimbatore','Vizag','Nagpur','Indore','Bhopal','Surat','Patna','Chandigarh'].map(c => <option key={c}>{c}</option>)}
              </datalist>
            </div>
          </div>

          {/* Buttons */}
          <div className="cf-btns">
            <button type="button" className="cf-btn-back" onClick={handleBack} disabled={loading}>
              <ArrowLeft size={16} />Back
            </button>
            <button type="submit" className="cf-btn-submit" disabled={loading || !isFormValid}>
              {loading ? <><Loader2 size={16} className="cf-spin" />Saving…</> : 'Save Customer & Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CustomerForm;