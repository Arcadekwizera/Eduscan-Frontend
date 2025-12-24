import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { formatAuthError } from '../utils/errorHandler';

const AskQuestionScreen = ({ navigation }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [question, setQuestion] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [userPoints, setUserPoints] = useState(null);
  const [isLoadingPoints, setIsLoadingPoints] = useState(true);

  const subjects = [
    'Mathematics', 'Biology', 'Chemistry', 'Physics', 
    'History', 'English', 'Geography', 'Computer Science'
  ];

  const grades = [
    'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 
    'Grade 10', 'Grade 11', 'Grade 12', 'College'
  ];

  useEffect(() => {
    loadUserPoints();
  }, []);

  const loadUserPoints = async () => {
    try {
      const profile = await api.getProfile();
      setUserPoints(profile.points || 0);
    } catch (error) {
      console.error('Error loading user points:', error);
      setUserPoints(0);
    } finally {
      setIsLoadingPoints(false);
    }
  };

  const handleNext = () => {
    if (currentStep === 1 && question.trim()) {
      setCurrentStep(2);
    } else if (currentStep === 2 && selectedSubject && selectedGrade) {
      handleSubmit();
    }
  };

  const handleSubmit = async () => {
    try {
      await api.createQuestion({
        title: question,
        content: question,
        subject: selectedSubject,
        grade: selectedGrade,
        additionalDetails: additionalDetails
      });
      
      // Refresh points after posting
      await loadUserPoints();
      
      Alert.alert(
        'Posted!',
        'Your question is now live! (-5 points)',
        [
          {
            text: 'OK',
            onPress: () => {
              setQuestion('');
              setSelectedSubject('');
              setSelectedGrade('');
              setAdditionalDetails('');
              setCurrentStep(1);
              // Navigate to Community tab to see the question
              navigation.getParent()?.navigate('Community');
            }
          }
        ]
      );
    } catch (error) {
      console.error('submit question error:', error);
      
      // Extract error message from response
      let errorMessage = 'Couldn\'t post question. Please try again.';
      if (error.message) {
        errorMessage = error.message;
      } else if (error.error) {
        errorMessage = error.error;
      } else if (typeof error === 'string') {
        errorMessage = error;
      }
      
      errorMessage = formatAuthError({ message: errorMessage });
      
      Alert.alert(
        'Error',
        errorMessage,
        [{ text: 'OK' }]
      );
    }
  };

  const renderStep1 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>What's your question?</Text>
      {userPoints !== null && userPoints < 5 && (
        <View style={styles.warningBanner}>
          <Ionicons name="warning" size={20} color="#F59E0B" />
          <Text style={styles.warningText}>
            You need at least 5 points to ask a question. You currently have {userPoints} {userPoints === 1 ? 'point' : 'points'}. Answer questions to earn points!
          </Text>
        </View>
      )}
      <TextInput
        style={styles.questionInput}
        placeholder="What's your question?"
        placeholderTextColor="#9CA3AF"
        value={question}
        onChangeText={setQuestion}
        multiline
        numberOfLines={6}
        textAlignVertical="top"
        editable={userPoints === null || userPoints >= 5}
      />
      <Text style={styles.characterCount}>{question.length}/500</Text>
      
      <Text style={styles.detailsLabel}>Additional details (optional)</Text>
      <TextInput
        style={styles.detailsInput}
        placeholder="Any extra details..."
        placeholderTextColor="#9CA3AF"
        value={additionalDetails}
        onChangeText={setAdditionalDetails}
        multiline
        numberOfLines={3}
        textAlignVertical="top"
      />
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Select subject and grade</Text>
      
      <Text style={styles.sectionLabel}>Subject</Text>
      <View style={styles.optionsGrid}>
        {subjects.map((subject, index) => (
          <TouchableOpacity
            key={index}
            style={[
              styles.optionButton,
              selectedSubject === subject && styles.selectedOption
            ]}
            onPress={() => setSelectedSubject(subject)}
          >
            <Text style={[
              styles.optionText,
              selectedSubject === subject && styles.selectedOptionText
            ]}>
              {subject}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionLabel}>Grade Level</Text>
      <View style={styles.optionsGrid}>
        {grades.map((grade, index) => (
          <TouchableOpacity
            key={index}
            style={[
              styles.optionButton,
              selectedGrade === grade && styles.selectedOption
            ]}
            onPress={() => setSelectedGrade(grade)}
          >
            <Text style={[
              styles.optionText,
              selectedGrade === grade && styles.selectedOptionText
            ]}>
              {grade}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Ask Question</Text>
          {!isLoadingPoints && userPoints !== null && (
            <Text style={styles.pointsText}>
              {userPoints} {userPoints === 1 ? 'point' : 'points'} • Need 5 to ask
            </Text>
          )}
        </View>
        <TouchableOpacity 
          onPress={handleNext}
          disabled={
            (currentStep === 1 && !question.trim()) ||
            (currentStep === 2 && (!selectedSubject || !selectedGrade)) ||
            (userPoints !== null && userPoints < 5)
          }
        >
          <Text style={[
            styles.nextButton,
            ((currentStep === 1 && !question.trim()) ||
             (currentStep === 2 && (!selectedSubject || !selectedGrade)) ||
             (userPoints !== null && userPoints < 5)) && styles.nextButtonDisabled
          ]}>
            {currentStep === 1 ? 'Next' : 'Post'}
          </Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView 
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView 
          style={styles.content} 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {currentStep === 1 ? renderStep1() : renderStep2()}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  pointsText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  nextButton: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6366F1',
  },
  nextButtonDisabled: {
    color: '#9CA3AF',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  stepContainer: {
    paddingVertical: 24,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 24,
  },
  questionInput: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    color: '#111827',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    minHeight: 120,
    marginBottom: 8,
  },
  characterCount: {
    textAlign: 'right',
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 24,
  },
  detailsLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  detailsInput: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    fontSize: 14,
    color: '#111827',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    minHeight: 80,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 16,
    marginTop: 24,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  optionButton: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    minWidth: '45%',
  },
  selectedOption: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  optionText: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '500',
    textAlign: 'center',
  },
  selectedOptionText: {
    color: '#fff',
    fontWeight: '600',
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  warningText: {
    flex: 1,
    fontSize: 14,
    color: '#92400E',
    lineHeight: 20,
  },
});

export default AskQuestionScreen;
