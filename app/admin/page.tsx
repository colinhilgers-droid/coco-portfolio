"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { isWebCopy, makeWebCopies, smallPath } from "../../lib/photoFiles";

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

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editDate, setEditDate] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");

  // Id of the photo being published, hidden or deleted
  const [busyId, setBusyId] = useState<string | null>(null);
  const [listMessage, setListMessage] = useState("");

  const [protecting, setProtecting] = useState(false);
  const [protectMessage, setProtectMessage] = useState("");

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
        .getPublicUrl(smallPath(photo.storage_path)).data.publicUrl,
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

  function startEdit(photo: Photo) {
    setEditingId(photo.id);
    setEditTitle(photo.title || "");
    setEditLocation(photo.location || "");
    setEditDate(photo.taken_at || "");
    setEditError("");
  }

  async function saveEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingId) return;

    setSavingEdit(true);
    setEditError("");

    const changes = {
      title: editTitle.trim() || null,
      location: editLocation.trim() || null,
      taken_at: editDate || null,
    };

    // .select() returns the updated rows, which proves the change was saved
    const { data, error } = await supabase
      .from("photos")
      .update(changes)
      .eq("id", editingId)
      .select("id");

    setSavingEdit(false);

    if (error || !data || data.length === 0) {
      setEditError(
        "Not saved: " + (error?.message || "no photo was updated (permissions).")
      );
      return;
    }

    // Update the list without reloading it, to keep an unsaved photo order
    setPhotos((current) =>
      current.map((photo) =>
        photo.id === editingId ? { ...photo, ...changes } : photo
      )
    );
    setEditingId(null);
  }

  // Show or hide a photo on the public site, without deleting it
  async function togglePublished(photo: Photo) {
    setBusyId(photo.id);
    setListMessage("");
    const isPublished = !photo.is_published;

    const { data, error } = await supabase
      .from("photos")
      .update({ is_published: isPublished })
      .eq("id", photo.id)
      .select("id");

    setBusyId(null);

    if (error || !data || data.length === 0) {
      setListMessage(
        `"${photo.title || "Untitled"}" was not changed: ` +
          (error?.message || "no photo was updated (permissions).")
      );
      return;
    }

    setPhotos((current) =>
      current.map((item) =>
        item.id === photo.id ? { ...item, is_published: isPublished } : item
      )
    );
  }

  // Delete a photo from the list, then its files from the storage
  async function deletePhoto(photo: Photo) {
    const name = photo.title || "Untitled";
    const confirmed = window.confirm(
      `Permanently delete "${name}"?\n\nThis cannot be undone. ` +
        "To hide the photo without deleting it, use Unpublish."
    );
    if (!confirmed) return;

    setBusyId(photo.id);
    setListMessage("");

    const { data, error } = await supabase
      .from("photos")
      .delete()
      .eq("id", photo.id)
      .select("id");

    if (error || !data || data.length === 0) {
      setBusyId(null);
      setListMessage(
        `"${name}" was not deleted: ` +
          (error?.message || "no photo was removed (permissions).")
      );
      return;
    }

    setPhotos((current) => current.filter((item) => item.id !== photo.id));

    // Older photos have one file, protected photos have two
    const paths = Array.from(
      new Set([photo.storage_path, smallPath(photo.storage_path)])
    );
    const { data: removed, error: removeError } = await supabase.storage
      .from("portfolio")
      .remove(paths);

    setBusyId(null);
    setListMessage(
      removeError || !removed || removed.length < paths.length
        ? `"${name}" was removed from the site, but check these files in Supabase Storage:\n${paths.join("\n")}`
        : `"${name}" was deleted.`
    );
  }

  function errorText(error: unknown) {
    return error instanceof Error ? error.message : String(error);
  }

  // Create the light copies of a photo, upload them and return the main path.
  // The original file never leaves the computer.
  async function uploadWebCopies(file: Blob): Promise<string> {
    const copies = await makeWebCopies(file);
    const uploaded: string[] = [];

    for (const copy of copies) {
      const { error } = await supabase.storage
        .from("portfolio")
        .upload(copy.path, copy.blob, {
          contentType: copy.blob.type,
          cacheControl: "31536000",
          upsert: false,
        });

      if (error) {
        if (uploaded.length > 0) {
          await supabase.storage.from("portfolio").remove(uploaded);
        }
        throw new Error("STORAGE - " + error.message);
      }
      uploaded.push(copy.path);
    }

    return copies[0].path;
  }

  // Replace the original files that are already online by light copies.
  // An original is deleted only once its copy is online and saved.
  async function protectPhotos() {
    const originals = photos.filter((photo) => !isWebCopy(photo.storage_path));

    const confirmed = window.confirm(
      `Replace ${originals.length} original photo(s) with protected copies?\n\n` +
        "The original files will be permanently deleted from Supabase. " +
        "Make sure you have them saved somewhere else."
    );
    if (!confirmed) return;

    setProtecting(true);
    let done = 0;
    const errors: string[] = [];

    for (const photo of originals) {
      setProtectMessage(
        `Protecting ${done + errors.length + 1} / ${originals.length}... Keep this page open.`
      );
      const name = photo.title || photo.id;
      const oldPath = photo.storage_path;

      try {
        const { data: file, error: downloadError } = await supabase.storage
          .from("portfolio")
          .download(oldPath);
        if (downloadError || !file) {
          throw new Error("download failed, nothing was changed");
        }

        const newPath = await uploadWebCopies(file);

        const { data: updated, error: updateError } = await supabase
          .from("photos")
          .update({ storage_path: newPath })
          .eq("id", photo.id)
          .select("id");

        if (updateError || !updated || updated.length === 0) {
          await supabase.storage
            .from("portfolio")
            .remove([newPath, smallPath(newPath)]);
          throw new Error("not saved, the original was kept");
        }

        const { data: removed, error: removeError } = await supabase.storage
          .from("portfolio")
          .remove([oldPath]);
        if (removeError || !removed || removed.length === 0) {
          throw new Error(
            `copy online, but the original file ${oldPath} could not be deleted`
          );
        }

        done++;
      } catch (error) {
        errors.push(`${name}: ${errorText(error)}`);
      }
    }

    setProtectMessage(
      `${done} photo(s) protected. ${errors.length} problem(s).\n${errors.join("\n")}`
    );
    await loadPhotos();
    setProtecting(false);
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
      let path: string;

      try {
        path = await uploadWebCopies(file);
      } catch (error) {
        errors.push(`${file.name}: ${errorText(error)}`);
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
        await supabase.storage.from("portfolio").remove([path, smallPath(path)]);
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

  // Avoid two changes at the same time
  const rowLocked =
    editingId !== null || busyId !== null || protecting || savingOrder || loading;

  const smallButtonStyle: React.CSSProperties = {
    background: "transparent",
    color: "#EAE8E3",
    border: "1px solid #444",
    padding: "9px 14px",
    cursor: "pointer",
    fontSize: "13px",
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

            {(protectMessage ||
              photos.some((photo) => !isWebCopy(photo.storage_path))) && (
              <section
                style={{
                  marginBottom: "50px",
                  padding: "20px",
                  border: "1px solid #6b5f49",
                }}
              >
                <h2 style={{ fontSize: "18px", marginBottom: "10px" }}>
                  Protect my photos
                </h2>

                {photos.some((photo) => !isWebCopy(photo.storage_path)) && (
                  <>
                    <p style={{ color: "#999", marginBottom: "18px", fontSize: "13px", lineHeight: 1.6 }}>
                      {photos.filter((photo) => !isWebCopy(photo.storage_path)).length}{" "}
                      original file(s) can be downloaded by anyone. Replace them with
                      smaller copies (2000 px) without hidden data. The originals will
                      be deleted from Supabase.
                    </p>
                    <button
                      type="button"
                      onClick={protectPhotos}
                      disabled={protecting || loading || savingOrder || editingId !== null}
                      style={{ ...buttonStyle, opacity: protecting ? 0.5 : 1 }}
                    >
                      {protecting ? "Protecting..." : "Protect my photos"}
                    </button>
                  </>
                )}

                {protectMessage && (
                  <pre
                    style={{
                      marginTop: "16px",
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                      fontSize: "13px",
                    }}
                  >
                    {protectMessage}
                  </pre>
                )}
              </section>
            )}

            <section style={{ marginBottom: "65px" }}>
              <h2 style={{ fontSize: "22px", marginBottom: "10px" }}>
                Manage photographs
              </h2>

              <p style={{ color: "#999", marginBottom: "25px", fontSize: "13px" }}>
                Drag and drop your photos to change their order.
                The first photo will appear first on your portfolio.
              </p>

              {listMessage && (
                <pre
                  role="status"
                  style={{
                    position: "sticky",
                    top: "12px",
                    zIndex: 10,
                    padding: "14px",
                    background: "#1C1C1C",
                    border: "1px solid #6b5f49",
                    marginBottom: "18px",
                    color: "#d9c39a",
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    fontSize: "13px",
                  }}
                >
                  {listMessage}
                </pre>
              )}

              <div style={{ display: "grid", gap: "12px" }}>
                {photos.map((photo, index) => (
                  <div
                    key={photo.id}
                    draggable={editingId !== photo.id}
                    onDragStart={() => handleDragStart(index)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(index)}
                    onDragEnd={() => setDraggedIndex(null)}
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: "16px",
                      padding: "12px",
                      background: "#1C1C1C",
                      border: "1px solid #333",
                      cursor: editingId === photo.id ? "default" : "grab",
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

                    <div style={{ flex: "1 1 160px", minWidth: 0 }}>
                      <p style={{ fontSize: "14px", marginBottom: "7px", overflowWrap: "anywhere" }}>
                        {photo.title || "Untitled"}
                      </p>
                      <p style={{ fontSize: "12px", color: "#888" }}>
                        {photo.location || "No location"}
                        {photo.taken_at ? ` · ${photo.taken_at}` : ""}
                      </p>
                      <p style={{ fontSize: "11px", color: photo.is_published ? "#9cba9c" : "#b9a17c", marginTop: "6px" }}>
                        {photo.is_published ? "Published" : "Unpublished"}
                      </p>
                    </div>

                    {editingId !== photo.id && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={() => startEdit(photo)}
                          disabled={rowLocked}
                          style={{ ...smallButtonStyle, opacity: rowLocked ? 0.4 : 1 }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => togglePublished(photo)}
                          disabled={rowLocked}
                          style={{ ...smallButtonStyle, opacity: rowLocked ? 0.4 : 1 }}
                        >
                          {photo.is_published ? "Unpublish" : "Publish"}
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePhoto(photo)}
                          disabled={rowLocked}
                          style={{
                            ...smallButtonStyle,
                            color: "#d9a08b",
                            borderColor: "#6b4438",
                            opacity: rowLocked ? 0.4 : 1,
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    )}

                    {editingId === photo.id && (
                      <form
                        onSubmit={saveEdit}
                        style={{
                          flexBasis: "100%",
                          paddingTop: "16px",
                          borderTop: "1px solid #333",
                        }}
                      >
                        <label htmlFor="edit-title">Title</label>
                        <input
                          id="edit-title"
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          autoFocus
                          style={inputStyle}
                        />

                        <label htmlFor="edit-location">Location</label>
                        <input
                          id="edit-location"
                          type="text"
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          placeholder="e.g. Darjeeling, India"
                          style={inputStyle}
                        />

                        <label htmlFor="edit-date">Date taken</label>
                        <input
                          id="edit-date"
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          style={inputStyle}
                        />

                        {editError && (
                          <p style={{ color: "#d9a08b", fontSize: "13px", marginBottom: "16px" }}>
                            {editError}
                          </p>
                        )}

                        <div style={{ display: "flex", gap: "10px" }}>
                          <button
                            type="submit"
                            disabled={savingEdit}
                            style={{
                              ...smallButtonStyle,
                              background: "#EAE8E3",
                              color: "#101010",
                            }}
                          >
                            {savingEdit ? "Saving..." : "Save"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            disabled={savingEdit}
                            style={smallButtonStyle}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>

              {photos.length === 0 && (
                <p style={{ color: "#999" }}>No photographs yet.</p>
              )}

              <button
                onClick={saveOrder}
                disabled={savingOrder || protecting || photos.length === 0}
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
                disabled={loading || protecting || files.length === 0}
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
