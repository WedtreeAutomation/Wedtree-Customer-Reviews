import React, { useState, useCallback, useRef } from 'react';
import { Calendar, Gift, Loader2, ArrowRight, MapPin, Hash, CheckCircle, AlertCircle } from 'lucide-react';

interface CustomerDatesFormProps {
  customer: {
    first_name?: string;
    last_name?: string;
    email?: string;
    phone?: string;
    orderId?: string;
    city?: string;
    area?: string;
  };
  onComplete: (dates: { dateOfBirth?: string; anniversaryDate?: string; area?: string; city?: string }) => void;
  onSkip?: () => void;
}

type PincodeStatus = 'idle' | 'loading' | 'success' | 'error';

const CustomerDatesForm: React.FC<CustomerDatesFormProps> = ({ customer, onComplete, onSkip }) => {
  const [formData, setFormData] = useState({
    dateOfBirth: '',
    anniversaryDate: '',
    pincode: '',
    area: customer?.area || '',
    city: customer?.city || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pincodeStatus, setPincodeStatus] = useState<PincodeStatus>('idle');
  const [pincodeMsg, setPincodeMsg] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

  const fetchPincodeData = useCallback(async (pin: string) => {
    if (pin.length !== 6) return;
    setPincodeStatus('loading');
    setPincodeMsg('');
    try {
      const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
      const data = await res.json();
      if (data?.[0]?.Status === 'Success' && data[0].PostOffice?.length > 0) {
        const po = data[0].PostOffice[0];
        const detectedArea = po.Name || po.Taluk || '';
        const detectedCity = po.District || po.Division || po.Block || '';
        setFormData(prev => ({
          ...prev,
          area: detectedArea,
          city: detectedCity,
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
    setFormData(prev => ({ ...prev, [name]: value }));

    if (name === 'pincode') {
      const digits = value.replace(/\D/g, '').slice(0, 6);
      setFormData(prev => ({ ...prev, pincode: digits }));
      if (digits.length < 6) {
        setPincodeStatus('idle');
        setPincodeMsg('');
      }
      if (digits.length === 6) {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => fetchPincodeData(digits), 350);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload = {
        Cust_name: `${customer.first_name || ''} ${customer.last_name || ''}`.trim(),
        Cust_FirstName: customer.first_name || '',
        Cust_LastName: customer.last_name || '',
        Cust_email: customer.email || null,
        Cust_phone: customer.phone || null,
        DateOfBirth: formData.dateOfBirth || null,
        AnniversaryDate: formData.anniversaryDate || null,
        Cust_area: formData.area || null,
        Cust_city: formData.city || null,
        Cust_pincode: formData.pincode || null,
      };
      const response = await fetch(`${VITE_API_BASE_URL}/customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save customer information');
      }
      onComplete({ dateOfBirth: formData.dateOfBirth, anniversaryDate: formData.anniversaryDate, area: formData.area, city: formData.city });
    } catch (err: any) {
      setError(err.message || 'Failed to save your information');
      setLoading(false);
    }
  };

  const handleSkip = () => (onSkip ? onSkip() : onComplete({}));

  return (
    <div className="cdf-root">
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
          --warn-bg: #fffbeb;
          --r: 14px;
          --r-lg: 20px;
          --sh: 0 2px 8px rgba(123,48,104,.08), 0 1px 3px rgba(123,48,104,.05);
          --sh-md: 0 8px 24px rgba(123,48,104,.12), 0 3px 8px rgba(123,48,104,.06);
          --font: 'Nunito', sans-serif;
          --font-d: 'Playfair Display', serif;
        }

        .cdf-root { font-family: var(--font); background: var(--bg); min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px 16px; -webkit-font-smoothing: antialiased; }

        .cdf-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 28px;
          box-shadow: var(--sh-md);
          padding: 44px 40px 40px;
          width: 100%; max-width: 560px;
          animation: fadeUp .3s ease;
        }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @media (max-width: 600px) { .cdf-card { padding: 32px 22px 28px; border-radius: 22px; } }
        @media (max-width: 420px) { .cdf-card { padding: 24px 16px 22px; } }

        /* Header */
        .cdf-head { text-align: center; margin-bottom: 32px; }
        .cdf-icon { width: 62px; height: 62px; background: var(--brand-light); border: 2px solid var(--brand-border); border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: var(--brand); margin-bottom: 18px; }
        .cdf-title { font-family: var(--font-d); font-size: 26px; color: var(--text-1); margin-bottom: 6px; }
        .cdf-sub { font-size: 14px; color: var(--text-2); line-height: 1.6; }
        @media (max-width: 420px) { .cdf-title { font-size: 22px; } }

        /* Error banner */
        .cdf-err { display: flex; align-items: center; gap: 10px; background: var(--err-bg); color: var(--err); border: 1px solid var(--err-border); border-left: 4px solid var(--err); padding: 12px 14px; border-radius: var(--r); margin-bottom: 22px; font-size: 13.5px; font-weight: 600; }

        /* Form grid */
        .cdf-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 18px; }
        @media (max-width: 520px) { .cdf-grid { grid-template-columns: 1fr; gap: 14px; } }
        .cdf-full { grid-column: 1 / -1; }
        @media (max-width: 520px) { .cdf-full { grid-column: 1; } }

        /* Field */
        .cdf-field { display: flex; flex-direction: column; gap: 6px; }
        .cdf-label { display: flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 700; color: var(--text-2); text-transform: uppercase; letter-spacing: .04em; }
        .cdf-opt { font-weight: 500; font-size: 11px; color: var(--text-3); text-transform: none; letter-spacing: 0; margin-left: auto; }

        .cdf-input-wrap { position: relative; }
        .cdf-input {
          width: 100%; padding: 11px 14px;
          border: 1.5px solid var(--border-s);
          border-radius: var(--r);
          font-family: var(--font); font-size: 14.5px;
          color: var(--text-1); background: #fdf8fc;
          outline: none;
          transition: border-color .18s, box-shadow .18s, background .18s;
        }
        .cdf-input:focus { border-color: var(--brand); box-shadow: 0 0 0 3px rgba(123,48,104,.1); background: #fff; }
        .cdf-input:disabled { opacity: .55; cursor: not-allowed; background: #f5f0f4; }
        .cdf-input.has-icon { padding-right: 40px; }
        .cdf-input-icon { position: absolute; right: 13px; top: 50%; transform: translateY(-50%); pointer-events: none; }

        /* Pincode row */
        .cdf-pin-row { display: flex; flex-direction: column; gap: 6px; }
        .cdf-pin-input-wrap { position: relative; }
        .cdf-pin-spinner { position: absolute; right: 13px; top: 50%; transform: translateY(-50%); animation: spin 1s linear infinite; color: var(--brand); }
        @keyframes spin { to { transform: translateY(-50%) rotate(360deg); } }
        .cdf-pin-msg { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; padding: 7px 12px; border-radius: 8px; margin-top: 2px; }
        .cdf-pin-msg.ok { background: var(--ok-bg); color: var(--ok); border: 1px solid var(--ok-border); }
        .cdf-pin-msg.err { background: var(--err-bg); color: var(--err); border: 1px solid var(--err-border); }

        /* Location section divider */
        .cdf-section-label { display: flex; align-items: center; gap: 10px; margin: 20px 0 14px; }
        .cdf-section-label span { font-size: 11.5px; font-weight: 700; color: var(--text-3); text-transform: uppercase; letter-spacing: .08em; white-space: nowrap; }
        .cdf-section-label::before, .cdf-section-label::after { content: ''; flex: 1; height: 1px; background: var(--border); }

        .cdf-hint { font-size: 11.5px; color: var(--text-3); margin-top: 2px; }

        /* Note */
        .cdf-note { background: var(--brand-light); border: 1px solid var(--brand-border); border-radius: var(--r); padding: 11px 14px; text-align: center; font-size: 13px; color: var(--brand); font-weight: 600; margin-bottom: 22px; }

        /* Buttons */
        .cdf-btns { display: flex; gap: 12px; }
        @media (max-width: 480px) { .cdf-btns { flex-direction: column-reverse; gap: 10px; } }

        .cdf-btn-skip {
          flex: 1; padding: 13px 20px;
          background: #fff; color: var(--brand);
          border: 2px solid var(--brand-border);
          border-radius: 50px;
          font-family: var(--font); font-size: 14px; font-weight: 700;
          cursor: pointer; transition: all .18s;
        }
        .cdf-btn-skip:hover:not(:disabled) { background: var(--brand-light); border-color: var(--brand); }
        .cdf-btn-skip:disabled { opacity: .5; cursor: not-allowed; }

        .cdf-btn-submit {
          flex: 1; padding: 13px 24px;
          background: var(--brand); color: #fff; border: none;
          border-radius: 50px;
          font-family: var(--font); font-size: 14px; font-weight: 700;
          display: flex; align-items: center; justify-content: center; gap: 8px;
          cursor: pointer;
          box-shadow: 0 4px 14px rgba(123,48,104,.3);
          transition: all .18s;
        }
        .cdf-btn-submit:hover:not(:disabled) { background: var(--brand-2); transform: translateY(-1px); box-shadow: 0 6px 20px rgba(123,48,104,.36); }
        .cdf-btn-submit:disabled { opacity: .55; cursor: not-allowed; }
        .cdf-btn-spin { animation: spin2 1s linear infinite; }
        @keyframes spin2 { to { transform: rotate(360deg); } }
      `}</style>

      <div className="cdf-card">
        {/* Header */}
        <div className="cdf-head">
          <div className="cdf-icon"><Calendar size={28} /></div>
          <h1 className="cdf-title">Almost there!</h1>
          <p className="cdf-sub">Help us celebrate your special days and serve you better.</p>
        </div>

        <form onSubmit={handleSubmit}>
          {error && (
            <div className="cdf-err">
              <AlertCircle size={16} />{error}
            </div>
          )}

          {/* Date fields */}
          <div className="cdf-grid">
            <div className="cdf-field">
              <label className="cdf-label"><Gift size={13} />Birthday <span className="cdf-opt">Optional</span></label>
              <input name="dateOfBirth" type="date" value={formData.dateOfBirth}
                onChange={handleChange} disabled={loading}
                max={new Date().toISOString().split('T')[0]}
                className="cdf-input" />
              <span className="cdf-hint">We'll send a birthday surprise!</span>
            </div>

            <div className="cdf-field">
              <label className="cdf-label"><Gift size={13} />Anniversary <span className="cdf-opt">Optional</span></label>
              <input name="anniversaryDate" type="date" value={formData.anniversaryDate}
                onChange={handleChange} disabled={loading}
                max={new Date().toISOString().split('T')[0]}
                className="cdf-input" />
              <span className="cdf-hint">Celebrate with us!</span>
            </div>
          </div>

          {/* Location section */}
          <div className="cdf-section-label">
            <span><MapPin size={11} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />Your Location</span>
          </div>

          {/* Pincode */}
          <div className="cdf-pin-row" style={{ marginBottom: 14 }}>
            <label className="cdf-label"><Hash size={13} />PIN Code <span className="cdf-opt">Auto-fills area &amp; city</span></label>
            <div className="cdf-pin-input-wrap">
              <input
                name="pincode" type="text" inputMode="numeric" maxLength={6}
                value={formData.pincode} onChange={handleChange} disabled={loading}
                placeholder="e.g. 600024"
                className={`cdf-input has-icon`}
              />
              {pincodeStatus === 'loading' && <Loader2 size={16} className="cdf-pin-spinner" />}
              {pincodeStatus === 'success' && <CheckCircle size={16} className="cdf-input-icon" style={{ color: 'var(--ok)' }} />}
              {pincodeStatus === 'error' && <AlertCircle size={16} className="cdf-input-icon" style={{ color: 'var(--err)' }} />}
            </div>
            {pincodeMsg && (
              <div className={`cdf-pin-msg ${pincodeStatus === 'success' ? 'ok' : 'err'}`}>
                {pincodeStatus === 'success' ? <CheckCircle size={13} /> : <AlertCircle size={13} />}
                {pincodeMsg}
              </div>
            )}
          </div>

          {/* Area + City — editable after autofill */}
          <div className="cdf-grid">
            <div className="cdf-field">
              <label className="cdf-label"><MapPin size={13} />Area / Locality <span className="cdf-opt">Optional</span></label>
              <input name="area" type="text" value={formData.area}
                onChange={handleChange} disabled={loading}
                placeholder="e.g. Anna Nagar"
                className="cdf-input" />
            </div>
            <div className="cdf-field">
              <label className="cdf-label"><MapPin size={13} />City <span className="cdf-opt">Optional</span></label>
              <input name="city" type="text" value={formData.city}
                onChange={handleChange} disabled={loading}
                placeholder="e.g. Chennai"
                className="cdf-input"
                list="city-suggestions" />
              <datalist id="city-suggestions">
                {['Mumbai','Delhi','Bangalore','Hyderabad','Chennai','Kolkata','Pune','Ahmedabad','Jaipur','Lucknow','Coimbatore','Vizag','Nagpur','Indore','Bhopal','Surat','Patna','Chandigarh'].map(c => <option key={c}>{c}</option>)}
              </datalist>
            </div>
          </div>

          <div className="cdf-note">✨ All fields are optional — skip anytime</div>

          <div className="cdf-btns">
            <button type="button" className="cdf-btn-skip" onClick={handleSkip} disabled={loading}>
              Skip for now
            </button>
            <button type="submit" className="cdf-btn-submit" disabled={loading}>
              {loading ? <><Loader2 size={16} className="cdf-btn-spin" />Saving…</> : <>Submit <ArrowRight size={16} /></>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CustomerDatesForm;