import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';

const CommunityScreen = ({ navigation }) => {
  const [questions, setQuestions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [filters, setFilters] = useState({
    sort: 'recent', // 'recent' or 'trending'
    subject: null,
    grade: null,
    unanswered: false,
    search: '',
  });
  const [searchText, setSearchText] = useState('');

  const subjects = ['Mathematics', 'Biology', 'Chemistry', 'Physics', 'History', 'English', 'Geography', 'General'];
  const grades = ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];

  useEffect(() => {
    loadQuestions();
  }, [filters]);

  // Refresh questions when screen is focused (e.g., after posting a new question)
  useFocusEffect(
    useCallback(() => {
      loadQuestions();
    }, [filters])
  );

  const loadQuestions = async () => {
    setIsLoading(true);
    try {
      const data = await api.getQuestions(filters);
      setQuestions(data);
    } catch (e) {
      console.error('Failed to load questions', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGiveAnswer = (question) => {
    navigation.navigate('Answer', { question });
  };

  const handleAskQuestion = () => {
    navigation.navigate('AskQuestion');
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleSearch = () => {
    handleFilterChange('search', searchText);
    setShowFilterModal(false);
  };

  const clearFilters = () => {
    setFilters({
      sort: 'recent',
      subject: null,
      grade: null,
      unanswered: false,
      search: '',
    });
    setSearchText('');
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Just now';
    
    try {
      const date = new Date(dateString);
      // Check if date is valid
      if (isNaN(date.getTime())) {
        return 'Just now';
      }
      
      const now = new Date();
      const diff = now - date;
      const seconds = Math.floor(diff / 1000);
      const minutes = Math.floor(seconds / 60);
      const hours = Math.floor(minutes / 60);
      const days = Math.floor(hours / 24);
      
      if (seconds < 10) return 'Just now';
      if (seconds < 60) return `${seconds}s ago`;
      if (minutes < 60) return `${minutes}m ago`;
      if (hours < 24) return `${hours}h ago`;
      if (days < 7) return `${days}d ago`;
      if (days < 30) return `${Math.floor(days / 7)}w ago`;
      if (days < 365) return `${Math.floor(days / 30)}mo ago`;
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined 
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'Just now';
    }
  };

  const hasActiveFilters = filters.sort !== 'recent' || filters.subject || filters.grade || filters.unanswered || filters.search;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Community</Text>
      </View>

      {/* Filter Section */}
      <View style={styles.filterSection}>
        <TouchableOpacity 
          style={[styles.filterButton, hasActiveFilters && styles.filterButtonActive]} 
          onPress={() => setShowFilterModal(true)}
        >
          <Ionicons name="filter" size={20} color={hasActiveFilters ? "#fff" : "#6366F1"} />
          <Text style={[styles.filterText, hasActiveFilters && styles.filterTextActive]}>
            FILTER QUESTIONS
          </Text>
          {hasActiveFilters && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>
                {[filters.sort !== 'recent' && 'Sort', filters.subject && 'Subject', filters.grade && 'Grade', filters.unanswered && 'Unanswered', filters.search && 'Search'].filter(Boolean).length}
              </Text>
            </View>
          )}
        </TouchableOpacity>
        {hasActiveFilters && (
          <TouchableOpacity onPress={clearFilters} style={styles.clearButton}>
            <Text style={styles.clearButtonText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
          <Text style={styles.loadingText}>Loading questions...</Text>
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Answer Questions Card */}
          <View style={styles.answerCard}>
            <View style={styles.answerCardContent}>
              <View style={styles.answerTextContainer}>
                <Text style={styles.answerCardTitle}>Answer questions</Text>
                <Text style={styles.answerCardSubtitle}>Lend a hand to other students</Text>
                <Text style={styles.answerCardSubtitle}>and get rewarded for sharing</Text>
                <Text style={styles.answerCardSubtitle}>your knowledge!</Text>
                <Text style={styles.answerCardPoints}>Earn 2 points per answer!</Text>
              </View>
              <View style={styles.crownIcon}>
                <Ionicons name="trophy" size={40} color="#8B5CF6" />
              </View>
            </View>
          </View>

          {/* Question Cards */}
          {questions.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={48} color="#D1D5DB" />
              <Text style={styles.emptyText}>No questions found</Text>
              <Text style={styles.emptySubtext}>Try adjusting your filters</Text>
            </View>
          ) : (
            questions.map((question) => (
              <TouchableOpacity
                key={question.id}
                style={styles.questionCard}
                onPress={() => navigation.navigate('QuestionDetail', { question })}
              >
                <View style={styles.questionHeader}>
                  {question.userProfileImage ? (
                    <Image 
                      source={{ uri: question.userProfileImage.startsWith('data:') ? question.userProfileImage : `data:image/jpeg;base64,${question.userProfileImage}` }} 
                      style={styles.profileImage} 
                    />
                  ) : (
                    <View style={styles.profileImagePlaceholder}>
                      <Ionicons name="person" size={20} color="#6366F1" />
                    </View>
                  )}
                  <View style={styles.questionMeta}>
                    <View style={styles.metaRow}>
                      <View style={[styles.subjectBadge, { backgroundColor: question.subject ? '#6366F1' : '#9CA3AF' }]}>
                        <Text style={styles.subjectBadgeText}>{question.subject || 'General'}</Text>
                      </View>
                      {question.grade && (
                        <Text style={styles.gradeText}>{question.grade}</Text>
                      )}
                    </View>
                    <Text style={styles.pointsText}>
                      {question.answerCount || 0} {question.answerCount === 1 ? 'answer' : 'answers'}
                    </Text>
                    <Text style={styles.timeText}>{formatDate(question.createdAt)}</Text>
                  </View>
                </View>
                
                <Text style={styles.questionText} numberOfLines={3}>
                  {question.title}
                </Text>
                
                <View style={styles.questionFooter}>
                  <TouchableOpacity 
                    style={styles.giveAnswerButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleGiveAnswer(question);
                    }}
                  >
                    <Text style={styles.giveAnswerText}>GIVE ANSWER</Text>
                  </TouchableOpacity>
                  {question.answerCount > 0 && (
                    <View style={styles.answeredBadge}>
                      <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                      <Text style={styles.answeredText}>Answered</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}

      {/* Ask Question Button */}
      <View style={styles.askQuestionSection}>
        <TouchableOpacity style={styles.askQuestionButton} onPress={handleAskQuestion}>
          <Ionicons name="add" size={24} color="#fff" />
          <Text style={styles.askQuestionText}>Ask question</Text>
        </TouchableOpacity>
      </View>

      {/* Filter Modal */}
      <Modal
        visible={showFilterModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowFilterModal(false)}
      >
        <KeyboardAvoidingView 
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <TouchableOpacity 
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setShowFilterModal(false)}
          >
            <TouchableOpacity 
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter Questions</Text>
              <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                <Ionicons name="close" size={24} color="#111827" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              {/* Sort */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterGroupTitle}>Sort By</Text>
                <View style={styles.filterOptions}>
                  <TouchableOpacity
                    style={[styles.filterOption, filters.sort === 'recent' && styles.filterOptionActive]}
                    onPress={() => handleFilterChange('sort', 'recent')}
                  >
                    <Text style={[styles.filterOptionText, filters.sort === 'recent' && styles.filterOptionTextActive]}>
                      Recent
                    </Text>
                    {filters.sort === 'recent' && <Ionicons name="checkmark" size={20} color="#6366F1" />}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.filterOption, filters.sort === 'trending' && styles.filterOptionActive]}
                    onPress={() => handleFilterChange('sort', 'trending')}
                  >
                    <Text style={[styles.filterOptionText, filters.sort === 'trending' && styles.filterOptionTextActive]}>
                      Trending
                    </Text>
                    {filters.sort === 'trending' && <Ionicons name="checkmark" size={20} color="#6366F1" />}
                  </TouchableOpacity>
                </View>
              </View>

              {/* Subject */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterGroupTitle}>Subject</Text>
                <View style={styles.filterOptions}>
                  <TouchableOpacity
                    style={[styles.filterOption, !filters.subject && styles.filterOptionActive]}
                    onPress={() => handleFilterChange('subject', null)}
                  >
                    <Text style={[styles.filterOptionText, !filters.subject && styles.filterOptionTextActive]}>
                      All Subjects
                    </Text>
                    {!filters.subject && <Ionicons name="checkmark" size={20} color="#6366F1" />}
                  </TouchableOpacity>
                  {subjects.map((subject) => (
                    <TouchableOpacity
                      key={subject}
                      style={[styles.filterOption, filters.subject === subject && styles.filterOptionActive]}
                      onPress={() => handleFilterChange('subject', subject)}
                    >
                      <Text style={[styles.filterOptionText, filters.subject === subject && styles.filterOptionTextActive]}>
                        {subject}
                      </Text>
                      {filters.subject === subject && <Ionicons name="checkmark" size={20} color="#6366F1" />}
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Grade */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterGroupTitle}>Grade</Text>
                <View style={styles.filterOptions}>
                  <TouchableOpacity
                    style={[styles.filterOption, !filters.grade && styles.filterOptionActive]}
                    onPress={() => handleFilterChange('grade', null)}
                  >
                    <Text style={[styles.filterOptionText, !filters.grade && styles.filterOptionTextActive]}>
                      All Grades
                    </Text>
                    {!filters.grade && <Ionicons name="checkmark" size={20} color="#6366F1" />}
                  </TouchableOpacity>
                  {grades.map((grade) => (
                    <TouchableOpacity
                      key={grade}
                      style={[styles.filterOption, filters.grade === grade && styles.filterOptionActive]}
                      onPress={() => handleFilterChange('grade', grade)}
                    >
                      <Text style={[styles.filterOptionText, filters.grade === grade && styles.filterOptionTextActive]}>
                        {grade}
                      </Text>
                      {filters.grade === grade && <Ionicons name="checkmark" size={20} color="#6366F1" />}
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Unanswered */}
              <View style={styles.filterGroup}>
                <TouchableOpacity
                  style={styles.switchOption}
                  onPress={() => handleFilterChange('unanswered', !filters.unanswered)}
                >
                  <Text style={styles.switchOptionText}>Show only unanswered questions</Text>
                  <View style={[styles.switch, filters.unanswered && styles.switchActive]}>
                    <View style={[styles.switchThumb, filters.unanswered && styles.switchThumbActive]} />
                  </View>
                </TouchableOpacity>
              </View>

              {/* Search */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterGroupTitle}>Search</Text>
                <View style={styles.searchContainer}>
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search questions..."
                    placeholderTextColor="#9CA3AF"
                    value={searchText}
                    onChangeText={setSearchText}
                  />
                  <TouchableOpacity style={styles.searchButton} onPress={handleSearch}>
                    <Ionicons name="search" size={20} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.modalButton} onPress={clearFilters}>
                <Text style={styles.modalButtonText}>Clear All</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalButton, styles.modalButtonPrimary]} 
                onPress={() => {
                  handleFilterChange('search', searchText);
                  setShowFilterModal(false);
                }}
              >
                <Text style={[styles.modalButtonText, styles.modalButtonTextPrimary]}>Apply Filters</Text>
              </TouchableOpacity>
            </View>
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
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    textAlign: 'center',
  },
  filterSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#6366F1',
  },
  filterButtonActive: {
    backgroundColor: '#6366F1',
  },
  filterText: {
    fontSize: 16,
    color: '#6366F1',
    fontWeight: '600',
  },
  filterTextActive: {
    color: '#fff',
  },
  filterBadge: {
    backgroundColor: '#fff',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  filterBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#6366F1',
  },
  clearButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clearButtonText: {
    fontSize: 14,
    color: '#EF4444',
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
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
  answerCard: {
    backgroundColor: '#D1FAE5',
    borderRadius: 16,
    padding: 20,
    marginVertical: 16,
  },
  answerCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  answerTextContainer: {
    flex: 1,
  },
  answerCardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 4,
  },
  answerCardSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
  },
  answerCardPoints: {
    fontSize: 14,
    color: '#10B981',
    fontWeight: '600',
    marginTop: 4,
  },
  crownIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  profileImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E5E7EB',
    marginRight: 12,
  },
  profileImagePlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  questionMeta: {
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  subjectBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  subjectBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  gradeText: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  pointsText: {
    fontSize: 14,
    color: '#6366F1',
    fontWeight: '500',
    marginBottom: 2,
  },
  timeText: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  questionText: {
    fontSize: 15,
    color: '#111827',
    lineHeight: 22,
    marginBottom: 16,
  },
  questionFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  giveAnswerButton: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  giveAnswerText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  answeredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  answeredText: {
    fontSize: 12,
    color: '#10B981',
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    marginTop: 12,
    color: '#6B7280',
    fontSize: 16,
    fontWeight: '600',
  },
  emptySubtext: {
    marginTop: 4,
    color: '#9CA3AF',
    fontSize: 14,
  },
  askQuestionSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  askQuestionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6366F1',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  askQuestionText: {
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
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },
  modalScroll: {
    maxHeight: 500,
  },
  filterGroup: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  filterGroupTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  filterOptions: {
    gap: 8,
  },
  filterOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#F9FAFB',
  },
  filterOptionActive: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#6366F1',
  },
  filterOptionText: {
    fontSize: 14,
    color: '#6B7280',
  },
  filterOptionTextActive: {
    color: '#6366F1',
    fontWeight: '600',
  },
  switchOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchOptionText: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '500',
  },
  switch: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#D1D5DB',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  switchActive: {
    backgroundColor: '#6366F1',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  switchThumbActive: {
    alignSelf: 'flex-end',
  },
  searchContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#111827',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchButton: {
    backgroundColor: '#6366F1',
    borderRadius: 8,
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 12,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  modalButtonPrimary: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
  },
  modalButtonTextPrimary: {
    color: '#fff',
  },
});

export default CommunityScreen;
