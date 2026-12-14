// 실제 사진이 없을 때 보여 주는 그림 (샘플 시설용). 사진처럼 보이지 않게 단순한 일러스트로 그린다.
// 장면: 외관(건물과 굴뚝 김) · 탕(물결과 김, 나무 바가지) · 휴게공간(매트와 등) · 식당(식혜·맥반석 달걀)
// 같은 장면이라도 시설마다 색 조합이 달라 목록이 단조롭지 않게 한다 (seed = 시설 id).
// 외부 이미지를 쓰지 않아 저작권 걱정이 없고, 인터넷 없이도 보인다.

import type { PhotoTag } from '@fandspa/shared';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { T } from './ui';

interface Palette {
  sky: [string, string];
  main: string;
  accent: string;
  deep: string;
}

// 장면별 색 조합 3가지 (따뜻한 해질녘 · 새벽 안개 · 저녁 등불)
const PALETTES: Record<PhotoTag, Palette[]> = {
  exterior: [
    { sky: ['#F8D9BF', '#EFA98A'], main: '#B5653F', accent: '#F4E4D2', deep: '#7A3F26' },
    { sky: ['#D8E6EC', '#AFC9D6'], main: '#6E8796', accent: '#F2ECE4', deep: '#41535E' },
    { sky: ['#F3D7A6', '#E2A65C'], main: '#8C5A3C', accent: '#FFF1DC', deep: '#5B3622' },
  ],
  bath: [
    { sky: ['#DCEEEE', '#B8DADB'], main: '#4F9EAD', accent: '#E9F5F4', deep: '#2F7483' },
    { sky: ['#F2E2CF', '#E2C3A2'], main: '#6FA7A0', accent: '#FBF3E8', deep: '#3F7A73' },
    { sky: ['#E3E6F1', '#C4CBE3'], main: '#5E83B0', accent: '#F1F3FA', deep: '#3C5C86' },
  ],
  lounge: [
    { sky: ['#F5E2CB', '#E9C49D'], main: '#C98F5C', accent: '#FFF4E6', deep: '#8E5B33' },
    { sky: ['#EFE3D6', '#D9C2AA'], main: '#A9825F', accent: '#FBF4EC', deep: '#6E5038' },
    { sky: ['#F4DCCB', '#E2AE8F'], main: '#C27352', accent: '#FFF0E6', deep: '#87452B' },
  ],
  restaurant: [
    { sky: ['#F8E7CC', '#F0CB98'], main: '#D08A43', accent: '#FFF6E8', deep: '#8C5521' },
    { sky: ['#F1E6D8', '#DDC6A8'], main: '#B98B5A', accent: '#FCF6EE', deep: '#77552F' },
    { sky: ['#F6DFCF', '#EAB89A'], main: '#C9724B', accent: '#FFF1E8', deep: '#8A452A' },
  ],
  etc: [
    { sky: ['#EFE6DC', '#DCCBB8'], main: '#A88C70', accent: '#FBF6F0', deep: '#6E5944' },
    { sky: ['#E6ECEA', '#C9D6D2'], main: '#7F9A93', accent: '#F5F8F7', deep: '#52665F' },
    { sky: ['#F3E2D6', '#E0BFA9'], main: '#B57F62', accent: '#FCF3EE', deep: '#7A503A' },
  ],
};

/** 글자열을 0 이상의 정수로 (같은 입력이면 항상 같은 값) */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** 피어오르는 김 세 줄 */
function Steam({ x, y, color, scale = 1 }: { x: number; y: number; color: string; scale?: number }) {
  return (
    <G opacity={0.75} transform={`translate(${x} ${y}) scale(${scale})`}>
      {[-16, 0, 16].map((dx, i) => (
        <Path
          key={dx}
          d={`M ${dx} 0 C ${dx - 10} -14, ${dx + 10} -26, ${dx} -40 C ${dx - 10} -54, ${dx + 8} -64, ${dx} -${76 - i * 6}`}
          stroke={color}
          strokeWidth={5}
          strokeLinecap="round"
          fill="none"
        />
      ))}
    </G>
  );
}

