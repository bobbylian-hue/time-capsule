// The gold coin, drawn in code so it stays bright and clear at 16 px as well as in the hunt's chest.
import React from "react";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";

const STAR = "M24 12.6l3.2 6.8 7.4.9-5.5 5.1 1.4 7.4-6.5-3.7-6.5 3.7 1.4-7.4-5.5-5.1 7.4-.9Z";
export function CoinIcon({ size = 16 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 48 48">
    <Circle cx={24} cy={25.6} r={21.4} fill="#B8690A" />
    <Circle cx={24} cy={22.8} r={21.4} fill="#F5A70F" />
    <Circle cx={24} cy={22.8} r={19} fill="#FFD33D" />
    <Circle cx={24} cy={22.8} r={15.4} fill="#FFBE1F" />
    <Path d={STAR} fill="#FFF3B8" stroke="#E08A00" strokeWidth={1.6} strokeLinejoin="round" />
    <Ellipse cx={14.2} cy={10.6} rx={4.6} ry={2.1} fill="#FFF6CF" transform="rotate(-42 14.2 10.6)" />
  </Svg>;
}
