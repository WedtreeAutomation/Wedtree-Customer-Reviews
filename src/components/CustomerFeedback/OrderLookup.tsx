import React, { useState, useEffect } from 'react';
import { Search, Store, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface OrderLookupProps {
  onOrderFound: (orderData: { order: any; customer: any }) => void;
  onNewCustomer: () => void;
  onBack?: () => void;
  storeName?: string;
}

const OrderLookup: React.FC<OrderLookupProps> = ({ onOrderFound, onNewCustomer, onBack, storeName }) => {
  const [orderName, setOrderName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
  const navigate = useNavigate();

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderName.trim()) return;

    setLoading(true);
    setError('');
    setLocationError(null);

    try {
      const encodedOrderName = encodeURIComponent(orderName.trim());

      const adminUser = localStorage.getItem('adminUser');
      const user = adminUser ? JSON.parse(adminUser) : null;
      const userId = user?.user_id || localStorage.getItem('userId');

      const response = await fetch(`${VITE_API_BASE_URL}/shopify/order/${encodedOrderName}`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId || ''
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        
        // Handle location mismatch error
        if (errorData.error === 'order_wrong_location') {
          setLocationError(errorData.message || 'This order belongs to a different store branch');
          throw new Error('LOCATION_MISMATCH');
        }
        
        throw new Error(errorData.error || 'Order not found');
      }

      const orderData = await response.json();
      onOrderFound(orderData);
    } catch (err: any) {
      if (err.message !== 'LOCATION_MISMATCH') {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate('/reviews');
    }
  };

  return (
    <div style={{
      background: 'rgba(255, 255, 255, 0.95)',
      borderRadius: '16px',
      padding: isMobile ? '20px' : '32px',
      boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
      maxWidth: '900px',
      margin: '0 auto',
      height: 'auto',
      minHeight: '100%',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Header */}
      <div style={{ textAlign: 'center', paddingBottom: isMobile ? '16px' : '24px' }}>
        <img
          src="/YourSay3.png"
          alt="Prashanti Sarees"
          className="h-16 w-auto object-contain mx-auto mb-4"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
        {storeName && (
          <div style={{
            display: 'inline-block',
            background: '#f3e8ff',
            padding: '6px 12px',
            borderRadius: '20px',
            marginTop: '8px'
          }}>
            <Store size={14} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
            <span style={{ fontSize: '13px', fontWeight: '500', color: '#7b3068' }}>
              Store: {storeName}
            </span>
          </div>
        )}
        <p style={{ color: '#7b3068', fontSize: isMobile ? '13px' : '16px', fontWeight: 'bold', margin: '12px 0 0 0' }}>
          Enter Order to fetch details
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: isMobile ? '24px' : '32px' }}>
          <label style={{
            display: 'flex',
            alignItems: 'center',
            fontWeight: '600',
            color: '#374151',
            marginBottom: '8px',
            fontSize: isMobile ? '12px' : '14px'
          }}>
            <span style={{ marginRight: '8px' }}>Order Reference or Phone no.</span>
            <Store size={isMobile ? 14 : 16} style={{ color: '#7b3068' }} />
          </label>
          <div style={{ position: 'relative' }}>
            <Search size={isMobile ? 14 : 18} style={{
              position: 'absolute',
              left: isMobile ? '12px' : '16px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#7b3068'
            }} />
            <input
              value={orderName}
              onChange={(e) => setOrderName(e.target.value)}
              placeholder="Enter Order Ref name or Customer Phone no."
              disabled={loading}
              autoComplete="off"
              style={{
                width: '100%',
                padding: isMobile ? '12px 12px 12px 36px' : '16px 16px 16px 48px',
                border: '2px solid #E2E8F0',
                borderRadius: '12px',
                fontSize: isMobile ? '14px' : '16px',
                transition: 'all 0.2s',
                fontFamily: 'inherit',
                background: 'white'
              }}
              onFocus={(e) => e.currentTarget.style.borderColor = '#7b3068'}
              onBlur={(e) => e.currentTarget.style.borderColor = '#E2E8F0'}
            />
          </div>
        </div>

        {/* Buttons */}
        <div style={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? '12px' : '16px',
          width: '100%',
          marginTop: isMobile ? '16px' : '20px'
        }}>
          <button
            type="submit"
            disabled={loading || !orderName.trim()}
            style={{
              width: isMobile ? '100%' : '60%',
              order: isMobile ? 1 : 2,
              padding: isMobile ? '12px 16px' : '16px 24px',
              border: 'none',
              borderRadius: '12px',
              fontSize: isMobile ? '13px' : '16px',
              fontWeight: '600',
              cursor: loading || !orderName.trim() ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s',
              fontFamily: 'inherit',
              background: 'linear-gradient(135deg, #7b3068, #7b3068)',
              color: 'white',
              opacity: loading || !orderName.trim() ? 0.6 : 1
            }}
            onMouseEnter={(e) => {
              if (!isMobile && !loading && orderName.trim()) {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 10px 25px rgba(132, 1, 76, 0.3)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isMobile) {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = 'none';
              }
            }}
          >
            {loading ? 'Fetching from Shopify...' : 'Fetch Order & Customer Details'}
          </button>

          <button
            type="button"
            onClick={onNewCustomer}
            disabled={loading}
            style={{
              width: isMobile ? '100%' : '40%',
              order: isMobile ? 2 : 1,
              padding: isMobile ? '12px 16px' : '16px 24px',
              border: '2px solid #7b3068',
              borderRadius: '12px',
              fontSize: isMobile ? '13px' : '16px',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s',
              fontFamily: 'inherit',
              background: 'white',
              color: '#7b3068'
            }}
            onMouseEnter={(e) => {
              if (!isMobile) {
                e.currentTarget.style.background = '#fff0f7';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isMobile) {
                e.currentTarget.style.background = 'white';
                e.currentTarget.style.transform = 'translateY(0)';
              }
            }}
          >
            Create New Customer
          </button>
        </div>
      </form>

      {/* Location Mismatch Error - Special styling */}
      {locationError && (
        <div style={{
          background: '#fef2f2',
          color: '#991b1b',
          padding: isMobile ? '12px' : '20px',
          borderRadius: '12px',
          borderLeft: '4px solid #dc2626',
          marginTop: isMobile ? '16px' : '24px',
          fontSize: isMobile ? '13px' : '14px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <AlertCircle size={20} />
            <strong>Store Mismatch Detected</strong>
          </div>
          <p style={{ margin: 0 }}>{locationError}</p>
          <p style={{ margin: '8px 0 0 0', fontSize: '12px', opacity: 0.8 }}>
            You can only collect feedback for orders purchased at your assigned store branch.
          </p>
        </div>
      )}

      {/* Regular Error Message */}
      {error && !locationError && (
        <div style={{
          background: '#fff0f7',
          color: '#7b3068',
          padding: isMobile ? '12px' : '20px',
          borderRadius: '12px',
          borderLeft: '4px solid #7b3068',
          marginTop: isMobile ? '16px' : '24px',
          fontSize: isMobile ? '13px' : '14px'
        }}>
          <strong>❌ {error}</strong>
          <br />
          <small>Tip: Try full order ref like "MA12345"</small>
        </div>
      )}

      {/* Back to Reviews */}
      <div style={{ marginTop: 'auto', paddingTop: '24px', textAlign: 'center' }}>
        <button
          type="button"
          onClick={handleBack}
          style={{
            background: 'none',
            border: 'none',
            color: '#7b3068',
            fontSize: isMobile ? '13px' : '14px',
            fontWeight: '500',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 12px',
            borderRadius: '8px',
            transition: 'background 0.2s'
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = '#fff0f7'}
          onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" width="16" height="16">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Reviews
        </button>
      </div>
    </div>
  );
};

export default OrderLookup;