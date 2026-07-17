import {
  Bell,
  Home,
  MessageCircle,
  MessagesSquare,
  Settings,
  Shield,
  Users,
} from 'lucide-react';

export const mainNav = [
  { label: 'Home', to: '/app/home', icon: Home },
  { label: 'Rooms', to: '/app/rooms', icon: MessagesSquare },
  { label: 'Friends', to: '/app/friends', icon: Users },
  { label: 'Private Chats', to: '/app/private', icon: MessageCircle },
  { label: 'Notifications', to: '/app/notifications', icon: Bell },
  { label: 'Settings', to: '/app/settings', icon: Settings },
];

export const adminNav = [
  { label: 'Admin', to: '/app/admin', icon: Shield },
];
