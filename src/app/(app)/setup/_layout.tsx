import { Stack } from 'expo-router';

/** Setup's steps replace one another, so the sheet holds one screen and closing it leaves setup from any step. */
export default function SetupLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />;
}
