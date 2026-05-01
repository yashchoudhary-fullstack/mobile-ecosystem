import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
  Platform, Alert, TextInput, KeyboardAvoidingView, ScrollView,
} from 'react-native';
import { auth } from '@/lib/firebase';
import {
  GoogleAuthProvider, signInWithPopup,
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
} from 'firebase/auth';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  // --- Google Login (Web only) ---
  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      // AuthContext handles redirect
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // --- Email/Password (Works everywhere including Expo Go) ---
  const handleEmailLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please enter email and password');
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (isRegister) {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      // AuthContext handles redirect
    } catch (e: any) {
      const msg = e.code === 'auth/invalid-credential'
        ? 'Wrong email or password'
        : e.code === 'auth/email-already-in-use'
        ? 'Email already in use. Try logging in.'
        : e.message;
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          {/* Icon */}
          <View style={styles.iconWrap}>
            <Ionicons name="wifi" size={40} color="#fff" />
          </View>

          <Text style={styles.title}>Mobile Ecosystem</Text>
          <Text style={styles.sub}>Connect your devices seamlessly</Text>

          {/* Google — web only */}
          {Platform.OS === 'web' && !showEmailForm && (
            <TouchableOpacity
              style={styles.googleBtn}
              onPress={handleGoogleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#1a1a1a" />
              ) : (
                <View style={styles.row}>
                  <Ionicons name="logo-google" size={20} color="#EA4335" />
                  <Text style={styles.googleText}>Continue with Google</Text>
                </View>
              )}
            </TouchableOpacity>
          )}

          {/* Divider */}
          {Platform.OS === 'web' && !showEmailForm && (
            <View style={styles.dividerRow}>
              <View style={styles.line} />
              <Text style={styles.orText}>or</Text>
              <View style={styles.line} />
            </View>
          )}

          {/* Email/Password form */}
          {(showEmailForm || Platform.OS !== 'web') && (
            <View style={styles.form}>
              <Text style={styles.formTitle}>
                {isRegister ? 'Create Account' : 'Sign In'}
              </Text>

              <View style={styles.inputWrap}>
                <Ionicons name="mail-outline" size={18} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Email"
                  placeholderTextColor="#9CA3AF"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!loading}
                />
              </View>

              <View style={styles.inputWrap}>
                <Ionicons name="lock-closed-outline" size={18} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  placeholderTextColor="#9CA3AF"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  editable={!loading}
                />
              </View>

              {!!error && (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle-outline" size={16} color="#EF4444" />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleEmailLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {isRegister ? 'Create Account' : 'Sign In'}
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.toggleBtn}
                onPress={() => { setIsRegister(!isRegister); setError(''); }}
              >
                <Text style={styles.toggleText}>
                  {isRegister
                    ? 'Already have an account? Sign in'
                    : "Don't have an account? Register"}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Toggle email form (web) */}
          {Platform.OS === 'web' && !showEmailForm && (
            <TouchableOpacity
              style={styles.emailToggleBtn}
              onPress={() => setShowEmailForm(true)}
            >
              <Ionicons name="mail-outline" size={18} color="#6B7280" />
              <Text style={styles.emailToggleText}>Use Email Instead</Text>
            </TouchableOpacity>
          )}

          {/* Back to Google (web) */}
          {Platform.OS === 'web' && showEmailForm && (
            <TouchableOpacity
              style={styles.toggleBtn}
              onPress={() => { setShowEmailForm(false); setError(''); }}
            >
              <Text style={styles.toggleText}>← Back to Google Sign-In</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 28,
    padding: 32,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.4,
    shadowRadius: 40,
    elevation: 10,
  },
  iconWrap: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: '#3B82F6',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5, shadowRadius: 16,
  },
  title: {
    fontSize: 26, fontWeight: '800', color: '#F1F5F9',
    fontFamily: 'Inter_700Bold', marginBottom: 6,
  },
  sub: {
    fontSize: 14, color: '#94A3B8',
    fontFamily: 'Inter_400Regular', marginBottom: 28,
  },
  googleBtn: {
    backgroundColor: '#fff',
    borderRadius: 14, paddingVertical: 14, paddingHorizontal: 24,
    width: '100%', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12, shadowRadius: 8, elevation: 3,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  googleText: {
    color: '#1a1a1a', fontSize: 15, fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  dividerRow: {
    flexDirection: 'row', alignItems: 'center', width: '100%',
    marginVertical: 18, gap: 10,
  },
  line: { flex: 1, height: 1, backgroundColor: '#334155' },
  orText: { color: '#64748B', fontSize: 13, fontFamily: 'Inter_400Regular' },
  form: { width: '100%', gap: 12 },
  formTitle: {
    fontSize: 18, fontWeight: '700', color: '#F1F5F9',
    fontFamily: 'Inter_700Bold', marginBottom: 4,
  },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#0F172A', borderRadius: 12,
    borderWidth: 1, borderColor: '#334155',
    paddingHorizontal: 14, height: 50,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: '#F1F5F9', fontSize: 15, fontFamily: 'Inter_400Regular' },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FEF2F2', borderRadius: 10,
    padding: 12, borderWidth: 1, borderColor: '#FCA5A5',
  },
  errorText: { color: '#DC2626', fontSize: 13, fontFamily: 'Inter_400Regular', flex: 1 },
  primaryBtn: {
    backgroundColor: '#3B82F6', borderRadius: 14,
    paddingVertical: 14, alignItems: 'center', marginTop: 4,
  },
  primaryBtnText: {
    color: '#fff', fontSize: 15, fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  toggleBtn: { alignItems: 'center', marginTop: 8 },
  toggleText: { color: '#64748B', fontSize: 13, fontFamily: 'Inter_400Regular' },
  emailToggleBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 10,
  },
  emailToggleText: { color: '#6B7280', fontSize: 14, fontFamily: 'Inter_400Regular' },
});
