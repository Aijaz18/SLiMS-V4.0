import React from 'react';
import { BookRecord, UserProfile, CirculationTransaction } from '../types/alims';
import { PLiMSAssistant } from './PLiMSAssistant/PLiMSAssistant';

interface DigitalLibrarianChatbotProps {
  mode?: 'FLOATING' | 'EMBEDDED';
  books?: BookRecord[];
  users?: UserProfile[];
  transactions?: CirculationTransaction[];
  branches?: string[];
  currentUser?: UserProfile;
  onNavigateTab?: (tab: string) => void;
}

export const DigitalLibrarianChatbot: React.FC<DigitalLibrarianChatbotProps> = (props) => {
  return <PLiMSAssistant {...props} />;
};

export default DigitalLibrarianChatbot;
