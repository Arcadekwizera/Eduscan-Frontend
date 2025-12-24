import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../services/api';

const BrowsingHistoryScreen = ({ navigation, route }) => {
  const { userId: targetUserId } = route?.params || {};
  const [historyData, setHistoryData] = useState({
    today: [],
    last7Days: []
  });
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuthStatus();
  }, [targetUserId]);

  const checkAuthStatus = async () => {
    try {
      // If viewing another user's profile, browsing history is private
      if (targetUserId) {
        setIsLoggedIn(false);
        setIsLoading(false);
        setHistoryData({ today: [], last7Days: [] });
        return;
      }
      
      const token = await AsyncStorage.getItem('authToken');
      if (token) {
        setIsLoggedIn(true);
        await loadHistoryData();
      } else {
        setIsLoggedIn(false);
        setIsLoading(false);
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
      setIsLoggedIn(false);
      setIsLoading(false);
    }
  };

  const loadHistoryData = async () => {
    try {
      const data = await api.getBrowsingHistory();
      
      // Process the data to group by today and last 7 days
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      const todayItems = [];
      const last7DaysItems = [];
      
      if (Array.isArray(data)) {
        data.forEach((item) => {
          const itemDate = new Date(item.createdAt || item.timestamp || item.date);
          const daysDiff = Math.floor((now - itemDate) / (1000 * 60 * 60 * 24));
          
          const formattedItem = {
            id: item.id || item._id || String(Date.now()),
            subject: item.subject || item.category || 'General',
            content: item.content || item.title || item.question || item.description || '',
            timestamp: formatTimestamp(itemDate),
            time: formatTime(itemDate)
          };
          
          if (itemDate >= today) {
            todayItems.push(formattedItem);
          } else if (daysDiff <= 7) {
            last7DaysItems.push(formattedItem);
          }
        });
      }
      
      setHistoryData({
        today: todayItems,
        last7Days: last7DaysItems
      });
    } catch (error) {
      console.error('Error loading browsing history:', error);
      // Set empty data on error
      setHistoryData({
        today: [],
        last7Days: []
      });
    } finally {
      setIsLoading(false);
    }
  };

  const formatTimestamp = (date) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const itemDate = new Date(date);
    const daysDiff = Math.floor((now - itemDate) / (1000 * 60 * 60 * 24));
    
    if (itemDate >= today) {
      return `Today ${formatTime(date)}`;
    } else if (daysDiff === 1) {
      return `Yesterday ${formatTime(date)}`;
    } else if (daysDiff <= 7) {
      return `${daysDiff} days ago`;
    } else {
      return itemDate.toLocaleDateString();
    }
  };

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const handleBack = () => {
    navigation.goBack();
  };

  const handleLoginPrompt = () => {
    Alert.alert(
      'Login Required',
      'You need to be logged in to view your browsing history. Would you like to log in now?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Log In',
          onPress: () => navigation.navigate('Login'),
        },
      ]
    );
  };

  const handleHistoryItemPress = (item) => {
    // Navigate to the specific question or content
  };

  const handleMoreOptions = (item) => {
    // Show options menu (delete, share, etc.)
  };

  const getSubjectColor = (subject) => {
    const colors = {
      'Mathematics': '#3B82F6',
      'Business': '#10B981',
      'English': '#F59E0B',
      'Physics': '#8B5CF6',
      'Biology': '#EF4444',
    };
    return colors[subject] || '#6B7280';
  };

  const renderHistoryItem = (item) => (
    <TouchableOpacity
      key={item.id}
      style={styles.historyItem}
      onPress={() => handleHistoryItemPress(item)}
    >
      <View style={styles.historyContent}>
        <View style={styles.subjectContainer}>
          <View style={[styles.subjectBadge, { backgroundColor: getSubjectColor(item.subject) }]}>
            <Text style={styles.subjectText}>{item.subject}</Text>
          </View>
        </View>
        <Text style={styles.contentText} numberOfLines={2}>
          {item.content}
        </Text>
        <Text style={styles.timestampText}>{item.timestamp}</Text>
      </View>
      <TouchableOpacity
        style={styles.moreButton}
        onPress={() => handleMoreOptions(item)}
      >
        <Ionicons name="ellipsis-vertical" size={20} color="#9CA3AF" />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const renderSection = (title, data) => {
    if (data.length === 0) return null;

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <View style={styles.sectionContent}>
          {data.map(renderHistoryItem)}
        </View>
      </View>
    );
  };

  const renderLoginPrompt = () => (
    <View style={styles.loginPromptContainer}>
      <View style={styles.loginPromptCard}>
        <Ionicons name="lock-closed" size={48} color="#6B7280" />
        <Text style={styles.loginPromptTitle}>Login Required</Text>
        <Text style={styles.loginPromptText}>
          You need to be logged in to view your browsing history. Sign in to see your past activities and questions.
        </Text>
        <TouchableOpacity style={styles.loginButton} onPress={handleLoginPrompt}>
          <Text style={styles.loginButtonText}>Log In</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderLoading = () => (
    <View style={styles.loadingContainer}>
      <Text style={styles.loadingText}>Loading...</Text>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#F3F4F6" />
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color="#111827" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Browsing history</Text>
          <View style={styles.headerSpacer} />
        </View>
        {renderLoading()}
      </SafeAreaView>
    );
  }

  if (!isLoggedIn) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#F3F4F6" />
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color="#111827" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Browsing history</Text>
          <View style={styles.headerSpacer} />
        </View>
        {targetUserId ? (
          <View style={styles.loginPromptContainer}>
            <View style={styles.loginPromptCard}>
              <Ionicons name="lock-closed" size={48} color="#6B7280" />
              <Text style={styles.loginPromptTitle}>Private</Text>
              <Text style={styles.loginPromptText}>
                Browsing history is private and cannot be viewed by other users.
              </Text>
            </View>
          </View>
        ) : (
          renderLoginPrompt()
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F3F4F6" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Browsing history</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {renderSection('Today', historyData.today)}
        {renderSection('Last 7 days', historyData.last7Days)}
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
    backgroundColor: '#F3F4F6',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  headerSpacer: {
    width: 32,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 12,
    marginTop: 8,
  },
  sectionContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 8,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  historyContent: {
    flex: 1,
    marginRight: 12,
  },
  subjectContainer: {
    marginBottom: 8,
  },
  subjectBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  subjectText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  contentText: {
    fontSize: 14,
    color: '#111827',
    lineHeight: 20,
    marginBottom: 6,
  },
  timestampText: {
    fontSize: 12,
    color: '#6B7280',
  },
  moreButton: {
    padding: 4,
  },
  loginPromptContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  loginPromptCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    maxWidth: 300,
  },
  loginPromptTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 16,
    marginBottom: 12,
  },
  loginPromptText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  loginButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
  },
});

export default BrowsingHistoryScreen;
