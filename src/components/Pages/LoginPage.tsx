import React, { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { User, Phone, Shield, AlertCircle } from "lucide-react";

interface LoginPageProps {
  onLogin: (user: {
    email: string;
    role: "Super Admin" | "Admin";
    name: string;
    user_id: string;
    store: string;
    userphone?: string;
    profilePic?: string;
  }) => void;
}

// ─── tiny inline style helpers ───────────────────────────────────────────────
const INPUT_BASE: React.CSSProperties = {
  width: "100%",
  padding: "14px 16px 14px 46px",
  border: "2px solid #e5e7eb",
  borderRadius: "24px",
  fontSize: "16px",
  outline: "none",
  transition: "border-color 0.2s",
  boxSizing: "border-box",
  background: "white",
  color: "#111827",
};

const LABEL_STYLE: React.CSSProperties = {
  display: "block",
  fontSize: "11px",
  fontWeight: 700,
  color: "#6b7280",
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  marginLeft: "12px",
  marginBottom: "6px",
};

const ICON_STYLE: React.CSSProperties = {
  position: "absolute",
  left: "16px",
  top: "50%",
  transform: "translateY(-50%)",
  color: "#9ca3af",
  width: "18px",
  height: "18px",
  pointerEvents: "none",
};
// ─────────────────────────────────────────────────────────────────────────────

// Move LoginForm outside the main component
const LoginForm = ({ 
  email, 
  setEmail, 
  phone, 
  setPhone, 
  loading, 
  error, 
  handleSubmit 
}: { 
  email: string;
  setEmail: (value: string) => void;
  phone: string;
  setPhone: (value: string) => void;
  loading: boolean;
  error: string;
  handleSubmit: (e: React.FormEvent) => Promise<void>;
}) => (
  <form onSubmit={handleSubmit} noValidate>
    {/* Email */}
    <div style={{ marginBottom: "20px" }}>
      <label style={LABEL_STYLE}>Email</label>
      <div style={{ position: "relative" }}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={INPUT_BASE}
          onFocus={(e) => (e.currentTarget.style.borderColor = "#a855f7")}
          onBlur={(e) => (e.currentTarget.style.borderColor = "#e5e7eb")}
          placeholder="Enter your email"
          autoComplete="email"
          required
        />
        <User style={ICON_STYLE} />
      </div>
    </div>

    {/* Phone */}
    <div style={{ marginBottom: "20px" }}>
      <label style={LABEL_STYLE}>Phone</label>
      <div style={{ position: "relative" }}>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          style={INPUT_BASE}
          onFocus={(e) => (e.currentTarget.style.borderColor = "#a855f7")}
          onBlur={(e) => (e.currentTarget.style.borderColor = "#e5e7eb")}
          placeholder="Enter your phone"
          autoComplete="tel"
          required
        />
        <Phone style={ICON_STYLE} />
      </div>
    </div>

    {/* Error message */}
    {error && (
      <div style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "10px",
        padding: "12px 16px",
        background: "#fef2f2",
        border: "1.5px solid #fecaca",
        borderRadius: "16px",
        marginBottom: "20px",
      }}>
        <AlertCircle size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: "1px" }} />
        <p style={{ color: "#dc2626", fontSize: "13px", fontWeight: 600, margin: 0 }}>
          {error}
        </p>
      </div>
    )}

    {/* Submit */}
    <button
      type="submit"
      disabled={loading}
      style={{
        width: "100%",
        background: loading
          ? "#c4b5fd"
          : "linear-gradient(to right, #9333ea, #ec4899, #7e22ce)",
        color: "white",
        padding: "16px",
        borderRadius: "24px",
        fontWeight: 900,
        fontSize: "17px",
        border: "none",
        cursor: loading ? "not-allowed" : "pointer",
        transition: "all 0.2s",
        letterSpacing: "0.02em",
      }}
      onMouseEnter={(e) => {
        if (!loading) e.currentTarget.style.transform = "translateY(-2px)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "translateY(0)";
      }}
    >
      {loading ? (
        <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
          <span style={{
            display: "inline-block",
            width: "16px",
            height: "16px",
            border: "2px solid rgba(255,255,255,0.4)",
            borderTop: "2px solid white",
            borderRadius: "50%",
            animation: "spin 0.7s linear infinite",
          }} />
          Signing in…
        </span>
      ) : "Sign In"}
    </button>
  </form>
);

// BrandHeader component moved outside
const BrandHeader = ({ compact = false }: { compact?: boolean }) => (
  <div style={{ textAlign: "center", marginBottom: compact ? "32px" : "40px" }}>
    <div style={{
      width: "60px",
      height: "60px",
      background: "linear-gradient(135deg, #9333ea, #ec4899)",
      borderRadius: "16px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      margin: "0 auto 16px",
      boxShadow: "0 8px 24px rgba(147,51,234,0.3)",
    }}>
      <Shield size={28} color="white" />
    </div>
    {compact && (
      <>
        <h1 style={{
          fontSize: "28px",
          fontWeight: 900,
          background: "linear-gradient(to right, #9333ea, #ec4899)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          marginBottom: "4px",
        }}>
          Wedtree
        </h1>
        <p style={{ fontSize: "14px", color: "#6b7280", marginBottom: "12px" }}>
          Joy of Gifting
        </p>
        <div style={{
          width: "50px",
          height: "3px",
          background: "linear-gradient(to right, #a855f7, #ec4899)",
          borderRadius: "99px",
          margin: "0 auto 12px",
        }} />
      </>
    )}
    <h2 style={{
      fontSize: compact ? "24px" : "32px",
      fontWeight: 900,
      background: "linear-gradient(to right, #111827, #374151)",
      WebkitBackgroundClip: "text",
      WebkitTextFillColor: "transparent",
      marginBottom: "8px",
    }}>
      Admin Login
    </h2>
    <p style={{ color: "#6b7280", fontSize: compact ? "13px" : "15px" }}>
      Enter your credentials to continue
    </p>
  </div>
);

