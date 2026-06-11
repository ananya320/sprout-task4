import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Image,
  Animated, Dimensions, Alert, ActivityIndicator
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';

const { width } = Dimensions.get('window');

const GEMINI_API_KEY = 'YOUR_GEMINI_API_KEY';

const HUNT_ITEMS = [
  { id: 1, name: 'Flower', emoji: '🌸', hint: 'Find something that blooms!', color: '#FF6B9D' },
  { id: 2, name: 'Book', emoji: '📚', hint: 'Find something you can read!', color: '#4ECDC4' },
  { id: 3, name: 'Chair', emoji: '🪑', hint: 'Find something to sit on!', color: '#45B7D1' },
  { id: 4, name: 'Cup', emoji: '☕', hint: 'Find something to drink from!', color: '#96CEB4' },
  { id: 5, name: 'Shoe', emoji: '👟', hint: 'Find something you wear on feet!', color: '#FFEAA7' },
];

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [screen, setScreen] = useState('home');
  const [currentItemIndex, setCurrentItemIndex] = useState(0);
  const [foundItems, setFoundItems] = useState<any[]>([]);
  const [capturedImage, setCapturedImage] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [resultText, setResultText] = useState('');
  const [isCorrect, setIsCorrect] = useState(false);
  const cameraRef = useRef<any>(null);
  const bounceAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, [screen]);

  useEffect(() => {
    if (screen === 'hunt') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(bounceAnim, { toValue: 1.15, duration: 400, useNativeDriver: true }),
          Animated.timing(bounceAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        ])
      ).start();
    }
  }, [screen, currentItemIndex]);

  async function takePicture() {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.5 });
      setCapturedImage(photo);
      setScreen('result');
      analyzeImage(photo.base64);
    } catch (e) {
      Alert.alert('Oops!', 'Could not take picture. Try again!');
    }
  }

  async function pickFromGallery() {
    const result = await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.5 });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setCapturedImage(asset);
      setScreen('result');
      analyzeImage(asset.base64 ?? '');
    }
  }

  async function analyzeImage(base64Data: string) {
    setLoading(true);
    setResultText('');
    const currentItem = HUNT_ITEMS[currentItemIndex];
    try {
      const url = `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash-latest:generateContent?key=${GEMINI_API_KEY}`;
      const body = {
        contents: [{
          parts: [
            {
              text: `Look at this image. Does it contain a ${currentItem.name}? Reply with exactly this format:\nMATCH: YES or NO\nFUN_FACT: one fun sentence for a 4 year old child about what you see`
            },
            {
              inline_data: {
                mime_type: 'image/jpeg',
                data: base64Data
              }
            }
          ]
        }]
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const json = await response.json();
      console.log('STATUS:', response.status);
      console.log('RESPONSE:', JSON.stringify(json));

      if (json.error) {
        console.log('API ERROR:', json.error.message);
        setResultText('API error: ' + json.error.message);
        setIsCorrect(false);
        setLoading(false);
        return;
      }

      if (!json.candidates || json.candidates.length === 0) {
        setResultText('No response from AI. Try again!');
        setIsCorrect(false);
        setLoading(false);
        return;
      }

      const text = json.candidates[0].content.parts[0].text;
      console.log('TEXT:', text);

      const matchResult = text.match(/MATCH:\s*(YES|NO)/i);
      const funFact = text.match(/FUN_FACT:\s*(.+)/);
      const matched = matchResult ? matchResult[1].toUpperCase() === 'YES' : false;
      const fact = funFact ? funFact[1].trim() : 'Wow great photo!';

      setResultText(fact);
      setIsCorrect(matched);
      if (matched) setFoundItems((prev: any[]) => [...prev, currentItem]);

    } catch (error: any) {
      console.log('CATCH ERROR:', error.message);
      setResultText('Connection error: ' + error.message);
      setIsCorrect(false);
    }
    setLoading(false);
  }

  function nextItem() {
    const next = currentItemIndex + 1;
    if (next >= HUNT_ITEMS.length) {
      setScreen('reward');
    } else {
      setCurrentItemIndex(next);
      setCapturedImage(null);
      setResultText('');
      setScreen('hunt');
    }
  }

  function resetGame() {
    setCurrentItemIndex(0);
    setFoundItems([]);
    setCapturedImage(null);
    setResultText('');
    setIsCorrect(false);
    setScreen('home');
  }

  if (screen === 'home') {
    return (
      <View style={styles.container}>
        <Animated.View style={[styles.centerContent, { opacity: fadeAnim }]}>
          <Text style={styles.bigEmoji}>🌱</Text>
          <Text style={styles.title}>Sprout Explorer!</Text>
          <Text style={styles.subtitle}>Find things around your home{'\n'}and learn about them! 🔍</Text>
          <View style={styles.previewRow}>
            {HUNT_ITEMS.map(item => (
              <Text key={item.id} style={styles.previewEmoji}>{item.emoji}</Text>
            ))}
          </View>
          <Text style={styles.previewLabel}>Find all {HUNT_ITEMS.length} things!</Text>
          <TouchableOpacity style={styles.bigButton} onPress={() => setScreen('hunt')}>
            <Text style={styles.bigButtonText}>🚀 Let's Go!</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    );
  }

  if (screen === 'hunt') {
    const currentItem = HUNT_ITEMS[currentItemIndex];
    if (!permission?.granted) {
      return (
        <View style={styles.container}>
          <Text style={styles.subtitle}>We need camera permission! 📸</Text>
          <TouchableOpacity style={styles.bigButton} onPress={requestPermission}>
            <Text style={styles.bigButtonText}>Allow Camera</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        <View style={styles.progressBar}>
          {HUNT_ITEMS.map((item, i) => (
            <View key={item.id} style={[
              styles.progressDot,
              i < currentItemIndex && styles.progressDotDone,
              i === currentItemIndex && styles.progressDotActive
            ]}>
              <Text style={{ fontSize: 10 }}>{i < currentItemIndex ? '✓' : item.emoji}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.huntNumber}>Item {currentItemIndex + 1} of {HUNT_ITEMS.length}</Text>
        <Animated.Text style={[styles.huntEmoji, { transform: [{ scale: bounceAnim }] }]}>
          {currentItem.emoji}
        </Animated.Text>
        <Text style={styles.huntName}>Find a {currentItem.name}!</Text>
        <View style={[styles.hintBox, { backgroundColor: currentItem.color + '33', borderColor: currentItem.color }]}>
          <Text style={styles.hintText}>💡 {currentItem.hint}</Text>
        </View>
        <TouchableOpacity style={[styles.bigButton, { backgroundColor: currentItem.color }]} onPress={() => setScreen('camera')}>
          <Text style={styles.bigButtonText}>📸 Take Photo!</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={pickFromGallery}>
          <Text style={styles.secondaryButtonText}>🖼️ Pick from Gallery</Text>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  if (screen === 'camera') {
    const currentItem = HUNT_ITEMS[currentItemIndex];
    return (
      <View style={{ flex: 1 }}>
        <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back">
          <View style={styles.cameraOverlay}>
            <Text style={styles.cameraHint}>Point at a {currentItem.name} {currentItem.emoji}</Text>
            <TouchableOpacity style={styles.captureButton} onPress={takePicture}>
              <View style={styles.captureButtonInner} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.backButton} onPress={() => setScreen('hunt')}>
              <Text style={styles.backButtonText}>← Back</Text>
            </TouchableOpacity>
          </View>
        </CameraView>
      </View>
    );
  }

  if (screen === 'result') {
    const currentItem = HUNT_ITEMS[currentItemIndex];
    return (
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        {capturedImage && (
          <Image source={{ uri: capturedImage.uri }} style={styles.resultImage} />
        )}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#4CAF50" />
            <Text style={styles.loadingText}>Sprout is looking... 🔍</Text>
          </View>
        ) : (
          <View style={styles.resultBox}>
            <Text style={styles.resultEmoji}>{isCorrect ? '🎉' : '🤔'}</Text>
            <Text style={styles.resultTitle}>{isCorrect ? 'You found it!' : 'Keep looking!'}</Text>
            <Text style={styles.resultFact}>{resultText}</Text>
            {isCorrect ? (
              <TouchableOpacity style={[styles.bigButton, { backgroundColor: '#4CAF50' }]} onPress={nextItem}>
                <Text style={styles.bigButtonText}>
                  {currentItemIndex + 1 >= HUNT_ITEMS.length ? '🏆 See Reward!' : '➡️ Next Item!'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[styles.bigButton, { backgroundColor: currentItem.color }]} onPress={() => setScreen('hunt')}>
                <Text style={styles.bigButtonText}>📸 Try Again!</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <Text style={styles.rewardTitle}>🏆 YOU DID IT! 🏆</Text>
      <Text style={{ fontSize: 60, marginVertical: 12 }}>🎊🌟🎊</Text>
      <Text style={styles.rewardSubtitle}>Amazing Explorer!</Text>
      <Text style={styles.rewardText}>You found all {HUNT_ITEMS.length} items!{'\n'}You are a Sprout SUPERSTAR! ⭐</Text>
      <View style={styles.foundRow}>
        {HUNT_ITEMS.map(item => (
          <Text key={item.id} style={{ fontSize: 36 }}>{item.emoji}</Text>
        ))}
      </View>
      <View style={styles.badgeBox}>
        <Text style={{ fontSize: 50 }}>🥇</Text>
        <Text style={styles.badgeText}>Explorer Badge Earned!</Text>
      </View>
      <TouchableOpacity style={[styles.bigButton, { backgroundColor: '#FF6B9D' }]} onPress={resetGame}>
        <Text style={styles.bigButtonText}>🔄 Play Again!</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFDE7', alignItems: 'center', justifyContent: 'center', padding: 20 },
  centerContent: { alignItems: 'center', width: '100%' },
  bigEmoji: { fontSize: 80, marginBottom: 8 },
  title: { fontSize: 34, fontWeight: '900', color: '#2E7D32', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 18, color: '#555', textAlign: 'center', marginBottom: 20, lineHeight: 26 },
  previewRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  previewEmoji: { fontSize: 32 },
  previewLabel: { fontSize: 16, color: '#888', marginBottom: 24 },
  bigButton: { backgroundColor: '#4CAF50', borderRadius: 30, paddingVertical: 16, paddingHorizontal: 40, marginTop: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 6 },
  bigButtonText: { color: 'white', fontSize: 22, fontWeight: '900', textAlign: 'center' },
  secondaryButton: { marginTop: 12, padding: 12 },
  secondaryButtonText: { fontSize: 16, color: '#888', textAlign: 'center' },
  progressBar: { flexDirection: 'row', gap: 8, marginBottom: 16, marginTop: 48 },
  progressDot: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E0E0E0', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#CCC' },
  progressDotDone: { backgroundColor: '#A5D6A7', borderColor: '#4CAF50' },
  progressDotActive: { backgroundColor: '#FFF9C4', borderColor: '#F9A825', borderWidth: 3 },
  huntNumber: { fontSize: 16, color: '#888', marginBottom: 8 },
  huntEmoji: { fontSize: 100, marginBottom: 8 },
  huntName: { fontSize: 30, fontWeight: '900', color: '#333', marginBottom: 12 },
  hintBox: { borderWidth: 2, borderRadius: 16, padding: 14, marginBottom: 20, width: '100%' },
  hintText: { fontSize: 16, color: '#555', textAlign: 'center' },
  cameraOverlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingVertical: 40 },
  cameraHint: { backgroundColor: 'rgba(0,0,0,0.6)', color: 'white', fontSize: 20, fontWeight: 'bold', padding: 12, borderRadius: 16, textAlign: 'center' },
  captureButton: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: 'rgba(255,255,255,0.7)' },
  captureButtonInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'white', borderWidth: 2, borderColor: '#DDD' },
  backButton: { backgroundColor: 'rgba(0,0,0,0.5)', padding: 10, borderRadius: 12 },
  backButtonText: { color: 'white', fontSize: 16 },
  resultImage: { width: width - 40, height: 220, borderRadius: 20, marginBottom: 16, marginTop: 48 },
  loadingBox: { alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 20, color: '#555' },
  resultBox: { alignItems: 'center', paddingHorizontal: 20 },
  resultEmoji: { fontSize: 64, marginBottom: 8 },
  resultTitle: { fontSize: 28, fontWeight: '900', color: '#333', marginBottom: 8 },
  resultFact: { fontSize: 17, color: '#555', textAlign: 'center', marginBottom: 20, lineHeight: 25 },
  rewardTitle: { fontSize: 32, fontWeight: '900', color: '#E65100', textAlign: 'center' },
  rewardSubtitle: { fontSize: 26, fontWeight: '800', color: '#2E7D32', marginTop: 8 },
  rewardText: { fontSize: 18, color: '#555', textAlign: 'center', marginVertical: 16, lineHeight: 28 },
  foundRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  badgeBox: { backgroundColor: '#FFF9C4', borderWidth: 3, borderColor: '#F9A825', borderRadius: 20, padding: 20, alignItems: 'center', marginBottom: 16 },
  badgeText: { fontSize: 18, fontWeight: '800', color: '#E65100', marginTop: 4 },
});