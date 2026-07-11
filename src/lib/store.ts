import { create } from 'zustand';

interface AppState {
  currentUserId: string | null;
  activeServerId: string | null;
  activeChannelId: string | null;
  activeDmUserId: string | null;
  isSidebarOpen: boolean;
  isSettingsModalOpen: boolean;
  isCreateServerModalOpen: boolean;
  language: 'en' | 'ar';
  setCurrentUserId: (id: string | null) => void;
  setActiveServerId: (id: string | null) => void;
  setActiveChannelId: (id: string | null) => void;
  setActiveDmUserId: (id: string | null) => void;
  toggleSidebar: () => void;
  setSettingsModalOpen: (isOpen: boolean) => void;
  setCreateServerModalOpen: (isOpen: boolean) => void;
  setLanguage: (lang: 'en' | 'ar') => void;
}

export const useStore = create<AppState>((set) => ({
  currentUserId: localStorage.getItem('currentUserId'),
  activeServerId: null,
  activeChannelId: null,
  activeDmUserId: null,
  isSidebarOpen: false, // Default closed on mobile
  isSettingsModalOpen: false,
  isCreateServerModalOpen: false,
  language: (localStorage.getItem('language') as 'en' | 'ar') || 'en',
  setCurrentUserId: (id) => {
    if (id) {
      localStorage.setItem('currentUserId', id);
    } else {
      localStorage.removeItem('currentUserId');
    }
    set({ currentUserId: id });
  },
  setActiveServerId: (id) => set({ activeServerId: id, activeDmUserId: null }),
  setActiveChannelId: (id) => set({ activeChannelId: id }),
  setActiveDmUserId: (id) => set({ activeDmUserId: id, activeServerId: null, activeChannelId: null }),
  toggleSidebar: () => set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),
  setSettingsModalOpen: (isOpen) => set({ isSettingsModalOpen: isOpen }),
  setCreateServerModalOpen: (isOpen) => set({ isCreateServerModalOpen: isOpen }),
  setLanguage: (lang) => {
    localStorage.setItem('language', lang);
    set({ language: lang });
  },
}));