export default function LoginPage({ onLogin }: LoginPageProps) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL as string;

  // ── core login call ────────────────────────────────────────────────────────
  const doLogin = useCallback(async (emailVal: string, phoneVal: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);

    try {
      const resp = await fetch(`${VITE_API_BASE_URL}/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          email: emailVal.toLowerCase().trim(),
          phone: phoneVal.replace(/\D/g, ""),
        }),
      });

      if (!resp.ok) {
        let msg = "Request failed";
        try { msg = (await resp.json()).error || msg; } catch { /* ignore */ }
        const err: any = new Error(msg);
        err.status = resp.status;
        throw err;
      }
      return await resp.json();
    } finally {
      clearTimeout(timer);
    }
  }, [VITE_API_BASE_URL]);

  // ── form submit ────────────────────────────────────────────────────────────
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const user = await doLogin(email, phone);

      if (user.user_id) {
        localStorage.setItem("userId", user.user_id);
        sessionStorage.setItem("userId", user.user_id);
      }
      if (user.userrole === "Admin" && user.store) {
        localStorage.setItem("adminStore", user.store);
        sessionStorage.setItem("adminStore", user.store);
      } else {
        localStorage.removeItem("adminStore");
        sessionStorage.removeItem("adminStore");
      }

      onLogin({
        email: user.useremail,
        role: user.userrole as "Super Admin" | "Admin",
        name: user.username,
        user_id: user.user_id,
        store: user.store,
        userphone: user.userphone,
        profilePic: `https://ui-avatars.com/?name=${encodeURIComponent(user.username)}&background=9333ea&color=fff&size=150&font-size=0.5&bold=true`,
      });

      navigate("/dashboard");
    } catch (err: any) {
      if (err.name === "AbortError") {
        setError("Request timed out. Please check your connection and try again.");
      } else if (err.status === 401) {
        setError("Invalid email or phone number. Please check your credentials.");
      } else if (err.status === 403) {
        setError("Access forbidden. Please contact support.");
      } else if (err.message?.includes("Failed to fetch")) {
        setError("Cannot connect to server. Please check your internet connection.");
      } else {
        setError(err.message || "Login failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [email, phone, doLogin, onLogin, navigate]);

  // ── render ─────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        /* Desktop: two-column layout */
        .login-desktop {
          display: flex;
          flex-direction: row;
          width: 100vw;
          height: 100vh;
          position: fixed;
          top: 0; left: 0;
          overflow: hidden;
        }
        .login-mobile {
          display: none;
        }

        /* Mobile: single column */
        @media (max-width: 768px) {
          .login-desktop { display: none !important; }
          .login-mobile  { display: block !important; }
        }

        /* Prevent zoom on iOS when focusing inputs */
        @media (max-width: 480px) {
          input[type="email"],
          input[type="tel"] {
            font-size: 16px !important;
          }
        }
      `}</style>

      {/* ── DESKTOP ─────────────────────────────────────────────────────── */}
      <div className="login-desktop">
        {/* Left — hero image */}
        <div style={{
          flex: 1,
          backgroundImage: "url('/background23.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          position: "relative",
          display: "flex",
          alignItems: "flex-end",
        }}>
          <div style={{
            position: "relative",
            zIndex: 10,
            padding: "48px",
            color: "white",
          }}>
            <h1 style={{ fontSize: "60px", fontWeight: 900, textShadow: "0 10px 20px rgba(0,0,0,0.35)", marginBottom: "8px" }}>
              Wedtree
            </h1>
            <p style={{ fontSize: "28px", opacity: 0.9, fontWeight: 400, marginBottom: "20px" }}>
              Joy of Gifting
            </p>
            <div style={{
              width: "100px", height: "4px",
              background: "linear-gradient(to right, #a855f7, #ec4899)",
              borderRadius: "99px", marginBottom: "20px",
            }} />
            <p style={{ fontSize: "18px", opacity: 0.8 }}>
              Admin dashboard for all locations.
            </p>
          </div>
        </div>

        {/* Right — form panel */}
        <div style={{
          flex: 1,
          background: "white",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflowY: "auto",
          padding: "40px 24px",
        }}>
          <div style={{ width: "100%", maxWidth: "420px" }}>
            <BrandHeader />
            <LoginForm 
              email={email}
              setEmail={setEmail}
              phone={phone}
              setPhone={setPhone}
              loading={loading}
              error={error}
              handleSubmit={handleSubmit}
            />
          </div>
        </div>
      </div>

      {/* ── MOBILE ──────────────────────────────────────────────────────── */}
      <div className="login-mobile" style={{
        width: "100%",
        minHeight: "100vh",
        background: "white",
        padding: "40px 20px 60px",
        boxSizing: "border-box",
      }}>
        <div style={{ maxWidth: "400px", margin: "0 auto" }}>
          <BrandHeader compact />
          <LoginForm 
            email={email}
            setEmail={setEmail}
            phone={phone}
            setPhone={setPhone}
            loading={loading}
            error={error}
            handleSubmit={handleSubmit}
          />
        </div>
      </div>
    </>
  );
}