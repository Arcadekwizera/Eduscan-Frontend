import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';

const AnswersOverviewScreen = ({ navigation, route }) => {
  const { userId: targetUserId } = route?.params || {};
  const [subjects, setSubjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadSubjects();
  }, [targetUserId]);

  const loadSubjects = async () => {
    try {
      // Try to get questions and calculate answer counts by subject
      const questions = await api.getQuestions();
      
      // Group questions by subject and count answers
      const subjectMap = {};
      
      if (Array.isArray(questions)) {
        questions.forEach((question) => {
          // If viewing another user's profile, only count their answers
          if (targetUserId) {
            const questionUserId = question.userId || question.user?.id || question.user?._id || question.authorId;
            if (questionUserId !== targetUserId) {
              return; // Skip questions not by this user
            }
            
            // Count only answers by the target user
            if (question.answers && Array.isArray(question.answers)) {
              const userAnswers = question.answers.filter(answer => {
                const answerUserId = answer.userId || answer.user?.id || answer.user?._id || answer.authorId;
                return answerUserId === targetUserId;
              });
              
              const subjectName = question.subject || 'General';
              if (!subjectMap[subjectName]) {
                subjectMap[subjectName] = {
                  name: subjectName,
                  answers: 0,
                };
              }
              subjectMap[subjectName].answers += userAnswers.length;
            }
          } else {
            // Original behavior: count all answers
            const subjectName = question.subject || 'General';
            if (!subjectMap[subjectName]) {
              subjectMap[subjectName] = {
                name: subjectName,
                answers: 0,
              };
            }
            // Count answers for this question
            if (question.answers && Array.isArray(question.answers)) {
              subjectMap[subjectName].answers += question.answers.length;
            }
          }
        });
      }
      
      // Map to subject format with icons and colors
      const subjectIcons = {
        'Mathematics': { icon: 'calculator', color: '#3B82F6' },
        'History': { icon: 'time', color: '#F97316' },
        'English': { icon: 'book', color: '#8B5CF6' },
        'Biology': { icon: 'leaf', color: '#10B981' },
        'Chemistry': { icon: 'flask', color: '#14B8A6' },
        'Physics': { icon: 'nuclear', color: '#EF4444' },
        'Social Studies': { icon: 'people', color: '#8B5CF6' },
        'General': { icon: 'help-circle', color: '#6B7280' },
      };
      
      const processedSubjects = Object.keys(subjectMap).map((subjectName, index) => {
        const iconData = subjectIcons[subjectName] || { icon: 'book', color: '#6B7280' };
        return {
          id: subjectName.toLowerCase().replace(/\s+/g, '-'),
          name: subjectName,
          icon: iconData.icon,
          color: iconData.color,
          answers: subjectMap[subjectName].answers,
        };
      });
      
      setSubjects(processedSubjects);
    } catch (error) {
      console.error('Error loading subjects:', error);
      setSubjects([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    navigation.goBack();
  };

  const handleSubjectPress = (subject) => {
    // Navigate to subject-specific answers
    // navigation.navigate('SubjectAnswers', { subject });
  };

  const renderSubjectItem = (subject) => (
    <TouchableOpacity
      key={subject.id}
      style={styles.subjectItem}
      onPress={() => handleSubjectPress(subject)}
    >
      <View style={[styles.subjectIcon, { backgroundColor: subject.color }]}>
        <Ionicons name={subject.icon} size={24} color="#fff" />
      </View>
      <Text style={styles.subjectName}>{subject.name}</Text>
      <Text style={styles.subjectAnswers}>{subject.answers} answers</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Answers</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#6366F1" />
          </View>
        ) : subjects.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="help-circle-outline" size={48} color="#9CA3AF" />
            <Text style={styles.emptyText}>No subjects available</Text>
            <Text style={styles.emptySubtext}>Subjects will appear here when questions are available</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {subjects.map(renderSubjectItem)}
          </View>
        )}
      </ScrollView>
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
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 20,
  },
  subjectItem: {
    width: '30%',
    alignItems: 'center',
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  subjectIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  subjectName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 4,
    lineHeight: 18,
  },
  subjectAnswers: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
});

export default AnswersOverviewScreen;
