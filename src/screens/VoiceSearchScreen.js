import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { api } from '../services/api';

const VoiceSearchScreen = ({ navigation }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('English (US)');
  const recordingRef = useRef(null);
  const languageMap = {
    'English (US)': 'en',
    'Spanish': 'es',
    'French': 'fr',
    'German': 'de',
  };

  const startRecording = async () => {
    try {
      // Request audio permissions
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Please grant microphone permission to use voice search',
          [{ text: 'OK' }]
        );
        return;
      }

      // Configure audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      // Start recording using preset (more reliable)
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      
      recordingRef.current = recording;
      setIsRecording(true);
      
      console.log('Recording started successfully');
      
      recording.setOnRecordingStatusUpdate((statusUpdate) => {
        if (statusUpdate.durationMillis % 1000 < 100) {
          console.log('Recording status:', {
            duration: Math.floor(statusUpdate.durationMillis / 1000) + 's',
            isRecording: statusUpdate.isRecording,
          });
        }
        
        if (statusUpdate.isDoneRecording && isRecording) {
          console.log('Recording stopped unexpectedly. Duration:', statusUpdate.durationMillis, 'ms');
          if (statusUpdate.durationMillis > 500) {
            console.log('Processing unexpected stop with audio...');
            setTimeout(() => {
              if (recordingRef.current === recording) {
                stopRecording();
              }
            }, 200);
          } else {
            console.log('Recording stopped too early');
            setIsRecording(false);
            recordingRef.current = null;
            Alert.alert('Recording Error', 'Recording stopped unexpectedly. Please try again.');
          }
        }
      });
    } catch (error) {
      console.error('Failed to start recording:', error);
      Alert.alert('Error', `Failed to start recording: ${error.message || 'Please try again.'}`);
      setIsRecording(false);
    }
  };

  const stopRecording = async () => {
    try {
      if (!recordingRef.current) {
        console.log('No recording to stop');
        setIsRecording(false);
        return;
      }
      
      console.log('Stopping recording...');
      const recording = recordingRef.current;
      setIsRecording(false);
      setIsTranscribing(true);
      
      try {
        const status = await recording.getStatusAsync();
        console.log('Recording status before stop:', {
          isRecording: status.isRecording,
          durationMillis: status.durationMillis,
        });
        
        if (!status.isRecording && status.durationMillis === 0) {
          console.log('Recording already stopped or never started');
          setIsTranscribing(false);
          recordingRef.current = null;
          return;
        }
      } catch (statusError) {
        console.log('Could not get recording status, continuing anyway:', statusError);
      }
      
      try {
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        console.log('Recording stopped. URI:', uri);
        
        if (!uri) {
          throw new Error('No recording URI available');
        }
        
        recordingRef.current = null;

        try {
          console.log('Starting transcription...');
          const languageCode = languageMap[selectedLanguage] || 'en';
          const result = await api.transcribeAudio(uri, languageCode);
          const transcribedText = result.text;

          console.log('Transcription result:', transcribedText);

          if (!transcribedText || !transcribedText.trim()) {
            Alert.alert('No Speech Detected', 'Could not detect any speech. Please try again.');
            setIsTranscribing(false);
            return;
          }

          console.log('Navigating to AI Tutor with text:', transcribedText);
          navigation.getParent()?.navigate('Ask', { 
            screen: 'AITutor',
            params: { voiceText: transcribedText }
          });
        } catch (error) {
          console.error('Transcription error:', error);
          Alert.alert(
            'Transcription Failed',
            error.message || 'Failed to transcribe audio. Please try again.',
            [{ text: 'OK', onPress: () => setIsTranscribing(false) }]
          );
          setIsTranscribing(false);
        }
      } catch (stopError) {
        console.error('Error stopping recording:', stopError);
        throw stopError;
      }
    } catch (error) {
      console.error('Failed to stop recording:', error);
      Alert.alert('Error', `Failed to stop recording: ${error.message || 'Please try again.'}`);
      setIsRecording(false);
      setIsTranscribing(false);
      recordingRef.current = null;
    }
  };

  const handleVoiceSearch = async () => {
    if (!isRecording) {
      await startRecording();
    } else {
      await stopRecording();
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

  const handleLanguageChange = () => {
    Alert.alert(
      'Select Language',
      'Choose your voice search language',
      [
        { text: 'English (US)', onPress: () => setSelectedLanguage('English (US)') },
        { text: 'Spanish', onPress: () => setSelectedLanguage('Spanish') },
        { text: 'French', onPress: () => setSelectedLanguage('French') },
        { text: 'German', onPress: () => setSelectedLanguage('German') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="close" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Voice Search</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.content}>
        <Text style={styles.instructionText}>Tap and ask it out loud</Text>
        
        <TouchableOpacity 
          style={[
            styles.voiceButton,
            isRecording && styles.voiceButtonRecording,
            (isTranscribing) && styles.voiceButtonTranscribing
          ]}
          onPress={handleVoiceSearch}
          disabled={isTranscribing}
        >
          {isTranscribing ? (
            <ActivityIndicator size="large" color="#6366F1" />
          ) : (
            <Ionicons 
              name={isRecording ? "stop" : "mic"} 
              size={40} 
              color={isRecording ? "#EF4444" : "#6366F1"} 
            />
          )}
        </TouchableOpacity>
        
        {isRecording && (
          <Text style={styles.recordingText}>Recording... Tap to stop</Text>
        )}
        
        {isTranscribing && (
          <Text style={styles.transcribingText}>Transcribing your voice...</Text>
        )}

        <View style={styles.languageSection}>
          <Text style={styles.languageLabel}>Voice search language</Text>
          <TouchableOpacity 
            style={styles.languageSelector}
            onPress={handleLanguageChange}
          >
            <Text style={styles.languageText}>{selectedLanguage}</Text>
            <Ionicons name="chevron-down" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>
      </View>

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  headerSpacer: {
    width: 24,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  instructionText: {
    fontSize: 18,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 60,
    fontWeight: '500',
  },
  voiceButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F3F4F6',
    borderWidth: 3,
    borderColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 60,
    shadowColor: '#6366F1',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  voiceButtonRecording: {
    backgroundColor: '#FEF2F2',
    borderColor: '#EF4444',
    shadowColor: '#EF4444',
  },
  voiceButtonTranscribing: {
    opacity: 0.7,
  },
  recordingText: {
    fontSize: 16,
    color: '#EF4444',
    fontWeight: '600',
    marginTop: 20,
    textAlign: 'center',
  },
  transcribingText: {
    fontSize: 16,
    color: '#6366F1',
    fontWeight: '600',
    marginTop: 20,
    textAlign: 'center',
  },
  languageSection: {
    alignItems: 'center',
  },
  languageLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 12,
    fontWeight: '500',
  },
  languageSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 8,
  },
  languageText: {
    fontSize: 16,
    color: '#111827',
    fontWeight: '500',
  },
});

export default VoiceSearchScreen;
