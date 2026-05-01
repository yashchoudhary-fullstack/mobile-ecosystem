import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import QRCode from "react-native-qrcode-svg";
import { useEcosystem, PairingRequest } from "@/context/EcosystemContext";
import { useTheme } from "@/hooks/useTheme";

type Step = "incoming" | "code" | "accepted";

export function DesktopPairingPopup() {
  const { incomingPairingRequest, acceptPairingRequest, rejectPairingRequest, dismissPresencePopup } = useEcosystem();
  const { colors, isDark } = useTheme();
  const [step, setStep] = useState<Step>("incoming");
  const slideAnim = useRef(new Animated.Value(100)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  const visible = !!incomingPairingRequest;

  useEffect(() => {
    if (visible) {
      setStep("incoming");
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, tension: 60, friction: 9 }),
        Animated.timing(opacityAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: 100, duration: 200, useNativeDriver: true }),
        Animated.timing(opacityAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  if (!incomingPairingRequest && !visible) return null;
  const request = incomingPairingRequest!;

  const handleAccept = async () => {
    setStep("code");
  };

  const handleConfirmPairing = async () => {
    await acceptPairingRequest(request);
    setStep("accepted");
    setTimeout(() => dismissPresencePopup(), 2000);
  };

  const handleReject = () => {
    rejectPairingRequest(request);
  };

  const qrData = JSON.stringify({
    deviceId: request.fromDeviceId,
    code: request.pairingCode,
    uid: request.fromUid,
  });

  const renderStep = () => {
    switch (step) {
      case "incoming":
        return (
          <>
            <View style={[styles.iconWrap, { backgroundColor: colors.tint + "20" }]}>
              <Feather name="smartphone" size={32} color={colors.tint} />
            </View>
            <Text style={[styles.title, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
              Connection Request
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              <Text style={{ color: colors.tint, fontFamily: "Inter_600SemiBold" }}>{request.fromDeviceName}</Text> wants to pair with this laptop
            </Text>
            <View style={styles.btnRow}>
              <Pressable
                onPress={handleReject}
                style={({ pressed }) => [styles.rejectBtn, { borderColor: colors.cardBorder, opacity: pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.rejectText, { color: colors.textSecondary, fontFamily: "Inter_500Medium" }]}>Decline</Text>
              </Pressable>
              <Pressable
                onPress={handleAccept}
                style={({ pressed }) => [styles.acceptBtn, { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1 }]}
              >
                <Text style={[styles.acceptText, { fontFamily: "Inter_600SemiBold" }]}>Show Code</Text>
              </Pressable>
            </View>
          </>
        );

      case "code":
        return (
          <>
            <Pressable onPress={() => setStep("incoming")} style={styles.backBtn}>
              <Feather name="arrow-left" size={18} color={colors.textSecondary} />
            </Pressable>
            <Text style={[styles.title, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
              Pair with Phone
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              Show this code or QR to {request.fromDeviceName}
            </Text>

            {/* QR Code */}
            <View style={[styles.qrContainer, { backgroundColor: "#fff", borderColor: colors.cardBorder }]}>
              <QRCode
                value={qrData}
                size={160}
                color="#000"
                backgroundColor="#fff"
              />
            </View>

            {/* 6-digit code */}
            <Text style={[styles.orText, { color: colors.textTertiary, fontFamily: "Inter_400Regular" }]}>— or enter this code —</Text>
            <View style={styles.codeRow}>
              {request.pairingCode.split("").map((digit, i) => (
                <View key={i} style={[styles.codeBox, { backgroundColor: colors.card, borderColor: colors.tint + "60" }]}>
                  <Text style={[styles.codeDigit, { color: colors.text, fontFamily: "Inter_700Bold" }]}>{digit}</Text>
                </View>
              ))}
            </View>

            <Pressable
              onPress={handleConfirmPairing}
              style={({ pressed }) => [styles.acceptBtn, { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1, width: "100%" }]}
            >
              <Feather name="check" size={18} color="#fff" />
              <Text style={[styles.acceptText, { fontFamily: "Inter_600SemiBold", marginLeft: 8 }]}>Confirm Pairing</Text>
            </Pressable>
          </>
        );

      case "accepted":
        return (
          <>
            <View style={[styles.iconWrap, { backgroundColor: "#22c55e20" }]}>
              <Feather name="check-circle" size={32} color="#22c55e" />
            </View>
            <Text style={[styles.title, { color: colors.text, fontFamily: "Inter_700Bold" }]}>Paired!</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              {request.fromDeviceName} is now connected to this laptop
            </Text>
          </>
        );
    }
  };

  return (
    <Animated.View
      style={[
        styles.popup,
        { backgroundColor: colors.card, borderColor: colors.cardBorder, shadowColor: "#000" },
        { opacity: opacityAnim, transform: [{ translateY: slideAnim }] },
      ]}
    >
      {renderStep()}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  popup: {
    position: "absolute",
    bottom: 32,
    right: 32,
    width: 340,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    gap: 12,
    zIndex: 9999,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 12,
    alignItems: "center",
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  title: {
    fontSize: 20,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  btnRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 4,
  },
  rejectBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
  },
  rejectText: {
    fontSize: 14,
  },
  acceptBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  acceptText: {
    fontSize: 14,
    color: "#fff",
  },
  qrContainer: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginVertical: 4,
  },
  orText: {
    fontSize: 12,
    marginVertical: 4,
  },
  codeRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  codeBox: {
    width: 40,
    height: 52,
    borderRadius: 10,
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
  },
  codeDigit: {
    fontSize: 22,
  },
  backBtn: {
    alignSelf: "flex-start",
    padding: 4,
    marginBottom: 4,
  },
});
