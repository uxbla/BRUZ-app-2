import { Capacitor } from '@capacitor/core';
import { GoogleSignIn } from '@capawesome/capacitor-google-sign-in';

const WEB_CLIENT_ID = '346926368033-qhag704ece2taqrn9s0233kkot208vuq.apps.googleusercontent.com';
const isNative = Capacitor.isNativePlatform();

const ready = isNative
  ? GoogleSignIn.initialize({ clientId: WEB_CLIENT_ID })
  : Promise.resolve();

window.bruzNativeGoogleAuth = {
  isNative,

  async signIn() {
    if (!isNative) throw new Error('Native Google sign-in is only available in the Android app.');
    await ready;

    const result = await GoogleSignIn.signIn();
    if (!result || !result.idToken) {
      throw new Error('Google ID token olinmadi. Android OAuth SHA-1 sozlamasini tekshiring.');
    }

    if (!window.firebase || !firebase.auth) {
      throw new Error('Firebase Auth yuklanmagan.');
    }

    const credential = firebase.auth.GoogleAuthProvider.credential(result.idToken);
    const authResult = await firebase.auth().signInWithCredential(credential);
    return authResult.user;
  },

  async signOut() {
    if (!isNative) return;
    await ready;
    await GoogleSignIn.signOut();
  }
};
