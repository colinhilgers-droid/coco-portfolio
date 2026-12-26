
"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage("Login failed. Check your email and password.");
    } else if (
      data.user.id !== "bcc68b48-9c17-464b-b4e4-459124d64398"
    ) {
      await supabase.auth.signOut();
      setMessage("Access denied.");
    } else {
      setMessage("Welcome to COCO. Admin access granted.");
    }

    setLoading(false);
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#101010",
      color: "#EAE8E3",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "24px",
      fontFamily: "Arial, sans-serif"
    }}>
      <form onSubmit={handleLogin} style={{
        width: "100%",
        maxWidth: "380px"
      }}>
        <h1 style={{
          fontSize: "32px",
          letterSpacing: "4px",
          marginBottom: "12px"
        }}>COCO.</h1>

        <p style={{ color: "#999", marginBottom: "32px" }}>
          Private administration
        </p>

        <label>Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={inputStyle}
        />

        <label>Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          style={inputStyle}
        />

        <button type="submit" disabled={loading} style={buttonStyle}>
          {loading ? "Signing in..." : "Sign in"}
        </button>

        {message && (
          <p style={{ marginTop: "20px", color: "#EAE8E3" }}>
            {message}
          </p>
        )}
      </form>
    </main>
  );
}

const inputStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box" as const,
  padding: "14px",
  marginTop: "8px",
  marginBottom: "22px",
  background: "#1C1C1C",
  border: "1px solid #444",
  color: "#EAE8E3",
  fontSize: "16px"
};

const buttonStyle = {
  width: "100%",
  padding: "15px",
  background: "#EAE8E3",
  color: "#101010",
  border: "none",
  cursor: "pointer",
  fontSize: "14px",
  letterSpacing: "1px"
};
