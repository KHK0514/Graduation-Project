import { Redirect } from 'expo-router';

import { useGame } from '@/store/game';

/** 진입 분기: 로그인 → 첫 실행 권한·지역 → 방주 */
export default function Index() {
  const { state } = useGame();
  if (!state.session.loggedIn) return <Redirect href="/login" />;
  if (!state.onboarded) return <Redirect href="/onboarding/permissions" />;
  return <Redirect href="/ark" />;
}