/** 외관 건물 모양 3가지: 박공지붕 · 현대식 건물 · 한옥 */
function Exterior({ p, variant }: { p: Palette; variant: number }) {
  if (variant === 1) {
    return (
      <>
        <Circle cx={70} cy={60} r={26} fill={p.accent} opacity={0.6} />
        <Rect x={0} y={205} width={400} height={55} fill={p.deep} opacity={0.25} />
        <Rect x={110} y={56} width={180} height={154} rx={6} fill={p.main} />
        <Rect x={110} y={56} width={180} height={14} fill={p.deep} />
        <Rect x={250} y={42} width={18} height={18} fill={p.deep} />
        <Steam x={259} y={44} color={p.accent} scale={0.34} />
        {/* 세로 간판 */}
        <Rect x={124} y={80} width={26} height={96} rx={6} fill={p.accent} />
        <Path d="M 131 98 q 6 -8 12 0" stroke={p.main} strokeWidth={3} fill="none" strokeLinecap="round" />
        {[0, 1, 2].map((row) =>
          [0, 1, 2].map((col) => (
            <Rect key={`${row}-${col}`} x={168 + col * 38} y={84 + row * 34} width={26} height={20} rx={3} fill={p.accent} opacity={0.85} />
          )),
        )}
        <Rect x={182} y={182} width={64} height={28} rx={3} fill={p.deep} />
      </>
    );
  }
  if (variant === 2) {
    return (
      <>
        <Circle cx={330} cy={64} r={30} fill={p.accent} opacity={0.65} />
        <Rect x={0} y={205} width={400} height={55} fill={p.deep} opacity={0.25} />
        {/* 한옥: 휘어진 기와지붕 */}
        <Rect x={110} y={128} width={180} height={80} fill={p.accent} />
        {[150, 200, 250].map((x) => (
          <Rect key={x} x={x - 3} y={128} width={6} height={80} fill={p.main} />
        ))}
        <Path d="M 70 112 Q 110 128 200 120 Q 290 128 330 112 L 316 134 Q 200 142 84 134 Z" fill={p.deep} />
        <Path d="M 120 112 Q 200 74 280 112 Z" fill={p.deep} />
        <Rect x={182} y={164} width={36} height={44} fill={p.main} />
        <Steam x={290} y={104} color={p.accent} scale={0.5} />
      </>
    );
  }
  return (
    <>
      <Circle cx={320} cy={70} r={34} fill={p.accent} opacity={0.7} />
      <Rect x={0} y={205} width={400} height={55} fill={p.deep} opacity={0.25} />
      {/* 건물 */}
      <Rect x={95} y={110} width={210} height={100} rx={6} fill={p.main} />
      <Path d="M 80 116 L 200 62 L 320 116 Z" fill={p.deep} />
      <Rect x={240} y={58} width={22} height={44} fill={p.deep} />
      <Steam x={251} y={56} color={p.accent} scale={0.44} />
      {/* 간판 */}
      <Rect x={150} y={124} width={100} height={22} rx={11} fill={p.accent} />
      <Path d="M 186 135 q 7 -9 14 0 t 14 0" stroke={p.main} strokeWidth={3} fill="none" strokeLinecap="round" />
      {/* 문·창 */}
      <Rect x={182} y={160} width={36} height={50} rx={4} fill={p.deep} />
      <Rect x={115} y={160} width={44} height={30} rx={4} fill={p.accent} opacity={0.85} />
      <Rect x={241} y={160} width={44} height={30} rx={4} fill={p.accent} opacity={0.85} />
    </>
  );
}

