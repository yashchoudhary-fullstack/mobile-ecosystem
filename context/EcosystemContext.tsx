import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, setDoc, onSnapshot, deleteDoc, collection, query, where, getDocs, updateDoc, serverTimestamp, getDoc } from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { Platform } from "react-native";
import * as Device from "expo-device";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { auth, db, storage } from "@/lib/firebase";
import { onAuthStateChanged } from "firebase/auth";

export type DeviceStatus =
  | "offline"
  | "nearby"
  | "available"
  | "connected"
  | "reconnecting";

export type DeviceType = "laptop" | "phone" | "tablet";

export interface PairedDevice {
  id: string;
  name: string;
  type: DeviceType;
  trustToken: string;
  lastSeen: number;
  permissions: {
    fileTransfer: boolean;
    clipboardSync: boolean;
  };
}

export interface DiscoveredDevice {
  id: string;
  name: string;
  type: DeviceType;
  ip: string;
  status: DeviceStatus;
  signalStrength: number;
  uid?: string; // Firebase UID of the device owner
}

export interface Transfer {
  id: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  direction: "send" | "receive";
  progress: number;
  speed: number;
  status: "pending" | "transferring" | "completed" | "failed" | "cancelled";
  deviceName: string;
  timestamp: number;
}

export interface ClipboardEntry {
  id: string;
  text: string;
  source: "local" | "remote";
  deviceName: string;
  timestamp: number;
}

export interface PairingRequest {
  id: string;
  fromDeviceId: string;
  fromDeviceName: string;
  fromDeviceType: DeviceType;
  fromUid: string;
  toDeviceId: string;
  toUid: string;
  pairingCode: string;
  status: "pending" | "accepted" | "rejected" | "expired";
  createdAt: number;
}

interface EcosystemState {
  pairedDevices: PairedDevice[];
  discoveredDevices: DiscoveredDevice[];
  connectedDevice: DiscoveredDevice | null;
  transfers: Transfer[];
  clipboardHistory: ClipboardEntry[];
  currentClipboard: string;
  isScanning: boolean;
  presencePopup: { device: DiscoveredDevice; visible: boolean } | null;
  incomingPairingRequest: PairingRequest | null;
  myDeviceId: string | null;
}

interface EcosystemContextType extends EcosystemState {
  startScan: () => void;
  stopScan: () => void;
  pairDevice: (device: DiscoveredDevice, code: string) => Promise<boolean>;
  unpairDevice: (deviceId: string) => void;
  connectDevice: (device: DiscoveredDevice) => void;
  disconnectDevice: () => void;
  sendFile: (file: { name: string; size: number; type: string }) => Promise<void>;
  cancelTransfer: (transferId: string) => void;
  syncClipboard: (text: string) => void;
  dismissPresencePopup: () => void;
  generatePairingCode: () => string;
  sendPairingRequest: (targetDevice: DiscoveredDevice) => Promise<string | null>;
  acceptPairingRequest: (request: PairingRequest) => Promise<void>;
  rejectPairingRequest: (request: PairingRequest) => void;
}

const EcosystemContext = createContext<EcosystemContextType | null>(null);

const STORAGE_KEYS = {
  PAIRED_DEVICES: "ecosystem_paired_devices",
  CLIPBOARD_HISTORY: "ecosystem_clipboard_history",
  TRANSFERS: "ecosystem_transfers",
};

function getDeviceType(): DeviceType {
  if (Platform.OS === "web") return "laptop";
  if (Platform.OS === "ios" || Platform.OS === "android") return "phone";
  return "tablet";
}

function getDeviceName(): string {
  // Use real device name: e.g. "Yash's iPhone 14", "SM-G991B", or hostname
  if (Platform.OS === "web") {
    // On web, try to use hostname; navigator.platform gives OS info
    try {
      const host = (typeof window !== "undefined" && (window as any).location?.hostname) || "";
      return host && host !== "localhost" ? host : "My Laptop";
    } catch {
      return "My Laptop";
    }
  }
  // On device: use expo-device model name
  const model = Device.modelName ?? Device.deviceName ?? null;
  if (model) return model;
  const type = getDeviceType();
  if (type === "phone") return "My Phone";
  return "My Tablet";
}

