import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { formatAuthError } from '../utils/errorHandler';
import AsyncStorage from '@react-native-async-storage/async-storage';

const MyQuestionsScreen = ({ navigation, route }) => {
  const { userId: targetUserId } = route?.params || {};
  const [questions, setQuestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState(null);

  useEffect(() => {
    loadUserQuestions();
  }, [targetUserId]);

  // Refresh questions when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadUserQuestions();
    }, [targetUserId])
  );

  const loadUserQuestions = async () => {
    try {
      let userId = targetUserId;
      
      // If no targetUserId provided, get current user ID from profile
      if (!userId) {
        const profile = await api.getProfile();
        userId = profile.id || profile._id || profile.userId;
      }
      
      setCurrentUserId(userId);

      // Get all questions and filter by user
      const allQuestions = await api.getQuestions();
      
      // Filter questions by user
      const userQuestions = Array.isArray(allQuestions) 
        ? allQuestions.filter(q => {
            const questionUserId = q.userId || q.user?.id || q.user?._id || q.authorId;
            return questionUserId === userId;
          })
        : [];
      
      setQuestions(userQuestions);
    } catch (error) {
      console.error('Error loading user questions:', error);
      setQuestions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAskQuestion = () => {
    navigation.navigate('AskQuestion');
  };

  const handleQuestionPress = (question) => {
    navigation.navigate('QuestionDetail', { question });
  };

  const handleDeleteQuestion = (question, e) => {
    e?.stopPropagation(); // Prevent navigation when delete button is pressed
    
    Alert.alert(
      'Delete Question',
      'Are you sure you want to delete this question? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteQuestion(question.id);
              // Reload questions after deletion
              await loadUserQuestions();
              Alert.alert('Success', 'Question deleted successfully');
            } catch (error) {
              const errorMsg = formatAuthError(error) || 'Failed to delete question';
              Alert.alert('Error', errorMsg);
            }
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My questions</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
        </View>
      ) : questions.length === 0 ? (
        <View style={styles.emptyStateContainer}>
          {/* Illustration */}
          <View style={styles.illustrationContainer}>
            <View style={styles.listIcon}>
              <View style={styles.listLine}>
                <View style={styles.bulletPoint} />
                <View style={styles.line} />
              </View>
              <View style={styles.listLine}>
                <View style={styles.bulletPoint} />
                <View style={styles.line} />
              </View>
              <View style={styles.listLine}>
                <View style={styles.line} />
              </View>
            </View>
          </View>

          {/* Empty State Message */}
          <Text style={styles.emptyStateMessage}>
            You haven't asked any questions yet.
          </Text>

          {/* Ask Question Button */}
          <TouchableOpacity style={styles.askQuestionButton} onPress={handleAskQuestion}>
            <Ionicons name="document-text" size={20} color="#fff" />
            <Text style={styles.askQuestionText}>ASK QUESTION</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {questions.map((question) => (
            <TouchableOpacity
              key={question.id || question._id}
              style={styles.questionCard}
              onPress={() => handleQuestionPress(question)}
            >
              <View style={styles.questionHeader}>
                <Text style={styles.questionSubject}>{question.subject || 'General'}</Text>
                <View style={styles.questionHeaderRight}>
                  <Text style={styles.questionDate}>
                    {question.createdAt 
                      ? new Date(question.createdAt).toLocaleDateString()
                      : 'Recently'}
                  </Text>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={(e) => handleDeleteQuestion(question, e)}
                  >
                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
              <Text style={styles.questionTitle} numberOfLines={2}>
                {question.title || question.question || 'Untitled Question'}
              </Text>
              {question.answers && Array.isArray(question.answers) && (
                <Text style={styles.answerCount}>
                  {question.answers.length} {question.answers.length === 1 ? 'answer' : 'answers'}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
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
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  illustrationContainer: {
    marginBottom: 40,
  },
  listIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  listLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  bulletPoint: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#6B7280',
    marginRight: 12,
  },
  line: {
    width: 60,
    height: 3,
    backgroundColor: '#6B7280',
    borderRadius: 2,
  },
  emptyStateMessage: {
    fontSize: 18,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 40,
    lineHeight: 24,
  },
  askQuestionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6366F1',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#6366F1',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  askQuestionText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  questionCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  questionHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  deleteButton: {
    padding: 4,
  },
  questionSubject: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6366F1',
  },
  questionDate: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  questionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
    lineHeight: 22,
  },
  answerCount: {
    fontSize: 14,
    color: '#6B7280',
  },
});

export default MyQuestionsScreen;



