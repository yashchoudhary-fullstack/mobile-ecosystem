import { Feather } from "@expo/vector-icons";
import * as Device from "expo-device";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import React, { useState, useEffect } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Alert,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/hooks/useTheme";

function ApiCard({
  icon,
  title,
  description,
  children,
  colors,
}: {
  icon: string;
  title: string;
  description: string;
  children: React.ReactNode;
  colors: any;
}) {
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      <View style={styles.cardHeader}>
        <View style={[styles.iconBg, { backgroundColor: colors.tint + "20" }]}>
          <Feather name={icon as any} size={20} color={colors.tint} />
        </View>
        <View style={styles.cardInfo}>
          <Text style={[styles.cardTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
            {title}
          </Text>
          <Text style={[styles.cardDescription, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
            {description}
          </Text>
        </View>
      </View>
      <View style={styles.cardContent}>{children}</View>
    </View>
  );
}

export default function ToolsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  
  const [deviceInfo, setDeviceInfo] = useState<string>("Loading device info...");
  const [location, setLocation] = useState<string>("Not fetched yet.");
  const [clipboardContent, setClipboardContent] = useState<string>("Nothing fetched yet.");
  const [imageUri, setImageUri] = useState<string | null>(null);

  const topPad = insets.top + (Platform.OS === "web" ? 20 : 16);
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 100;

  useEffect(() => {
    // 1. Device Info API
    const info = `Brand: ${Device.brand || "Unknown"}\nModel: ${Device.modelName || "Unknown"}\nOS: ${Device.osName} ${Device.osVersion}`;
    setDeviceInfo(info);
  }, []);

  const handleFetchLocation = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocation("Permission to access location was denied");
        return;
      }
      setLocation("Fetching location...");
      const loc = await Location.getCurrentPositionAsync({});
      setLocation(`Lat: ${loc.coords.latitude.toFixed(4)}\nLng: ${loc.coords.longitude.toFixed(4)}`);
    } catch (e: any) {
      setLocation(`Error: ${e.message}`);
    }
  };

  const handleTestHaptics = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleReadClipboard = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const text = await Clipboard.getStringAsync();
    setClipboardContent(text || "Clipboard is empty!");
  };

  const handlePickImage = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 1,
    });
    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: topPad, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.pageTitle, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
          API Showcase
        </Text>
        <Text style={[styles.pageSub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
          A normal UI displaying the useful APIs available in this project.
        </Text>

        {/* Device API */}
        <ApiCard icon="smartphone" title="Expo Device API" description="Hardware and OS info." colors={colors}>
          <Text style={[styles.valueText, { color: colors.text, fontFamily: "Inter_400Regular" }]}>
            {deviceInfo}
          </Text>
        </ApiCard>

        {/* Location API */}
        <ApiCard icon="map-pin" title="Expo Location API" description="Fetch current GPS coordinates." colors={colors}>
          <Text style={[styles.valueText, { color: colors.text, fontFamily: "Inter_400Regular" }]}>
            {location}
          </Text>
          <Pressable
            onPress={handleFetchLocation}
            style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={[styles.actionBtnText, { fontFamily: "Inter_600SemiBold" }]}>Get Location</Text>
          </Pressable>
        </ApiCard>

        {/* Clipboard API */}
        <ApiCard icon="copy" title="Expo Clipboard API" description="Read latest copied text." colors={colors}>
          <Text style={[styles.valueText, { color: colors.text, fontFamily: "Inter_400Regular" }]} numberOfLines={3}>
            {clipboardContent}
          </Text>
          <Pressable
            onPress={handleReadClipboard}
            style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={[styles.actionBtnText, { fontFamily: "Inter_600SemiBold" }]}>Read Clipboard</Text>
          </Pressable>
        </ApiCard>

        {/* Haptics API */}
        <ApiCard icon="loader" title="Expo Haptics API" description="Trigger physical device vibrations." colors={colors}>
          <Pressable
            onPress={handleTestHaptics}
            style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={[styles.actionBtnText, { fontFamily: "Inter_600SemiBold" }]}>Trigger Success Haptic</Text>
          </Pressable>
        </ApiCard>

        {/* Image Picker API */}
        <ApiCard icon="image" title="Expo Image Picker API" description="Select media from gallery." colors={colors}>
          {imageUri && (
            <Image source={{ uri: imageUri }} style={styles.previewImage} />
          )}
          <Pressable
            onPress={handlePickImage}
            style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.tint, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={[styles.actionBtnText, { fontFamily: "Inter_600SemiBold" }]}>Pick Image</Text>
          </Pressable>
        </ApiCard>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, gap: 16 },
  pageTitle: { fontSize: 32, marginTop: 10, marginBottom: 4 },
  pageSub: { fontSize: 15, marginBottom: 20 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 16,
  },
  iconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  cardInfo: { flex: 1 },
  cardTitle: { fontSize: 17 },
  cardDescription: { fontSize: 13, marginTop: 2 },
  cardContent: { gap: 16 },
  valueText: {
    fontSize: 14,
    lineHeight: 22,
    backgroundColor: "rgba(0,0,0,0.05)",
    padding: 12,
    borderRadius: 10,
  },
  previewImage: {
    width: "100%",
    height: 150,
    borderRadius: 10,
    marginBottom: 10,
    resizeMode: "cover",
  },
  actionBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 15,
  },
});
