import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { formatAuthError } from '../utils/errorHandler';

const QuestionDetailScreen = ({ route, navigation }) => {
  const { question: initialQuestion, questionId } = route.params || {};
  const [question, setQuestion] = useState(initialQuestion);
  const [answers, setAnswers] = useState([]);
  const [newAnswer, setNewAnswer] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedAnswerForComment, setSelectedAnswerForComment] = useState(null);
  const [newComment, setNewComment] = useState('');
  const [comments, setComments] = useState({});
  const [savedAnswers, setSavedAnswers] = useState(new Set()); // Track which answers are saved
  const [currentUserId, setCurrentUserId] = useState(null);

  useEffect(() => {
    loadCurrentUser();
    loadQuestion();
  }, [initialQuestion?.id, questionId]);

  // Refresh question data when screen comes into focus (e.g., after adding answer, voting, etc.)
  useFocusEffect(
    useCallback(() => {
      const questionIdToLoad = initialQuestion?.id || questionId;
      if (questionIdToLoad) {
        loadQuestion();
      }
    }, [initialQuestion?.id, questionId])
  );

  const loadCurrentUser = async () => {
    try {
      const profile = await api.getProfile();
      setCurrentUserId(profile.id || profile._id || profile.userId);
    } catch (error) {
      console.error('Error loading current user:', error);
    }
  };

  const loadQuestion = async () => {
    const questionIdToLoad = initialQuestion?.id || questionId;
    if (!questionIdToLoad) {
      // If we have initial question data, use it
      if (initialQuestion) {
        setQuestion(initialQuestion);
        setAnswers(initialQuestion.answers || []);
        setIsLoading(false);
        return;
      }
      return;
    }
    
    setIsLoading(true);
    try {
      const data = await api.getQuestion(questionIdToLoad);
      setQuestion(data);
      const answersData = data.answers || [];
      setAnswers(answersData);
      
      // Check which answers are saved
      try {
        const saved = await api.getSavedAnswers();
        const savedAnswerIds = new Set(saved.map(s => s.answer.id));
        setSavedAnswers(savedAnswerIds);
      } catch (e) {
        console.error('Error loading saved answers:', e);
      }
      
      // Load comments for all answers
      const commentsData = {};
      for (const answer of answersData) {
        try {
          const answerComments = await api.getComments(questionIdToLoad, answer.id);
          commentsData[answer.id] = answerComments;
        } catch (e) {
          commentsData[answer.id] = [];
        }
      }
      setComments(commentsData);
    } catch (error) {
      console.error('Error loading question:', error);
      const errorMsg = formatAuthError(error) || 'Failed to load question';
      Alert.alert('Error', errorMsg);
    } finally {
      setIsLoading(false);
    }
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

  const handleVote = async (answerId, voteType) => {
    try {
      await api.voteAnswer(question.id, answerId, voteType);
      // Reload question to get fresh data
      await loadQuestion();
    } catch (error) {
      const errorMsg = formatAuthError(error) || 'Failed to vote';
      Alert.alert('Error', errorMsg);
    }
  };

  const handleThank = async (answerId) => {
    try {
      await api.thankAnswer(question.id, answerId);
      // Reload question to get fresh data
      await loadQuestion();
      Alert.alert('Success', 'You thanked this answer! The author received 5 points.');
    } catch (error) {
      const errorMsg = formatAuthError(error) || 'Failed to thank answer';
      Alert.alert('Error', errorMsg);
    }
  };

  const handleSaveAnswer = async (answerId) => {
    try {
      const isSaved = savedAnswers.has(answerId);
      if (isSaved) {
        await api.unsaveAnswer(question.id, answerId);
      } else {
        await api.saveAnswer(question.id, answerId);
      }
      // Reload saved answers
      const saved = await api.getSavedAnswers();
      const savedAnswerIds = new Set(saved.map(s => s.answer.id));
      setSavedAnswers(savedAnswerIds);
    } catch (error) {
      const errorMsg = formatAuthError(error) || 'Failed to save/unsave answer';
      Alert.alert('Error', errorMsg);
    }
  };

  const handleMarkBestAnswer = async (answerId) => {
    Alert.alert(
      'Mark as Best Answer',
      'Are you sure you want to mark this as the best answer?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark as Best',
          onPress: async () => {
            try {
              await api.markBestAnswer(question.id, answerId);
              // Reload question to get fresh data
              await loadQuestion();
              Alert.alert('Success', 'Answer marked as best!');
            } catch (error) {
              const errorMsg = formatAuthError(error) || 'Failed to mark best answer';
              Alert.alert('Error', errorMsg);
            }
          }
        }
      ]
    );
  };

  const handleSubmitAnswer = async () => {
    if (!newAnswer.trim()) return;
    
    setIsSubmitting(true);
    try {
      const answer = await api.addAnswer(question.id, { content: newAnswer });
      setAnswers([...answers, answer]);
      setNewAnswer('');
      Alert.alert('Success', 'Your answer has been posted! You earned 2 points.');
      loadQuestion(); // Reload to get updated data
    } catch (error) {
      const errorMsg = formatAuthError(error) || 'Failed to post answer';
      Alert.alert('Error', errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddComment = async (answerId) => {
    if (!newComment.trim()) return;
    
    try {
      const comment = await api.addComment(question.id, answerId, { content: newComment });
      // Reload comments for this answer
      const answerComments = await api.getComments(question.id, answerId);
      setComments({
        ...comments,
        [answerId]: answerComments
      });
      setNewComment('');
      setSelectedAnswerForComment(null);
    } catch (error) {
      const errorMsg = formatAuthError(error) || 'Failed to add comment';
      Alert.alert('Error', errorMsg);
    }
  };

  const handleDeleteQuestion = () => {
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
              // Navigate back to Community screen immediately after deletion
              // Use goBack first, then navigate to ensure clean navigation
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.getParent()?.navigate('Community');
              }
            } catch (error) {
              const errorMsg = formatAuthError(error) || 'Failed to delete question';
              Alert.alert('Error', errorMsg);
            }
          }
        }
      ],
      { cancelable: true }
    );
  };

  const handleReport = (type, id) => {
    Alert.prompt(
      'Report Content',
      'Please provide a reason for reporting:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Report',
          onPress: async (reason) => {
            try {
              if (type === 'question') {
                await api.reportQuestion(id, reason);
              } else {
                await api.reportAnswer(question.id, id, reason);
              }
              Alert.alert('Success', 'Content reported. Thank you for keeping the community safe.');
            } catch (error) {
              const errorMsg = formatAuthError(error) || 'Failed to report content';
              Alert.alert('Error', errorMsg);
            }
          }
        }
      ],
      'plain-text'
    );
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
          <Text style={styles.loadingText}>Loading question...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isQuestionOwner = currentUserId && question.userId === currentUserId;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      
      <KeyboardAvoidingView 
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView 
          style={styles.content} 
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
        {/* Question Section */}
        <View style={styles.questionSection}>
          <View style={styles.questionHeader}>
            <View style={styles.subjectBadge}>
              <Text style={styles.subjectText}>{question.subject || 'General'}</Text>
            </View>
            <Text style={styles.gradeText}>{question.grade || ''}</Text>
            <View style={styles.questionActions}>
              {isQuestionOwner && (
                <TouchableOpacity 
                  style={styles.deleteButton}
                  onPress={handleDeleteQuestion}
                >
                  <Ionicons name="trash-outline" size={16} color="#EF4444" />
                </TouchableOpacity>
              )}
              {!isQuestionOwner && (
                <TouchableOpacity 
                  style={styles.reportButton}
                  onPress={() => handleReport('question', question.id)}
                >
                  <Ionicons name="flag-outline" size={16} color="#EF4444" />
                </TouchableOpacity>
              )}
            </View>
          </View>
          
          <Text style={styles.questionTitle}>{question.title}</Text>
          {question.content && (
            <Text style={styles.questionContent}>{question.content}</Text>
          )}
          
          <View style={styles.questionMeta}>
            <TouchableOpacity 
              style={styles.metaItem}
              onPress={() => {
                if (question.userId) {
                  navigation.navigate('UserProfile', { userId: question.userId });
                }
              }}
            >
              {question.userProfileImage ? (
                <Image 
                  source={{ uri: question.userProfileImage.startsWith('data:') ? question.userProfileImage : `data:image/jpeg;base64,${question.userProfileImage}` }} 
                  style={styles.metaProfileImage} 
                />
              ) : (
                <Ionicons name="person-outline" size={16} color="#6B7280" />
              )}
              <Text style={styles.metaText}>by {question.username || 'Unknown'}</Text>
            </TouchableOpacity>
            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={16} color="#6B7280" />
              <Text style={styles.metaText}>{formatDate(question.createdAt)}</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="chatbubble-outline" size={16} color="#6B7280" />
              <Text style={styles.metaText}>{answers.length} answers</Text>
            </View>
          </View>
        </View>

        {/* Answers Section */}
        <View style={styles.answersSection}>
          <Text style={styles.sectionTitle}>Answers ({answers.length})</Text>
          
          {answers.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="chatbubble-outline" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>No answers yet. Be the first to answer!</Text>
            </View>
          ) : (
            answers.map((answer) => (
              <View 
                key={answer.id} 
                style={[
                  styles.answerCard,
                  answer.isBestAnswer && styles.bestAnswerCard
                ]}
              >
                {answer.isBestAnswer && (
                  <View style={styles.bestAnswerBadge}>
                    <Ionicons name="star" size={16} color="#F59E0B" />
                    <Text style={styles.bestAnswerText}>Best Answer</Text>
                  </View>
                )}
                
                <View style={styles.answerHeader}>
                  <View style={styles.authorInfo}>
                    {answer.userProfileImage ? (
                      <Image 
                        source={{ uri: answer.userProfileImage.startsWith('data:') ? answer.userProfileImage : `data:image/jpeg;base64,${answer.userProfileImage}` }} 
                        style={styles.authorProfileImage} 
                      />
                    ) : (
                      <View style={styles.authorProfileImagePlaceholder}>
                        <Ionicons name="person" size={16} color="#6366F1" />
                      </View>
                    )}
                    <TouchableOpacity 
                      style={styles.authorNameContainer}
                      onPress={() => {
                        if (answer.userId) {
                          navigation.navigate('UserProfile', { userId: answer.userId });
                        }
                      }}
                    >
                      <Text style={styles.authorName}>{answer.username || 'Unknown'}</Text>
                      {answer.userPoints && (
                        <Text style={styles.userPoints}>{answer.userPoints} pts</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.answerTime}>{formatDate(answer.createdAt)}</Text>
                </View>
                
                <Text style={styles.answerContent}>{answer.content}</Text>
                
                <View style={styles.answerActions}>
                  <View style={styles.voteButtons}>
                    <TouchableOpacity 
                      style={[styles.voteButton, answer.userUpvoted && styles.voteButtonActive]}
                      onPress={() => handleVote(answer.id, 'upvote')}
                    >
                      <Ionicons 
                        name={answer.userUpvoted ? "thumbs-up" : "thumbs-up-outline"} 
                        size={18} 
                        color={answer.userUpvoted ? "#6366F1" : "#6B7280"} 
                      />
                    </TouchableOpacity>
                    <Text style={styles.voteCount}>{answer.upvotes || 0}</Text>
                    <TouchableOpacity 
                      style={[styles.voteButton, answer.userDownvoted && styles.voteButtonActive]}
                      onPress={() => handleVote(answer.id, 'downvote')}
                    >
                      <Ionicons 
                        name={answer.userDownvoted ? "thumbs-down" : "thumbs-down-outline"} 
                        size={18} 
                        color={answer.userDownvoted ? "#EF4444" : "#6B7280"} 
                      />
                    </TouchableOpacity>
                    <Text style={styles.voteCount}>{answer.downvotes || 0}</Text>
                  </View>
                  
                  <TouchableOpacity 
                    style={[styles.actionButton, answer.userThanked && styles.actionButtonActive]}
                    onPress={() => handleThank(answer.id)}
                  >
                    <Ionicons 
                      name={answer.userThanked ? "heart" : "heart-outline"} 
                      size={16} 
                      color={answer.userThanked ? "#EF4444" : "#6B7280"} 
                    />
                    <Text style={[styles.actionText, answer.userThanked && styles.actionTextActive]}>
                      Thank ({answer.thanksCount || 0})
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={styles.actionButton}
                    onPress={() => setSelectedAnswerForComment(answer.id)}
                  >
                    <Ionicons name="chatbubble-outline" size={16} color="#6B7280" />
                    <Text style={styles.actionText}>Comment ({answer.commentCount || comments[answer.id]?.length || 0})</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={[styles.actionButton, savedAnswers.has(answer.id) && styles.actionButtonActive]}
                    onPress={() => handleSaveAnswer(answer.id)}
                  >
                    <Ionicons 
                      name={savedAnswers.has(answer.id) ? "bookmark" : "bookmark-outline"} 
                      size={16} 
                      color={savedAnswers.has(answer.id) ? "#6366F1" : "#6B7280"} 
                    />
                    <Text style={[styles.actionText, savedAnswers.has(answer.id) && styles.actionTextActive]}>
                      Save
                    </Text>
                  </TouchableOpacity>
                  
                  {isQuestionOwner && !answer.isBestAnswer && (
                    <TouchableOpacity 
                      style={styles.bestAnswerButton}
                      onPress={() => handleMarkBestAnswer(answer.id)}
                    >
                      <Ionicons name="star-outline" size={16} color="#F59E0B" />
                      <Text style={styles.bestAnswerButtonText}>Best</Text>
                    </TouchableOpacity>
                  )}
                  
                  <TouchableOpacity 
                    style={styles.reportButton}
                    onPress={() => handleReport('answer', answer.id)}
                  >
                    <Ionicons name="flag-outline" size={14} color="#EF4444" />
                  </TouchableOpacity>
                </View>

                {/* Comments */}
                {comments[answer.id] && comments[answer.id].length > 0 && (
                  <View style={styles.commentsSection}>
                    {comments[answer.id].map((comment) => (
                      <View key={comment.id} style={styles.comment}>
                        <View style={styles.commentHeader}>
                          {comment.userProfileImage ? (
                            <Image 
                              source={{ uri: comment.userProfileImage.startsWith('data:') ? comment.userProfileImage : `data:image/jpeg;base64,${comment.userProfileImage}` }} 
                              style={styles.commentProfileImage} 
                            />
                          ) : (
                            <View style={styles.commentProfileImagePlaceholder}>
                              <Ionicons name="person" size={12} color="#6366F1" />
                            </View>
                          )}
                          <Text style={styles.commentAuthor}>{comment.username}:</Text>
                        </View>
                        <Text style={styles.commentContent}>{comment.content}</Text>
                        <Text style={styles.commentTime}>{formatDate(comment.createdAt)}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ))
          )}
        </View>

        {/* Add Answer Section */}
        <View style={styles.addAnswerSection}>
          <Text style={styles.sectionTitle}>Add Your Answer</Text>
          <Text style={styles.pointsInfo}>You'll earn 2 points for answering!</Text>
          <TextInput
            style={styles.answerInput}
            placeholder="Write your answer..."
            placeholderTextColor="#9CA3AF"
            value={newAnswer}
            onChangeText={setNewAnswer}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
          <TouchableOpacity 
            style={[styles.submitAnswerButton, isSubmitting && styles.submitAnswerButtonDisabled]}
            onPress={handleSubmitAnswer}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitAnswerText}>Post Answer</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Comment Modal */}
      <Modal
        visible={selectedAnswerForComment !== null}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSelectedAnswerForComment(null)}
      >
        <KeyboardAvoidingView 
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <TouchableOpacity 
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setSelectedAnswerForComment(null)}
          >
            <TouchableOpacity 
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Comment</Text>
              <TouchableOpacity onPress={() => setSelectedAnswerForComment(null)}>
                <Ionicons name="close" size={24} color="#111827" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.commentInput}
              placeholder="Write a comment..."
              placeholderTextColor="#9CA3AF"
              value={newComment}
              onChangeText={setNewComment}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
                <TouchableOpacity 
                  style={styles.submitCommentButton}
                  onPress={() => handleAddComment(selectedAnswerForComment)}
                >
                  <Text style={styles.submitCommentText}>Post Comment</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: '#6B7280',
    fontSize: 16,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  questionSection: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginVertical: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  questionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 'auto',
    gap: 8,
  },
  deleteButton: {
    padding: 4,
  },
  subjectBadge: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  subjectText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  gradeText: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '500',
  },
  reportButton: {
    marginLeft: 'auto',
    padding: 4,
  },
  questionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
    lineHeight: 28,
    marginBottom: 8,
  },
  questionContent: {
    fontSize: 15,
    color: '#6B7280',
    lineHeight: 22,
    marginBottom: 16,
  },
  questionMeta: {
    flexDirection: 'row',
    gap: 20,
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaProfileImage: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#E5E7EB',
  },
  metaText: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '500',
  },
  answersSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 16,
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    marginTop: 12,
    color: '#9CA3AF',
    fontSize: 16,
    textAlign: 'center',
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
  bestAnswerCard: {
    borderWidth: 2,
    borderColor: '#F59E0B',
    backgroundColor: '#FFFBEB',
  },
  bestAnswerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  bestAnswerText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  answerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  authorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  authorProfileImage: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E5E7EB',
  },
  authorProfileImagePlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  userPoints: {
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
    marginBottom: 16,
  },
  answerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    alignItems: 'center',
  },
  voteButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  voteButton: {
    padding: 6,
  },
  voteButtonActive: {
    backgroundColor: '#EEF2FF',
    borderRadius: 8,
  },
  voteCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    minWidth: 20,
    textAlign: 'center',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  actionButtonActive: {
    backgroundColor: '#EEF2FF',
  },
  actionText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  actionTextActive: {
    color: '#6366F1',
  },
  bestAnswerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
  },
  bestAnswerButtonText: {
    fontSize: 14,
    color: '#F59E0B',
    fontWeight: '600',
  },
  commentsSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  comment: {
    marginBottom: 8,
    paddingLeft: 12,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  commentProfileImage: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E5E7EB',
  },
  commentProfileImagePlaceholder: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentAuthor: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },
  commentContent: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  commentTime: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 2,
  },
  addAnswerSection: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  pointsInfo: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '500',
    marginBottom: 8,
  },
  answerInput: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 16,
    fontSize: 14,
    color: '#111827',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    minHeight: 100,
    marginBottom: 16,
  },
  submitAnswerButton: {
    backgroundColor: '#6366F1',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitAnswerButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  submitAnswerText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '50%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  commentInput: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 16,
    fontSize: 14,
    color: '#111827',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    minHeight: 80,
    marginBottom: 16,
  },
  submitCommentButton: {
    backgroundColor: '#6366F1',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitCommentText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default QuestionDetailScreen;
