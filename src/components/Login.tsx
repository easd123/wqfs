import React, { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { auth } from '../lib/firebase';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { db } from '../lib/db';
import { useStore } from '../lib/store';
import { LogIn } from 'lucide-react';
import { motion } from 'framer-motion';

export function Login() {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [isGoogleLogin, setIsGoogleLogin] = useState(false);
  const setCurrentUserId = useStore(state => state.setCurrentUserId);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !displayName.trim()) {
      setError('Please fill in both fields.');
      return;
    }

    try {
      // For anonymous/local usage
      const existingUser = await db.users.where('username').equals(username.toLowerCase()).first();
      
      if (existingUser) {
        setCurrentUserId(existingUser.id);
      } else {
        const newUser = {
          id: uuidv4(),
          username: username.toLowerCase(),
          displayName,
          avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${displayName}`,
          status: 'online' as const,
          createdAt: Date.now(),
        };
        await db.users.add(newUser);
        setCurrentUserId(newUser.id);
      }
    } catch (err) {
      console.error(err);
      setError('An error occurred during local login.');
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setIsGoogleLogin(true);
      setError('');
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      const generatedUsername = user.email?.split('@')[0] || user.uid.slice(0, 8);
      const finalDisplayName = user.displayName || generatedUsername;
      
      const existingUser = await db.users.where('id').equals(user.uid).first();
      
      if (existingUser) {
        setCurrentUserId(existingUser.id);
      } else {
        const newUser = {
          id: user.uid,
          username: generatedUsername.toLowerCase(),
          displayName: finalDisplayName,
          avatar: user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${finalDisplayName}`,
          status: 'online' as const,
          createdAt: Date.now(),
        };
        await db.users.add(newUser);
        setCurrentUserId(newUser.id);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred during Google Login.');
    } finally {
      setIsGoogleLogin(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#1e1f22] p-4 font-sans text-gray-100">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-2xl bg-[#313338] p-8 shadow-2xl"
      >
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500 shadow-lg shadow-indigo-500/30">
            <LogIn size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Welcome back!</h1>
          <p className="mt-2 text-sm text-gray-400">Sign in to sync your data to the cloud!</p>
        </div>

        {error && (
          <div className="mb-6 rounded-md bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <button
          onClick={handleGoogleLogin}
          disabled={isGoogleLogin}
          className="mb-6 flex w-full items-center justify-center space-x-2 rounded-md bg-white py-3 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-100 active:bg-gray-200 disabled:opacity-70"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="h-5 w-5" />
          <span>{isGoogleLogin ? 'Signing in...' : 'Sign in with Google'}</span>
        </button>

        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#404249]"></div>
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-[#313338] px-2 text-gray-400">OR PLAY LOCALLY</span>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-[#b5bac1]">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-md bg-[#1e1f22] p-2.5 text-gray-100 placeholder-gray-500 outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="How others see you"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-[#b5bac1]">
              Username <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-md bg-[#1e1f22] p-2.5 text-gray-100 placeholder-gray-500 outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Unique identifier"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-md bg-indigo-500 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-600 active:bg-indigo-700"
          >
            Continue Offline
          </button>
        </form>
      </motion.div>
    </div>
  );
}
