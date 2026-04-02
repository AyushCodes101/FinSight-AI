# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

## Backend On A Physical Device

When you open the app on a real iPhone/Android device, `localhost` points to the phone, not your computer.

1. Start the backend from the `backend` folder (it should bind to `0.0.0.0:8000`).
2. Find your computer LAN IP (`ipconfig` on Windows), for example `192.168.1.23`.
3. Create `mobile/.env.local` with:

   ```bash
   EXPO_PUBLIC_API_BASE_URL=http://192.168.1.23:8000
   ```

4. Restart Expo so the env var is picked up:

   ```bash
   npx expo start --clear
   ```

If you run `npx expo start --tunnel`, that only tunnels the Expo bundler. Your backend still needs a reachable URL (LAN IP or its own public tunnel).

### Android Emulator Quick Fix

If API calls fail in Android emulator:

1. Start backend on port `8000`.
2. Ensure `mobile/app.json` has:

   ```json
   "android": {
     "usesCleartextTraffic": true
   }
   ```

3. If you are using a development build, rebuild/reinstall after config changes.
4. Run:

   ```bash
   adb reverse tcp:8000 tcp:8000
   ```

5. Set `mobile/.env.local`:

   ```bash
   EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
   ```

6. Restart Expo (`npx expo start --clear`).

Fallback emulator URLs: `http://10.0.2.2:8000` (Android Studio) or `http://10.0.3.2:8000` (Genymotion).

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
