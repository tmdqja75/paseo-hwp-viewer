import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { gap, keepPosition, maxZoom, minZoom, pageAt, pageInput, pageOffsets, scaleFor, stepZoom } from "./geometry";

interface PageImage {
  width: number;
  height: number;
  uri: string;
}

const PageStrip = memo(function PageStrip({ pages, scale, width, height }: {
  pages: PageImage[];
  scale: number;
  width: number;
  height: number;
}) {
  // Leave enough room to align even a short final page with the top of the viewport.
  const lastHeight = pages[pages.length - 1].height * scale;
  return <View style={{
    width, alignItems: "center", gap, backgroundColor: "#525659",
    paddingBottom: Math.max(gap, height - lastHeight),
  }}>
    {pages.map((page, i) => <Image key={i} source={{ uri: page.uri }} resizeMode="stretch"
      accessibilityLabel={`Page ${i + 1}`} style={{
        width: page.width * scale, height: page.height * scale, backgroundColor: "white",
      }} />)}
  </View>;
});

// The web ScrollView is one scrollport for both axes, including at manual zoom.
const scrollStyle = { flex: 1, overflowX: "auto" } as const;

export function Reader({ pages, color }: { pages: PageImage[]; color: string }) {
  const scroll = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [manual, setManual] = useState<number | null>(null);
  const [current, setCurrent] = useState(1);
  const [input, setInput] = useState<string | null>(null);
  const offset = useRef(0);
  const layout = useRef<{ tops: number[]; scale: number } | null>(null);
  const widest = useMemo(() => pages.reduce((w, page) => Math.max(w, page.width), 1), [pages]);
  const scale = scaleFor(width, widest, manual);
  const tops = useMemo(() => pageOffsets(pages, scale), [pages, scale]);

  useLayoutEffect(() => {
    const before = layout.current;
    const y = before ? keepPosition(offset.current, before.tops, tops, scale / before.scale) : 0;
    layout.current = { tops, scale };
    offset.current = y;
    scroll.current?.scrollTo({ y, animated: false });
  }, [tops]);

  function jump(page: number) {
    offset.current = tops[page - 1];
    setInput(null);
    setCurrent(page);
    scroll.current?.scrollTo({ y: tops[page - 1], animated: false });
  }

  function submit() {
    const page = pageInput(input ?? String(current), pages.length);
    if (page !== null) jump(page);
    else setInput(null);
  }

  function button(label: string, title: string, press: () => void, disabled = false) {
    return <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled }} disabled={disabled} onPress={press}
      style={{ padding: 6, opacity: disabled ? 0.45 : 1 }}>
      <Text style={{ color }}>{title}</Text>
    </Pressable>;
  }

  if (!pages.length) return <Text style={{ color }}>This document has no pages.</Text>;
  return <View testID="hwp-panel" style={{ flex: 1, minHeight: 0 }}>
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", padding: 4 }}>
      {button("Zoom out", "−", () => setManual(stepZoom(scale, -1)), scale <= minZoom)}
      <Text style={{ color }}>{Math.round(scale * 100)}%</Text>
      {button("Zoom in", "+", () => setManual(stepZoom(scale, 1)), scale >= maxZoom)}
      {button("Fit width", "Fit width", () => setManual(null))}
      {button("Actual size", "100%", () => setManual(1))}
      {button("Previous page", "‹", () => jump(current - 1), current <= 1)}
      <TextInput accessibilityLabel="Page number" keyboardType="numeric" selectTextOnFocus
        value={input ?? String(current)} onChangeText={setInput}
        onSubmitEditing={submit} onBlur={() => setInput(null)}
        style={{ color, borderColor: color, borderWidth: 1, width: 54, padding: 4 }} />
      <Text style={{ color }}> / {pages.length}</Text>
      {button("Next page", "›", () => jump(current + 1), current >= pages.length)}
    </View>
    <ScrollView ref={scroll} style={scrollStyle} scrollEventThrottle={16}
      onLayout={e => setHeight(e.nativeEvent.layout.height)}
      onScroll={e => {
        offset.current = e.nativeEvent.contentOffset.y;
        const page = pageAt(tops, offset.current + 0.5);
        setCurrent(page);
      }}>
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)} />
      {width > 0 && <PageStrip pages={pages} scale={scale} height={height}
        width={Math.max(width, widest * scale + gap * 2)} />}
    </ScrollView>
  </View>;
}