function Scene({ tag, p, variant }: { tag: PhotoTag; p: Palette; variant: number }) {
  switch (tag) {
    case 'exterior':
      return <Exterior p={p} variant={variant} />;
    case 'bath':
      return (
        <>
          {/* 타일 줄 */}
          {[40, 80, 120].map((y) => (
            <Rect key={y} x={0} y={y} width={400} height={1.5} fill={p.accent} opacity={0.6} />
          ))}
          <Steam x={130} y={150} color={p.accent} />
          <Steam x={270} y={160} color={p.accent} scale={0.8} />
          {/* 탕 가장자리와 물 */}
          <Rect x={0} y={150} width={400} height={14} fill={p.accent} />
          <Rect x={0} y={164} width={400} height={96} fill={p.main} />
          <Path
            d="M 0 185 Q 50 175 100 185 T 200 185 T 300 185 T 400 185"
            stroke={p.accent}
            strokeWidth={4}
            fill="none"
            opacity={0.5}
          />
          <Path
            d="M 0 215 Q 50 205 100 215 T 200 215 T 300 215 T 400 215"
            stroke={p.accent}
            strokeWidth={3}
            fill="none"
            opacity={0.35}
          />
          {/* 나무 바가지 */}
          <Path d="M 300 118 L 352 118 L 346 150 L 306 150 Z" fill="#B07A48" />
          <Rect x={298} y={114} width={56} height={7} rx={3} fill="#8E5E33" />
        </>
      );
    case 'lounge':
      return (
        <>
          {/* 등 */}
          <Rect x={198} y={0} width={4} height={50} fill={p.deep} />
          <Path d="M 170 70 Q 200 30 230 70 Z" fill={p.accent} />
          <Ellipse cx={200} cy={78} rx={60} ry={10} fill={p.accent} opacity={0.35} />
          {/* 나무 바닥 */}
          <Rect x={0} y={170} width={400} height={90} fill={p.main} />
          {[60, 140, 220, 300].map((x) => (
            <Rect key={x} x={x} y={170} width={2} height={90} fill={p.deep} opacity={0.25} />
          ))}
          {/* 매트와 베개 */}
          <Rect x={50} y={180} width={130} height={46} rx={10} fill={p.accent} />
          <Rect x={60} y={170} width={44} height={20} rx={9} fill={p.deep} opacity={0.7} />
          <Rect x={220} y={186} width={130} height={46} rx={10} fill={p.accent} opacity={0.9} />
          <Rect x={300} y={176} width={44} height={20} rx={9} fill={p.deep} opacity={0.7} />
          {/* 양머리 수건 */}
          <Circle cx={150} cy={150} r={14} fill={p.accent} />
          <Circle cx={140} cy={138} r={7} fill={p.accent} />
          <Circle cx={160} cy={138} r={7} fill={p.accent} />
        </>
      );
    case 'restaurant':
      return (
        <>
          <Rect x={0} y={175} width={400} height={85} fill={p.deep} opacity={0.85} />
          {/* 식혜 그릇 */}
          <Steam x={130} y={128} color={p.accent} scale={0.55} />
          <Path d="M 80 140 L 180 140 Q 176 190 130 192 Q 84 190 80 140 Z" fill={p.accent} />
          <Ellipse cx={130} cy={140} rx={50} ry={9} fill={p.main} />
          <Circle cx={118} cy={139} r={3} fill={p.accent} />
          <Circle cx={138} cy={141} r={3} fill={p.accent} />
          {/* 맥반석 달걀 바구니 */}
          <Path d="M 230 160 L 340 160 L 330 196 L 240 196 Z" fill={p.main} />
          <Ellipse cx={258} cy={152} rx={15} ry={19} fill="#8B5A3C" />
          <Ellipse cx={285} cy={148} rx={15} ry={19} fill="#9C6A48" />
          <Ellipse cx={312} cy={152} rx={15} ry={19} fill="#7E5034" />
          {[250, 270, 290, 310].map((x) => (
            <Rect key={x} x={x} y={166} width={2} height={28} fill={p.deep} opacity={0.35} />
          ))}
        </>
      );
    default:
      return <Steam x={200} y={190} color={p.accent} scale={1.4} />;
  }
}

export function PlaceholderArt({
  tag,
  seed = '',
  style,
  showLabel = true,
}: {
  tag: PhotoTag;
  /** 시설 id 등. 같은 값이면 항상 같은 색 조합 */
  seed?: string;
  style?: StyleProp<ViewStyle>;
  /** "샘플 그림" 표시 (실제 사진으로 오해하지 않게) */
  showLabel?: boolean;
}) {
  const options = PALETTES[tag] ?? PALETTES.etc;
  const p = options[hash(`${seed}:${tag}`) % options.length];
  const gid = `sky-${tag}-${hash(seed) % 997}`;
  return (
    <View style={[styles.wrap, { backgroundColor: p.sky[1] }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={p.sky[0]} />
            <Stop offset="1" stopColor={p.sky[1]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={400} height={260} fill={`url(#${gid})`} />
        <Scene tag={tag} p={p} variant={hash(`shape:${seed}`) % 3} />
      </Svg>
      {showLabel ? (
        <View style={styles.label} pointerEvents="none">
          <T variant="caption" color="#FFFFFF" style={styles.labelText}>
            샘플 그림
          </T>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden' },
  label: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  labelText: { fontSize: 10, lineHeight: 14 },
});
