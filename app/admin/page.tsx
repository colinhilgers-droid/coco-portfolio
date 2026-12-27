
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const ADMIN_ID = "bcc68b48-9c17-464b-b4e4-459124d64398";

type Photo = {
  id: string;
  title: string | null;
  location: string | null;
  taken_at: string | null;
  storage_path: string;
  sort_order: number;
  is_published: boolean;
  created_at: string;
  image: string;
};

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

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);

  async function loadPhotos() {
    const { data, error } = await supabase
      .from("photos")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      setMessage("Error loading photos: " + error.message);
      return;
    }

    const formattedPhotos = (data || []).map((photo) => ({
      ...photo,
      image: supabase.storage
        .from("portfolio")
        .getPublicUrl(photo.storage_path).data.publicUrl,
    }));

    setPhotos(formattedPhotos);
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const currentUser = data.session?.user;

      if (currentUser?.id === ADMIN_ID) {
        setUser(currentUser);
        await loadPhotos();
      } else if (currentUser) {
        await supabase.auth.signOut();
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
      await loadPhotos();
    }

    setLoading(false);
  }

  function handleDragStart(index: number) {
    setDraggedIndex(index);
  }

  function handleDrop(index: number) {
    if (draggedIndex === null || draggedIndex === index) {
      setDraggedIndex(null);
      return;
    }

    const reordered = [...photos];
    const [movedPhoto] = reordered.splice(draggedIndex, 1);
    reordered.splice(index, 0, movedPhoto);

    setPhotos(reordered);
    setDraggedIndex(null);
    setMessage("New order ready. Don't forget to save.");
  }

  async function saveOrder() {
    setSavingOrder(true);
    setMessage("Saving new order...");

    for (let index = 0; index < photos.length; index++) {
      const { error } = await supabase
        .from("photos")
        .update({ sort_order: index })
        .eq("id", photos[index].id);

      if (error) {
        setMessage("Error saving order: " + error.message);
        setSavingOrder(false);
        return;
      }
    }

    setMessage("Photo order saved successfully!");
    await loadPhotos();
    setSavingOrder(false);
  }

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (files.length === 0) return;

    setLoading(true);
    setMessage("Uploading photos...");

    let success = 0;
    const errors: string[] = [];

    const highestOrder = photos.reduce(
      (max, photo) => Math.max(max, photo.sort_order || 0),
      -1
    );

    for (const [index, file] of files.entries()) {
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
        errors.push(`${file.name}: STORAGE - ${uploadError.message}`);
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
          sort_order: highestOrder + index + 1,
        });

      if (insertError) {
        await supabase.storage.from("portfolio").remove([path]);
        errors.push(`${file.name}: DATABASE - ${insertError.message}`);
      } else {
        success++;
      }
    }

    setMessage(
      `${success} imported. ${errors.length} failed.\n${errors.join("\n")}`
    );

    setFiles([]);
    await loadPhotos();
    setLoading(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setUser(null);
    setPhotos([]);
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
      <div style={{ maxWidth: "850px", margin: "0 auto" }}>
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

            <button type="submit" disabled={loading} style={buttonStyle}>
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
              <p style={{ color: "#999" }}>Photo administration</p>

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

            <section style={{ marginBottom: "65px" }}>
              <h2 style={{ fontSize: "22px", marginBottom: "10px" }}>
                Manage photographs
              </h2>

              <p style={{ color: "#999", marginBottom: "25px", fontSize: "13px" }}>
                Drag and drop your photos to change their order.
                The first photo will appear first on your portfolio.
              </p>

              <div style={{ display: "grid", gap: "12px" }}>
                {photos.map((photo, index) => (
                  <div
                    key={photo.id}
                    draggable
                    onDragStart={() => handleDragStart(index)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(index)}
                    onDragEnd={() => setDraggedIndex(null)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "16px",
                      padding: "12px",
                      background: "#1C1C1C",
                      border: "1px solid #333",
                      cursor: "grab",
                      opacity: draggedIndex === index ? 0.4 : 1,
                    }}
                  >
                    <span style={{ color: "#999", fontSize: "18px" }}>
                      ⠿
                    </span>

                    <span style={{ color: "#999", width: "22px" }}>
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <img
                      src={photo.image}
                      alt={photo.title || "Photograph"}
                      style={{
                        width: "75px",
                        height: "90px",
                        objectFit: "cover",
                      }}
                    />

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: "14px", marginBottom: "7px", overflowWrap: "anywhere" }}>
                        {photo.title || "Untitled"}
                      </p>
                      <p style={{ fontSize: "12px", color: "#888" }}>
                        {photo.location || "No location"}
                      </p>
                      <p style={{ fontSize: "11px", color: photo.is_published ? "#9cba9c" : "#b9a17c", marginTop: "6px" }}>
                        {photo.is_published ? "Published" : "Unpublished"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {photos.length === 0 && (
                <p style={{ color: "#999" }}>No photographs yet.</p>
              )}

              <button
                onClick={saveOrder}
                disabled={savingOrder || photos.length === 0}
                style={{
                  ...buttonStyle,
                  marginTop: "25px",
                  opacity: savingOrder || photos.length === 0 ? 0.5 : 1,
                }}
              >
                {savingOrder ? "Saving..." : "Save photo order"}
              </button>
            </section>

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
                  opacity: loading || files.length === 0 ? 0.5 : 1,
                }}
              >
                {loading ? "Uploading..." : `Upload ${files.length} photo(s)`}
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
