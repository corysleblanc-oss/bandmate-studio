import qrcode from "qrcode-generator";
import { useMemo } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

// Empty modules around the code, so a camera finds its edges on any background.
const QUIET = 3;

/** A scannable code for an address, black on its own white panel whatever the screen's colours are. */
export function QrCode({ value, size, label }: { value: string; size: number; label: string }) {
  const { path, span } = useMemo(() => {
    const code = qrcode(0, "M");
    code.addData(value);
    code.make();
    const count = code.getModuleCount();
    let d = "";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (!code.isDark(row, col)) continue;
        // One stroke per run of dark modules in a row.
        let end = col;
        while (end + 1 < count && code.isDark(row, end + 1)) end++;
        d += `M${col + QUIET} ${row + QUIET}h${end - col + 1}v1h-${end - col + 1}z`;
        col = end;
      }
    }
    return { path: d, span: count + QUIET * 2 };
  }, [value]);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} className="overflow-hidden rounded-control bg-white" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${span} ${span}`}>
        <Path d={path} fill="black" />
      </Svg>
    </View>
  );
}
