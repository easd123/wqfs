/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';

import { auth } from './lib/firebase';
import { startSync } from './lib/sync';
import { Toaster } from 'react-hot-toast';
import { useStore } from './lib/store';
import { Login } from './components/Login';
import { Layout } from './components/Layout';
import { PeerProvider } from './hooks/PeerContext';

export default function App() {
  const currentUserId = useStore(state => state.currentUserId);

  useEffect(() => {
    let stopSync = () => {};
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        console.log("Signed in to Firebase:", user.uid);
        stopSync = startSync();
      } else {
        stopSync();
      }
    });
    return () => {
      stopSync();
      unsubscribe();
    };
  }, []);

  
  return (
    <>
      <Toaster position="top-right" toastOptions={{
        style: {
          background: '#313338',
          color: '#fff',
        }
      }} />
      {!currentUserId ? <Login /> : (
        <PeerProvider>
          <Layout />
        </PeerProvider>
      )}
    </>
  );
}
