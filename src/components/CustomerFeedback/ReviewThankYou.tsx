// src/components/ReviewThankYou.tsx
import React, { useState, useEffect } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { useNavigate } from 'react-router-dom';

interface ReviewThankYouProps {
  googleReviewLink?: string | null;
}

const ReviewThankYou: React.FC<ReviewThankYouProps> = ({ googleReviewLink }) => {
  const reviewLink = googleReviewLink;
  const [qrSize, setQrSize] = useState(250);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const checkDevice = () => {
      const width = window.innerWidth;
      setIsMobile(width < 640);
      setIsTablet(width >= 640 && width < 1024);
      
      // Adjust QR code size based on screen width
      if (width < 480) {
        setQrSize(160);
      } else if (width < 640) {
        setQrSize(180);
      } else if (width < 768) {
        setQrSize(200);
      } else if (width < 1024) {
        setQrSize(220);
      } else {
        setQrSize(250);
      }
    };
    
    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  const handleComplete = () => {
    navigate('/customerfeedback');
  };

  // Responsive styles based on device
  const containerPadding = isMobile ? '24px 16px' : isTablet ? '40px 24px' : '48px 24px';
  const titleFontSize = isMobile ? '1.25rem' : isTablet ? '1.5rem' : '1.75rem';
  const textFontSize = isMobile ? '0.813rem' : isTablet ? '0.875rem' : '1rem';
  const qrContainerPadding = isMobile ? '12px' : isTablet ? '20px' : '24px';
  const buttonPadding = isMobile ? '8px 20px' : isTablet ? '10px 28px' : '12px 32px';
  const buttonFontSize = isMobile ? '0.813rem' : isTablet ? '0.875rem' : '0.95rem';

  return (
    <div 
      className="review-card" 
      style={{ 
        margin: isMobile ? '12px' : isTablet ? '16px auto' : '0 auto',
        maxWidth: isMobile ? 'calc(100% - 24px)' : isTablet ? '90%' : '800px',
        width: '100%',
        background: 'rgba(255, 255, 255, 0.95)',
        borderRadius: isMobile ? '20px' : isTablet ? '24px' : '28px',
        boxShadow: '0 20px 35px -8px rgba(0, 0, 0, 0.1)',
        overflow: 'hidden'
      }}
    >
      <div className="thank-you-section" style={{ 
        textAlign: 'center', 
        padding: containerPadding
      }}>
        {/* Logo */}
        <img 
          src="/YourSay3.png" 
          alt="Prashanti Sarees" 
          style={{
            height: isMobile ? '48px' : isTablet ? '56px' : '64px',
            width: 'auto',
            objectFit: 'contain',
            margin: '0 auto 16px',
            display: 'block'
          }}
          onError={(e) => {
            console.error('Logo failed to load');
            e.currentTarget.style.display = 'none';
          }}
        />
        
        {/* Thank you message */}
        <h2 style={{ 
          margin: 0, 
          marginBottom: isMobile ? '6px' : '8px',
          fontSize: titleFontSize,
          fontWeight: '700',
          color: '#1f2937',
          lineHeight: 1.2,
          wordBreak: 'break-word'
        }}>
          Thank you for your review!
        </h2>
        
        <p style={{ 
          margin: 0, 
          marginBottom: isMobile ? '20px' : isTablet ? '28px' : '32px', 
          color: '#6b7280',
          fontSize: textFontSize,
          lineHeight: 1.5
        }}>
          We appreciate your feedback.
        </p>

        {/* QR code instruction */}
        <p style={{ 
          margin: '12px 0 8px 0', 
          color: '#374151',
          fontWeight: '500',
          fontSize: textFontSize,
          lineHeight: 1.4
        }}>
          Scan the QR code to leave a Google review for our store:
        </p>

        {/* QR Code container */}
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column',
          alignItems: 'center',
          margin: isMobile ? '16px 0' : '20px 0',
          padding: qrContainerPadding,
          background: 'white',
          borderRadius: isMobile ? '12px' : '16px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
          border: '1px solid #f0e6ec'
        }}>
          {/* QR Code wrapper */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            width: '100%',
            overflowX: 'auto',
            WebkitOverflowScrolling: 'touch'
          }}>
            <QRCodeCanvas
              id="google-review-qr"
              value={reviewLink || 'https://g.page/r/example'}
              size={qrSize}
              bgColor="#ffffff"
              fgColor="#000000"
              level="H"
              includeMargin={true}
              style={{
                maxWidth: '100%',
                height: 'auto',
                width: `${qrSize}px`
              }}
            />
          </div>
        </div>

        {/* Complete Button */}
        <button
          onClick={handleComplete}
          className="complete-button"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: buttonPadding,
            background: 'linear-gradient(135deg, #7b3068, #7b3068)',
            color: 'white',
            border: 'none',
            borderRadius: '50px',
            cursor: 'pointer',
            fontWeight: '600',
            fontSize: buttonFontSize,
            transition: 'all 0.2s ease',
            margin: '8px auto 0',
            width: isMobile ? '100%' : 'auto',
            minWidth: isMobile ? 'auto' : isTablet ? '140px' : '160px',
            maxWidth: isMobile ? '200px' : 'auto',
            WebkitTapHighlightColor: 'transparent'
          }}
          onMouseEnter={(e) => {
            if (window.innerWidth > 768) {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 6px 20px rgba(132, 1, 76, 0.3)';
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = 'none';
          }}
          onTouchStart={(e) => {
            e.currentTarget.style.transform = 'scale(0.98)';
          }}
          onTouchEnd={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
          }}
        >
          Complete
        </button>
      </div>

      <style>{`
        .review-card {
          background: rgba(255, 255, 255, 0.95);
        }
        
        /* Mobile styles (up to 640px) */
        @media (max-width: 640px) {
          .review-card {
            margin: 12px !important;
            border-radius: 20px !important;
          }
          
          .thank-you-section {
            padding: 24px 16px !important;
          }
          
          h2 {
            font-size: 1.25rem !important;
            margin-bottom: 6px !important;
          }
          
          p {
            font-size: 0.813rem !important;
          }
          
          .complete-button {
            width: 100% !important;
            max-width: 200px !important;
            padding: 10px 20px !important;
          }
        }
        
        /* Tablet styles (641px to 768px) */
        @media (min-width: 641px) and (max-width: 768px) {
          .review-card {
            margin: 16px auto !important;
            width: 90% !important;
            border-radius: 24px !important;
          }
          
          .thank-you-section {
            padding: 32px 20px !important;
          }
          
          h2 {
            font-size: 1.5rem !important;
          }
        }
        
        /* Small mobile devices (up to 380px) */
        @media (max-width: 380px) {
          .review-card {
            margin: 8px !important;
            border-radius: 16px !important;
          }
          
          .thank-you-section {
            padding: 20px 12px !important;
          }
          
          h2 {
            font-size: 1.125rem !important;
          }
          
          p {
            font-size: 0.75rem !important;
          }
          
          .complete-button {
            padding: 8px 16px !important;
            font-size: 0.75rem !important;
            max-width: 160px !important;
          }
        }
        
        /* Landscape orientation for mobile */
        @media (max-width: 768px) and (orientation: landscape) {
          .review-card {
            margin: 8px auto !important;
          }
          
          .thank-you-section {
            padding: 16px 20px !important;
          }
          
          h2 {
            margin-bottom: 4px !important;
          }
          
          p {
            margin-bottom: 12px !important;
          }
        }
        
        /* Ensure touch targets are large enough for mobile */
        @media (max-width: 768px) {
          .complete-button {
            min-height: 44px;
          }
        }
        
        /* Smooth scrolling for iOS */
        * {
          -webkit-overflow-scrolling: touch;
        }
      `}</style>
    </div>
  );
};

export default ReviewThankYou;