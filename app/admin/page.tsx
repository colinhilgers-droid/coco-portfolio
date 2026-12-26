
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const ADMIN_ID = "bcc68b48-9c17-464b-b4e4-459124d64398";

export default function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<any>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [location, setLocation] = useState("");
  const [date, setDate] = useState("");
  const [published, setPublished] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const currentUser = data.session?.user;

      if (currentUser?.id === ADMIN_ID) {
        setUser(currentUser);
      } else if (currentUser) {
        supabase.auth.signOut();
      }
    });
  }, []);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || data.user?.id !== ADMIN_ID) {
      await supabase.auth.signOut();
      setMessage("Login failed or access denied.");
    } else {
      setUser(data.user);
    }

    setLoading(false);
  }

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (files.length === 0) return;

    setLoading(true);
    setMessage("Uploading photos...");

    let success = 0;
    const errors: string[] = [];

    for (const file of files) {
      const extension =
        file.name.split(".").pop()?.toLowerCase() || "jpg";

      const path = `${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("portfolio")
        .upload(path, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        errors.push(
          `${file.name}: STORAGE - ${uploadError.message}`
        );
        continue;
      }

      const { error: insertError } = await supabase
        .from("photos")
        .insert({
          title: file.name.replace(/\.[^/.]+$/, ""),
          location: location || null,
          taken_at: date || null,
          storage_path: path,
          is_published: published,
        });

      if (insertError) {
        await supabase.storage.from("portfolio").remove([path]);

        errors.push(
          `${file.name}: DATABASE - ${insertError.message}`
        );
      } else {
        success++;
      }
    }

    setMessage(
      `${success} imported. ${errors.length} failed.\n${errors.join("\n")}`
    );

    setFiles([]);
    setLoading(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setUser(null);
  }

  const inputStyle: React.CSSProperties = {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    padding: "13px",
    marginTop: "8px",
    marginBottom: "20px",
    background: "#1C1C1C",
    border: "1px solid #444",
    color: "#EAE8E3",
    fontSize: "15px",
  };

  const buttonStyle: React.CSSProperties = {
    width: "100%",
    padding: "15px",
    background: "#EAE8E3",
    color: "#101010",
    border: "none",
    cursor: "pointer",
    fontSize: "14px",
    letterSpacing: "1px",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#101010",
        color: "#EAE8E3",
        padding: "50px 24px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: "650px", margin: "0 auto" }}>
        <h1 style={{ fontSize: "32px", letterSpacing: "4px" }}>
          COCO.
        </h1>

        {!user ? (
          <form onSubmit={handleLogin}>
            <p style={{ color: "#999", marginBottom: "30px" }}>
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

            <button
              type="submit"
              disabled={loading}
              style={buttonStyle}
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
        ) : (
          <>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: "30px",
                marginBottom: "35px",
              }}
            >
              <p style={{ color: "#999" }}>
                Photo administration
              </p>

              <button
                onClick={handleLogout}
                style={{
                  background: "transparent",
                  color: "#999",
                  border: "1px solid #444",
                  padding: "9px 14px",
                  cursor: "pointer",
                }}
              >
                Log out
              </button>
            </div>

            <form onSubmit={handleUpload}>
              <h2 style={{ fontSize: "22px", marginBottom: "10px" }}>
                Import photographs
              </h2>

              <p style={{ color: "#999", marginBottom: "25px" }}>
                Select multiple images from your computer.
              </p>

              <label>Select photos</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) =>
                  setFiles(Array.from(e.target.files || []))
                }
                style={{ ...inputStyle, padding: "15px" }}
              />

              <p style={{ color: "#999", fontSize: "13px" }}>
                {files.length} photo(s) selected
              </p>

              <label>Location (optional)</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Paris, France"
                style={inputStyle}
              />

              <label>Date taken (optional)</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                style={inputStyle}
              />

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  marginBottom: "25px",
                }}
              >
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                />
                Publish these photos immediately
              </label>

              <button
                type="submit"
                disabled={loading || files.length === 0}
                style={{
                  ...buttonStyle,
                  opacity:
                    loading || files.length === 0 ? 0.5 : 1,
                }}
              >
                {loading
                  ? "Uploading..."
                  : `Upload ${files.length} photo(s)`}
              </button>
            </form>
          </>
        )}

        {message && (
          <pre
            style={{
              marginTop: "25px",
              color: "#EAE8E3",
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              fontSize: "13px",
            }}
          >
            {message}
          </pre>
        )}
      </div>
    </main>
  );
}
