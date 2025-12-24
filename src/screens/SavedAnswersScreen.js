import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { formatAuthError } from '../utils/errorHandler';

const SavedAnswersScreen = ({ navigation, route }) => {
  const { userId: targetUserId } = route?.params || {};
  const [savedAnswers, setSavedAnswers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadSavedAnswers();
  }, [targetUserId]);

  const loadSavedAnswers = async () => {
    setIsLoading(true);
    try {
      // If viewing another user's profile, we can't show their saved answers
      // (saved answers are private). Show empty state instead.
      if (targetUserId) {
        setSavedAnswers([]);
        return;
      }
      
      const data = await api.getSavedAnswers();
      setSavedAnswers(data || []);
    } catch (error) {
      console.error('Error loading saved answers:', error);
      const errorMsg = formatAuthError(error) || 'Failed to load saved answers';
      Alert.alert('Error', errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnsave = async (questionId, answerId) => {
    try {
      await api.unsaveAnswer(questionId, answerId);
      setSavedAnswers(savedAnswers.filter(sa => sa.answer.id !== answerId));
    } catch (error) {
      const errorMsg = formatAuthError(error) || 'Failed to unsave answer';
      Alert.alert('Error', errorMsg);
    }
  };

  const handleAnswerPress = (savedAnswer) => {
    navigation.navigate('QuestionDetail', { 
      question: savedAnswer.question,
      questionId: savedAnswer.question.id 
    });
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Just now';
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Saved Answers</Text>
        <View style={styles.headerSpacer} />
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
        </View>
      ) : targetUserId ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="lock-closed" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>Private</Text>
          <Text style={styles.emptyText}>
            Saved answers are private and cannot be viewed by other users
          </Text>
        </View>
      ) : savedAnswers.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="bookmark-outline" size={64} color="#D1D5DB" />
          <Text style={styles.emptyTitle}>No saved answers</Text>
          <Text style={styles.emptyText}>
            Answers you save will appear here
          </Text>
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {savedAnswers.map((savedAnswer) => (
            <TouchableOpacity
              key={savedAnswer.savedId}
              style={styles.answerCard}
              onPress={() => handleAnswerPress(savedAnswer)}
              activeOpacity={0.7}
            >
              {/* Question Section */}
              <View style={styles.questionSection}>
                <View style={styles.questionHeader}>
                  <Ionicons name="help-circle" size={16} color="#6366F1" />
                  <Text style={styles.questionTitle} numberOfLines={2}>
                    {savedAnswer.question.title}
                  </Text>
                </View>
                {savedAnswer.question.subject && (
                  <View style={styles.questionMeta}>
                    <Text style={styles.metaText}>{savedAnswer.question.subject}</Text>
                    {savedAnswer.question.grade && (
                      <>
                        <Text style={styles.metaSeparator}>•</Text>
                        <Text style={styles.metaText}>{savedAnswer.question.grade}</Text>
                      </>
                    )}
                  </View>
                )}
              </View>

              {/* Answer Section */}
              <View style={styles.answerSection}>
                <View style={styles.answerHeader}>
                  <View style={styles.authorInfo}>
                    <Ionicons name="person-circle" size={20} color="#6366F1" />
                    <Text style={styles.authorName}>{savedAnswer.answer.author.username}</Text>
                    {savedAnswer.answer.author.points > 0 && (
                      <Text style={styles.authorPoints}>{savedAnswer.answer.author.points} pts</Text>
                    )}
                  </View>
                  <Text style={styles.answerTime}>{formatDate(savedAnswer.answer.createdAt)}</Text>
                </View>
                
                <Text style={styles.answerContent} numberOfLines={3}>
                  {savedAnswer.answer.content}
                </Text>

                <View style={styles.answerFooter}>
                  <View style={styles.answerStats}>
                    <Ionicons name="thumbs-up-outline" size={14} color="#6B7280" />
                    <Text style={styles.statText}>{savedAnswer.answer.upvotes || 0}</Text>
                    <Ionicons name="heart-outline" size={14} color="#6B7280" style={styles.statIcon} />
                    <Text style={styles.statText}>{savedAnswer.answer.thanksCount || 0}</Text>
                  </View>
                  
                  {savedAnswer.answer.isBestAnswer && (
                    <View style={styles.bestAnswerBadge}>
                      <Ionicons name="star" size={12} color="#F59E0B" />
                      <Text style={styles.bestAnswerText}>Best Answer</Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.unsaveButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleUnsave(savedAnswer.question.id, savedAnswer.answer.id);
                    }}
                  >
                    <Ionicons name="bookmark" size={18} color="#6366F1" />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={styles.savedDate}>Saved {formatDate(savedAnswer.savedAt)}</Text>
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
    backgroundColor: '#F3F4F6',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  headerSpacer: {
    width: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  answerCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  questionSection: {
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  questionTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    lineHeight: 22,
  },
  questionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 24,
  },
  metaText: {
    fontSize: 12,
    color: '#6B7280',
  },
  metaSeparator: {
    fontSize: 12,
    color: '#D1D5DB',
  },
  answerSection: {
    marginBottom: 8,
  },
  answerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  authorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  authorPoints: {
    fontSize: 12,
    color: '#6366F1',
    fontWeight: '500',
  },
  answerTime: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  answerContent: {
    fontSize: 15,
    color: '#111827',
    lineHeight: 22,
    marginBottom: 12,
  },
  answerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  answerStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statIcon: {
    marginLeft: 8,
  },
  statText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 2,
  },
  bestAnswerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  bestAnswerText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#F59E0B',
  },
  unsaveButton: {
    padding: 4,
  },
  savedDate: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 8,
    fontStyle: 'italic',
  },
});

export default SavedAnswersScreen;

