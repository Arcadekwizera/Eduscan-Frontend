import React, { useState, useRef, useEffect } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { 
  View, 
  Text, 
  StyleSheet, 
  SafeAreaView, 
  TouchableOpacity, 
  TextInput, 
  FlatList, 
  KeyboardAvoidingView, 
  Platform, 
  Keyboard, 
  Alert,
  Image,
  Modal,
  ActivityIndicator,
  Dimensions
} from 'react-native';
import { normalizeFont, scale, verticalScale } from '../utils/responsive';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Speech from 'expo-speech';
import * as FileSystem from 'expo-file-system/legacy';
import { Audio } from 'expo-av';
import { api } from '../services/api';
import { formatAuthError } from '../utils/errorHandler';

const AITutorScreen = ({ navigation, route }) => {
  const [messages, setMessages] = useState([
    { id: '1', text: 'Hey! What do you need help with?', from: 'bot' }
  ]);
  const [text, setText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [extractedText, setExtractedText] = useState('');
  const [isExtractingText, setIsExtractingText] = useState(false);
  const recordingRef = useRef(null);

  useFocusEffect(
    React.useCallback(() => {
      if (route?.params?.imageUri) {
        setSelectedImage({ uri: route.params.imageUri });
        navigation.setParams({ imageUri: undefined });
      }
      
      if (route?.params?.voiceText) {
        const voiceText = route.params.voiceText;
        setText(voiceText);
        navigation.setParams({ voiceText: undefined });
        setTimeout(() => {
          textInputRef.current?.focus();
        }, 100);
      }
    }, [route?.params?.imageUri, route?.params?.voiceText])
  );

  const handleSend = async () => {
    if (!text.trim() && !selectedImage) return;
    
    const userMessage = text.trim();
    
    const messageData = {
      id: Date.now().toString(),
      from: 'user',
    };
    
    if (userMessage) {
      messageData.text = userMessage;
    }
    
    if (selectedImage) {
      messageData.image = selectedImage.uri;
      messageData.type = 'image';
    }
    
    const newMsg = messageData;
    setMessages((m) => [...m, newMsg]);
    
    const imageUri = selectedImage?.uri || null;
    setSelectedImage(null);
    setExtractedText('');
    setText('');
    setTimeout(() => scrollToBottom(), 100);
    
    await getAIResponse(userMessage || '', imageUri);
  };

  const scrollToBottom = () => {
    if (listRef.current) {
      try {
        listRef.current.scrollToEnd({ animated: true });
      } catch (e) {}
    }
  };

  const renderItem = ({ item }) => {
    return (
      <View style={[styles.messageRow, item.from === 'user' ? styles.messageUser : styles.messageBot]}>
        {item.image && (
          <Image source={{ uri: item.image }} style={styles.messageImage} />
        )}
        <Text style={item.from === 'user' ? styles.messageUserText : styles.messageBotText}>
          {item.text}
        </Text>
      </View>
    );
  };

  const listRef = useRef(null);
  const textInputRef = useRef(null);

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      setIsKeyboardVisible(true);
      setTimeout(() => scrollToBottom(), 100);
    });

    const keyboardDidHideListener = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
      setIsKeyboardVisible(false);
    });

    return () => {
      keyboardDidShowListener?.remove();
      keyboardDidHideListener?.remove();
    };
  }, []);

  const requestCameraPermission = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Need Camera Access', 'We need camera permission to take photos');
      return false;
    }
    return true;
  };

  const requestMediaLibraryPermission = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Need Photo Access', 'We need photo library permission to select images');
      return false;
    }
    return true;
  };

  const handleImagePicker = async (source = 'camera') => {
    try {
      let result;
      
      if (source === 'camera') {
        const hasPermission = await requestCameraPermission();
        if (!hasPermission) return;
        
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.7,
          base64: false,
        });
      } else {
        const hasPermission = await requestMediaLibraryPermission();
        if (!hasPermission) return;
        
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [4, 3],
          quality: 0.7,
          base64: false,
        });
      }

      if (!result.canceled && result.assets[0]) {
        const image = result.assets[0];
        setSelectedImage(image);
        setShowImagePreview(false);
        setExtractedText('');
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert('Oops', 'Couldn\'t access image. Try again?');
    }
  };

  const extractTextFromImage = async (imageUri) => {
    setIsExtractingText(true);
    try {
      const base64 = await FileSystem.readAsStringAsync(imageUri, {
        encoding: 'base64',
      });
      
      const base64SizeMB = (base64.length * 3) / 4 / 1024 / 1024;
      
      if (base64SizeMB > 5) {
        Alert.alert(
          'Image Too Large',
          `Image size is ${base64SizeMB.toFixed(1)}MB. Please select a smaller image (under 4MB).`,
          [{ text: 'OK' }]
        );
        setIsExtractingText(false);
        return;
      }
      
      let imageType = 'jpeg';
      if (imageUri.includes('.png')) {
        imageType = 'png';
      } else if (imageUri.includes('.jpg') || imageUri.includes('.jpeg')) {
        imageType = 'jpeg';
      }
      
      const imageData = `data:image/${imageType};base64,${base64}`;
      
      const response = await api.extractTextFromImage(imageData);
      
      if (response.text && response.text.trim()) {
        const extracted = response.text.trim();
        setExtractedText(extracted);
        setText(extracted);
        setShowImagePreview(false);
      } else {
        setExtractedText('');
        setShowImagePreview(false);
        Alert.alert('No Text Found', 'Could not extract any text from this image. You can still ask questions about the image.');
      }
    } catch (error) {
      console.error('OCR error:', error);
      setExtractedText('');
      Alert.alert(
        'OCR Failed', 
        error.message || 'Could not extract text from image. You can still send the image with a manual question.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsExtractingText(false);
    }
  };

  const handleCameraPress = () => {
    handleImagePicker('camera');
  };

  const handleGalleryPress = () => {
    handleImagePicker('gallery');
  };

  const handleImageSend = async () => {
    if (selectedImage) {
      const messageText = text.trim() || extractedText.trim() || 'What\'s in this image?';
      
      const imageMessage = {
        id: Date.now().toString(),
        text: messageText,
        from: 'user',
        image: selectedImage.uri,
        type: 'image',
        extractedText: extractedText.trim() || null
      };
      
      setMessages((m) => [...m, imageMessage]);
      const imageUri = selectedImage.uri;
      setSelectedImage(null);
      setShowImagePreview(false);
      setExtractedText('');
      setText('');
      
      await getAIResponse(messageText, imageUri);
    }
  };

  const startVoiceRecording = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Please grant microphone permission to use voice input',
          [{ text: 'OK' }]
        );
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      
      recordingRef.current = recording;
      setIsListening(true);
    } catch (error) {
      console.error('Failed to start recording:', error);
      Alert.alert('Error', `Failed to start recording: ${error.message || 'Please try again.'}`);
      setIsListening(false);
    }
  };

  const stopVoiceRecording = async () => {
    try {
      if (!recordingRef.current) {
        setIsListening(false);
        return;
      }
      
      const recording = recordingRef.current;
      setIsListening(false);
      setIsTranscribing(true);
      
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      
      if (!uri) {
        throw new Error('No recording URI available');
      }
      
      recordingRef.current = null;

      try {
        const result = await api.transcribeAudio(uri, 'en');
        const transcribedText = result.text;

        if (!transcribedText || !transcribedText.trim()) {
          Alert.alert('No Speech Detected', 'Could not detect any speech. Please try again.');
          setIsTranscribing(false);
          return;
        }

        setText(transcribedText);
        textInputRef.current?.focus();
        setIsTranscribing(false);
      } catch (error) {
        console.error('Transcription error:', error);
        Alert.alert(
          'Transcription Failed',
          error.message || 'Failed to transcribe audio. Please try again.',
          [{ text: 'OK', onPress: () => setIsTranscribing(false) }]
        );
        setIsTranscribing(false);
      }
    } catch (error) {
      console.error('Failed to stop recording:', error);
      Alert.alert('Error', `Failed to stop recording: ${error.message || 'Please try again.'}`);
      setIsListening(false);
      setIsTranscribing(false);
      recordingRef.current = null;
    }
  };

  const handleVoiceRecording = () => {
    if (!isListening) {
      startVoiceRecording();
    } else {
      stopVoiceRecording();
    }
  };

  useEffect(() => {
    return () => {
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync().catch(console.error);
        recordingRef.current = null;
      }
    };
  }, []);

  const speakText = (text) => {
    Speech.speak(text, {
      language: 'en',
      pitch: 1.0,
      rate: 0.8,
    });
  };

  const getAIResponse = async (message, imageUri = null) => {
    setIsTyping(true);
    
    try {
      const conversationHistory = messages
        .filter(msg => msg.id !== '1')
        .map(msg => ({
          role: msg.from === 'user' ? 'user' : 'assistant',
          content: msg.text || (msg.image ? 'Sent an image' : '')
        }))
        .slice(-10);
      
      const response = await api.chat(message, imageUri, conversationHistory);
      
      const botResponse = response.response || response.message || response.text || response;
      const botMessage = { 
        id: Date.now().toString(), 
        text: typeof botResponse === 'string' ? botResponse : JSON.stringify(botResponse), 
        from: 'bot' 
      };
      setMessages((m) => [...m, botMessage]);
      setTimeout(() => scrollToBottom(), 100);
    } catch (error) {
      console.error('chat error:', error);
      const errorMessage = { 
        id: Date.now().toString(), 
        text: 'Hmm, something went wrong. Try again?', 
        from: 'bot' 
      };
      setMessages((m) => [...m, errorMessage]);
      const errorMsg = formatAuthError(error);
      Alert.alert(
        'Error',
        errorMsg || 'Couldn\'t get response. Check your connection.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={0}>
        <View style={{ flex: 1 }}>
          <View style={styles.headerCard}>
            <Text style={styles.headerTitle}>AI Tutor</Text>
          </View>

          <FlatList
            ref={listRef}
            data={messages}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.messagesList}
            style={{ flex: 1 }}
            inverted={false}
            showsVerticalScrollIndicator={true}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => {
              setTimeout(() => scrollToBottom(), 100);
            }}
          />

          {isTyping && (
            <View style={styles.typingIndicatorContainer}>
              <View style={styles.typingIndicator}>
                <Text style={styles.typingDots}>...</Text>
              </View>
            </View>
          )}

          <View style={styles.inputRow}>
            {selectedImage && (
              <View style={styles.imagePreviewContainer}>
                <View style={styles.imagePreviewWrapper}>
                  <Image source={{ uri: selectedImage.uri }} style={styles.imagePreviewThumbnail} />
                  <TouchableOpacity 
                    style={styles.removeImageButton}
                    onPress={() => {
                      setSelectedImage(null);
                      setExtractedText('');
                    }}
                  >
                    <Ionicons name="close-circle" size={20} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            )}
            <View style={styles.inputRowInner}>
              <View style={styles.inputWrap}>
                <TextInput
                  ref={textInputRef}
                  placeholder={selectedImage ? "Ask a question about this image..." : "Type a message..."}
                  value={text}
                  onChangeText={setText}
                  onFocus={scrollToBottom}
                  style={styles.textInput}
                  multiline
                  maxLength={500}
                  scrollEnabled={true}
                  textAlignVertical="top"
                />
                <TouchableOpacity 
                  style={styles.iconButton}
                  onPress={handleCameraPress}
                >
                  <Ionicons name="camera" size={18} color="#6B7280" />
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.iconButton}
                  onPress={handleGalleryPress}
                >
                  <Ionicons name="image" size={18} color="#6B7280" />
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.iconButton, isListening && styles.listeningButton]}
                  onPress={handleVoiceRecording}
                  disabled={isTranscribing}
                >
                  {isTranscribing ? (
                    <ActivityIndicator size="small" color="#6366F1" />
                  ) : (
                    <Ionicons 
                      name={isListening ? "stop" : "mic"} 
                      size={18} 
                      color={isListening ? "#EF4444" : "#6B7280"} 
                    />
                  )}
                </TouchableOpacity>
              </View>
              <TouchableOpacity 
                style={[styles.sendButton, (!text.trim() && !selectedImage) && styles.sendButtonDisabled]} 
                onPress={handleSend}
                disabled={!text.trim() && !selectedImage}
              >
                <Ionicons name="send" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={showImagePreview}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowImagePreview(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Preview Image</Text>
              <TouchableOpacity 
                onPress={() => setShowImagePreview(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            
            {selectedImage && (
              <>
                <Image source={{ uri: selectedImage.uri }} style={styles.previewImage} />
                {isExtractingText && (
                  <View style={styles.extractingOverlay}>
                    <ActivityIndicator size="large" color="#2563EB" />
                    <Text style={styles.extractingText}>Extracting text from image...</Text>
                  </View>
                )}
                {extractedText && !isExtractingText && (
                  <View style={styles.extractedTextContainer}>
                    <Text style={styles.extractedTextLabel}>Extracted Text:</Text>
                    <Text style={styles.extractedText}>{extractedText}</Text>
                  </View>
                )}
              </>
            )}
            
            <View style={styles.modalActions}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => {
                  setShowImagePreview(false);
                  if (!isExtractingText && extractedText) {
                  } else {
                    setExtractedText('');
                    setText('');
                  }
                  setSelectedImage(null);
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.sendImageButton, isExtractingText && styles.sendImageButtonDisabled]}
                onPress={handleImageSend}
                disabled={isExtractingText}
              >
                <Ionicons name="send" size={20} color="#FFFFFF" />
                <Text style={styles.sendImageButtonText}>
                  {isExtractingText ? 'Extracting...' : 'Send'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#FFFFFF' 
  },
  headerCard: {
    width: '100%',
    paddingHorizontal: 20,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { 
    fontSize: 20, 
    fontWeight: 'bold',
    color: '#111827',
  },
  messagesList: { 
    paddingHorizontal: 16, 
    paddingTop: 20, 
    paddingBottom: 100,
    flexGrow: 1,
  },
  messageRow: { 
    marginVertical: 4,
    alignSelf: 'flex-start',
    maxWidth: '80%',
  },
  messageBot: { 
    alignSelf: 'flex-start', 
    backgroundColor: '#F3F4F6', 
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  messageUser: { 
    alignSelf: 'flex-end', 
    backgroundColor: '#2563EB', 
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  messageBotText: { 
    color: '#000000', 
    fontSize: 16,
    lineHeight: 20,
  },
  messageUserText: { 
    color: '#FFFFFF', 
    fontSize: 16,
    lineHeight: 20,
  },
  messageImage: {
    width: 200,
    height: 150,
    borderRadius: 8,
    marginBottom: 8,
  },
  typingIndicatorContainer: {
    position: 'absolute',
    left: 16,
    bottom: 80,
    zIndex: 1,
  },
  typingIndicator: {
    backgroundColor: '#F3F4F6',
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignSelf: 'flex-start',
  },
  typingDots: {
    color: '#6B7280',
    fontSize: 16,
    fontWeight: 'bold',
  },
  inputRow: { 
    position: 'absolute', 
    left: 0, 
    right: 0, 
    bottom: 0, 
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  inputRowInner: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  inputWrap: { 
    flex: 1, 
    flexDirection: 'row', 
    alignItems: 'flex-start', 
    backgroundColor: '#F3F4F6', 
    paddingHorizontal: 16, 
    paddingVertical: 8, 
    borderRadius: 24,
    marginRight: 12,
    minHeight: 44,
    maxHeight: 120,
  },
  textInput: { 
    flex: 1, 
    fontSize: 16,
    color: '#000000',
    paddingRight: 8,
    paddingVertical: 8,
    paddingLeft: 0,
    maxHeight: 104,
    minHeight: 28,
  },
  iconButton: { 
    padding: 8,
    marginLeft: 4,
    alignSelf: 'center',
  },
  listeningButton: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderRadius: 16,
  },
  sendButton: { 
    backgroundColor: '#2563EB', 
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    alignItems: 'center', 
    justifyContent: 'center',
    position: 'relative',
  },
  sendButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  imagePreviewContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#F3F4F6',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  imagePreviewWrapper: {
    alignSelf: 'flex-start',
    position: 'relative',
  },
  imagePreviewThumbnail: {
    width: 60,
    height: 60,
    borderRadius: 8,
  },
  removeImageButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    padding: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    height: '80%',
    backgroundColor: '#000000',
    borderRadius: 16,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#1A1A1A',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  closeButton: {
    padding: 8,
  },
  previewImage: {
    flex: 1,
    width: '100%',
    resizeMode: 'contain',
  },
  modalActions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#1A1A1A',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#374151',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  sendImageButton: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sendImageButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  sendImageButtonDisabled: {
    opacity: 0.5,
  },
  extractingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  extractingText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '500',
  },
  extractedTextContainer: {
    position: 'absolute',
    bottom: 80,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    padding: 16,
    maxHeight: 150,
  },
  extractedTextLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  extractedText: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 20,
  },
});

export default AITutorScreen;
