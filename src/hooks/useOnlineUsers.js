import { useRealtimeSubscription } from './useCollection';
import { watchOnlineUsers } from '../services/userService';

export function useOnlineUsers() {
  return useRealtimeSubscription((setData) => watchOnlineUsers(setData), []);
}
