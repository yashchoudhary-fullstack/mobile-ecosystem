import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

import { useEcosystem } from "@/context/EcosystemContext";
import { useTheme } from "@/hooks/useTheme";

type Step = "method" | "code" | "qr" | "waiting" | "confirming" | "done";

export default function PairScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { deviceId } = useLocalSearchParams<{ deviceId?: string }>();
  const { discoveredDevices, pairDevice, generatePairingCode, sendPairingRequest, myDeviceId } = useEcosystem();

  const [step, setStep] = useState<Step>("method");
  const [code, setCode] = useState("");
  const [generatedCode, setGeneratedCode] = useState("");
  const [error, setError] = useState("");
  const [isPairing, setIsPairing] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const device = discoveredDevices.find((d) => d.id === deviceId);

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
  }, [step]);

  // Listen for pairing acceptance when in "waiting" step
  useEffect(() => {
    if (step !== "waiting" || !myDeviceId) return;
    const unsub = onSnapshot(doc(db, "pairingRequests", myDeviceId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.status === "accepted") {
          const targetDevice = device || {
            id: data.toDeviceId || `device_${Date.now()}`,
            name: "Paired Device",
            type: "laptop",
            ip: "unknown",
            status: "available",
            signalStrength: 100,
          };
          handleStepChange("confirming");
          pairDevice(targetDevice, data.pairingCode).then((ok) => {
            if (ok) {
              handleStepChange("done");
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              setTimeout(() => router.navigate("/"), 2000);
            } else {
              handleStepChange("method");
              setError("Failed to complete pairing.");
            }
          });
        } else if (data.status === "rejected") {
          handleStepChange("method");
          setError("Pairing request was rejected.");
        }
      }
    });
    return unsub;
  }, [step, myDeviceId, device]);

  const handleStepChange = (nextStep: Step) => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
      setStep(nextStep);
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    });
  };

  const handlePair = async () => {
    if (code.length !== 6) {
      setError("Enter the 6-digit code shown on your laptop");
      return;
    }
    
    let targetDevice = device;
    if (!targetDevice) {
      targetDevice = {
        id: `manual_${Date.now()}`,
        name: "Recognized Device",
        type: "laptop",
        ip: "unknown",
        status: "available",
        signalStrength: 100,
      };
    }

    setError("");
    setIsPairing(true);
    handleStepChange("confirming");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    try {
      const success = await pairDevice(targetDevice, code);
      if (success) {
        handleStepChange("done");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setTimeout(() => router.navigate("/"), 2000);
      } else {
        throw new Error("Invalid pairing code");
      }
    } catch (err) {
      setIsPairing(false);
      handleStepChange("code");
      setError("Invalid pairing code. Please try again.");
    }
  };

  const handlePairWithScannedCode = async (scannedCode: string) => {
    let targetDevice = device;
    let codeToUse = scannedCode;

    try {
      const qrData = JSON.parse(scannedCode);
      if (qrData.pairingCode && qrData.deviceId) {
        codeToUse = qrData.pairingCode;
        if (!targetDevice) {
          targetDevice = {
            id: qrData.deviceId,
            name: qrData.name || "Desktop Web",
            type: qrData.type || "laptop",
            ip: "unknown",
            status: "available",
            signalStrength: 100,
          };
        }
      }
    } catch (e) {
      // It's not JSON, just use it directly
    }

    if (!targetDevice) {
      targetDevice = {
        id: `manual_${Date.now()}`,
        name: "Recognized Device",
        type: "laptop",
        ip: "unknown",
        status: "available",
        signalStrength: 100,
      };
    }

    setError("");
    setIsPairing(true);
    handleStepChange("confirming");
    
    try {
      const success = await pairDevice(targetDevice, codeToUse);
      if (success) {
        handleStepChange("done");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setTimeout(() => router.navigate("/"), 2000);
      } else {
        throw new Error("Invalid pairing code");
      }
    } catch (err) {
      setIsPairing(false);
      handleStepChange("code");
      setError("Invalid QR code. Please try again.");
    }
  };

  const handleRequestPairing = async () => {
    if (!device) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const code = await sendPairingRequest(device);
    if (code) {
      setGeneratedCode(code);
      handleStepChange("waiting");
    }
  };

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 16);
  const bottomPad = insets.bottom + (Platform.OS === "web" ? 34 : 0);

  const renderContent = () => {
    switch (step) {
      case "method":
        return (
          <>
            <Text style={[styles.heading, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
              Pair Device
            </Text>
            <Text style={[styles.sub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              {device ? `Connect "${device.name}" to your ecosystem` : "Choose a pairing method"}
            </Text>

            {/* If there's a specific device, offer request-based pairing */}
            {device && (
              <Pressable
                onPress={handleRequestPairing}
                style={({ pressed }) => [
                  styles.requestCard,
                  {
                    backgroundColor: colors.tint,
                    opacity: pressed ? 0.85 : 1,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                ]}
              >
                <Feather name="zap" size={24} color="#fff" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.methodTitle, { color: "#fff", fontFamily: "Inter_600SemiBold" }]}>
                    Request Connection
                  </Text>
                  <Text style={[styles.methodDesc, { color: "#ffffff99", fontFamily: "Inter_400Regular" }]}>
                    Send a request to {device.name} — a code will pop up on the laptop
                  </Text>
                </View>
              </Pressable>
            )}

            <View style={styles.methods}>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  handleStepChange("code");
                }}
                style={({ pressed }) => [
                  styles.methodCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.tint + "50",
                    opacity: pressed ? 0.85 : 1,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                ]}
              >
                <View style={[styles.methodIcon, { backgroundColor: colors.tint + "18" }]}>
                  <Feather name="hash" size={28} color={colors.tint} />
                </View>
                <Text style={[styles.methodTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
                  Enter Code
                </Text>
                <Text style={[styles.methodDesc, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
                  Manually enter the 6-digit code from laptop
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  handleStepChange("qr");
                }}
                style={({ pressed }) => [
                  styles.methodCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.cardBorder,
                    opacity: pressed ? 0.85 : 1,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                ]}
              >
                <View style={[styles.methodIcon, { backgroundColor: colors.backgroundTertiary }]}>
                  <Feather name="camera" size={28} color={colors.textSecondary} />
                </View>
                <Text style={[styles.methodTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
                  QR Code
                </Text>
                <Text style={[styles.methodDesc, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
                  Scan the QR code shown on your laptop screen
                </Text>
              </Pressable>
            </View>
          </>
        );

      case "code":
        return (
          <>
            <Pressable
              onPress={() => handleStepChange("method")}
              style={styles.backBtn}
            >
              <Feather name="arrow-left" size={20} color={colors.textSecondary} />
            </Pressable>
            <Text style={[styles.heading, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
              Enter Code
            </Text>
            <Text style={[styles.sub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              Enter the 6-digit code shown on {device?.name ?? "your laptop"}
            </Text>

            <View style={styles.codeInputContainer}>
              {Array.from({ length: 6 }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.codeBox,
                    {
                      backgroundColor: colors.card,
                      borderColor: code[i] ? colors.tint : colors.cardBorder,
                    },
                  ]}
                >
                  <Text style={[styles.codeDigit, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
                    {code[i] ?? ""}
                  </Text>
                </View>
              ))}
            </View>

            <TextInput
              value={code}
              onChangeText={(t) => {
                const digits = t.replace(/\D/g, "").slice(0, 6);
                setCode(digits);
                setError("");
              }}
              keyboardType="number-pad"
              maxLength={6}
              style={styles.hiddenInput}
              autoFocus
            />

            {error ? (
              <Text style={[styles.error, { color: colors.error, fontFamily: "Inter_400Regular" }]}>
                {error}
              </Text>
            ) : null}

            <Pressable
              onPress={handlePair}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: code.length === 6 ? colors.tint : colors.backgroundTertiary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.primaryBtnText,
                  {
                    color: code.length === 6 ? "#fff" : colors.textTertiary,
                    fontFamily: "Inter_600SemiBold",
                  },
                ]}
              >
                Pair Device
              </Text>
            </Pressable>
          </>
        );

      case "qr":
        if (!permission) {
          return <View />;
        }
        if (!permission.granted) {
          return (
            <View style={styles.header}>
              <Text style={[styles.heading, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
                Camera Access Needed
              </Text>
              <Text style={[styles.sub, { color: colors.textSecondary, fontFamily: "Inter_400Regular", marginTop: 10, marginBottom: 20 }]}>
                We need your permission to use the camera to scan QR codes.
              </Text>
              <Pressable
                onPress={requestPermission}
                style={[styles.primaryBtn, { backgroundColor: colors.tint, alignSelf: "center", width: "100%" }]}
              >
                <Text style={[styles.primaryBtnText, { color: "#fff", fontFamily: "Inter_600SemiBold" }]}>
                  Grant Permission
                </Text>
              </Pressable>
            </View>
          );
        }

        return (
          <>
            <Pressable
              onPress={() => handleStepChange("method")}
              style={styles.backBtn}
            >
              <Feather name="arrow-left" size={20} color={colors.textSecondary} />
            </Pressable>
            <View style={styles.header}>
              <Text style={[styles.heading, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
                Scan QR Code
              </Text>
              <Text style={[styles.sub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
                Point your camera at the QR code on your laptop screen
              </Text>
              <View style={[styles.qrPlaceholder, { backgroundColor: colors.card, borderColor: colors.cardBorder, overflow: 'hidden' }]}>
                <CameraView 
                  style={StyleSheet.absoluteFillObject} 
                  facing="back"
                  barcodeScannerSettings={{
                    barcodeTypes: ["qr"],
                  }}
                  onBarcodeScanned={({ data }) => {
                    if (data && !isPairing) {
                      setCode(data);
                      handlePairWithScannedCode(data);
                    }
                  }}
                />
                <View style={[styles.qrCorner, styles.qrTL, { borderColor: colors.tint }]} />
                <View style={[styles.qrCorner, styles.qrTR, { borderColor: colors.tint }]} />
                <View style={[styles.qrCorner, styles.qrBL, { borderColor: colors.tint }]} />
                <View style={[styles.qrCorner, styles.qrBR, { borderColor: colors.tint }]} />
              </View>
            </View>
          </>
        );

      case "waiting":
        return (
          <>
            <View style={[styles.spinnerBg, { backgroundColor: colors.tint + "18" }]}>
              <Feather name="wifi" size={36} color={colors.tint} />
            </View>
            <Text style={[styles.heading, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
              Waiting for Laptop
            </Text>
            <Text style={[styles.sub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              A popup appeared on {device?.name ?? "your laptop"}. Accept it to see the pairing code.
            </Text>
            <View style={styles.waitingDots}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.dot, { backgroundColor: colors.tint }]} />
              ))}
            </View>
            <Pressable onPress={() => handleStepChange("method")} style={styles.cancelBtn}>
              <Text style={[styles.cancelText, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>Cancel</Text>
            </Pressable>
          </>
        );

      case "confirming":
        return (
          <>
            <View style={[styles.spinnerBg, { backgroundColor: colors.tint + "18" }]}>
              <Feather name="loader" size={36} color={colors.tint} />
            </View>
            <Text style={[styles.heading, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
              Confirming...
            </Text>
            <Text style={[styles.sub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              Establishing secure connection with {device?.name ?? "device"}
            </Text>
          </>
        );

      case "done":
        return (
          <>
            <View style={[styles.spinnerBg, { backgroundColor: colors.success + "18" }]}>
              <Feather name="check-circle" size={36} color={colors.success} />
            </View>
            <Text style={[styles.heading, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
              Paired!
            </Text>
            <Text style={[styles.sub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              {device?.name ?? "Device"} is now trusted and will auto-connect on the same Wi-Fi
            </Text>
          </>
        );
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <View style={[styles.handle, { backgroundColor: colors.textTertiary }]} />
        <View style={[styles.content, { paddingTop: 24, paddingBottom: bottomPad + 20 }]}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Feather name="x" size={22} color={colors.textSecondary} />
          </Pressable>

          <Animated.View style={[styles.animated, { opacity: fadeAnim }]}>
            {renderContent()}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 12, opacity: 0.3 },
  content: { flex: 1, paddingHorizontal: 24, alignItems: "center" },
  closeBtn: { position: "absolute", top: 16, right: 24, padding: 8, zIndex: 10, elevation: 10 },
  animated: { width: "100%", alignItems: "center", flex: 1, justifyContent: "center", gap: 16 },
  backBtn: { alignSelf: "flex-start", padding: 8, marginLeft: -8, marginBottom: 8 },
  header: { width: "100%", alignItems: "center", gap: 16 },
  heading: { fontSize: 28, textAlign: "center" },
  sub: { fontSize: 15, textAlign: "center", lineHeight: 22 },
  methods: { flexDirection: "row", gap: 14, marginTop: 16 },
  methodCard: {
    flex: 1,
    padding: 20,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: "center",
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: { elevation: 3 },
    }),
  },
  methodIcon: { width: 60, height: 60, borderRadius: 18, justifyContent: "center", alignItems: "center" },
  methodTitle: { fontSize: 16, textAlign: "center" },
  methodDesc: { fontSize: 13, textAlign: "center", lineHeight: 18 },
  codeInputContainer: { flexDirection: "row", gap: 10, marginVertical: 8 },
  codeBox: {
    width: 46,
    height: 58,
    borderRadius: 12,
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
  },
  codeDigit: { fontSize: 24 },
  hiddenInput: { position: "absolute", opacity: 0, width: 0, height: 0 },
  error: { fontSize: 13, textAlign: "center" },
  primaryBtn: {
    width: "100%",
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 8,
  },
  primaryBtnText: { fontSize: 16 },
  spinnerBg: {
    width: 80,
    height: 80,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  qrPlaceholder: {
    width: 280,
    height: 280,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  qrCorner: { position: "absolute", width: 24, height: 24, borderWidth: 3 },
  qrTL: { top: 12, left: 12, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 4 },
  qrTR: { top: 12, right: 12, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 4 },
  qrBL: { bottom: 12, left: 12, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 4 },
  qrBR: { bottom: 12, right: 12, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 4 },
  qrNote: { fontSize: 13 },
  qrCode: { fontSize: 36, letterSpacing: 4 },
  qrCodeLabel: { fontSize: 13 },
  requestCard: {
    width: "100%",
    padding: 18,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 4,
  },
  waitingDots: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    opacity: 0.6,
  },
  cancelBtn: {
    marginTop: 8,
    padding: 8,
  },
  cancelText: {
    fontSize: 14,
  },
});