function generateDeviceId(): string {
  return `device_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function EcosystemProvider({ children }: { children: React.ReactNode }) {
  const [pairedDevices, setPairedDevices] = useState<PairedDevice[]>([]);
  const [discoveredDevices, setDiscoveredDevices] = useState<DiscoveredDevice[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<DiscoveredDevice | null>(null);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [clipboardHistory, setClipboardHistory] = useState<ClipboardEntry[]>([]);
  const [currentClipboard, setCurrentClipboard] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [presencePopup, setPresencePopup] = useState<{ device: DiscoveredDevice; visible: boolean } | null>(null);
  const [incomingPairingRequest, setIncomingPairingRequest] = useState<PairingRequest | null>(null);
  const [myDeviceId, setMyDeviceId] = useState<string | null>(null);
  const [currentUid, setCurrentUid] = useState<string | null>(null);

  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const presenceUnsubRef = useRef<(() => void) | null>(null);
  const requestUnsubRef = useRef<(() => void) | null>(null);
  const deviceIdRef = useRef<string | null>(null);

  // Listen for auth state and register device presence
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUid(user.uid);
        await setupDevicePresence(user.uid);
        await loadPersistedData();
        listenForPairingRequests(user.uid);
      } else {
        setCurrentUid(null);
        await cleanupPresence();
      }
    });
    return () => {
      unsubAuth();
      cleanupPresence();
    };
  }, []);

  const setupDevicePresence = async (uid: string) => {
    // Get or create a stable device ID
    let devId = await AsyncStorage.getItem("my_device_id");
    if (!devId) {
      devId = generateDeviceId();
      await AsyncStorage.setItem("my_device_id", devId);
    }
    deviceIdRef.current = devId;
    setMyDeviceId(devId);

    const deviceType = getDeviceType();
    const deviceName = getDeviceName();

    // Register presence in Firestore
    await setDoc(doc(db, "presence", devId), {
      id: devId,
      uid,
      name: deviceName,
      type: deviceType,
      status: "available",
      signalStrength: 90,
      ip: "firebase",
      lastSeen: Date.now(),
      online: true,
    });

    // Listen for other devices from same user
    listenForOtherDevices(uid, devId);
    listenForTransfers(devId);
  };

  const listenForOtherDevices = (uid: string, myDevId: string) => {
    if (presenceUnsubRef.current) presenceUnsubRef.current();

    const presenceCol = collection(db, "presence");
    const q = query(presenceCol, where("uid", "==", uid), where("online", "==", true));

    presenceUnsubRef.current = onSnapshot(q, (snap) => {
      const devices: DiscoveredDevice[] = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data.id !== myDevId) {
          devices.push({
            id: data.id,
            name: data.name,
            type: data.type,
            ip: data.ip || "firebase",
            status: data.status || "available",
            signalStrength: data.signalStrength || 80,
            uid: data.uid,
          });
        }
      });
      setDiscoveredDevices(devices);
    });
  };

  const listenForPairingRequests = (uid: string) => {
    if (requestUnsubRef.current) requestUnsubRef.current();

    const myDevId = deviceIdRef.current;
    if (!myDevId) return;

    const reqDoc = doc(db, "pairingRequests", myDevId);
    requestUnsubRef.current = onSnapshot(reqDoc, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as PairingRequest;
        if (data.status === "pending") {
          setIncomingPairingRequest(data);
          // Show the presence popup for desktop
          if (Platform.OS === "web") {
            setPresencePopup({
              device: {
                id: data.fromDeviceId,
                name: data.fromDeviceName,
                type: data.fromDeviceType,
                ip: "firebase",
                status: "available",
                signalStrength: 85,
              },
              visible: true,
            });
          }
        } else {
          setIncomingPairingRequest(null);
        }
      }
    });
  };

  const transfersUnsubRef = useRef<() => void>();

  const listenForTransfers = (myDevId: string) => {
    if (transfersUnsubRef.current) transfersUnsubRef.current();
    
    const transfersCol = collection(db, "transfers");
    const q = query(transfersCol, where("toDeviceId", "==", myDevId));
    
    transfersUnsubRef.current = onSnapshot(q, (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type === "added") {
          const data = change.doc.data();
          const transferId = change.doc.id;
          
          setTransfers((prev) => {
            if (prev.some(t => t.id === transferId)) return prev; // already exist
            
            const newTransfer: Transfer = {
              id: transferId,
              fileName: data.fileName,
              fileSize: data.fileSize,
              fileType: data.fileType,
              direction: "receive",
              progress: 100, // For now, assume completed once we get it, or handle download separately
              speed: 0,
              status: "completed",
              deviceName: data.fromDeviceId, // We could look up the name, but ID works as fallback
              timestamp: data.createdAt,
            };
            return [newTransfer, ...prev];
          });
        }
      });
    });
  };

  const cleanupPresence = async () => {
    const devId = deviceIdRef.current;
    if (devId) {
      try {
        await updateDoc(doc(db, "presence", devId), { online: false, lastSeen: Date.now() });
      } catch {}
    }
    if (presenceUnsubRef.current) presenceUnsubRef.current();
    if (requestUnsubRef.current) requestUnsubRef.current();
    if (transfersUnsubRef.current) transfersUnsubRef.current();
    if (heartbeatRef.current) clearInterval(heartbeatRef.current);
  };

  const loadPersistedData = async () => {
    try {
      const [pairedRaw, clipRaw, transRaw] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.PAIRED_DEVICES),
        AsyncStorage.getItem(STORAGE_KEYS.CLIPBOARD_HISTORY),
        AsyncStorage.getItem(STORAGE_KEYS.TRANSFERS),
      ]);
      if (pairedRaw) setPairedDevices(JSON.parse(pairedRaw));
      if (clipRaw) setClipboardHistory(JSON.parse(clipRaw));
      if (transRaw) {
        const parsed = JSON.parse(transRaw) as Transfer[];
        setTransfers(parsed.filter((t) => t.status === "completed").slice(0, 20));
      }
    } catch (e) {
      console.warn("Failed to load persisted data", e);
    }
  };

  const startScan = useCallback(() => {
    setIsScanning(true);
    // Devices are already being discovered via Firebase listener
    // Simulate scan completion after 2s
    setTimeout(() => setIsScanning(false), 2000);
  }, []);

  const stopScan = useCallback(() => {
    setIsScanning(false);
  }, []);

  // Phone sends a pairing request to laptop via Firebase
  const sendPairingRequest = useCallback(async (targetDevice: DiscoveredDevice): Promise<string | null> => {
    const myDevId = deviceIdRef.current;
    if (!myDevId || !currentUid) return null;

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const request: PairingRequest = {
      id: `req_${Date.now()}`,
      fromDeviceId: myDevId,
      fromDeviceName: getDeviceName(),
      fromDeviceType: getDeviceType(),
      fromUid: currentUid,
      toDeviceId: targetDevice.id,
      toUid: targetDevice.uid || currentUid,
      pairingCode: code,
      status: "pending",
      createdAt: Date.now(),
    };

    // Write to the target device's doc so it gets a notification
    await setDoc(doc(db, "pairingRequests", targetDevice.id), request);
    return code;
  }, [currentUid]);

  const acceptPairingRequest = useCallback(async (request: PairingRequest) => {
    await updateDoc(doc(db, "pairingRequests", request.toDeviceId), {
      status: "accepted",
    });
    // Add the requesting device as paired
    const paired: PairedDevice = {
      id: request.fromDeviceId,
      name: request.fromDeviceName,
      type: request.fromDeviceType,
      trustToken: `tok_${Date.now()}`,
      lastSeen: Date.now(),
      permissions: { fileTransfer: true, clipboardSync: true },
    };
    setPairedDevices((prev) => {
      const updated = [...prev.filter((p) => p.id !== paired.id), paired];
      AsyncStorage.setItem(STORAGE_KEYS.PAIRED_DEVICES, JSON.stringify(updated));
      return updated;
    });
    setIncomingPairingRequest(null);
    setPresencePopup(null);
  }, []);

  const rejectPairingRequest = useCallback(async (request: PairingRequest) => {
    await updateDoc(doc(db, "pairingRequests", request.toDeviceId), {
      status: "rejected",
    });
    setIncomingPairingRequest(null);
    setPresencePopup(null);
  }, []);

  const startHeartbeat = useCallback((device: DiscoveredDevice) => {
    if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    heartbeatRef.current = setInterval(() => {
      setConnectedDevice((prev) => {
        if (!prev) return null;
        return { ...prev, signalStrength: Math.max(60, Math.min(99, prev.signalStrength + (Math.random() > 0.5 ? 1 : -1))) };
      });
    }, 3000);
  }, []);

  // connectDevice must be declared BEFORE pairDevice which depends on it
  const connectDevice = useCallback(
    (device: DiscoveredDevice) => {
      const connected = { ...device, status: "connected" as DeviceStatus };
      setConnectedDevice(connected);
      setDiscoveredDevices((prev) => prev.map((d) => (d.id === device.id ? connected : d)));
      startHeartbeat(connected);
    },
    [startHeartbeat]
  );

  const pairDevice = useCallback(
    async (device: DiscoveredDevice, code: string): Promise<boolean> => {
      // Check if there's an active pairing request with this code in Firebase
      try {
        const myDevId = deviceIdRef.current;
        if (myDevId) {
          const reqSnap = await getDoc(doc(db, "pairingRequests", myDevId));
          if (reqSnap.exists()) {
            const req = reqSnap.data() as PairingRequest;
            if (req.status === "accepted" || req.pairingCode === code) {
              // Clean up and pair
              await deleteDoc(doc(db, "pairingRequests", myDevId));
            }
          }
        }
        
        // Notify the target device that we have paired with it
        if (myDevId && currentUid) {
          const request: PairingRequest = {
            id: `req_${Date.now()}`,
            fromDeviceId: myDevId,
            fromDeviceName: getDeviceName(),
            fromDeviceType: getDeviceType(),
            fromUid: currentUid,
            toDeviceId: device.id,
            toUid: device.uid || currentUid,
            pairingCode: code,
            status: "accepted", // Auto-accept since we entered their code
            createdAt: Date.now(),
          };
          await setDoc(doc(db, "pairingRequests", request.id), request);
        }
      } catch (err) {
        console.error("Pairing error:", err);
      }

      const paired: PairedDevice = {
        id: device.id,
        name: device.name,
        type: device.type,
        trustToken: `tok_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        lastSeen: Date.now(),
        permissions: { fileTransfer: true, clipboardSync: true },
      };
      setPairedDevices((prev) => {
        const updated = [...prev.filter((p) => p.id !== paired.id), paired];
        AsyncStorage.setItem(STORAGE_KEYS.PAIRED_DEVICES, JSON.stringify(updated));
        return updated;
      });
      connectDevice(device);
      return true;
    },
    [connectDevice, currentUid]
  );

  const unpairDevice = useCallback((deviceId: string) => {
    setPairedDevices((prev) => {
      const updated = prev.filter((p) => p.id !== deviceId);
      AsyncStorage.setItem(STORAGE_KEYS.PAIRED_DEVICES, JSON.stringify(updated));
      return updated;
    });
    setConnectedDevice((prev) => (prev?.id === deviceId ? null : prev));
  }, []);

  const disconnectDevice = useCallback(() => {
    if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    setConnectedDevice(null);
    setDiscoveredDevices((prev) =>
      prev.map((d) => ({ ...d, status: "available" as DeviceStatus }))
    );
  }, []);

  const sendFile = useCallback(
    async (file: { name: string; size: number; type: string; uri?: string }) => {
      if (!connectedDevice || !file.uri || !currentUid) return;
      
      const transferId = `tr_${Date.now()}`;
      const transfer: Transfer = {
        id: transferId,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        direction: "send",
        progress: 0,
        speed: 0,
        status: "transferring",
        deviceName: connectedDevice.name,
        timestamp: Date.now(),
      };
      setTransfers((prev) => [transfer, ...prev]);

      try {
        const blob: Blob = await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.onload = function () {
            resolve(xhr.response);
          };
          xhr.onerror = function (e) {
            reject(new TypeError("Network request failed"));
          };
          xhr.responseType = "blob";
          xhr.open("GET", file.uri as string, true);
          xhr.send(null);
        });
        const fileRef = ref(storage, `transfers/${transferId}_${file.name}`);
        const uploadTask = uploadBytesResumable(fileRef, blob);

        let lastBytesTransferred = 0;
        let lastTime = Date.now();

        uploadTask.on(
          "state_changed",
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            const now = Date.now();
            const timeDiff = (now - lastTime) / 1000; // seconds
            let speed = 0;
            if (timeDiff > 0) {
              speed = (snapshot.bytesTransferred - lastBytesTransferred) / timeDiff;
            }
            lastBytesTransferred = snapshot.bytesTransferred;
            lastTime = now;

            setTransfers((prev) =>
              prev.map((t) =>
                t.id === transferId
                  ? { ...t, progress, speed, status: "transferring" }
                  : t
              )
            );
          },
          (error) => {
            console.error("Upload error:", error);
            setTransfers((prev) =>
              prev.map((t) =>
                t.id === transferId ? { ...t, status: "cancelled" } : t
              )
            );
          },
          async () => {
            const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
            
            setTransfers((prev) => {
              const updated = prev.map((t) =>
                t.id === transferId ? { ...t, progress: 100, status: "completed" as const } : t
              );
              AsyncStorage.setItem(STORAGE_KEYS.TRANSFERS, JSON.stringify(updated.filter((t) => t.status === "completed")));
              return updated;
            });

            // Write to Firestore so recipient can download it
            await setDoc(doc(db, "transfers", transferId), {
              fromDeviceId: deviceIdRef.current ?? "",
              toDeviceId: connectedDevice.id,
              fromUid: currentUid,
              fileName: file.name,
              fileSize: file.size,
              fileType: file.type,
              downloadUrl,
              createdAt: Date.now(),
              status: "pending", // receiver hasn't accepted/downloaded yet
            });
          }
        );
      } catch (error) {
        console.error("Fetch/Upload setup error:", error);
        setTransfers((prev) =>
          prev.map((t) =>
            t.id === transferId ? { ...t, status: "cancelled" } : t
          )
        );
      }
    },
    [connectedDevice, currentUid]
  );

  const cancelTransfer = useCallback((transferId: string) => {
    setTransfers((prev) =>
      prev.map((t) =>
        t.id === transferId && t.status === "transferring" ? { ...t, status: "cancelled" } : t
      )
    );
  }, []);

  const syncClipboard = useCallback(
    (text: string) => {
      setCurrentClipboard(text);
      const entry: ClipboardEntry = {
        id: `clip_${Date.now()}`,
        text,
        source: "local",
        deviceName: "This Device",
        timestamp: Date.now(),
      };
      setClipboardHistory((prev) => {
        const updated = [entry, ...prev].slice(0, 20);
        AsyncStorage.setItem(STORAGE_KEYS.CLIPBOARD_HISTORY, JSON.stringify(updated));
        return updated;
      });
      if (connectedDevice) {
        setTimeout(() => {
          const remoteEntry: ClipboardEntry = {
            id: `clip_${Date.now() + 1}`,
            text,
            source: "remote",
            deviceName: connectedDevice.name,
            timestamp: Date.now() + 500,
          };
          setClipboardHistory((prev) => {
            const updated = [remoteEntry, ...prev].slice(0, 20);
            AsyncStorage.setItem(STORAGE_KEYS.CLIPBOARD_HISTORY, JSON.stringify(updated));
            return updated;
          });
        }, 600);
      }
    },
    [connectedDevice]
  );

  const dismissPresencePopup = useCallback(() => {
    setPresencePopup((prev) => (prev ? { ...prev, visible: false } : null));
    setIncomingPairingRequest(null);
  }, []);

  const generatePairingCode = useCallback(() => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }, []);

  return (
    <EcosystemContext.Provider
      value={{
        pairedDevices,
        discoveredDevices,
        connectedDevice,
        transfers,
        clipboardHistory,
        currentClipboard,
        isScanning,
        presencePopup,
        incomingPairingRequest,
        myDeviceId,
        startScan,
        stopScan,
        pairDevice,
        unpairDevice,
        connectDevice,
        disconnectDevice,
        sendFile,
        cancelTransfer,
        syncClipboard,
        dismissPresencePopup,
        generatePairingCode,
        sendPairingRequest,
        acceptPairingRequest,
        rejectPairingRequest,
      }}
    >
      {children}
    </EcosystemContext.Provider>
  );
}

export function useEcosystem() {
  const ctx = useContext(EcosystemContext);
  if (!ctx) throw new Error("useEcosystem must be used within EcosystemProvider");
  return ctx;
}
