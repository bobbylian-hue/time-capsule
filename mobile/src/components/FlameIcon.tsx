// The day streak's flame, drawn in code so it looks the same on every device.
import React from "react";
import Svg, { Path } from "react-native-svg";

export function FlameIcon({ size = 20 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12.6 1.4c.9 3.6 6.9 6.2 6.9 12.6a7.5 7.5 0 0 1-15 0c0-3 1.500-5 3-6.500.2 1.600.8 2.600 1.900 3.100C9.200 7.400 10.200 3.800 12.600 1.400Z" fill="#E8752A" />
    <Path d="M12.300 10.800c.4 2 3.300 3.200 3.300 6.200a3.700 3.700 0 0 1-7.400 0c0-2.700 3-3.700 4.100-6.200Z" fill="#FFD066" />
  </Svg>;
}
