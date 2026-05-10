importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyCetlG90M-ucHkcVz9CT0G9vqkBWKJy63c",
  authDomain: "my-report-a6a50.firebaseapp.com",
  projectId: "my-report-a6a50",
  storageBucket: "my-report-a6a50.firebasestorage.app",
  messagingSenderId: "118347723036",
  appId: "1:118347723036:web:c43fde47e9a959b7fc0ad9"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/logo.png'
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
