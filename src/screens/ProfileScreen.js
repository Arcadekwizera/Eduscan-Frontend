import React, { useEffect, useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  Image,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { api } from '../services/api';
import { formatAuthError } from '../utils/errorHandler';

const ProfileScreen = ({ navigation, route }) => {
  const userId = route?.params?.userId; // If viewing another user's profile
  const isOwnProfile = !userId;
  const [isFollowing, setIsFollowing] = useState(false);
  const [isLoadingFollow, setIsLoadingFollow] = useState(false);

  const handlePremiumAccess = () => {
    navigation.navigate('PremiumUpgrade');
  };

  const handleMenuPress = (menuItem) => {
    if (menuItem === 'Saved Answers') {
      navigation.navigate('SavedAnswers');
    }
  };

  const [profile, setProfile] = useState(null);
  const [profileImageUri, setProfileImageUri] = useState(null);
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [tempUsername, setTempUsername] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const data = userId 
        ? await api.getProfileById(userId) 
        : await api.getProfile();
      setProfile(data);
      setTempUsername(data?.username || '');
      setIsFollowing(data?.isFollowing || false);
      
      // Load profile image from backend (for both own and other users)
      if (data?.profileImage) {
        // If profileImage is a base64 string, convert it to data URI
        if (data.profileImage.startsWith('data:')) {
          setProfileImageUri(data.profileImage);
        } else {
          // If it's just base64 data, add the data URI prefix
          setProfileImageUri(`data:image/jpeg;base64,${data.profileImage}`);
        }
      } else {
        setProfileImageUri(null);
      }
    } catch (e) {
      console.error('Failed to load profile', e);
    }
  }, [userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // Refresh profile when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const handleFollow = async () => {
    if (!userId) return; // Can't follow yourself
    
    setIsLoadingFollow(true);
    try {
      const result = await api.followUser(userId);
      setIsFollowing(result.following);
      // Update followers count
      setProfile(prev => ({
        ...prev,
        followersCount: result.following 
          ? (prev?.followersCount || 0) + 1 
          : Math.max(0, (prev?.followersCount || 0) - 1)
      }));
    } catch (error) {
      const errorMsg = formatAuthError(error) || 'Failed to follow user';
      Alert.alert('Error', errorMsg);
    } finally {
      setIsLoadingFollow(false);
    }
  };

  const handlePickImage = async () => {
    if (!isOwnProfile) return; // Can't change other users' profile images
    
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Please grant access to your photo library to change your profile picture',
          [{ text: 'OK' }]
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const imageUri = result.assets[0].uri;
        setIsUploadingImage(true);
        
        try {
          // Convert image to base64
          const base64 = await FileSystem.readAsStringAsync(imageUri, {
            encoding: 'base64',
          });
          
          // Update profile with image (send base64 data without data URI prefix)
          const updatedProfile = await api.updateProfile({ profileImage: base64 });
          
          // Update local state
          setProfile(updatedProfile);
          setProfileImageUri(`data:image/jpeg;base64,${base64}`);
          
          Alert.alert('Success', 'Profile picture updated successfully');
        } catch (error) {
          console.error('Error uploading image:', error);
          const errorMsg = formatAuthError(error) || 'Failed to upload profile picture. Please try again.';
          Alert.alert('Error', errorMsg);
        } finally {
          setIsUploadingImage(false);
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
      setIsUploadingImage(false);
    }
  };

  const handleUsernamePress = () => {
    setIsEditingUsername(true);
    setTempUsername(profile?.username || '');
  };

  const handleUsernameSave = async () => {
    if (!tempUsername.trim()) {
      Alert.alert('Error', 'Username cannot be empty');
      return;
    }

    if (tempUsername.trim() === profile?.username) {
      setIsEditingUsername(false);
      return;
    }

    try {
      const updatedProfile = await api.updateProfile({ username: tempUsername.trim() });
      setProfile(updatedProfile);
      setIsEditingUsername(false);
      Alert.alert('Success', 'Username updated successfully');
    } catch (error) {
      console.error('Error updating username:', error);
      const errorMsg = formatAuthError(error) || 'Failed to update username. Please try again.';
      Alert.alert('Error', errorMsg);
      setTempUsername(profile?.username || '');
    }
  };

  const handleUsernameCancel = () => {
    setTempUsername(profile?.username || '');
    setIsEditingUsername(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#F3F4F6" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
        <View style={styles.headerIcons}>
          <TouchableOpacity 
            style={styles.headerIcon}
            onPress={() => navigation.navigate('Notifications')}
          >
            <Ionicons name="notifications-outline" size={24} color="#111827" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIcon} onPress={() => navigation.navigate('Settings')}>
            <Ionicons name="settings-outline" size={24} color="#111827" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* User Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileInfo}>
            <TouchableOpacity 
              style={styles.avatarContainer}
              onPress={handlePickImage}
              activeOpacity={0.7}
            >
              <View style={styles.avatar}>
                {isUploadingImage ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : profileImageUri ? (
                  <Image source={{ uri: profileImageUri }} style={styles.avatarImage} />
                ) : (
                  <Ionicons name="person" size={40} color="#fff" />
                )}
              </View>
              <View style={styles.editIconOverlay}>
                <Ionicons name="camera" size={16} color="#fff" />
              </View>
            </TouchableOpacity>
            <View style={styles.userInfo}>
              {isEditingUsername ? (
                <View style={styles.usernameEditContainer}>
                  <TextInput
                    style={styles.usernameInput}
                    value={tempUsername}
                    onChangeText={setTempUsername}
                    autoFocus
                    onSubmitEditing={handleUsernameSave}
                    onBlur={handleUsernameCancel}
                  />
                  <TouchableOpacity 
                    style={styles.saveButton}
                    onPress={handleUsernameSave}
                  >
                    <Ionicons name="checkmark" size={18} color="#6366F1" />
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.cancelButton}
                    onPress={handleUsernameCancel}
                  >
                    <Ionicons name="close" size={18} color="#6B7280" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity onPress={handleUsernamePress} activeOpacity={0.7}>
                  <View style={styles.usernameContainer}>
                    <Text style={styles.username}>{profile?.username || 'guest'}</Text>
                    <Ionicons name="pencil" size={14} color="#9CA3AF" style={styles.editIcon} />
                  </View>
                </TouchableOpacity>
              )}
              <Text style={styles.userStatus}>{profile?.status || '—'}</Text>
            </View>
          </View>

          {/* Follow Button (only for other users' profiles) */}
          {!isOwnProfile && (
            <TouchableOpacity 
              style={[styles.followButton, isFollowing && styles.followButtonActive]}
              onPress={handleFollow}
              disabled={isLoadingFollow}
            >
              <Ionicons 
                name={isFollowing ? "checkmark" : "add"} 
                size={18} 
                color={isFollowing ? "#6366F1" : "#fff"} 
              />
              <Text style={[styles.followButtonText, isFollowing && styles.followButtonTextActive]}>
                {isFollowing ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Stats Grid */}
          <View style={styles.statsGrid}>
            {/* First Row */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{profile?.points || 0}</Text>
                <Text style={styles.statLabel}>Points</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{profile?.answersCount || 0}</Text>
                <Text style={styles.statLabel}>Answers</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{profile?.thanksCount || 0}</Text>
                <Text style={styles.statLabel}>Thanks</Text>
              </View>
            </View>
            {/* Second Row */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{profile?.followingCount || 0}</Text>
                <Text style={styles.statLabel}>Following</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{profile?.followersCount || 0}</Text>
                <Text style={styles.statLabel}>Followers</Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statNumber}>{profile?.questionsCount || 0}</Text>
                <Text style={styles.statLabel}>Questions</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Premium Access Banner */}
        <TouchableOpacity style={styles.premiumBanner} onPress={handlePremiumAccess}>
          <Text style={styles.premiumText}>Get premium access for Free</Text>
          <View style={styles.premiumButton}>
            <Text style={styles.premiumButtonText}>EDUSCAN+</Text>
          </View>
        </TouchableOpacity>

        {/* Navigation Menu */}
        <View style={styles.menuContainer}>
          <TouchableOpacity 
            style={styles.menuItem} 
            onPress={() => navigation.navigate('BrowsingHistory', userId ? { userId } : {})}
          >
            <Ionicons name="time-outline" size={20} color="#6B7280" />
            <Text style={styles.menuText}>Browsing History</Text>
            <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.menuItem} 
            onPress={() => navigation.navigate('TextbookSolutions', userId ? { userId } : {})}
          >
            <Ionicons name="book-outline" size={20} color="#6B7280" />
            <Text style={styles.menuText}>Textbooks</Text>
            <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.menuItem} 
            onPress={() => {
              if (userId) {
                navigation.navigate('SavedAnswers', { userId });
              } else {
                handleMenuPress('Saved Answers');
              }
            }}
          >
            <Ionicons name="bookmark-outline" size={20} color="#6B7280" />
            <Text style={styles.menuText}>Saved Answers</Text>
            <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.menuItem} 
            onPress={() => navigation.navigate('MyQuestions', userId ? { userId } : {})}
          >
            <Ionicons name="help-circle-outline" size={20} color="#6B7280" />
            <Text style={styles.menuText}>Posted Questions</Text>
            <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.menuItem} 
            onPress={() => navigation.navigate('AnswersOverview', userId ? { userId } : {})}
          >
            <Ionicons name="checkmark-circle-outline" size={20} color="#6B7280" />
            <Text style={styles.menuText}>Browse Answers</Text>
            <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.menuItem} 
            onPress={() => navigation.navigate('LiveExpertSessions', userId ? { userId } : {})}
          >
            <Ionicons name="radio-outline" size={20} color="#6B7280" />
            <Text style={styles.menuText}>Live Expert Sessions</Text>
            <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
          </TouchableOpacity>
        </View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fff',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 16,
  },
  headerIcon: {
    padding: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  profileCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  profileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarContainer: {
    marginRight: 16,
    position: 'relative',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  editIconOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  userInfo: {
    flex: 1,
  },
  usernameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  username: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  editIcon: {
    marginLeft: 8,
  },
  usernameEditContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  usernameInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    borderBottomWidth: 2,
    borderBottomColor: '#6366F1',
    paddingVertical: 4,
    paddingRight: 8,
  },
  saveButton: {
    marginLeft: 8,
    padding: 4,
  },
  cancelButton: {
    marginLeft: 4,
    padding: 4,
  },
  userStatus: {
    fontSize: 14,
    color: '#6B7280',
  },
  statsGrid: {
    gap: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
    minWidth: 50,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 14,
    maxWidth: 60,
  },
  premiumBanner: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  premiumText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  premiumButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  premiumButtonText: {
    color: '#1F2937',
    fontSize: 14,
    fontWeight: 'bold',
  },
  menuContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  menuText: {
    flex: 1,
    fontSize: 16,
    color: '#111827',
    marginLeft: 12,
    fontWeight: '500',
  },
  followButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#6366F1',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginBottom: 20,
  },
  followButtonActive: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#6366F1',
  },
  followButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  followButtonTextActive: {
    color: '#6366F1',
  },
});

export default ProfileScreen;