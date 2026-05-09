import React, { createContext, useContext } from 'react';
import { User } from 'firebase/auth';
import { UserProfile } from '../types';

export interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  toggleRole: () => Promise<string | void>;
}

export const AuthContext = createContext<AuthContextType>({ 
  user: null, 
  profile: null, 
  loading: true, 
  refreshProfile: async () => {},
  toggleRole: async () => {}
});

export const useAuth = () => useContext(AuthContext);
