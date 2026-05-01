"use client";

import React, { useEffect, useState, useRef } from "react";
import { auth, db, storage } from "../lib/firebase";
import {
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  User,
} from "firebase/auth";
import {
  doc,
  setDoc,
  onSnapshot,
  updateDoc,
  query,
  collection,
  where,
} from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { QRCodeSVG } from "qrcode.react";
import {
  Copy,
  Check,
  LogOut,
  Smartphone,
  Laptop,
  FileUp,
  Clipboard,
  Wifi,
  ShieldCheck,
  QrCode,
} from "lucide-react";

interface PairingRequest {
  id: string;
  fromDeviceId: string;
  fromDeviceName: string;
  toDeviceId: string;
  pairingCode: string;
  status: "pending" | "accepted" | "rejected" | "expired";
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [deviceId, setDeviceId] = useState("");
  const [pairingCode, setPairingCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [connectedDevice, setConnectedDevice] = useState<any>(null);
  const [incomingRequest, setIncomingRequest] = useState<PairingRequest | null>(
    null
  );

  useEffect(() => {
    const dId =
      localStorage.getItem("desktop_device_id") ||
      `desktop_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem("desktop_device_id", dId);
    setDeviceId(dId);

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setPairingCode(code);

    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        // Register presence in Firestore
        await setDoc(doc(db, "presence", dId), {
          id: dId,
          name: "My Desktop",
          type: "laptop",
          uid: u.uid,
          status: "available",
          lastSeen: Date.now(),
        });

        // Listen for pairing requests targeting this desktop
        const q = query(
          collection(db, "pairingRequests"),
          where("toDeviceId", "==", dId)
        );
        const unsubReq = onSnapshot(q, (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type === "added" || change.type === "modified") {
              const data = change.doc.data() as PairingRequest;
              if (data.status === "pending") {
                setIncomingRequest({ ...data, id: change.doc.id });
              } else if (data.status === "accepted") {
                setConnectedDevice({
                  id: data.fromDeviceId,
                  name: data.fromDeviceName,
                });
                setIncomingRequest(null);
              }
            }
          });
        });

        // Listen for incoming file transfers
        const qTransfers = query(
          collection(db, "transfers"),
          where("toDeviceId", "==", dId)
        );
        const unsubTransfers = onSnapshot(qTransfers, (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type === "added") {
              const data = change.doc.data();
              if (data.downloadUrl) {
                // Auto-download or show a link
                window.open(data.downloadUrl, "_blank");
              }
            }
          });
        });

        return () => {
          unsubReq();
          unsubTransfers();
          setDoc(
            doc(db, "presence", dId),
            { status: "offline", lastSeen: Date.now() },
            { merge: true }
          );
        };
      }
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = async () => {
    if (deviceId) {
      await setDoc(
        doc(db, "presence", deviceId),
        { status: "offline", lastSeen: Date.now() },
        { merge: true }
      );
    }
    await signOut(auth);
    setConnectedDevice(null);
  };

  const acceptRequest = async () => {
    if (incomingRequest) {
      await updateDoc(doc(db, "pairingRequests", incomingRequest.id), {
        status: "accepted",
      });
      setConnectedDevice({
        id: incomingRequest.fromDeviceId,
        name: incomingRequest.fromDeviceName,
      });
      setIncomingRequest(null);
    }
  };

  const rejectRequest = async () => {
    if (incomingRequest) {
      await updateDoc(doc(db, "pairingRequests", incomingRequest.id), {
        status: "rejected",
      });
      setIncomingRequest(null);
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(pairingCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !connectedDevice || !user) return;

    const transferId = `tr_${Date.now()}`;
    const fileRef = ref(storage, `transfers/${transferId}_${file.name}`);
    const uploadTask = uploadBytesResumable(fileRef, file);

    setUploadProgress(0);

    uploadTask.on(
      "state_changed",
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        setUploadProgress(progress);
      },
      (error) => {
        console.error("Upload error:", error);
        setUploadProgress(null);
      },
      async () => {
        const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
        
        await setDoc(doc(db, "transfers", transferId), {
          fromDeviceId: deviceId,
          toDeviceId: connectedDevice.id,
          fromUid: user.uid,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          downloadUrl,
          createdAt: Date.now(),
          status: "pending",
        });
        
        setUploadProgress(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    );
  };

  // ───── LOADING ─────
  if (loading) {
    return (
      <div className="loading-screen" suppressHydrationWarning>
        <div className="spinner" suppressHydrationWarning />
      </div>
    );
  }

  // ───── RENDER ─────
  return (
    <div className="app-wrapper" suppressHydrationWarning>
      {/* Header */}
      <header className="header">
        <div className="header-brand">
          <div className="header-icon">
            <Wifi size={20} color="#fff" />
          </div>
          <h1 className="header-title">
            Ecosystem <span>Desktop</span>
          </h1>
        </div>
        {user && (
          <div className="header-user">
            <div className="user-badge">
              {user.photoURL && (
                <img
                  src={user.photoURL}
                  alt=""
                  className="user-avatar"
                  referrerPolicy="no-referrer"
                />
              )}
              <span className="user-name">{user.displayName}</span>
            </div>
            <button onClick={handleLogout} className="btn-icon" title="Sign out">
              <LogOut size={18} />
            </button>
          </div>
        )}
      </header>

      <main className="main-content">
        <div className="glow-1" />
        <div className="glow-2" />

        {/* ── NOT LOGGED IN ── */}
        {!user && (
          <div className="glass-card login-panel">
            <div className="login-icon">
              <ShieldCheck size={40} color="var(--emerald)" />
            </div>
            <h2 className="login-title">Welcome</h2>
            <p className="login-subtitle">
              Sign in to connect your devices, transfer files instantly, and
              sync your clipboard seamlessly.
            </p>
            <button onClick={handleGoogleLogin} className="btn-google">
              <svg viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              Continue with Google
            </button>
          </div>
        )}

        {/* ── LOGGED IN BUT NOT CONNECTED ── */}
        {user && !connectedDevice && (
          <div className="pairing-grid">
            {/* Left: QR + Code */}
            <div className="glass-card pairing-left">
              <div className="section-icon">
                <QrCode size={28} color="var(--cyan)" />
              </div>
              <h2>Connect Device</h2>
              <p>
                Scan the QR code or enter the 6-digit pin on your mobile device
              </p>

              <div className="qr-wrapper">
                <QRCodeSVG
                  value={JSON.stringify({
                    deviceId,
                    pairingCode,
                    type: "laptop",
                    name: "Desktop Web",
                  })}
                  size={180}
                />
              </div>

              <div className="code-display">
                <span className="code-text">{pairingCode}</span>
                <button onClick={copyCode} className="btn-copy" title="Copy code">
                  {copied ? (
                    <Check size={18} color="var(--emerald)" />
                  ) : (
                    <Copy size={18} />
                  )}
                </button>
              </div>
            </div>

            {/* Right: Waiting / Incoming request */}
            <div className="glass-card pairing-right">
              {!incomingRequest ? (
                <div className="waiting-state">
                  <div className="waiting-circle">
                    <Laptop size={28} color="var(--text-muted)" />
                  </div>
                  <h3>Waiting for connection</h3>
                  <p>
                    Keep this screen open while connecting from your phone
                  </p>
                </div>
              ) : (
                <div className="incoming-request">
                  <div className="request-avatar">
                    <Smartphone size={40} color="var(--emerald)" />
                  </div>
                  <h3>Device Found!</h3>
                  <p>
                    <strong>{incomingRequest.fromDeviceName}</strong> wants to
                    connect
                  </p>
                  <div className="request-actions">
                    <button onClick={rejectRequest} className="btn-decline">
                      Decline
                    </button>
                    <button onClick={acceptRequest} className="btn-accept">
                      Accept
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── CONNECTED ── */}
        {user && connectedDevice && (
          <div className="connected-grid">
            <div className="glass-card connected-info">
              <div className="connected-avatar">
                <Smartphone size={40} color="var(--emerald)" />
              </div>
              <h3>Connected to {connectedDevice.name}</h3>
              <p className="status-text">All systems synced and ready</p>
            </div>

            <div className="connected-actions">
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: "none" }}
                onChange={handleFileUpload}
              />
              <div 
                className="glass-card action-card" 
                onClick={() => fileInputRef.current?.click()}
                style={{ cursor: "pointer", position: "relative" }}
              >
                <div className="action-icon cyan-hover">
                  <FileUp size={24} color="var(--cyan)" />
                </div>
                <div className="action-info">
                  <h4>Send Files</h4>
                  <p>Transfer files instantly to {connectedDevice.name}</p>
                </div>
                {uploadProgress !== null && (
                  <div style={{ position: "absolute", bottom: 0, left: 0, height: "4px", backgroundColor: "var(--cyan)", width: `${uploadProgress}%`, transition: "width 0.2s" }} />
                )}
              </div>

              <div className="glass-card action-card">
                <div className="action-icon purple-hover">
                  <Clipboard size={24} color="var(--purple)" />
                </div>
                <div className="action-info">
                  <h4>Shared Clipboard</h4>
                  <p>Copy here, paste on your phone</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
