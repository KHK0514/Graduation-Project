import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGame } from '@/store/game';
import { font, palette } from '@/theme/tokens';

import Kakao from '../../assets/figma/brand/kakao.svg';
import LoginBg from '../../assets/figma/brand/login-bg.svg';

const LOGO = require('../../assets/figma/brand/logo.png');
const NAVER = require('../../assets/figma/brand/naver.png');
const GOOGLE = require('../../assets/figma/brand/google.png');

type Provider = 'kakao' | 'naver' | 'google';

/** 00 로그인 (23:444) — 소셜 로그인 3종만. 실제 SDK 연동은 4·5단계, 지금은 목업 로그인 */
export default function Login() {
  const insets = useSafeAreaInsets();
  const { dispatch } = useGame();

  const login = (provider: Provider) => {
    dispatch({ type: 'login', provider });
    router.replace('/');
  };

  return (
    <View style={styles.root}>
      <LoginBg width="100%" height="100%" preserveAspectRatio="none" style={StyleSheet.absoluteFill} />
      <View style={[styles.logoArea, { paddingTop: insets.top }]}>
        <View style={styles.logoFrame}>
          <Image source={LOGO} style={styles.logo} contentFit="contain" accessibilityLabel="방주 엠블럼" />
        </View>
      </View>

      <View style={styles.social}>
        <Text style={styles.caption}>소셜 계정으로 시작하기</Text>
        <View style={styles.buttons}>
          <SocialButton label="카카오로 시작하기" onPress={() => login('kakao')} style={{ backgroundColor: '#FEE500' }}>
            <Kakao width={25} height={25} />
          </SocialButton>
          <SocialButton label="네이버로 시작하기" onPress={() => login('naver')} style={{ backgroundColor: '#03A94D' }}>
            <Image source={NAVER} style={styles.full} contentFit="contain" />
          </SocialButton>
          <SocialButton label="구글로 시작하기" onPress={() => login('google')}>
            <Image source={GOOGLE} style={styles.full} contentFit="contain" />
          </SocialButton>
        </View>
      </View>

      <View style={[styles.terms, { paddingBottom: insets.bottom + 24 }]}>
        <Text style={styles.termsText} accessibilityRole="link">
          이용약관 · 개인정보 처리방침
        </Text>
      </View>
    </View>
  );
}

function SocialButton({
  label,
  onPress,
  style,
  children,
}: {
  label: string;
  onPress: () => void;
  style?: object;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.socialBtn, style, pressed && { opacity: 0.8 }]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.void },
  logoArea: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 44 },
  logoFrame: {
    width: 112,
    height: 112,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#343C2E',
    overflow: 'hidden',
  },
  logo: { width: '100%', height: '100%' },
  social: { alignItems: 'center', gap: 24, paddingTop: 27, paddingBottom: 12, paddingHorizontal: 24 },
  caption: { fontFamily: font.regular, fontSize: 12, lineHeight: 17, color: '#929D81' },
  buttons: { flexDirection: 'row', gap: 24, height: 64, alignItems: 'center' },
  socialBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  full: { width: 52, height: 52 },
  terms: { alignItems: 'center', paddingTop: 60 },
  termsText: { fontFamily: font.regular, fontSize: 11, lineHeight: 15, color: palette.gray },
});
