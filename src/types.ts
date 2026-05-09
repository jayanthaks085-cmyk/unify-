import { Timestamp } from './firebase';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  branch?: string;
  department?: string;
  role?: 'student' | 'teacher';
  skills?: { name: string; level: number }[];
  interests?: string[];
  projects?: string[];
  bio?: string;
  experience?: { title: string; company: string; duration: string }[];
  education?: { degree: string; institution: string; year: string }[];
  socialLinks?: { platform: 'github' | 'linkedin' | 'portfolio'; url: string }[];
  badges?: string[];
  featuredItemId?: string;
  reputationScore?: number;
  followers?: string[];
  following?: string[];
  coverPhoto?: string;
  location?: string;
  github?: string;
  linkedin?: string;
  website?: string;
  isVerified?: boolean;
  savedPosts?: string[];
  createdAt: Timestamp;
}

export interface Class {
  id: string;
  name: string;
  description: string;
  teacherId: string;
  teacherName: string;
  students: string[];
  classCode: string;
  schedule?: string;
  createdAt: Timestamp;
}

export interface AttendanceSession {
  id: string;
  classId: string;
  date: Timestamp;
  code: string;
  isActive: boolean;
  createdAt: Timestamp;
}

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  classId: string;
  studentId: string;
  studentName: string;
  status: 'present' | 'absent';
  timestamp: Timestamp;
}

export interface Announcement {
  id: string;
  classId: string;
  teacherId: string;
  teacherName?: string;
  title: string;
  content: string;
  createdAt: Timestamp;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  authorBio?: string;
  content: string;
  type: 'question' | 'note' | 'internship' | 'idea';
  tags: string[];
  likes: string[];
  reactions?: Record<string, string[]>;
  commentCount: number;
  createdAt: Timestamp;
  imageUrl?: string;
  linkUrl?: string;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  content: string;
  createdAt: Timestamp;
}

export interface Project {
  id: string;
  createdBy: string;
  creatorName: string;
  creatorPhoto?: string;
  title: string;
  description: string;
  techStack: string[];
  teamSize: number;
  members: string[];
  deadline?: string;
  status: 'open' | 'closed';
  createdAt: Timestamp;
}

export interface ProjectComment {
  id: string;
  projectId: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  content: string;
  createdAt: Timestamp;
}

export interface Application {
  id: string;
  projectId: string;
  applicantId: string;
  applicantName: string;
  message: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: Timestamp;
}

export interface Community {
  id: string;
  name: string;
  description: string;
  category: string;
  createdBy: string;
  creatorName?: string;
  creatorPhoto?: string;
  createdAt: Timestamp;
  members: string[];
  isPrivate: boolean;
  coverImage?: string;
  memberCount: number;
}

export interface CommunityPost {
  id: string;
  communityId: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  content: string;
  imageUrl?: string | null;
  fileUrl?: string | null;
  fileType?: string | null;
  createdAt: Timestamp;
}

export interface CommunityMessage {
  id: string;
  communityId: string;
  senderId: string;
  senderName: string;
  senderPhoto?: string;
  content: string;
  fileUrl?: string | null;
  fileType?: string | null;
  createdAt: Timestamp;
}

export interface Resource {
  id: string;
  title: string;
  description: string;
  category: string;
  fileUrl: string;
  fileType: string;
  createdBy: string;
  creatorName: string;
  creatorPhoto?: string;
  tags: string[];
  likes: string[];
  bookmarks: string[];
  createdAt: Timestamp;
}

export interface Chat {
  id: string;
  participants: string[];
  participantNames: Record<string, string>;
  lastMessage: string;
  updatedAt: Timestamp;
  unreadCount: Record<string, number>;
  typing?: Record<string, boolean>;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  text: string;
  timestamp: Timestamp;
  seen: boolean;
  fileUrl?: string;
  fileType?: string;
  isUploading?: boolean;
}

